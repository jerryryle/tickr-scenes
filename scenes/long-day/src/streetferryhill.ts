// The houses that stand on Ferryport's slopes (contents.ts kind `hillHouse` with a `design`): whitewash and slate, bows, iron verandahs, ship outlines and sail roofs. DRAW.hillHouse in city.ts lifts one to its ground.
//
// A house is drawn in lengths p along its downhill front, n metres in from that front and y metres over the foot of its foundation, and may be mirrored along p.
// Its floor is at y = P. The house's own door is at the back, on that floor, and a foundation as tall as a storey has a second door at its foot in front.
// Paths lead to both doors (tools/housepaths.ts hpDoor), so where they stand is fixed.
//
// `design % FYL_KINDS` is the kind and the rest of the number is the model: its remainder by 6 picks the shape, and hashes of it pick the materials.
// A **path** is a line of points on the plan, and walls, decks and rails are drawn along one, which makes bows and round ends. A **line** is a roof's section.
// What stays past Batch.fineFrom's distance is the walls, the roofs, the windows in front and the rails' top bars.
import type { Batch } from "./geom.ts";
import type { Recipe } from "./contents.ts";
import type { Rect } from "./shapes.ts";
import type { Rand } from "./rng.ts";
import type { SbCrop, SbFace } from "./streetblocks.ts";
import { shade } from "./colour.ts";
import { WALLS } from "./contents.ts";
import { BAY } from "./facade.ts";
import { FACADE } from "./facadetiles.ts";
import { PLACED, toTile } from "./placed.ts";
import { hash2 } from "./rng.ts";
import { SB_ARCHED, SB_SASH, sbPic, sbPt, sbQ, sbVar, sbWall, sbWoodDoor } from "./streetblocks.ts";

export const FYL_KINDS = 8;
type FylP = readonly [p: number, n: number, y: number];
type FylR = readonly [p0: number, p1: number, n0: number, n1: number];
type FylQ = readonly [p: number, n: number];
type FylPath = readonly FylQ[];
type FylLine = readonly (readonly [at: number, y: number])[];
type FylSkin = "plain" | "slate" | "stone";
type FylRail = "iron" | "wire" | "solid" | "glass" | "none";
interface FylKit {
  s: Batch; F: SbFace; w: number; d: number; P: number; fl: number; n1: number;   // (n1: where the back wall stands)
  a: number; b: number; m: number; T: number;   // the ends of the walls and the middle, along p, and the top of the storeys
  M: (k: number) => number; v: number; seed: number; cell: number;
  dn: number; up: number; walk: boolean;   // the middles of the front's door and the back's, and whether the front has one
  out: number;                             // how far a deck may stand out over the slope
  wall: number; roof: number; white: number; line: number; hue: number; base: number; slate: number; iron: number; pale: boolean;   // (line: what edges the windows. slate: what hangs on walls)
}
const FYL_H = 2.8;   // m a storey
const FYL_NAVY = 0x1f4f7a, FYL_RED = 0xc8392b, FYL_SEA = 0x1f8a80, FYL_TAR = 0x333e48, FYL_CREAM = 0xf6f4ec, FYL_GOLD = 0xf0c030, FYL_WARM = 0xe0a058, FYL_TIMBER = 0xb0804c, FYL_GLOW = -6;
// Glass with no frame in it, as a crop for a flat pane and as a texel (the tile's u and v and the tile) for a pane of any shape. Its lamps after dark are all warm (facade.ts).
const FYL_GLASS: SbCrop = [FACADE.VICT_SASH, 51, 37, 63, 56], FYL_TEXEL = [0.45, 0.64, FACADE.VICT_SASH] as const;
const FYL_SKINS: Record<FylSkin, readonly [tile: number, pitch: number]> = { plain: [-1, 1], slate: [FACADE.VICT_PLAIN, 2.4], stone: [sbVar(FACADE.VICT_PLAIN, 2), 3] };
const fylLum = (c: number) => ((c >> 16 & 255) * 0.3 + (c >> 8 & 255) * 0.59 + (c & 255) * 0.11) / 255;
const fylApart = (a: number, b: number) => Math.abs((a >> 16 & 255) - (b >> 16 & 255)) + Math.abs((a >> 8 & 255) - (b >> 8 & 255)) + Math.abs((a & 255) - (b & 255));

function fylStart(s: Batch, R: Recipe, b: Rect, rnd: Rand): FylKit {
  const m = Math.floor((R.design as number) / FYL_KINDS), M = (k: number) => hash2(m, k, 0x5f, 0xb10c), of = (l: readonly number[], k: number) => l[Math.floor(M(k) * l.length)];
  // (No house has fewer than two storeys: a cottage has one and the rooms in its roof.)
  const w = b.x1 - b.x0, d = b.z1 - b.z0, P = R.plinth as number, fl = Math.max(2, R.floors as number), bays = Math.max(1, Math.round(w / BAY)), wall = R.wall as number, pale = fylLum(wall) > 0.62;
  const back = w * (Math.floor(bays / 2) + 0.5) / bays, walk = P >= 2.7, flip = (!walk || bays % 2 === 1) && M(1) < 0.5;   // (Mirrored only where the front's door stays in the nearer half.)
  const F: SbFace = { s, side: 0, which: 0, a: (flip ? b.x1 : b.x0) - 9, n: b.z0 - 18, da: flip ? -1 : 1, dn: 0, oa: 0, on: -1, L: w, low: 9, high: 9, c0: false, c1: false }, T = P + fl * FYL_H;
  for (const [x, z] of [[b.x0, b.z1], [b.x1, b.z1], [b.x1, b.z0], [b.x0, b.z0]]) PLACED.foot.push(...toTile(x, z));
  WALLS.at = { ...b, top: T };   // (what stands near asks where the walls are, as facadeBox would tell it)
  const line = of([FYL_NAVY, FYL_RED, FYL_SEA, FYL_TAR].filter((c) => fylApart(c, wall) > 150), 2);
  return { s, F, w, d, P, fl, n1: d - 0.1, a: 0.3, b: w - 0.3, m: w / 2, T, M, v: m % 6, seed: m, cell: Math.floor(rnd() * 40), dn: walk ? (flip ? back : w - back) : w * 0.34, up: flip ? w - back : back, walk, out: P >= 1.8 ? 0.75 : 0,
    wall, roof: (R.gable as number | undefined) ?? 0x4f5f70, white: FYL_CREAM, line: pale ? line : FYL_CREAM, hue: of([FYL_RED, FYL_NAVY, FYL_GOLD, FYL_SEA].filter((c) => fylApart(c, wall) > 150), 3), base: M(4) < (pale ? 0.62 : 0.3) ? FYL_TAR : 0xe4e1d6, slate: pale ? of([0x5f7484, 0x4a6a7c, 0x3f7a94, 0x6f7f88], 5) : wall, iron: M(6) < 0.6 ? 0xf2f1ea : 0x2a3a48, pale };
}

// ---- pieces ------------------------------------------------------------------------------------------
const fylFine = (K: FylKit, f: () => void) => { const m = K.s.mark(); f(); K.s.fineFrom(m); };
const fylAt = (K: FylKit, q: FylP): [number, number, number] => { const [x, z] = sbPt(K.F, q[0], -q[1]); return [x, q[2], z]; };
// A triangle and a quad by their corners, facing roughly h (in p, n and y). `tag` is the facade tag it shines by after dark.
function fylTri(K: FylKit, A: FylP, B: FylP, C: FylP, h: FylP, c: number, tag?: number) {
  const O = fylAt(K, [0, 0, 0]), H = fylAt(K, h); if (tag !== undefined) K.s.aux.set(0, 0, tag);
  K.s.tri(...fylAt(K, A), ...fylAt(K, B), ...fylAt(K, C), c, [H[0] - O[0], H[1], H[2] - O[2]], tag !== undefined); if (tag !== undefined) K.s.aux.set(0, 0, -1);
}
const fylQuad = (K: FylKit, A: FylP, B: FylP, C: FylP, D: FylP, h: FylP, c: number, tag?: number) => { fylTri(K, A, B, C, h, c, tag); fylTri(K, A, C, D, h, c, tag); };
// The same in slates: its courses run from A to B, and it rises from there to D and C.
function fylSlates(K: FylKit, A: FylP, B: FylP, C: FylP, D: FylP, h: FylP, c: number) {
  const L = (p: FylP, q: FylP) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), [tile, k] = FYL_SKINS.slate, O = fylAt(K, [0, 0, 0]), H = fylAt(K, h), [a, b, e, f] = [A, B, C, D].map((q) => fylAt(K, q));
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [f[0] - a[0], f[1] - a[1], f[2] - a[2]], back = (u[1] * v[2] - u[2] * v[1]) * (H[0] - O[0]) + (u[2] * v[0] - u[0] * v[2]) * H[1] + (u[0] * v[1] - u[1] * v[0]) * (H[2] - O[2]) < 0, nu = Math.max(1, Math.round(L(A, B) / k)), nv = Math.max(1, Math.round(L(A, D) / k));
  if (back) K.s.quad(b, a, f, e, c, tile, nu, nv); else K.s.quad(a, b, e, f, c, tile, nu, nv);
}
// One side of the house, 0 the front, 1 the end at p = 0, 2 the end at p = w and 3 the back, moved in by `pos` m. Its t is p on the front and back and n on the ends.
function fylSide(K: FylKit, side: number, pos: number): SbFace {
  const F = K.F, da = F.da; if (side === 0) return { ...F, n: F.n + pos }; if (side === 3) return { ...F, n: F.n + K.d - pos, on: 1 };
  return { ...F, a: side === 1 ? F.a + da * pos : F.a + da * (K.w - pos), da: 0, dn: 1, oa: side === 1 ? -da : da, on: 0, L: K.d };
}
// The face over the plan from A to B that looks away from `mid`. Its t runs from A.
function fylFace(K: FylKit, A: FylQ, B: FylQ, mid: FylQ): SbFace {
  const L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, u = (B[0] - A[0]) / L, v = (B[1] - A[1]) / L, F = K.F, k = v * (A[0] - mid[0]) - u * (A[1] - mid[1]) < 0 ? -1 : 1;
  return { ...F, a: F.a + F.da * A[0], n: F.n + A[1], da: F.da * u, dn: v, oa: F.da * v * k, on: -u * k, L };
}
function fylSkinQ(G: SbFace, t0: number, t1: number, o: number, y0: number, y1: number, c: number, k: FylSkin = "plain") {
  const [tile, q] = FYL_SKINS[k]; if (t1 - t0 < 0.01 || y1 - y0 < 0.01) return; if (tile < 0) sbQ(G, t0, t1, o, y0, y1, c); else sbQ(G, t0, t1, o, y0, y1, c, tile, 0, Math.max(1, Math.round((t1 - t0) / q)), 0, Math.max(1, Math.round((y1 - y0) / q)));
}
// A box. `parts`: "f" front, "b" back, "l" and "r" its ends at p0 and p1, "t" top, "u" underside.
function fylBox(K: FylKit, [p0, p1, n0, n1]: FylR, y0: number, y1: number, c: number, parts = "fblr", top = c, k: FylSkin = "plain") {
  if (p1 - p0 < 0.005 || n1 - n0 < 0.005 || y1 - y0 < 0.005) return;
  for (const q of parts) {
    if (q === "f") fylSkinQ(fylSide(K, 0, n0), p0, p1, 0, y0, y1, c, k); else if (q === "b") fylSkinQ(fylSide(K, 3, K.d - n1), p0, p1, 0, y0, y1, shade(c, 0.95), k);
    else if (q === "l") fylSkinQ(fylSide(K, 1, p0), n0, n1, 0, y0, y1, shade(c, 0.93), k); else if (q === "r") fylSkinQ(fylSide(K, 2, K.w - p1), n0, n1, 0, y0, y1, shade(c, 0.93), k);
    else { const y = q === "t" ? y1 : y0; fylQuad(K, [p0, n0, y], [p1, n0, y], [p1, n1, y], [p0, n1, y], [0, 0, q === "t" ? 1 : -1], q === "t" ? top : shade(c, 0.62)); }
  }
}
// The same with only `far` of its parts seen from afar.
const fylSlim = (K: FylKit, r: FylR, y0: number, y1: number, c: number, far: string, near: string, top = c) => { fylBox(K, r, y0, y1, c, far, top); fylFine(K, () => fylBox(K, r, y0, y1, c, near, top)); };
// A level plate over a mass at y, `e` out all round, `th` thick: a flat roof with a pale edge.
const fylPlate = (K: FylKit, [p0, p1, n0, n1]: FylR, y: number, e = 0.22, c = K.white, top = K.roof, th = 0.26, back = Math.min(e, 0.3)) => fylSlim(K, [p0 - e, p1 + e, n0 - e, n1 + back], y, y + th, c, "ftlr", "bu", top);
// A lamplit ceiling, which shines after dark.
const fylCeil = (K: FylKit, p0: number, p1: number, n0: number, n1: number, y: number) => { if (p1 - p0 > 0.3 && n1 - n0 > 0.2) fylFine(K, () => fylQuad(K, [p0, n0, y], [p1, n0, y], [p1, n1, y], [p0, n1, y], [0, 0, -1], FYL_WARM, FYL_GLOW)); };
// An upright pole of `N` sides, r m round.
function fylPole(K: FylKit, p: number, n: number, y0: number, y1: number, r: number, c: number, N = 4) {
  const at = (i: number): FylQ => { const f = (i + 0.5) / N * Math.PI * 2; return [p + Math.cos(f) * r, n + Math.sin(f) * r]; };
  for (let i = 0; i < N; i++) { const G = fylFace(K, at(i), at(i + 1), [p, n]), go = () => sbQ(G, 0, G.L, 0, y0, y1, i % 2 ? c : shade(c, 0.92)); if (G.on < -0.3) go(); else fylFine(K, go); }
}
// A thin bar between two points, seen from the front and the back.
function fylBar(K: FylKit, A: FylP, B: FylP, th: number, c: number) { const h = th / 2, up = Math.abs(B[2] - A[2]) > Math.hypot(B[0] - A[0], B[1] - A[1]), e = Math.abs(B[0] - A[0]) >= Math.abs(B[1] - A[1]), [x, y] = up ? [e ? h : 0, 0] : [0, h], g = up && !e ? h : 0; for (const k of [-1, 1]) fylQuad(K, [A[0] - x, A[1] - g, A[2] - y], [B[0] - x, B[1] - g, B[2] - y], [B[0] + x, B[1] + g, B[2] + y], [A[0] + x, A[1] + g, A[2] + y], e ? [0, k, 0] : [k, 0, 0], c); }
// A ship's lamp: red, green or warm.
const FYL_PORT = 0xd23a2c, FYL_STAR = 0x2fae98;
const fylLamp = (K: FylKit, p: number, n: number, y: number, c = FYL_WARM, r = 0.14) => fylFine(K, () => {
  for (const [hp, hn] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) { const e = hp ? 0 : r, f = hn ? 0 : r, x = p + hp * r, z = n + hn * r; fylQuad(K, [x - e, z - f, y], [x + e, z + f, y], [x + e, z + f, y + 0.34], [x - e, z - f, y + 0.34], [hp, hn, 0], c, FYL_GLOW); }
  const q = r + 0.05; fylQuad(K, [p - q, n - q, y + 0.36], [p + q, n - q, y + 0.36], [p + q, n + q, y + 0.36], [p - q, n + q, y + 0.36], [0, 0, 1], FYL_TAR);
});

// ---- windows -------------------------------------------------------------------------------------------
// A window on a face, whose glass stays from afar. "s" is a sash, "b" one without a painted edge, "a" one with a round head, "g" a pane of glass in `n` lights in a frame, "p" a bare pane between posts, "d" one in lights down to a floor, as a door to a deck, and "o" a porthole.
type FylPane = "s" | "b" | "a" | "g" | "p" | "d" | "o";
function fylWin(K: FylKit, G: SbFace, t0: number, t1: number, y0: number, y1: number, k: FylPane = "s", n = Math.max(1, Math.round((t1 - t0) / 1.1))) {
  if (t1 - t0 < 0.28 || y1 - y0 < 0.28) return;
  if (k === "o") {
    const m = (t0 + t1) / 2, y = (y0 + y1) / 2, r = Math.min(t1 - t0, y1 - y0) / 2, O = sbPt(G, 0, 0), H = sbPt(G, 0, 1), fan = (R: number, q: number, c: number) => { const at = (i: number) => { const f = i * Math.PI / 3, [x, z] = sbPt(G, m + Math.cos(f) * R, q); return [x, y + Math.sin(f) * R, z] as const; }; const t = (i: number, j: number, k: number) => K.s.tri(...at(i), ...at(j), ...at(k), c, [H[0] - O[0], 0, H[1] - O[1]], true); t(1, 2, 4); t(1, 4, 5); fylFine(K, () => { t(5, 0, 1); t(2, 3, 4); }); };
    K.s.aux.set(K.cell++ + FYL_TEXEL[0], FYL_TEXEL[1], FYL_TEXEL[2]); fan(r, 0.045, 0xffffff); K.s.aux.set(0, 0, -1); fylFine(K, () => fan(r * 1.38, 0.022, K.line)); return;
  }
  if (k === "s" || k === "a" || k === "b") { sbPic(G, t0, t1, 0.035, y0, y1, k === "a" ? SB_ARCHED : SB_SASH, 0xffffff, K.cell++); if (k !== "b") fylFine(K, () => { if (k === "s") sbQ(G, t0 - 0.12, t1 + 0.12, 0.018, y0 - 0.14, y1 + 0.12, K.line); else sbQ(G, t0 - 0.12, t1 + 0.12, 0.06, y0 - 0.14, y0, K.line); }); return; }
  const f = K.white, l = Math.max(1, Math.round((t1 - t0) / 4)); if (k !== "p") fylFine(K, () => sbQ(G, t0 - 0.1, t1 + 0.1, 0.018, y0 - (k === "d" ? 0 : 0.1), y1 + 0.1, f)); for (let i = 0; i < l; i++) sbPic(G, t0 + (t1 - t0) * i / l, t0 + (t1 - t0) * (i + 1) / l, 0.035, y0, y1, FYL_GLASS, 0xffffff, K.cell++);
  if (k !== "p") fylFine(K, () => { for (let i = 1; i < n; i++) { const t = t0 + (t1 - t0) * i / n; sbQ(G, t - 0.04, t + 0.04, 0.05, y0, y1, f); } });
}
// `n` windows evenly over p0..p1 of a front at n0, each `k` of its share wide and at most `max` m.
function fylWins(K: FylKit, p0: number, p1: number, n0: number, n: number, y0: number, y1: number, kind: FylPane = "s", k = 0.42, max = 1.05) { const G = fylSide(K, 0, n0), q = (p1 - p0) / n; for (let i = 0; i < n; i++) { const m = p0 + q * (i + 0.5), h = Math.min(q * k, max) / 2; fylWin(K, G, m - h, m + h, y0, y1, kind); } }
// The windows of storey f (0 is the floor over the foundation).
const fylRow = (K: FylKit, p0: number, p1: number, n0: number, n: number, f: number, kind: FylPane = "s", k?: number, max?: number) => fylWins(K, p0, p1, n0, n, K.P + f * FYL_H + (kind === "g" ? 0.6 : 0.72), K.P + f * FYL_H + 2.32, kind, k, max);
// A glazed door in the front, from a room to the deck.
const fylGarden = (K: FylKit, n: number, t: number, w = 1.1) => fylWin(K, fylSide(K, 0, n), t - w / 2, t + w / 2, K.P + 0.04, K.P + 2.2, "d", w > 1.5 ? 3 : 2);
// A door at the end of a path.
function fylDoor(K: FylKit, side: number, pos: number, t: number, y: number) {
  const F = fylSide(K, side, pos); fylFine(K, () => { sbQ(F, t - 0.7, t + 0.7, 0.05, y, y + 2.34, K.white); sbPic(F, t - 0.52, t + 0.52, 0.066, y, y + 2.14, sbWoodDoor(Math.floor(K.M(9) * 4)), K.hue); });
}
// The windows of the two ends and the back, `rows` storeys of them, and the house's own door. The ends' walls are `e0` and `e1` in (below 0: none), from n0 to the back.
function fylRest(K: FylKit, e0: number, e1: number, n0: number, rows = K.fl, kind: FylPane = "s", back = true) {
  const L = K.n1 - n0;
  for (let i = 0; i < rows; i++) {
    const a = K.P + i * FYL_H + 0.8, b = a + 1.45, h = kind === "s" ? 0.5 : 0.95, ends = () => { if (e0 >= 0) { const t = n0 + L * (0.3 + 0.12 * K.M(20 + i)); fylWin(K, fylSide(K, 1, e0), t - h, t + h, a, b, kind, 1); } if (e1 >= 0) { const t = n0 + L * (0.7 - 0.14 * K.M(24 + i)); fylWin(K, fylSide(K, 2, e1), t - h, t + h, a, b, kind, 1); } }; if (i) fylFine(K, ends); else ends();
    if (back) fylFine(K, () => { const at = [K.up - 2.2, K.up + 2.2].filter((m) => m - 0.7 > Math.max(e0, 0.3) && m + 0.7 < K.w - Math.max(e1, 0.3)); for (const m of at.length || !i ? at : [K.up]) fylWin(K, fylSide(K, 3, K.d - K.n1), m - 0.5, m + 0.5, a, b, "b"); });
  }
  fylDoor(K, 3, K.d - K.n1, K.up, K.P);
}

// A window in the back wall from p0 to p1 in storey f.
const fylBack = (K: FylKit, p0: number, p1: number, f: number, k: FylPane = "g", pos = K.d - K.n1) => fylFine(K, () => fylWin(K, fylSide(K, 3, pos), p0, p1, K.P + f * FYL_H + 0.8, K.P + f * FYL_H + 2.2, k));

// ---- roofs --------------------------------------------------------------------------------------------
// A sloping slab over four points in order round it, which its underside lies on, `th` thick. `far` and `near` name the edges that show, each by the point it starts from. `low` keeps the underside from afar too.
interface FylRoofOpts { c?: number; th?: number; edge?: number; slate?: boolean; under?: number; alt?: number; thin?: boolean; low?: boolean }
function fylSlab(K: FylKit, q: readonly FylP[], c: number, o: FylRoofOpts = {}, far = "0", near = "123") {
  const th = o.th ?? 0.18, up = q.map((v): FylP => [v[0], v[1], v[2] + th]), mp = (q[0][0] + q[2][0]) / 2, mn = (q[0][1] + q[2][1]) / 2, e = (l: string) => { for (const k of l) { const i = Number(k), j = (i + 1) % 4; fylQuad(K, q[i], q[j], up[j], up[i], [(q[i][0] + q[j][0]) / 2 - mp, (q[i][1] + q[j][1]) / 2 - mn, 0], o.edge ?? K.white); } };
  if (o.slate) fylSlates(K, up[0], up[1], up[2], up[3], [0, 0, 1], c); else fylQuad(K, up[0], up[1], up[2], up[3], [0, 0, 1], c); e(far); const base = () => fylQuad(K, q[0], q[1], q[2], q[3], [0, 0, -1], o.under ?? shade(c, 0.55)); if (o.low) base(); fylFine(K, () => { if (!o.low) base(); e(near); });
}
// A roof of slabs under a line, drawn out from a0 to a1: along n where the line runs over p (its gable to the front), or along p where the line runs over n. A gable's front edge or the eave in front is seen from afar.
function fylRoof(K: FylKit, along: "n" | "p", a0: number, a1: number, line: FylLine, o: FylRoofOpts = {}) {
  const c = o.c ?? K.roof, last = line.length - 2, O = { ...o, slate: o.slate ?? o.c === undefined }, at = (i: number, a: number): FylP => along === "n" ? [line[i][0], a, line[i][1]] : [a, line[i][0], line[i][1]];
  for (let i = 0; i <= last; i++) {
    const dy = line[i + 1][1] - line[i][1], C = shade(o.alt !== undefined && i % 2 ? o.alt : c, Math.abs(dy) < 0.02 ? 1.03 : dy > 0 ? 1.08 : 0.93), first = i === 0, end = i === last;
    if (along === "p") { const e = first && !o.thin ? "0" : ""; fylSlab(K, [at(i, a0), at(i, a1), at(i + 1, a1), at(i + 1, a0)], C, O, e, "13" + (first && o.thin ? "0" : "") + (end ? "2" : "")); }
    // (On a gabled roof the courses run in along n, from the eave up.)
    else { const q = dy >= 0 ? [at(i, a1), at(i, a0), at(i + 1, a0), at(i + 1, a1)] : [at(i + 1, a0), at(i + 1, a1), at(i, a1), at(i, a0)], [f, r, eave, top] = dy >= 0 ? "1302" : "3102"; fylSlab(K, q, C, O, o.thin ? "" : f, r + (o.thin ? f : "") + ((dy >= 0 ? first : end) ? eave : "") + ((dy >= 0 ? end : first) ? top : "")); }
  }
}
// A pitched line from a to b with its ridge at m and `e` of eaves past either end.
const fylPitch = (a: number, b: number, y: number, rise: number, e = 0.3, m = (a + b) / 2, e1 = e): FylLine => [[a - e, y - e * rise / (m - a)], [m, y + rise], [b + e1, y - e1 * rise / (b - m)]];
// One sweep from y at a to y + rise at b, `sag` m over the straight at its middle (below 0: under it).
const fylSweep = (a: number, b: number, y: number, rise: number, sag: number, n = 4): FylLine => Array.from({ length: n + 1 }, (_, i) => { const u = i / n; return [a + (b - a) * u, y + rise * u + sag * 4 * u * (1 - u)] as const; });
// The wall under a line on a side, from y0 up. Without a colour it is glass, of one room.
function fylEnd(K: FylKit, side: number, pos: number, y0: number, line: FylLine, c: number | null) {
  const G = fylSide(K, side, pos), O = sbPt(G, 0, 0), H = sbPt(G, 0, 1), t = (a: FylQ, b: FylQ, e: FylQ) => { const [A, B, E] = [a, b, e].map(([p, y]) => { const [x, z] = sbPt(G, p, 0); return [x, y, z] as const; }); K.s.tri(...A, ...B, ...E, c ?? 0xffffff, [H[0] - O[0], 0, H[1] - O[1]], c === null); };
  if (c === null) K.s.aux.set(K.cell++ + FYL_TEXEL[0], FYL_TEXEL[1], FYL_TEXEL[2]);
  for (let i = 0; i + 1 < line.length; i++) { const [a, y] = line[i], [b, z] = line[i + 1]; if (b - a < 0.01) continue; if (z - y0 > 0.02) t([a, y0], [b, y0], [b, z]); if (y - y0 > 0.02) { if (z - y0 > 0.02) t([a, y0], [b, z], [a, y]); else t([a, y0], [b, y0], [a, y]); } }
  K.s.aux.set(0, 0, -1);
}
// How high a line is at x, and the line cut to a..b and let down by `e`.
const fylOn = (line: FylLine, x: number) => { for (let i = 0; i + 1 < line.length; i++) if (x <= line[i + 1][0] + 1e-6) { const [p, u] = line[i], [q, v] = line[i + 1]; return u + (v - u) * (x - p) / (q - p); } return line[line.length - 1][1]; };
const fylCut = (line: FylLine, a: number, b: number, e = 0): FylLine => [[a, fylOn(line, a) - e], ...line.filter(([x]) => x > a + 0.02 && x < b - 0.02).map(([x, y]) => [x, y - e] as const), [b, fylOn(line, b) - e]];
// A hipped roof over r with eaves `e` out at y. Its ridge is `ridge` m long along p, or it is cut short at the share `cut` of its rise. It returns the place of its flat top and the height there.
function fylHip(K: FylKit, r: FylR, y: number, rise: number, e = 0.3, ridge = 0, cut = 1, c = K.roof): [FylR, number] {
  const [a, b, f, g] = [r[0] - e, r[1] + e, r[2] - e, r[3] + Math.min(e, 0.32)], m = (a + b) / 2, q = (f + g) / 2, k = 1 - cut, h = ridge / 2, t: FylR = [m - h + (a - m + h) * k, m + h + (b - m - h) * k, q + (f - q) * k, q + (g - q) * k], u = y + 0.18, v = u + rise * cut;
  fylSlim(K, [a, b, f, g], y, u, K.white, "f", "blru"); const A = (p: number, n: number): FylP => [p, n, u], B = (p: number, n: number): FylP => [p, n, v], face = (P: FylP, Q: FylP, R: FylP, S: FylP, n: FylP, C: number) => { if (Math.hypot(R[0] - S[0], R[1] - S[1]) < 0.03) fylTri(K, P, Q, R, n, C); else fylQuad(K, P, Q, R, S, n, C); };
  face(A(a, f), A(b, f), B(t[1], t[2]), B(t[0], t[2]), [0, -1, 1], shade(c, 1.08)); face(A(a, g), A(b, g), B(t[1], t[3]), B(t[0], t[3]), [0, 1, 1], shade(c, 0.93)); face(A(a, f), A(a, g), B(t[0], t[3]), B(t[0], t[2]), [-1, 0, 1], c); face(A(b, f), A(b, g), B(t[1], t[3]), B(t[1], t[2]), [1, 0, 1], shade(c, 0.98)); return [t, v];
}
// A chimney with a tarred cap and pots.
function fylStack(K: FylKit, p: number, n: number, y0: number, y1: number, c = K.white, w = 0.8) { const r: FylR = [p - w / 2, p + w / 2, n - 0.4, n + 0.4]; fylBox(K, r, y0, y1, c, "flr"); fylFine(K, () => { fylBox(K, r, y0, y1, c, "b"); fylBox(K, [r[0] - 0.08, r[1] + 0.08, n - 0.48, n + 0.48], y1, y1 + 0.2, FYL_TAR, "flrbt"); for (const k of w > 1 ? [-0.3, 0.3] : [0]) fylPole(K, p + k, n, y1 + 0.2, y1 + 0.62, 0.17, 0xb8603c, 3); }); }

// ---- curves -------------------------------------------------------------------------------------------
const fylArc = (p: number, n: number, rp: number, rn: number, f0: number, f1: number, m: number): FylPath => Array.from({ length: m + 1 }, (_, i) => { const f = (f0 + (f1 - f0) * i / m) * Math.PI / 180; return [p - Math.cos(f) * rp, n - Math.sin(f) * rn] as const; });   // (0 is its least p, 90 its front, 180 its greatest p and 270 its back)
const fylSwell = (p0: number, p1: number, n: number, out: number, m = 4): FylPath => Array.from({ length: m + 1 }, (_, i) => { const u = i / m * 2 - 1; return [p0 + (p1 - p0) * i / m, n - out * (1 - u * u)] as const; });
// A box's plan with its front corners rounded by r0 and r1 (0: square), from its back at the one end to its back at the other.
const fylHull = ([p0, p1, n0, n1]: FylR, r0: number, r1: number, m = 2): FylPath => [[p0, n1], ...(r0 ? fylArc(p0 + r0, n0 + r0, r0, r0, 0, 90, m) : [[p0, n0] as const]), ...(r1 ? fylArc(p1 - r1, n0 + r1, r1, r1, 90, 180, m) : [[p1, n0] as const]), [p1, n1]];
// The path moved out by e, away from `mid`.
function fylGrow(P: FylPath, mid: FylQ, e: number): FylPath {
  const loop = Math.hypot(P[0][0] - P[P.length - 1][0], P[0][1] - P[P.length - 1][1]) < 0.01, l = P.length, N = (a: FylQ, b: FylQ) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = (b[1] - a[1]) / L, y = -(b[0] - a[0]) / L, k = x * (a[0] - mid[0]) + y * (a[1] - mid[1]) < 0 ? -1 : 1; return [x * k, y * k]; };
  return P.map((q, i) => { const u = i ? N(P[i - 1], q) : loop ? N(P[l - 2], q) : N(q, P[1]), v = i < l - 1 ? N(q, P[i + 1]) : loop ? N(q, P[1]) : u, m = [u[0] + v[0], u[1] + v[1]], k = 2 / Math.max(0.8, m[0] * m[0] + m[1] * m[1]); return [q[0] + m[0] * k * e, q[1] + m[1] * k * e] as const; });
}
// A wall along a path, round `mid`. `win` puts its windows on each stretch.
function fylCurve(K: FylKit, P: FylPath, mid: FylQ, y0: number, y1: number, c: number, win?: (G: SbFace, i: number) => void, k: FylSkin = "plain") {
  for (let i = 0; i + 1 < P.length; i++) { const G = fylFace(K, P[i], P[i + 1], mid); if (G.L < 0.03) continue; fylSkinQ(G, 0, G.L, 0, y0, y1, shade(c, 0.93 + 0.07 * Math.max(0, -G.on)), k); if (win) if (G.on > -0.8) fylFine(K, () => win(G, i)); else win(G, i); }
}
// A stripe round the same wall, only near by.
const fylBand = (K: FylKit, P: FylPath, mid: FylQ, y0: number, y1: number, c = K.line) => fylFine(K, () => { for (let i = 0; i + 1 < P.length; i++) { const G = fylFace(K, P[i], P[i + 1], mid); if (G.L > 0.03) sbQ(G, 0, G.L, 0.014, y0, y1, c); } });
// A lid over a path: rings at a share k of it and at a share of h over y0, drawn in to `mid`. (`thin`: its band shows only near by.) `e` moves its eaves out, with a band `th` tall in the colour `edge`.
const FYL_FLAT: FylLine = [[1, 0], [0, 1]], FYL_DOME: FylLine = [[1, 0], [0.74, 0.62], [0, 1]];
function fylLid(K: FylKit, P: FylPath, mid: FylQ, y0: number, rings: FylLine, h: number, c: number, o: { e?: number; th?: number; edge?: number; alt?: number; under?: number; thin?: boolean } = {}) {
  const Q = fylGrow(P, mid, o.e ?? 0.18), th = o.th ?? 0.18, at = (i: number, r: number): FylP => [mid[0] + (Q[i][0] - mid[0]) * rings[r][0], mid[1] + (Q[i][1] - mid[1]) * rings[r][0], y0 + th + rings[r][1] * h];
  for (let i = 0; i + 1 < Q.length; i++) {
    const G = fylFace(K, Q[i], Q[i + 1], mid); if (G.L < 0.03) continue; const edge = () => sbQ(G, 0, G.L, 0, y0, y0 + th, o.edge ?? K.white); if (o.thin || G.on > (h < 0.1 ? -0.1 : -0.35)) fylFine(K, edge); else edge(); const u: FylP = [Q[i][0] + Q[i + 1][0] - 2 * mid[0], Q[i][1] + Q[i + 1][1] - 2 * mid[1], 0], col = i % 2 ? o.alt ?? shade(c, h > 0.1 ? 0.95 : 1) : shade(c, h > 0.1 ? 1.03 : 1);
    for (let r = 1; r < rings.length; r++) { const dy = (rings[r][1] - rings[r - 1][1]) * h, H: FylP = [u[0] * dy, u[1] * dy, 4]; if (rings[r][0] > 0.01) fylQuad(K, at(i, r - 1), at(i + 1, r - 1), at(i + 1, r), at(i, r), H, col); else fylTri(K, at(i, r - 1), at(i + 1, r - 1), at(i, r), H, col); }
    if (G.on < 0.3) fylFine(K, () => fylTri(K, [Q[i][0], Q[i][1], y0], [Q[i + 1][0], Q[i + 1][1], y0], [mid[0], mid[1], y0], [0, 0, -1], o.under ?? shade(c, 0.6)));
  }
}
// A rail along a path, its foot at y: "iron" with balusters, "wire" with thin wires between posts as on a ship, "solid" a parapet, or "glass". Its top bar stays from afar.
function fylRail(K: FylKit, P: FylPath, y: number, kind: FylRail, mid: FylQ, c = kind === "solid" ? K.wall : K.iron, h = 0.98) {
  if (kind === "none") return; const z = y + h, I = fylGrow(P, mid, -0.12);
  for (let i = 0; i + 1 < P.length; i++) {
    const G = fylFace(K, P[i], P[i + 1], mid), L = G.L; if (L < 0.15) continue; const back = (o: number, u: number) => sbWall(G, 0, o, L, o, 0, -1, u, z, shade(c, 0.9));
    if (kind === "solid") { sbQ(G, 0, L, 0, y, z, c); fylFine(K, () => { back(-0.12, y); sbQ(G, 0, L, 0.016, z - 0.16, z, K.line); fylQuad(K, [...P[i], z], [...P[i + 1], z], [...I[i + 1], z], [...I[i], z], [0, 0, 1], shade(c, 1.05)); }); continue; }
    if (kind === "glass") { sbQ(G, 0, L, 0, y + 0.06, z - 0.07, 0x9fc8d0); fylFine(K, () => { sbQ(G, 0, L, 0, z - 0.07, z, c); back(-0.03, y + 0.06); }); continue; }
    const bar = () => sbQ(G, 0, L, 0, z - 0.1, z, c); if (G.on < -0.3) bar(); fylFine(K, () => { if (G.on >= -0.3) bar(); const q = kind === "wire" ? 0.45 : 0.12; sbQ(G, 0, L, 0, y + q, y + q + 0.05, c); const n = Math.max(1, Math.round(L / (kind === "wire" ? 3 : 1.8))); for (let j = i ? 1 : 0; j <= n; j++) if (L > 1.3 || i % 2) { const t = Math.min(L - 0.06, L * j / n); sbQ(G, t, t + 0.06, -0.01, y, z - 0.1, c); } });
  }
}
// A deck over p0..p1 from the wall at n1 out over the slope, on raking struts, with a rail.
function fylDeck(K: FylKit, n1: number, rail: FylRail, o: { p0?: number; p1?: number; y?: number; out?: number; c?: number; ends?: string; rc?: number; h?: number } = {}) {
  const p0 = o.p0 ?? 0.08, p1 = o.p1 ?? K.w - 0.08, y = o.y ?? K.P, out = o.out ?? K.out, f = 0.06 - out, c = o.c ?? K.white; fylSlim(K, [p0, p1, f, n1], y - 0.2, y + 0.02, c, "ft", "lru", 0xc9b58c);
  if (out > 0.3 && o.y === undefined) fylFine(K, () => { const n = Math.max(2, Math.round((p1 - p0) / 3)); for (let i = 0; i < n; i++) { const p = p0 + 0.12 + (p1 - p0 - 0.24) * i / (n - 1); if (!K.walk || Math.abs(p - K.dn) > 1) fylBar(K, [p, 0.12, y - 0.95], [p, f + 0.12, y - 0.24], 0.18, c); } });
  const e = o.ends ?? "lr", g = f + 0.05; fylRail(K, [...(e.includes("l") ? [[p0 + 0.05, n1] as const] : []), [p0 + 0.05, g], [p1 - 0.05, g], ...(e.includes("r") ? [[p1 - 0.05, n1] as const] : [])], y + 0.02, rail, [(p0 + p1) / 2, n1], o.rc, o.h);
}
// A mast without a flag: a pole, a yard, two stays and a lamp at its head.
function fylMast(K: FylKit, p: number, n: number, y0: number, h: number, lamp = FYL_WARM, stay = 1.3) { fylPole(K, p, n, y0, y0 + h, 0.08, K.white, 3); fylFine(K, () => { fylBar(K, [p - h * 0.2, n, y0 + h * 0.68], [p + h * 0.2, n, y0 + h * 0.68], 0.09, K.white); if (stay) for (const k of [-1, 1]) fylBar(K, [p + k * stay, n, y0 + 0.02], [p, n, y0 + h * 0.92], 0.04, FYL_TAR); }); fylLamp(K, p, n, y0 + h, lamp, 0.12); }
// A ship's funnel, raked back, with a band and a black top.
function fylFunnel(K: FylKit, p: number, n: number, y0: number, h: number, r: number, c = FYL_RED, band = K.white) {
  const at = (y: number) => p + (y - y0) * 0.14, ring = (y: number, g = 0): FylPath => fylArc(at(y), n, r + g, r * 0.72 + g, 18, 378, 5), loop = (u: number, v: number, col: number, g = 0) => { const A = ring(u, g), B = ring(v, g), q = at(u); for (let i = 0; i < 5; i++) fylQuad(K, [...A[i], u], [...A[i + 1], u], [...B[i + 1], v], [...B[i], v], [A[i][0] + A[i + 1][0] - 2 * q, A[i][1] + A[i + 1][1] - 2 * n, 0], shade(col, i % 2 ? 0.94 : 1.02)); };
  loop(y0, y0 + h, c); fylFine(K, () => { loop(y0 + h * 0.78, y0 + h, FYL_TAR, 0.03); if (band) loop(y0 + h * 0.42, y0 + h * 0.6, band, 0.025); const T = ring(y0 + h); for (let i = 1; i < 4; i++) fylTri(K, [...T[0], y0 + h], [...T[i], y0 + h], [...T[i + 1], y0 + h], [0, 0, 1], 0x1c2228); });
}
// Its foundation from the ground to the floor, whitewashed or tarred: "arch" has a row of arched boat stores with lamps in some, "port" a row of portholes, "boat" the leaves of boathouse doors, "pile" fender piles and "lean" battered piers.
type FylFoot = "arch" | "port" | "boat" | "pile" | "lean";
function fylBase(K: FylKit, kind: FylFoot) {
  const { P, w, d, dn } = K, y = P - 0.02, a = 0.06, b = w - 0.06, front = kind === "lean" ? 0.5 : 0.18, c = K.base, tar = c === FYL_TAR, ink = tar ? K.white : FYL_TAR, runs = K.walk ? [[a, dn - 0.95], [dn + 0.95, b]] : [[a, b]], G = fylSide(K, 0, front);
  fylBox(K, [a, b, front, d - 0.06], 0, y, c, "flrbt", 0xb9b2a0, "stone"); fylFine(K, () => { sbQ(G, a, b, 0.014, y - 0.42, y - 0.2, ink); for (const e of [1, 2]) sbQ(fylSide(K, e, a), front, d - 0.06, 0.014, y - 0.42, y - 0.2, ink); });
  for (const [t0, t1] of runs) {
    const l = t1 - t0, m = Math.max(1, Math.round(l / (kind === "port" ? 2.2 : kind === "pile" ? 3.4 : 2.7))), q = l / m, top = y - 0.55; if (l < 1 || top < 0.7) continue;
    for (let i = 0; i < m; i++) {
      const p = t0 + q * (i + 0.5);
      if (kind === "arch") {
        const h = Math.min(q * 0.36, 1), r = Math.min(h, top * 0.45), s = top - 0.2 - r, lit = hash2(i, K.seed, t0 > 1 ? 7 : 6, 43) < 0.5, u = Math.min(0.3, top * 0.2), arch = (e: number, v: number, C: number, tag?: number) => { const at = (x: number, z: number): FylP => [p + (h + e) * x, v, s + (r + e) * z]; fylQuad(K, [p - h - e, v, u], [p + h + e, v, u], at(1, 0), at(-1, 0), [0, -1, 0], C, tag); fylFine(K, () => { fylQuad(K, at(-1, 0), at(1, 0), at(0.62, 0.78), at(-0.62, 0.78), [0, -1, 0], C, tag); fylTri(K, at(-0.62, 0.78), at(0.62, 0.78), at(0, 1), [0, -1, 0], C, tag); }); };
        fylFine(K, () => arch(0.17, front - 0.02, ink)); if (lit) arch(0, front - 0.045, 0xa87c44, FYL_GLOW); else arch(0, front - 0.045, 0x26303a);
      } else if (kind === "port") { const r = 0.34, z = Math.max(0.55, top * 0.62); if (top > 1) fylFine(K, () => fylWin(K, G, p - r, p + r, z - r, z + r, "o")); }
      else if (kind === "boat") { const h = Math.min(1.15, q * 0.43), z = Math.min(2.5, top - 0.1); if (z < 0.9) continue; sbQ(G, p - h, p + h, 0.03, 0.02, z, K.hue); fylFine(K, () => { sbQ(G, p - 0.04, p + 0.04, 0.05, 0.02, z, K.white); sbQ(G, p - h - 0.12, p + h + 0.12, 0.05, z, z + 0.2, ink); for (const k of [-1, 1]) sbQ(G, p + k * h * 0.5 - h * 0.3, p + k * h * 0.5 + h * 0.3, 0.05, z * 0.55, z * 0.8, K.white); }); }
      else if (kind === "pile") fylFine(K, () => { for (const k of [-0.32, 0.2]) fylBox(K, [p + q * k - 0.13, p + q * k + 0.13, 0.02, front], 0, y - 0.45, tar ? 0x7a6248 : FYL_TAR, "flr"); });
      else { const e = 0.35, z = y - 0.45; fylQuad(K, [p - e, 0.03, 0], [p + e, 0.03, 0], [p + e, 0.42, z], [p - e, 0.42, z], [0, -1, 0.1], shade(c, 1.08)); fylFine(K, () => { for (const k of [-1, 1]) fylQuad(K, [p + k * e, 0.03, 0], [p + k * e, front, 0], [p + k * e, front, z], [p + k * e, 0.42, z], [k, 0, 0], shade(c, 0.86)); }); }
    }
  }
  if (K.walk) fylDoor(K, 0, front, dn, 0);
}
// A low passage from the back of a round house to the house's own door.
function fylPorch(K: FylKit, n: number, c = K.wall) { const r: FylR = [K.up - 1.1, K.up + 1.1, n, K.n1]; fylBox(K, r, K.P, K.P + 2.5, c, "lrb"); fylPlate(K, [r[0], r[1], n + 0.2, K.n1], K.P + 2.5, 0.16, K.white, K.roof, 0.2); fylDoor(K, 3, K.d - K.n1, K.up, K.P); }

// ---- the kinds -----------------------------------------------------------------------------------------
// 0: a pilot's cottage, whitewashed and low under a steep slate roof, with the rooms of its top storey in the roof.
function fylCottage(K: FylKit) {
  const { w, P, fl, v, a, b, m, n1, wall, roof } = K, D = 1.3, E = P + (fl - 1) * FYL_H + 0.05, q = E - P; fylBase(K, (["arch", "boat", "lean", "pile", "port", "boat"] as const)[v]);
  const rows = (p: number, z: number, n: number, k: number, from = 0) => { for (let f = from; f < fl - 1; f++) fylRow(K, p, z, n, k, f); }, foot = (r: FylR, t: number) => fylFine(K, () => { for (const [p, q] of [[r[0], t - 0.75], [t + 0.75, r[1]]]) sbQ(fylSide(K, 0, r[2]), p, q, 0.02, P, P + 0.5, K.line); for (const e of [1, 2]) sbQ(fylSide(K, e, e > 1 ? w - r[1] : r[0]), r[2], r[3], 0.02, P, P + 0.5, K.line); });
  if (v === 0) {   // its ridge along the slope between two chimneys, with one gable in the middle of its eaves
    const r = 2.9, L = fylPitch(D, n1, E, r), g = 1.5, z = n1 - D; fylBox(K, [a, b, D, n1], P, E, wall); foot([a, b, D, n1], m); fylRoof(K, "p", a - 0.05, b + 0.05, L); for (const e of [1, 2]) fylEnd(K, e, a, E, [[D, E], [(D + n1) / 2, E + r], [n1, E]], wall);
    fylEnd(K, 0, D - 0.04, E - 0.4, [[m - g, E + 0.1], [m, E + 2.1], [m + g, E + 0.1]], wall); fylRoof(K, "n", D - 0.25, D + z * 0.39, fylPitch(m - g, m + g, E + 0.1, 2.1, 0.18), { c: roof, th: 0.14 }); fylWin(K, fylSide(K, 0, D - 0.04), m - 0.42, m + 0.42, E + 0.25, E + 1.1, "o");
    rows(a, m - 0.9, D, 1); rows(m + 0.9, b, D, 1); fylGarden(K, D, m); if (fl > 2) rows(m - 1, m + 1, D, 1, 1); for (const e of [a + 0.45, b - 0.45]) fylStack(K, e, (D + n1) / 2, E + r - 0.7, E + r + 0.95); fylDeck(K, D, "iron"); fylRest(K, a, a, D, fl - 1);
  } else if (v === 1) {   // a broad gable to the harbour with a great round window, and a boarded store leaning on it
    const x = a + 6.1, c = (a + x) / 2, r = 3.5, y = E + 0.2; fylBox(K, [a, x, D, n1], P, y, wall); foot([a, x, D, n1], a + 1.5); fylRoof(K, "n", D - 0.35, n1 + 0.25, fylPitch(a, x, y, r, 0.2)); for (const [e, n] of [[0, D], [3, K.d - n1]]) fylEnd(K, e, n, y, [[a, y], [c, y + r], [x, y]], wall);
    fylWin(K, fylSide(K, 0, D), c - 0.95, c + 0.95, y + 0.1, y + 2, "o"); rows(a, x, D, 2, 1); fylGarden(K, D, a + 1.5); fylWin(K, fylSide(K, 0, D), c, x - 0.7, P + 0.75, P + 2.2, "g");
    const n = D + 1.2, h = P + Math.min(q, 4.6), l = P + 2.3; fylEnd(K, 0, n, P, [[x, h], [b, l]], K.hue); fylEnd(K, 3, K.d - n1, P, [[x, h], [b, l]], shade(K.hue, 0.95)); fylBox(K, [x, b, n, n1], P, l, K.hue, "r"); fylRoof(K, "n", n - 0.3, n1 + 0.25, [[x, h], [b + 0.25, l - 0.25 * (h - l) / (b - x)]]); fylWins(K, x, b, n, 1, P + 0.6, P + 2.1, "s", 0.5);
    fylStack(K, x - 0.9, 5.6, y + 1.4, y + r + 0.8); fylDeck(K, n, "iron"); fylRest(K, a, w - b, n, Math.min(1, fl - 1)); if (fl > 2) fylWin(K, fylSide(K, 1, a), 4, 5, P + 3.6, P + 5.05);
  } else if (v === 2) {   // a wing with its gable to the harbour at one end, and a long roof that comes down over a porch on round posts beside it
    const x = b - 4.1, c = (x + b) / 2, r = 2.5, n = D + 1.5, R = (n1 - n) / 2 + n, y = E - 0.1; fylBox(K, [a, x, n, n1], P, y, wall, "fbl"); const L: FylLine = [[D - 0.1, y - (n - D + 0.1) * 0.62], [R, y + (R - n) * 0.62 + 0.5], [n1 + 0.28, y - 0.12]]; fylRoof(K, "p", a - 0.12, x + 1.6, L); fylEnd(K, 1, a, y, fylCut(L, n, n1), wall);
    fylBox(K, [x, b, D - 0.25, n1], P, E, K.pale ? wall : K.white); fylRoof(K, "n", D - 0.6, n1 + 0.3, fylPitch(x, b, E, r, 0.16)); for (const [e, z] of [[0, D - 0.25], [3, K.d - n1]]) fylEnd(K, e, z, E, [[x, E], [c, E + r], [b, E]], K.pale ? wall : K.white);
    for (let f = 0; f < fl - 1; f++) fylWins(K, x, b, D - 0.25, 1, P + f * FYL_H + 0.6, P + f * FYL_H + 2.25, "g", 0.62, 3); fylWins(K, x, b, D - 0.25, 1, E + 0.2, E + 1.3, "a", 0.26); fylGarden(K, n, (a + x) / 2 + 0.8); fylRow(K, a, (a + x) / 2 + 0.2, n, 1, 0);
    for (const p of [a + 0.15, (a + x) / 2, x - 0.25]) fylPole(K, p, D + 0.02, P, L[0][1] + 0.1, 0.09, K.iron); fylStack(K, a + 1.1, R, y + 1.7, y + 3.9); fylDeck(K, n, "iron"); fylRest(K, a, w - b, n, fl - 1); fylCeil(K, a, x, D + 0.1, n - 0.05, L[0][1] + 0.05);
  } else if (v === 3) {   // two equal gables side by side, one whitewashed and one slate-hung
    const y = E + 0.15, r = 2.7; for (const [p0, p1, c, k] of [[a, m, wall, 0], [m, b, K.slate === wall ? K.white : K.slate, 1]] as const) { const c0 = (p0 + p1) / 2, n = D + k * 0.5; fylBox(K, [p0, p1, n, n1], P, y, c, k ? "fbr" : "fbl", c, k && K.slate !== wall ? "slate" : "plain"); if (k) fylBox(K, [p0, p1, n - 0.5, n], P, y, wall, ""); for (const [e, z] of [[0, n], [3, K.d - n1]]) fylEnd(K, e, z, y, [[p0, y], [c0, y + r], [p1, y]], c); fylRoof(K, "n", n - 0.35, n1 + 0.28, fylPitch(p0, p1, y, r, k ? 0 : 0.16, c0, k ? 0.16 : 0)); fylWins(K, p0, p1, n, 1, y + 0.05, y + 1.35, k ? "o" : "a", 0.3); rows(p0, p1, n, 2, k); if (k) fylGarden(K, n, c0, 2.1); }
    fylFine(K, () => fylBox(K, [m - 0.01, m, D, D + 0.5], P, y, wall, "r")); fylStack(K, m, 5.8, y + 0.2, y + r + 0.7, K.white, 1.1); fylDeck(K, D + 0.5, "iron"); fylRest(K, a, a, D + 0.5, fl - 1);
  } else if (v === 4) {   // a hipped roof cut short under a glazed lantern, from which the pilot watched for sails
    fylBox(K, [a, b, D, n1], P, E, wall); foot([a, b, D, n1], m); const [t, y] = fylHip(K, [a, b, D, n1], E, 3.4, 0.3, w - 8.4, 0.62), g = 1.25, n = (t[2] + t[3]) / 2, r: FylR = [m - g, m + g, n - g, n + g]; fylQuad(K, [t[0], t[2], y], [t[1], t[2], y], [t[1], t[3], y], [t[0], t[3], y], [0, 0, 1], shade(roof, 1.1));
    fylBox(K, r, y, y + 1.75, K.white, "flrb"); fylHip(K, r, y + 1.75, 1.1, 0.3, 0, 1, K.line); fylWin(K, fylSide(K, 0, r[2]), m - 1.05, m + 1.05, y + 0.5, y + 1.55, "g", 3); for (const e of [1, 2]) fylWin(K, fylSide(K, e, m - g), n - 1.05, n + 1.05, y + 0.5, y + 1.55, "g", 1); fylFine(K, () => fylWin(K, fylSide(K, 3, K.d - r[3]), m - 1.05, m + 1.05, y + 0.5, y + 1.55, "g", 2));
    rows(a, m - 0.8, D, 2); rows(m + 0.8, b, D, 2); fylGarden(K, D, m); if (fl > 2) rows(m - 1, m + 1, D, 1, 1); fylDeck(K, D, "iron"); fylLamp(K, a + 0.4, D - 0.2, P + 2.3, FYL_PORT); fylLamp(K, b - 0.4, D - 0.2, P + 2.3, FYL_STAR); fylRest(K, a, a, D, fl - 1);
  } else {   // one end round under a cone of slates, and a signal mast on its terrace
    const r = 2.6, R = (n1 - D) / 2, c: FylQ = [a + R, D + R], A = fylArc(...c, R, R, -90, 90, 6), y = E; fylBox(K, [c[0], b, D, n1], P, y, wall, "fbr"); fylCurve(K, A, c, P, y, wall, (G, i) => { if (i > 1) for (let f = 0; f < fl - 1; f++) fylWin(K, G, G.L / 2 - 0.45, G.L / 2 + 0.45, P + f * FYL_H + 0.75, P + f * FYL_H + 2.25); }); fylBand(K, A, c, P, P + 0.5); fylRoof(K, "p", c[0] - 0.08, b + 0.1, fylPitch(D, n1, y, r, 0.2, D + R), {}); fylEnd(K, 2, w - b, y, [[D, y], [D + R, y + r], [n1, y]], wall);
    fylLid(K, A, c, y - 0.08, [[1, 0], [0, 1]], r + 0.1, roof, { e: 0.2, th: 0.18 }); rows(c[0] + 1.6, b, D, 2); fylGarden(K, D, c[0] + 0.85); if (fl > 2) rows(c[0], c[0] + 1.7, D, 1, 1); fylStack(K, b - 0.5, D + R, y + r - 0.8, y + r + 0.9); fylMast(K, a + 0.7, 0.55, P, 5.6, FYL_WARM, 0); fylDeck(K, D, "wire"); fylRest(K, -1, w - b, D, fl - 1);
  }
}
// 1: a house hung with slates, whose storeys each stand out over the one below.
function fylJetty(K: FylKit) {
  const { w, P, fl, v, a, b, m, n1, slate, T } = K, H = FYL_H, D = 1.6, low = K.pale ? K.wall : K.white, J = 0.38, at = (f: number) => D - Math.min(f, 2) * J; fylBase(K, (["pile", "arch", "port", "boat", "lean", "arch"] as const)[v]);
  // Storey f over p0..p1 from n0, on brackets, with bands of pale slates.
  const hung = (p0: number, p1: number, n0: number, y0: number, y1: number, parts = "fblr", c = slate, out = J) => { fylBox(K, [p0, p1, n0, n1], y0, y1, c, parts, c, "slate"); fylFine(K, () => { fylBox(K, [p0, p1, n0, n0 + out], y0, y0 + 0.01, K.white, "u"); fylBox(K, [p0 - 0.03, p1 + 0.03, n0 - 0.05, n0 + 0.02], y0 - 0.02, y0 + 0.2, K.white, "ftlr"); const n = Math.max(2, Math.round((p1 - p0) / 2.4)); for (let i = 0; i <= n; i++) { const p = p0 + 0.12 + (p1 - p0 - 0.24) * i / n; for (const k of [-1, 1]) fylTri(K, [p, n0 + 0.04, y0], [p, n0 + out, y0], [p, n0 + out, y0 - 0.55], [k, 0, 0], K.white); } }); };
  if (v === 0) {   // two storeys that step out under a gable as broad as the house
    fylBox(K, [a, b, D, n1], P, P + H, low); for (let f = 1; f < fl; f++) hung(a, b, at(f), P + f * H, P + (f + 1) * H); const n = at(fl - 1), r = w * 0.32; fylRoof(K, "n", n - 0.35, n1 + 0.28, fylPitch(a, b, T, r, 0.25)); for (const [e, z] of [[0, n - 0.02], [3, K.d - n1]]) fylEnd(K, e, z, T, [[a, T], [m, T + r], [b, T]], slate);
    fylWins(K, m - 1.7, m + 1.7, n - 0.02, 2, T + 0.3, T + 1.6, "s"); fylFine(K, () => { for (const k of [2.2]) sbQ(fylSide(K, 0, n), m - (r - k) * 1.35, m + (r - k) * 1.35, 0.035, T + k * 1.1 - 0.62, T + k * 1.1 - 0.42, K.white); }); for (let f = 1; f < fl; f++) fylRow(K, a, b, at(f), 4, f); fylRow(K, a, m - 0.9, D, 1, 0, "g", 0.7, 2.4); fylRow(K, m + 0.9, b, D, 1, 0, "g", 0.7, 2.4); fylGarden(K, D, m); fylStack(K, b - 1.6, 5.4, T + 0.6, T + r + 0.4); fylDeck(K, D, "iron"); fylRest(K, a, a, D, fl);
  } else if (v === 1) {   // a ridge along the slope, and two slate-hung bays with gables of their own that hang from the wall
    fylBox(K, [a, b, D, n1], P, T, low); const r = 2.4, g = 1.35; fylRoof(K, "p", a - 0.1, b + 0.1, fylPitch(D, n1, T, r)); for (const e of [1, 2]) fylEnd(K, e, a, T, [[D, T], [(D + n1) / 2, T + r], [n1, T]], low);
    for (const p of [a + w * 0.21, b - w * 0.21]) { const n = D - 0.75; fylBox(K, [p - g, p + g, n, D], P + H - 0.1, T + 0.15, slate, "flr", slate, "slate"); fylFine(K, () => { fylBox(K, [p - g, p + g, n, D], P + H - 0.1, P + H, K.white, "u"); for (const k of [-g + 0.1, g - 0.1]) fylBar(K, [p + k, D - 0.04, P + H - 1], [p + k, n + 0.1, P + H - 0.12], 0.12, K.white); }); fylRoof(K, "n", n - 0.2, D + 2.1, fylPitch(p - g, p + g, T + 0.15, 1.7, 0.16), { th: 0.14 }); fylEnd(K, 0, n, T + 0.15, [[p - g, T + 0.15], [p, T + 1.85], [p + g, T + 0.15]], slate); for (let f = 1; f < fl; f++) fylRow(K, p - g, p + g, n, 1, f, "g", 0.72, 2); fylRow(K, p - g, p + g, D, 1, 0, "s", 0.4); }
    for (let f = 1; f < fl; f++) fylRow(K, m - 0.7, m + 0.7, D, 1, f, "s", 0.6); fylGarden(K, D, m); fylStack(K, m, (D + n1) / 2, T + r - 0.6, T + r + 1, K.white, 1.1); fylDeck(K, D, "iron"); fylRest(K, a, a, D, fl);
  } else if (v === 2) {   // a slate-hung head with cut corners on a narrow stone foot, under a steep hip
    const g = 1.1, x = a + 0.75, z = b - 0.75, n = D - J, y = P + H, Q: FylPath = [[a, n1], [a, n + g], [a + g, n], [b - g, n], [b, n + g], [b, n1]], c: FylQ = [m, 5]; fylBox(K, [x, z, D + 0.35, n1], P, y, low); fylCurve(K, Q, c, y, T, slate, (G, i) => { for (let f = 1; f < fl; f++) if (i === 1 || i === 3) fylWin(K, G, G.L / 2 - 0.42, G.L / 2 + 0.42, P + f * H + 0.7, P + f * H + 2.14); }, "slate"); fylBox(K, [a, b, n1 - 0.01, n1], y, T, slate, "b", slate, "slate"); fylBand(K, Q, c, y, y + 0.22, K.white); fylBand(K, Q, c, T - 0.5, T - 0.25, K.white);
    fylFine(K, () => { fylBox(K, [a + 0.3, b - 0.3, n + 0.5, n1], y - 0.005, y, slate, "u"); for (const p of [x + 0.1, m - 1.3, m + 1.3, z - 0.1]) fylBar(K, [p, D + 0.33, y - 1], [p, n + 0.12, y - 0.06], 0.16, K.white); }); fylLid(K, Q, [m, (n + n1) / 2], T, [[1, 0], [0.2, 1]], 3.1, K.roof, { e: 0.28 }); const q = (n + n1) / 2; fylBox(K, [a, b, n1, n1 + 0.2], T, T + 0.18, K.white, "b"); fylQuad(K, [a - 0.2, n1 + 0.2, T + 0.18], [b + 0.2, n1 + 0.2, T + 0.18], [m + 1, q + 0.9, T + 3.28], [m - 1, q + 0.9, T + 3.28], [0, 1, 1], shade(K.roof, 0.93)); fylStack(K, m, q, T + 2.6, T + 4.2, K.white, 1.5);
    for (let f = 1; f < fl; f++) fylRow(K, a + g, b - g, n, 3, f); fylRow(K, x, m - 0.8, D + 0.35, 1, 0); fylRow(K, m + 0.8, z, D + 0.35, 1, 0); fylGarden(K, D + 0.35, m, 1.3); fylDeck(K, D + 0.35, "wire"); fylRest(K, -1, -1, D, fl); for (const [e, k] of [[1, 0.4], [2, 0.6]]) for (let f = 1; f < fl; f++) fylWin(K, fylSide(K, e, a), n1 * k + 1, n1 * k + 2, P + f * H + 0.7, P + f * H + 2.1);
  } else if (v === 3) {   // a tall gabled half that steps out, and a low half in whitewash under a flat deck
    const x = a + w * 0.52, c = (a + x) / 2, r = 2.8, n = at(fl - 1), y = P + (fl - 1) * H + 0.1; fylBox(K, [a, x, D, n1], P, P + H, low); for (let f = 1; f < fl; f++) hung(a, x, at(f), P + f * H, P + (f + 1) * H); fylRoof(K, "n", n - 0.35, n1 + 0.28, fylPitch(a, x, T, r, 0.22)); for (const [e, z] of [[0, n - 0.02], [3, K.d - n1]]) fylEnd(K, e, z, T, [[a, T], [c, T + r], [x, T]], slate); fylWins(K, a, x, n - 0.02, 1, T + 0.25, T + 1.5, "a", 0.2);
    for (let f = 1; f < fl; f++) fylRow(K, a, x, at(f), 1, f, "g", 0.6, 3); fylRow(K, a, x, D, 2, 0); fylBox(K, [x, b, D + 0.7, n1], P, y, low, "fbr"); fylPlate(K, [x + 0.24, b, D + 0.7, n1], y, 0.2, K.white, 0xc9b58c, 0.22); fylRail(K, [[x + 0.1, D + 0.6], [b + 0.08, D + 0.6], [b + 0.08, n1]], y + 0.22, "iron", [x, n1]); for (let f = 0; f < fl - 1; f++) fylRow(K, x + (f ? 0 : 1.5), b, D + 0.7, f ? 2 : 1, f); fylGarden(K, D + 0.7, x + 0.95); fylStack(K, x - 0.6, 5.7, T + 0.4, T + r + 0.7); fylDeck(K, D + 0.7, "iron"); fylRest(K, a, w - b, D + 0.7, fl - 1);
  } else if (v === 4) {   // three slate-hung fronts in a saw's teeth, each turned a little to the sea, under one low roof
    const y = P + H, n = D - 0.75, N = 3, L = (b - a) / N; fylBox(K, [a, b, D, n1], P, T, low, "fblr"); for (const e of [1, 2]) fylFine(K, () => sbQ(fylSide(K, e, a), D, n1, 0.02, y, y + 0.25, slate));
    for (let i = 0; i < N; i++) { const p = a + L * i, A: FylQ = [p + 0.02, D - 0.02], B: FylQ = [p + L * 0.74, n], C: FylQ = [p + L - 0.02, D - 0.02]; fylCurve(K, [A, B, C], [p + L / 2, D + 1], y - 0.1, T, slate, (G, j) => { for (let f = 1; f < fl; f++) if (!j) fylWin(K, G, G.L * 0.24, G.L * 0.86, P + f * H + 0.6, P + f * H + 2.3, "g"); }, "slate"); fylFine(K, () => fylTri(K, [...A, y - 0.1], [...B, y - 0.1], [...C, y - 0.1], [0, 0, -1], K.white)); if (i !== 1) fylRow(K, p, p + L, D, 1, 0); }
    fylGarden(K, D, m, 1.7); fylHip(K, [a, b, n + 0.2, n1], T, 1.9, 0.28, w - 5.5); fylStack(K, a + 2, 5, T + 0.8, T + 2.9, K.white, 1.2); fylDeck(K, D, "iron"); fylRest(K, a, a, D, fl);
  } else {   // a slate roof that sweeps down behind to one storey, over a front of slates with a round-headed oriel
    const n = D - J, y = P + H, r = 2.5, R = n + 2.3, L: FylLine = [[n - 0.3, T - 0.3], [R, T + r - 0.6], [n1 + 0.28, y + 0.35]]; fylBox(K, [a, b, D, n1], P, y, low); fylBox(K, [a, b, n, n + 0.1], y, T, slate, "f", slate, "slate"); for (const e of [1, 2]) fylEnd(K, e, a, y, fylCut(L, n, n1), shade(slate, 0.94)); fylRoof(K, "p", a - 0.12, b + 0.12, L); fylFine(K, () => { fylBox(K, [a, b, n - 0.04, D], y - 0.02, y + 0.2, K.white, "fu"); for (const p of [a + 0.15, m - 1.7, m + 1.7, b - 0.15]) fylBar(K, [p, D - 0.05, y - 0.7], [p, n + 0.06, y - 0.05], 0.14, K.white); });
    const A = fylSwell(m - 1.45, m + 1.45, n, 0.72, 3), c: FylQ = [m, n + 0.4]; fylCurve(K, A, c, y - 0.2, T + 0.1, K.white, (G) => { for (let f = 1; f < fl; f++) fylWin(K, G, 0.12, G.L - 0.12, P + f * H + 0.55, P + f * H + 2.35, "g", 1); }); fylLid(K, A, [m, n + 0.6], T + 0.1, FYL_DOME, 1.3, K.line, { e: 0.14 }); fylFine(K, () => { for (let i = 0; i < 3; i++) fylTri(K, [...A[i], y - 0.2], [...A[i + 1], y - 0.2], [m, D, y - 0.9], [0, -1, -1], K.white); });
    for (let f = 1; f < fl; f++) { fylRow(K, a, m - 1.6, n, 1, f); fylRow(K, m + 1.6, b, n, 1, f); } fylRow(K, a, m - 0.8, D, 2, 0); fylRow(K, m + 0.8, b, D, 2, 0); fylGarden(K, D, m); fylStack(K, a + 0.5, R, T + r - 1.2, T + r + 0.9); fylStack(K, b - 0.5, R, T + r - 1.2, T + r + 0.9); fylDeck(K, D, "iron"); fylRest(K, a, a, D, 1);
  }
}
// 2: a stucco villa with swelling bows.
function fylVilla(K: FylKit) {
  const { w, P, fl, v, a, b, m, n1, wall, T } = K, H = FYL_H, D = 1.75; fylBase(K, (["arch", "port", "boat", "arch", "arch", "lean"] as const)[v]);
  // A bow of `rows` storeys with a tall window in each stretch, and bands between its storeys.
  const bow = (A: FylPath, c: FylQ, y0: number, rows: number, y1: number, col = wall, kind: FylPane = "b") => { fylCurve(K, A, c, y0, y1, col, (G) => { const h = Math.min(0.52, G.L / 2 - 0.12); for (let f = 0; f < rows; f++) fylWin(K, G, G.L / 2 - h, G.L / 2 + h, y0 + f * H + 0.5, y0 + f * H + 2.35, kind, 1); }); if (rows > 1) fylBand(K, A, c, y0 + H - 0.12, y0 + H + 0.1); };
  const body = (r: FylR, y: number, parts = "fblr") => fylBox(K, r, P, y, wall, parts), cap = (r: FylR, y: number) => fylPlate(K, r, y, 0.24, K.white, shade(K.roof, 1.05), 0.34);
  if (v === 0) {   // one great bow in the middle, taller than the roof, under a shallow dome
    const A = fylSwell(m - 2.5, m + 2.5, D, 1.45, 4), c: FylQ = [m, D + 0.8]; body([a, b, D, n1], T); cap([a, b, D, n1], T); bow(A, c, P, fl, T + 0.85); fylBox(K, [m - 2.5, m + 2.5, D, D + 2.2], T, T + 0.85, wall, "lrb"); fylLid(K, [...A, [m + 2.5, D + 2.2], [m - 2.5, D + 2.2], A[0]], c, T + 0.85, FYL_DOME, 1.2, K.pale ? K.line : K.roof, { e: 0.2, th: 0.24 }); for (let f = 0; f < fl; f++) for (const [p, q] of [[a, m - 2.5], [m + 2.5, b]]) fylRow(K, p, q, D, 1, f); fylStack(K, a + 0.7, 5.6, T + 0.3, T + 1.9, wall, 1.1); fylDeck(K, D, "iron", { ends: "lr" }); fylRest(K, a, a, D, fl);
  } else if (v === 1) {   // a bow at each end, and iron balconies between them
    const g = Math.min(1.55, w * 0.16); body([a, b, D, n1], T); for (const p of [a + g + 0.05, b - g - 0.05]) { const A = fylSwell(p - g, p + g, D, 1.05, 3), c: FylQ = [p, D + 0.6]; bow(A, c, P, fl, T); fylLid(K, A, [p, D], T, [[1, 0], [0, 1]], 0.05, K.roof, { e: 0.2, th: 0.34 }); }
    cap([a, b, D + 0.26, n1], T); for (let f = 0; f < fl; f++) fylWin(K, fylSide(K, 0, D), m - 0.75, m + 0.75, P + f * H + 0.1, P + f * H + 2.3, "d", 2); for (let f = 1; f < fl; f++) fylDeck(K, D, "iron", { p0: a + 2 * g + 0.15, p1: b - 2 * g - 0.15, y: P + f * H, out: 0.75 - D, ends: "" });
    fylHip(K, [m - 1.6, m + 1.6, 3.3, 6.5], T + 1.5, 1.2, 0.25, 0, 1); fylBox(K, [m - 1.6, m + 1.6, 3.3, 6.5], T + 0.34, T + 1.5, wall); fylWins(K, m - 1.6, m + 1.6, 3.3, 1, T + 0.55, T + 1.35, "g", 0.8, 2.6); fylDeck(K, D, "iron"); fylRest(K, a, a, D, fl);
  } else if (v === 2) {   // a round tower of a bow at one corner that stands a storey over the rest
    const R = 2.15, c: FylQ = [a + R, D + R - 0.9], A = fylArc(...c, R, R, -40, 220, 6), y = T + H - 0.5, x = a + 1; body([x, b, D + 0.5, n1], T, "fbl"); body([x, b, D + 0.5, n1], T, "r"); cap([x, b, D + 0.5, n1], T); fylCurve(K, A, c, P, y, wall, (G, i) => { if (i < 1 || i > 4) return; for (let f = 0; f <= fl; f++) if (f < fl || i % 2) { const u = P + f * H + 0.6; const go = () => fylWin(K, G, G.L / 2 - 0.46, G.L / 2 + 0.46, u, Math.min(y - 0.3, u + 1.7), "b"); go(); } }); fylCurve(K, fylArc(...c, R, R, 220, 320, 2), c, T, y, wall); fylBand(K, A, c, T - 0.1, T + 0.15); fylLid(K, fylArc(...c, R, R, 0, 360, 9), c, y, FYL_DOME, 1.35, K.pale ? K.line : K.roof, { e: 0.26, th: 0.26 });
    const p = a + 2 * R + 0.15; for (let f = 0; f < fl; f++) fylRow(K, p + (f ? 0 : 1.6), b, D + 0.5, f ? 2 : 1, f); fylGarden(K, D + 0.5, p + 0.8); fylRail(K, [[p - 0.1, D + 0.55], [b, D + 0.55], [b, n1 - 0.1], [x, n1 - 0.1]], T + 0.34, "wire", [m, 5]); fylDeck(K, D + 0.5, "iron"); fylRest(K, x, w - b, D + 0.5, fl);
  } else if (v === 3) {   // a hipped villa whose garden room swells out under a round balcony
    const A = fylSwell(m - 2.9, m + 2.9, D, 1.5, 5), c: FylQ = [m, D + 0.9], y = P + H; body([a, b, D, n1], T); fylHip(K, [a, b, D, n1], T, 2.2, 0.35, w - 6); fylCurve(K, A, c, P, y - 0.1, K.white, (G) => fylWin(K, G, 0.1, G.L - 0.1, P + 0.3, y - 0.45, "g", 1)); fylLid(K, A, [m, D], y - 0.1, FYL_FLAT, 0.01, 0xc9b58c, { e: 0.1, th: 0.2 }); fylRail(K, A, y + 0.1, "iron", c);
    for (let f = 1; f < fl; f++) { fylRow(K, a, m - 1.1, D, 1, f); fylRow(K, m + 1.1, b, D, 1, f); fylWins(K, m - 1.1, m + 1.1, D, 1, P + f * H + 0.35, P + f * H + 2.35, "a", 0.52, 1.2); } for (const [p, q] of [[a, m - 2.9], [m + 2.9, b]]) fylRow(K, p, q, D, 1, 0, "s", 0.5); for (const p of [a + 1.4, b - 1.4]) fylStack(K, p, 5.6, T + 0.6, T + 2.6, wall, 1.1); fylDeck(K, D, "iron"); fylRest(K, a, a, D, fl);
  } else if (v === 4) {   // a whole front in one long curve, with a balcony round it at every floor
    const A = fylSwell(a, b, D + 0.6, 1.5, 5), c: FylQ = [m, D + 3]; fylBox(K, [a, b, D + 0.6, n1], P, T, wall, "blr"); fylCurve(K, A, c, P, T, wall, (G, i) => { for (let f = 0; f < fl; f++) { if (i === 2) fylWin(K, G, G.L / 2 - 0.6, G.L / 2 + 0.6, P + f * H + 0.1, P + f * H + 2.3, "d", 2); else fylWin(K, G, G.L / 2 - 0.45, G.L / 2 + 0.45, P + f * H + 0.72, P + f * H + 2.3); } });
    for (let f = 1; f < 2; f++) { fylLid(K, A, [m, D + 2], P + f * H - 0.18, [[1, 0], [0.9, 0.01]], 0.02, 0xc9b58c, { e: 0.55, th: 0.18 }); fylRail(K, fylGrow(A, c, 0.5), P + f * H, "iron", c); } fylLid(K, [...A, [b, n1], [a, n1], A[0]], [m, 5], T, FYL_FLAT, 0.15, shade(K.roof, 1.05), { e: 0.26, th: 0.4 }); fylStack(K, a + 1.3, 6, T + 0.4, T + 1.9, wall, 1.1); fylDeck(K, D + 0.6, "iron"); fylRest(K, a, a, D + 0.6, fl);
  } else {   // two villas in one, a tall one with a bow and a low one with a glazed end, stepped on the plan
    const x = b - 4.6, c0 = (x + b) / 2, A = fylSwell(x + 0.45, b - 0.45, D, 1.2, 3), c: FylQ = [c0, D + 0.7], y = P + (fl - 1) * H + 0.1, n = D + 1.3; body([x, b, D, n1], T + 0.4); bow(A, c, P, fl, T + 0.1); fylLid(K, A, [c0, D], T + 0.1, [[1, 0], [0, 1]], 0.7, K.pale ? K.line : K.roof, { e: 0.16 }); fylHip(K, [x, b, D, n1], T + 0.4, 1.9, 0.3, 0); body([a, x, n, n1], y, "fbl"); fylPlate(K, [a, x - 0.24, n, n1], y, 0.22, K.white, 0xc9b58c); fylRail(K, [[a, n1], [a, n], [x - 0.02, n]], y + 0.26, "iron", [x, n1]);
    for (let f = 0; f < fl - 1; f++) fylRow(K, a, x - (f ? 0 : 1.6), n, f ? 2 : 1, f, f ? "s" : "g", f ? 0.42 : 0.75, 2.4); fylGarden(K, n, x - 0.85); fylStack(K, x + 0.6, 6.4, T + 0.9, T + 2.7, wall); fylDeck(K, n, "iron"); fylRest(K, a, w - b, n, fl - 1); if (fl > 1) for (let f = fl - 1; f < fl; f++) { fylWin(K, fylSide(K, 2, w - b), 4.4, 5.4, P + f * H + 0.8, P + f * H + 2.3); fylWin(K, fylSide(K, 1, x), 3.4, 4.4, P + f * H + 1.1, P + f * H + 2.4); }
  }
}
// 3: an iron house: verandahs on thin round columns under tented canopies in stripes.
function fylIron(K: FylKit) {
  const { w, P, fl, v, a, b, m, n1, wall, T } = K, H = FYL_H, D = 2.1, F0 = 0.28; fylBase(K, (["arch", "pile", "arch", "port", "boat", "lean"] as const)[v]);
  // A row of columns along n over p0..p1, and a tented canopy on it: a line that sags from the wall at y1 to its eaves at y0, in stripes. `n0` is the front's line.
  const cols = (p0: number, p1: number, k: number, y0: number, y1: number, n = F0) => { for (let i = 0; i <= k; i++) { const p = p0 + (p1 - p0) * i / k; fylPole(K, p, n, y0, y1, 0.1, K.iron, 3); fylFine(K, () => { for (const e of [-1, 1]) if (p + e * 0.6 > p0 - 0.1 && p + e * 0.6 < p1 + 0.1) fylTri(K, [p, n, y1], [p + e * 0.62, n, y1], [p, n, y1 - 0.62], [0, -1, 0], K.iron); }); } };
  const tent = (p0: number, p1: number, nw: number, y0: number, y1: number, n0 = F0 - 0.35, c = K.pale ? K.line : K.roof) => { const k = Math.max(3, Math.round((p1 - p0) / 1.5) | 1), sheet = (p: number, q: number, e: number, C: number) => { for (let j = 0; j < 2; j++) fylQuad(K, [p, L[j][0], L[j][1] + e], [q, L[j][0], L[j][1] + e], [q, L[j + 1][0], L[j + 1][1] + e], [p, L[j + 1][0], L[j + 1][1] + e], [0, -1, 2], C); }, L: FylLine = [[n0, y0], [n0 + (nw - n0) * 0.55, y0 + (y1 - y0) * 0.36], [nw, y1]]; sheet(p0, p1, 0, c); fylFine(K, () => { for (let i = 1; i < k; i += 2) sheet(p0 + (p1 - p0) * i / k, p0 + (p1 - p0) * (i + 1) / k, 0.03, K.white); fylBox(K, [p0, p1, n0 - 0.02, n0 + 0.05], y0 - 0.26, y0 + 0.02, K.white, "fb"); for (const [p, e] of [[p0, -1], [p1, 1]]) { fylTri(K, [p, L[0][0], L[0][1] - 0.01], [p, L[1][0], L[1][1] - 0.01], [p, nw, y0], [e, 0, 0], K.white); fylTri(K, [p, L[1][0], L[1][1] - 0.01], [p, L[2][0], L[2][1] - 0.01], [p, nw, y0], [e, 0, 0], K.white); } }); fylCeil(K, p0, p1, n0 + 0.1, nw, y0 - 0.02); };
  const tiers = (p0: number, p1: number, k: number, n: number, top: number, kind: FylPane = "d") => { for (let f = 0; f < top; f++) { const G = fylSide(K, 0, n), q = (p1 - p0) / k; for (let i = 0; i < k; i++) { const c = p0 + q * (i + 0.5); fylWin(K, G, c - 0.55, c + 0.55, P + f * H + 0.06, P + f * H + 2.2, kind, 2); } } };
  const gallery = (p0: number, p1: number, nw: number, y: number, ends = "lr") => fylDeck(K, nw, "wire", { p0, p1, y, out: -F0 + 0.14, ends });
  if (v === 0) {   // verandahs the whole width at every floor, under one striped canopy and a low hipped roof
    const y = P + 2 * H; fylBox(K, [a, b, D, n1], P, T + 0.5, wall); fylHip(K, [a, b, D, n1], T + 0.5, 2, 0.28, w - 6); tent(a - 0.1, b + 0.1, D, y - 0.35, y + 0.4); cols(a + 0.15, b - 0.15, 4, P, y - 0.35); gallery(a, b, D, P + H); tiers(a, b, 4, D, 2); if (fl > 2) fylRow(K, a, b, D, 4, 2); fylStack(K, a + 1.6, 5.5, T + 0.9, T + 2.8, wall, 1.1); fylDeck(K, D, "iron", { out: 0 }); fylRest(K, a, a, D, fl);
  } else if (v === 1) {   // a gable to the harbour that rises through a verandah round three of its sides
    const x = a + 1.5, z = b - 1.5, y = P + H, r = 2.9, E = T - 0.2; fylBox(K, [x, z, D, n1], P, E, wall); fylRoof(K, "n", D - 0.4, n1 + 0.28, fylPitch(x, z, E, r, 0.3)); for (const [e, n] of [[0, D], [3, K.d - n1]]) fylEnd(K, e, n, E, [[x, E], [m, E + r], [z, E]], wall); tent(a - 0.12, b + 0.12, D, y - 0.35, y + 0.45); cols(a + 0.05, b - 0.05, 4, P, y - 0.35);
    for (const [p, q, e] of [[a - 0.12, x, -1], [b + 0.12, z, 1]]) { fylQuad(K, [p, D, y - 0.33], [p, n1, y - 0.33], [q, n1, y + 0.45], [q, D, y + 0.45], [e, 0, 2], K.pale ? K.line : K.roof); fylFine(K, () => { fylQuad(K, [p, D, y - 0.35], [p, n1, y - 0.35], [q, n1, y + 0.43], [q, D, y + 0.43], [-e, 0, -2], K.white); }); for (const n of [4.2, n1 - 0.15]) fylPole(K, p - e * 0.17, n, P, y - 0.3, 0.09, K.iron); }
    tiers(x, z, 3, D, 1); for (let f = 1; f < fl; f++) fylRow(K, x, z, D, fl > 2 && f === 1 ? 3 : 2, f); fylWins(K, x, z, D, 1, E + 0.35, E + 1.75, "a", 0.18); fylStack(K, m + 1.4, 5.8, E + 1.4, E + r + 0.6, wall); fylDeck(K, D, "iron", { out: 0 }); fylRest(K, x, x, D, fl);
  } else if (v === 2) {   // a pavilion in the middle under a pediment, and a two-storey verandah either side of it
    const g = 1.75, n = 0.75, x = m - g, z = m + g, r = 1.5; fylBox(K, [a, b, D, n1], P, T, wall); fylBox(K, [x, z, n, D], P, T + 0.2, wall, "flr"); fylHip(K, [a, b, D, n1], T, 2.1, 0.28, w - 6); fylRoof(K, "n", n - 0.3, D + 1.4, fylPitch(x, z, T + 0.2, r, 0.22), { th: 0.16 }); fylEnd(K, 0, n, T + 0.2, [[x, T + 0.2], [m, T + 0.2 + r], [z, T + 0.2]], wall); fylWin(K, fylSide(K, 0, n), m - 0.35, m + 0.35, T + 0.3, T + 1, "o");
    for (const [p, q] of [[a, x], [z, b]]) { const y = P + 2 * H; tent(p, q, D, y - 0.5, y + 0.05); cols(p + 0.15, q - 0.15, 2, P, y - 0.5); gallery(p, q, D, P + H, p < m ? "l" : "r"); tiers(p, q, 1, D, 2); if (fl > 2) fylRow(K, p, q, D, 1, 2); } for (let f = 1; f < fl; f++) fylRow(K, x, z, n, 1, f, "g", 0.62, 2.4); fylGarden(K, n, m, 1.7); fylDeck(K, D, "wire", { out: 0 }); fylRest(K, a, a, D, fl);
  } else if (v === 3) {   // a flat-roofed house with a tower of iron balconies up the middle of its front, and a summer house on its roof
    const g = 1.75; fylBox(K, [a, b, D - 0.5, n1], P, T, wall); fylPlate(K, [a, b, D - 0.5, n1], T, 0.22, K.white, 0xb9b2a0, 0.36); for (let f = 1; f <= fl; f++) gallery(m - g, m + g, D - 0.5, P + f * H); cols(m - g + 0.15, m + g - 0.15, 1, P, T - 0.2); for (let f = 0; f < fl; f++) fylWin(K, fylSide(K, 0, D - 0.5), m - 0.95, m + 0.95, P + f * H + 0.06, P + f * H + 2.25, "d", 2); for (let f = 0; f < fl; f++) for (const [p, q] of [[a, m - g], [m + g, b]]) fylRow(K, p, q, D - 0.5, 1, f, f ? "b" : "s");
    const y = T + 0.36, r: FylR = [m - 1.9, m + 1.9, 3, 6.4]; fylBox(K, r, y, y + 2.1, K.white); fylWins(K, r[0], r[1], 3, 1, y + 0.25, y + 1.85, "g", 0.86, 3.4); tent(r[0] - 0.1, r[1] + 0.1, 3.2, y + 2, y + 2.75, 1.9); fylBox(K, [r[0], r[1], 3.2, 6.4], y + 2.1, y + 2.75, K.white, "lrbt", K.roof); fylRail(K, [[a, n1 - 0.1], [a, D - 0.5], [b, D - 0.5], [b, n1 - 0.1]], y, "wire", [m, 5]); fylDeck(K, D - 0.5, "iron", { out: 0 }); fylRest(K, a, a, D - 0.5, fl);
  } else if (v === 4) {   // two volumes, a tall one under a gable and a low one whose roof is a terrace with an iron pergola
    const x = b - 4.4, y = P + (fl - 1) * H, r = 2.3, c = (x + b) / 2; fylBox(K, [x, b, D - 0.7, n1], P, T, wall); fylRoof(K, "n", D - 1.05, n1 + 0.28, fylPitch(x, b, T, r, 0.22)); for (const [e, n] of [[0, D - 0.7], [3, K.d - n1]]) fylEnd(K, e, n, T, [[x, T], [c, T + r], [b, T]], wall); fylBox(K, [a, x, D, n1], P, y, wall, "fbl"); fylDeck(K, n1, "iron", { p0: a, p1: x - 0.02, y: y + 0.2, out: -F0 + 0.14, ends: "l" }); cols(a + 0.1, x - 0.2, 2, P, y); tiers(a, x, 2, D, fl - 1); if (fl > 2) gallery(a, x, D, P + H, "l");
    fylFine(K, () => { for (const p of [a + 0.15, x - 0.3]) for (const n of [F0 + 0.1, 4.6]) fylPole(K, p, n, y + 0.2, y + 2.6, 0.07, K.iron, 3); for (const n of [F0 + 0.1, 1.9, 3.3, 4.6]) fylBar(K, [a, n, y + 2.66], [x, n, y + 2.66], 0.12, K.iron); }); for (let f = 0; f < fl; f++) fylRow(K, x, b, D - 0.7, f ? 2 : 1, f, f ? "s" : "g", f ? 0.44 : 0.66, 2.8); fylWins(K, x, b, D - 0.7, 1, T + 0.2, T + 1.4, "a", 0.2); fylStack(K, x + 0.7, 5.6, T + 0.7, T + r + 0.7, wall); fylDeck(K, D, "iron", { out: 0 }); fylRest(K, a, w - b, D, fl - 1); fylWin(K, fylSide(K, 1, x), 4.6, 5.6, T - 2, T - 0.55); fylWin(K, fylSide(K, 2, w - b), 4.6, 5.6, T - 2, T - 0.55);
  } else {   // a round-ended verandah of columns on a half circle, with a tented roof like a bandstand's
    const c: FylQ = [m, D + 1.1], R = 3.1, A = fylArc(...c, R, R - 0.1, 10, 170, 5), y = P + H; fylBox(K, [a, b, D + 1.1, n1], P, T, wall); fylHip(K, [a, b, D + 1.1, n1], T, 2.3, 0.3, w - 5); fylLid(K, A, c, y - 0.3, [[1, 0], [0.55, 0.35], [0, 1]], 1.5, K.pale ? K.line : K.roof, { e: 0.3, th: 0.2, alt: K.white, under: FYL_WARM }); for (const [p, n] of A) fylPole(K, p, n, P, y - 0.3, 0.09, K.iron); tiers(m - 2.7, m + 2.7, 3, D + 1.1, 1); for (const [p, q] of [[a, m - 2.9], [m + 2.9, b]]) fylRow(K, p, q, D + 1.1, 1, 0, "s", 0.55); for (let f = 1; f < fl; f++) { fylRow(K, a, m - 1.2, D + 1.1, 1, f); fylRow(K, m + 1.2, b, D + 1.1, 1, f); if (f > 1) fylRow(K, m - 1.2, m + 1.2, D + 1.1, 1, f); }
    for (const p of [a + 1.2, b - 1.2]) fylStack(K, p, 6, T + 0.6, T + 2.6, wall); fylDeck(K, D + 1.1, "iron"); fylRest(K, a, a, D + 1.1, fl);
  }
}
// 4: a lookout house: a room of glass over the roofs, and under it a plain house in the town's paint.
function fylLookout(K: FylKit) {
  const { w, P, fl, v, a, b, m, n1, wall, T, line } = K, H = FYL_H, D = 1.3; fylBase(K, (["port", "lean", "arch", "pile", "boat", "arch"] as const)[v]);
  // A room of glass on all four sides over r, y0 to y1, on a sill.
  const glass = (r: FylR, y0: number, y1: number, c = K.white, back = true) => { fylBox(K, r, y0, y1, c); fylWin(K, fylSide(K, 0, r[2]), r[0] + 0.12, r[1] - 0.12, y0 + 0.65, y1 - 0.15, "g"); for (const [e, p] of [[1, r[0]], [2, w - r[1]]]) fylWin(K, fylSide(K, e, p), r[2] + 0.12, r[3] - 0.12, y0 + 0.65, y1 - 0.15, "g"); if (back) fylFine(K, () => fylWin(K, fylSide(K, 3, K.d - r[3]), r[0] + 0.12, r[1] - 0.12, y0 + 0.65, y1 - 0.15, "g")); };
  const body = (r: FylR, y: number, parts = "fblr", c = wall) => fylBox(K, r, P, y, c, parts);
  if (v === 0) {   // a square room of glass in the middle of a low hipped roof, with a walk round it
    body([a, b, D, n1], T); const [t, y] = fylHip(K, [a, b, D, n1], T, 3, 0.35, w - 7.2, 0.5), n = (t[2] + t[3]) / 2, g = 1.45, r: FylR = [m - g, m + g, n - g, n + g]; fylQuad(K, [t[0], t[2], y], [t[1], t[2], y], [t[1], t[3], y], [t[0], t[3], y], [0, 0, 1], 0xc9b58c); glass(r, y, y + 2.3); fylHip(K, r, y + 2.3, 1, 0.4, 0, 1, line);
    fylRail(K, [[t[0], t[3]], [t[0], t[2]], [t[1], t[2]], [t[1], t[3]]], y, "wire", [m, n]); for (let f = 0; f < fl; f++) { fylRow(K, a, m - 0.8, D, 2, f); fylRow(K, m + 0.8, b, D, 2, f); if (f) fylRow(K, m - 0.8, m + 0.8, D, 1, f); } fylGarden(K, D, m); fylLamp(K, m, n, y + 3.45); fylDeck(K, D, "wire"); fylRest(K, a, a, D, fl);
  } else if (v === 1) {   // an eight-sided lookout tower at one corner, and a gabled house behind it
    const R = 2, c: FylQ = [a + R, R + 0.45], A = fylArc(...c, R, R, 22.5, 382.5, 8), n = D + 1.2, y = T + 2.4, r = 2.2, x = a + 0.8; body([x, b, n, n1], T - 0.4); fylRoof(K, "p", x - 0.1, b + 0.12, fylPitch(n, n1, T - 0.4, r)); for (const e of [1, 2]) fylEnd(K, e, e > 1 ? w - b : x, T - 0.4, [[n, T - 0.4], [(n + n1) / 2, T - 0.4 + r], [n1, T - 0.4]], wall);
    const B: FylPath = A.slice(0, 5), up = fylGrow(A, c, 0.22); fylCurve(K, [[c[0] - R * 0.92, c[1] + R * 0.4], ...B, [c[0] + R * 0.92, c[1] + R * 0.4]], c, P, T, K.pale ? K.white : wall, (G, i) => { if (i > 0 && i < 4) for (let f = 0; f < fl; f++) fylWin(K, G, G.L / 2 - 0.36, G.L / 2 + 0.36, P + f * H + 0.8, P + f * H + 2.2); }); fylBand(K, A.slice(0, 5), c, T - 0.5, T - 0.2); fylFine(K, () => fylLid(K, A, c, T, FYL_FLAT, 0.02, 0xc9b58c, { e: 0.45, th: 0.2 }));
    fylCurve(K, fylGrow(A, c, -0.3), c, T, y, K.white, (G, i) => { const go = () => fylWin(K, G, 0.08, G.L - 0.08, T + 0.85, y - 0.15, "p"); if (i < 5) go(); else fylFine(K, go); }); fylRail(K, up.slice(0, 5), T + 0.2, "wire", c); fylLid(K, fylGrow(A, c, -0.3), c, y, [[1, 0], [0, 1]], 1.1, line, { e: 0.4 });
    for (let f = 0; f < fl; f++) fylRow(K, c[0] + R + (f ? 0 : 1.5), b, n, f ? 2 : 1, f); fylGarden(K, n, c[0] + R + 0.8); fylStack(K, b - 1.2, (n + n1) / 2, T + r - 1.1, T + r + 0.8); fylDeck(K, n, "wire"); fylRest(K, x, w - b, n, fl);
  } else if (v === 2) {   // a square tower at the back with an outside gallery, over a house in two steps
    const x = K.up - 1.9, z = K.up + 1.9, n = n1 - 3.7, y = T + 2.1; body([a, b, D + 0.6, n1], T - H + 0.1, "flr"); body([a, b, D + 0.6, n1], T - H + 0.1, "b"); fylPlate(K, [a, b, D + 0.6, n1 - 0.25], T - H + 0.1, 0.24, K.white, 0xc9b58c, 0.3, 0.2); fylRail(K, [[a, n1 - 0.2], [a, D + 0.55], [b, D + 0.55], [b, n1 - 0.2]], T - H + 0.4, "iron", [m, 5]); fylBox(K, [x, z, n, n1], T - H + 0.4, T, wall); fylPlate(K, [x, z, n, n1], T, 0.55, K.white, 0xc9b58c, 0.2, 0.2); glass([x + 0.35, z - 0.35, n + 0.35, n1 - 0.3], T + 0.2, y + 0.3); fylHip(K, [x + 0.35, z - 0.35, n + 0.35, n1 - 0.3], y + 0.3, 1.3, 0.45, 0, 1, line);
    fylRail(K, [[x - 0.48, n1 + 0.1], [x - 0.48, n - 0.48], [z + 0.48, n - 0.48], [z + 0.48, n1 + 0.1]], T + 0.2, "wire", [K.up, n + 1.8]); fylFine(K, () => { for (const p of [x + 0.1, z - 0.1]) fylBar(K, [p, n, T - 0.9], [p, n - 0.5, T - 0.05], 0.14, K.white); }); fylRow(K, x, z, n, 2, fl - 1, "s", 0.5); for (let f = 0; f < fl - 1; f++) { fylRow(K, a, m - 0.9, D + 0.6, 1, f, "g", 0.72, 2.8); fylRow(K, m + 0.9, b, D + 0.6, 1, f, "g", 0.72, 2.8); if (f) fylRow(K, m - 0.9, m + 0.9, D + 0.6, 1, f); } fylGarden(K, D + 0.6, m); fylDeck(K, D + 0.6, "wire"); fylRest(K, a, a, D + 0.6, fl - 1);
  } else if (v === 3) {   // a long glazed top storey laid across the house and out over the slope, like a ship's bridge
    const n = -0.35, y = T - 0.15, x = a - 0.05, z = b + 0.05, y0 = T - H + 0.1; body([a + 0.9, b - 0.9, D + 0.5, n1], y0); glass([x, z, n, 4.6], y0, y, line); fylFine(K, () => { fylBox(K, [x, z, n, 4.6], y0, y0 + 0.01, K.white, "u"); fylBox(K, [x - 0.02, z + 0.02, n - 0.02, 4.62], y0 + 0.24, y0 + 0.4, K.white, "flr"); }); fylPlate(K, [x, z, n, 4.6], y, 0.25, K.white, shade(K.roof, 1.05), 0.22); fylPlate(K, [a + 0.9, b - 0.9, 4.65, n1], y0, 0.2, K.white, 0xb9b2a0, 0.26); fylRail(K, [[a + 0.8, 4.7], [a + 0.8, n1], [b - 0.8, n1], [b - 0.8, 4.7]], y0 + 0.26, "wire", [m, 6]);
    for (const p of [a + 0.5, b - 0.5]) fylPole(K, p, 0.45, P, y0, 0.11, K.white); fylCeil(K, a + 0.8, b - 0.8, 0.1, D + 0.4, y0 - 0.02); for (let f = 0; f < fl - 1; f++) { fylRow(K, a + 0.9, m - 0.8, D + 0.5, 1, f, "g", 0.72, 2.6); fylRow(K, m + 0.8, b - 0.9, D + 0.5, 1, f, "g", 0.72, 2.6); if (f) fylRow(K, m - 0.8, m + 0.8, D + 0.5, 1, f); } fylGarden(K, D + 0.5, m); fylMast(K, m + 1.2, 2.6, y + 0.22, 3.2, FYL_PORT); for (const [p, c] of [[x + 0.2, FYL_PORT], [z - 0.2, FYL_STAR]]) fylLamp(K, p, n - 0.02, y + 0.25, c); fylDeck(K, D + 0.5, "wire", { out: 0 }); fylRest(K, a + 0.9, a + 0.9, D + 0.5, fl - 1);
  } else if (v === 4) {   // a tall narrow tower house with its lookout on top, and a low wing under a roof of one slope
    const x = b - 4.3, y = T + 1.1, c = (x + b) / 2; body([x, b, D, n1], y - 0.2, "fblr"); glass([x + 0.02, b - 0.02, D + 0.02, 5.6], y - 0.2, y + 2.1, K.white); fylPlate(K, [x, b, D, 5.6], y + 2.1, 0.5, K.white, line, 0.2, 0.3); fylPlate(K, [x, b, 5.7, n1], y - 0.2, 0.1, K.white, 0xb9b2a0, 0.2); const n = D + 1, h = P + (fl - 1) * H + 1.1, l = P + Math.max(1, fl - 1) * H - 0.5; fylEnd(K, 0, n, P, [[a, l], [x, h]], K.pale ? K.slate : K.white); fylEnd(K, 3, K.d - n1, P, [[a, l], [x, h]], K.pale ? K.slate : K.white); fylBox(K, [a, x, n, n1], P, l, K.pale ? K.slate : K.white, "l"); fylRoof(K, "n", n - 0.35, n1 + 0.25, [[a - 0.25, l - 0.25 * (h - l) / (x - a)], [x, h]]);
    for (let f = 0; f < fl; f++) fylRow(K, x, b, D, f % 2 ? 1 : 2, f, f % 2 ? "g" : "s", f % 2 ? 0.62 : 0.5, 2.6); fylBand(K, [[x, n1], [x, D], [b, D], [b, n1]], [c, 5], y - 0.6, y - 0.25); for (let f = 0; f < fl - 1; f++) fylRow(K, a, x - (f ? 0.5 : 1.7), n, f ? 1 : 1, f, "g", 0.62, 2.2); fylGarden(K, n, x - 0.9); fylMast(K, c, 3.4, y + 2.3, 2.6, FYL_WARM, 1); fylStack(K, a + 1.2, 6, l + 0.4, h + 0.9); fylDeck(K, n, "wire"); fylRest(K, a, w - b, n, fl - 1); fylWin(K, fylSide(K, 2, w - b), 4, 5, T - 2, T - 0.55);
  } else {   // a round house with a smaller drum of glass on it
    const R = Math.min(3.8, K.d / 2 - 0.35), c: FylQ = [m, R + 0.55], N = 8, turn = 90 - 180 / N, A = fylArc(...c, R, R, turn, turn + 360, N), y = T + 0.36, r = R * 0.56, B = fylArc(...c, r, r, turn, turn + 360, 8), face = (i: number) => (i + 1) % N < 3; fylCurve(K, A, c, P, T, wall, (G, i) => { for (let f = 0; f < fl; f++) { if (f === 0 && i === 0) continue; const go = () => fylWin(K, G, G.L / 2 - 0.5, G.L / 2 + 0.5, P + f * H + 0.75, P + f * H + 2.3, face(i) ? "s" : "b"); if (face(i)) go(); else if (i % 2) fylFine(K, go); } });
    fylLid(K, A, c, T, [[1, 0], [0.5, 0.02]], 0.05, 0xc9b58c, { e: 0.3, th: 0.34 }); fylRail(K, fylGrow(A, c, 0.15), y - 0.02, "wire", c); fylCurve(K, B, c, y - 0.02, y + 2.2, K.white, (G) => fylWin(K, G, 0.1, G.L - 0.1, y + 0.6, y + 2.05, "p")); fylLid(K, B, c, y + 2.2, [[1, 0], [0, 1]], 1.1, line, { e: 0.35 }); { const G = fylFace(K, A[0], A[1], c); fylWin(K, G, G.L / 2 - 0.6, G.L / 2 + 0.6, P + 0.04, P + 2.2, "d", 2); } fylMast(K, c[0], c[1], y + 3.35, 1.9, FYL_WARM, 0); fylPorch(K, c[1] + R * 0.8); fylDeck(K, 1.2, "wire", {});
  }
}
// 5: a house like a liner, white with round ends, portholes, decks with thin rails and a funnel.
function fylLiner(K: FylKit) {
  const { w, P, fl, v, a, b, m, n1, T } = K, H = FYL_H, D = 1.2, hull = K.wall, up = K.white, stripe = K.pale ? K.line : K.white, plank = 0xc9b58c, g0 = P + (fl - 1) * H, mid: FylQ = [m, 5]; fylBase(K, (["port", "port", "pile", "port", "lean", "port"] as const)[v]);
  // A deck's house: its wall along a path, with ribbon windows on the stretches `on` says, a stripe round it, and its lid, which is the deck over it.
  const tier = (Q: FylPath, c: FylQ, y0: number, y1: number, col: number, on: (i: number, L: number) => FylPane | "", o: { top?: number; e?: number; n1?: number; bare?: boolean } = {}) => { const z = o.n1 ?? n1; fylCurve(K, Q, c, y0, y1 + 0.22, col, (G, i) => { const k = on(i, G.L); if (k === "o") { const n = Math.max(1, Math.round(G.L / 1.85)); for (let j = 0; j < n; j++) { const t = G.L * (j + 0.5) / n; fylWin(K, G, t - 0.34, t + 0.34, y0 + 1.2, y0 + 1.88, "o"); } } else if (k) for (let y = y0; y + 2.25 < y1; y += H) fylWin(K, G, G.L > 2 ? 0.35 : 0.08, G.L - (G.L > 2 ? 0.35 : 0.08), y + 0.75, y + 2.2, G.L > 2 ? k : "p"); }); fylBox(K, [Q[0][0], Q[Q.length - 1][0], z - 0.01, z], y0, y1, col, "b"); if (y0 === P && !o.bare) fylBand(K, Q, c, y0 + 2.43, y0 + 2.54, stripe); fylLid(K, [...Q, Q[0]], c, y1, FYL_FLAT, 0.01, o.top ?? plank, { e: o.e ?? 0.2, th: 0.24, thin: true }); };
  const rail = (Q: FylPath, c: FylQ, y: number) => fylRail(K, fylGrow(Q, c, 0.08), y + 0.24, "wire", c, 0xf2f1ea), bridge = (r: FylR, y: number, c = up) => { fylSlim(K, r, y, y + 2.2, c, "flr", "b"); fylWin(K, fylSide(K, 0, r[2]), r[0] + 0.1, r[1] - 0.1, y + 0.95, y + 1.95, "g", 1); for (const [e, p] of [[1, r[0]], [2, w - r[1]]]) fylWin(K, fylSide(K, e, p), r[2] + 0.1, Math.min(r[3] - 0.1, r[2] + 2), y + 0.95, y + 1.95, "g", 1); fylPlate(K, r, y + 2.2, 0.28, up, stripe, 0.18); };
  const doors = (n: number, t: number) => fylGarden(K, n, t, 1.5);
  if (v === 0) {   // one round end, an upper deck set back along it, and a funnel
    const Q = fylHull([a, b, D, n1], 0, 2.6), c: FylQ = [m, 5], S = fylHull([a, b - 1.7, D + 1.5, n1], 0, 2); tier(Q, c, P, g0 - 0.24, hull, (i) => (i < 2 || i > 4 ? "" : "g"), { bare: true }); for (let f = 0; f < fl - 1; f++) fylRow(K, a, b - 2.8, D, 2, f, "g", 0.62, 2.4); rail(Q, c, g0 - 0.24); tier(S, [m - 1, 5.5], g0, T, up, (i) => (i > 0 && i < 5 ? (i === 1 ? "o" : "g") : ""), { top: K.roof }); fylBack(K, a + 1, m, fl - 1, "p"); fylFunnel(K, m - 1.6, 5.2, T + 0.2, 2.5, 0.95, K.hue, up); fylDeck(K, D, "wire"); fylRest(K, a, w - b, D + 2.6, fl - 1, "g");
  } else if (v === 1) {   // both ends round, and a bridge with wings across the middle
    const Q = fylHull([a, b, D, n1], 2.3, 2.3), S = fylHull([a + 1.3, b - 1.3, D + 1.3, n1], 1.7, 1.7, 2); tier(Q, mid, P, g0 - 0.24, hull, (i) => (i === 1 || i === 2 || i === 4 || i === 5 ? "g" : ""), { bare: true }); if (fl > 2) fylRow(K, a + 2.3, b - 2.3, D, 1, 1, "p", 0.8, 4); doors(D, m); rail(Q, mid, g0 - 0.24); tier(S, mid, g0, T - 0.24, up, (i) => (i > 0 && i < 6 ? "g" : ""));
    bridge([m - 1.7, m + 1.7, 2.2, 5], T); fylFine(K, () => fylBox(K, [a + 0.4, b - 0.4, 2.3, 3], T + 0.9, T + 1.0, up, "fb")); for (const [p, k] of [[a + 0.4, FYL_PORT], [b - 0.4, FYL_STAR]]) fylLamp(K, p, 2.6, T + 1.02, k); fylFunnel(K, m, 6.6, T, 3.1, 0.85, K.hue, 0); fylDeck(K, D, "solid", { rc: hull, h: 0.8 }); fylRest(K, a, a, D + 2, fl - 1, "p");
  } else if (v === 2) {   // decks that step back one over another like a ship's stern
    const N = 3, step = Math.min(1.9, (w - 5.4) / 2); for (let f = 0; f < N; f++) { const y = P + f * H, r = 2.2 - f * 0.15, Q = fylHull([a + (f ? 0.02 * f : 0), b - step * f, D + 0.75 * f, n1 - 0.02 * f], 0, r, 2), c: FylQ = [(a + b - step * f) / 2, 5.4], z = f === N - 1 ? y + 2.3 : y + H - 0.24; tier(Q, c, y, z, f === 0 ? hull : up, (i) => (i > 0 && i < 4 ? (i === 1 && f === 0 ? "" : f % 2 ? "o" : f ? "p" : "g") : ""), { top: f === N - 1 ? stripe : plank, n1: n1 - 0.02 * f, bare: true }); if (f < N - 1) rail(f ? Q.slice(1) : Q, c, z); if (f) fylBack(K, a + 1.4, a + 4.4, f, "p", K.d - n1 + 0.02 * f); }
    fylWins(K, a, m + 0.8, D, 2, P + 0.85, P + 2.2, "g", 0.66, 2.4); fylDeck(K, D, "solid", { rc: up, h: 0.8 }); fylRest(K, a, w - b, D + 2.2, 1, "g"); fylFine(K, () => { for (let f = 1; f < N; f++) fylWin(K, fylSide(K, 1, a + 0.02 * f), 4.6, 6.4, P + f * H + 0.8, P + f * H + 2.2, "g"); });
  } else if (v === 3) {   // a tall drum of a stair with a column of portholes, between a high slab and a low one
    const R = 1.6, x = m - 0.4, c: FylQ = [x, D + R - 0.55], A = fylArc(...c, R, R, 0, 180, 5), y = T + 1.5; for (const [p, q, n, t, col, s] of [[a, x, D + 0.7, T, hull, 0], [x, b, D + 0.7, T - H + 0.1, up, 1]] as const) { const Q = fylHull([p, q, n, n1], s ? 0 : 1.5, s ? 1.5 : 0, 2), k: FylQ = [(p + q) / 2, 5]; fylCurve(K, Q, k, P, t, col, (G, i) => { const n = Math.round((t - P) / H); if (i > 0 && i < 4) for (let f = 0; f < n; f++) { const l = i === (s ? 1 : 3), t0 = l && s ? R + 0.2 : 0.1, t1 = G.L - (l && !s ? R + 0.2 : 0.1); if (t1 - t0 > 0.4) fylWin(K, G, t0, t1, P + f * H + 0.8, P + f * H + 2.2, t1 - t0 > 1.5 ? "g" : "p"); } }); fylBox(K, [p, q, n1 - 0.01, n1], P, t, col, "b"); fylLid(K, [...Q, Q[0]], k, t, FYL_FLAT, 0.01, s ? plank : K.roof, { e: 0.18, th: 0.24, thin: true }); if (s) rail(Q, k, t); }
    fylCurve(K, A, c, P, y, up, (G, i) => { if (i === 2) for (let f = 0; f <= fl; f++) fylWin(K, G, G.L / 2 - 0.36, G.L / 2 + 0.36, P + f * H * 0.95 + 1.1, P + f * H * 0.95 + 1.82, "o"); }); fylCurve(K, fylArc(...c, R, R, 180, 360, 3), c, T - H, y, up); fylLid(K, fylArc(...c, R, R, 0, 360, 7), c, y, FYL_FLAT, 0.05, stripe, { e: 0.22, th: 0.22 }); fylMast(K, c[0], c[1], y + 0.25, 2.6, FYL_PORT, 0); fylGarden(K, D + 0.7, b - 2.3, 1.1); fylDeck(K, D + 0.7, "wire"); fylRest(K, a, w - b, D + 2.4, fl - 1, "p");
  } else if (v === 4) {   // a house whose end is a sharp bow, with a raking stem and a wheelhouse behind it
    const q = b - 0.1, y = T - H + 0.1, c: FylQ = [m, 5], Q: FylPath = [[a, n1], [a, D + 0.6], [b - 3.6, D + 0.6], [b - 1.5, D + 1.5], [q, 4.6], [b - 1.5, n1 - 0.9], [b - 3.2, n1]], S = fylHull([a, b - 3.7, D + 1.3, n1], 0, 1.5, 2); tier(Q, c, P, y, hull, (i) => (i === 1 ? "" : i > 1 && i < 4 ? "o" : ""), { top: plank, bare: true }); for (let f = 0; f < fl - 1; f++) { fylRow(K, a, b - 3.7, D + 0.6, 2, f, "g", 0.66, 2.4);  }
    fylRail(K, fylGrow(Q, c, 0.02), y + 0.24, "solid", c, hull, 0.75); tier(S, [m - 1.8, 5], y + 0.24, T, up, (i) => (i > 0 && i < 4 ? "g" : ""), { top: plank }); bridge([a + 1.2, b - 4.6, D + 2.4, 6.6], T + 0.24); fylFunnel(K, a + 1.5, 6.2, T + 0.2, 2.9, 0.75, K.hue, 0); fylMast(K, b - 1.7, 4.6, y + 0.25, 4.6, FYL_STAR, 0); fylDeck(K, D + 0.6, "wire"); fylRest(K, a, -1, D + 0.6, fl - 1, "g");
  } else {   // two hulls laid across each other, the upper one long and out over the slope, with two small funnels
    const y = T - H + 0.05, Q = fylHull([a + 1.3, b, D + 0.9, n1], 0, 2, 2), S = fylHull([a - 0.02, b - 2.1, -0.3, 6], 2, 2), c: FylQ = [m - 1.1, 3.2], k: FylQ = [m + 0.6, 5.2]; tier(Q, k, P, y - 0.24, up, (i) => (i > 1 && i < 4 ? "g" : ""), { bare: true }); for (let f = 0; f < fl - 1; f++) fylRow(K, a + 1.3, b - 2.2, D + 0.9, 2, f, "g", 0.6, 2.2);
    fylCurve(K, S, c, y, T, hull, (G, i) => { if (i > 0 && i < 6) { if (i === 3) { const n = Math.max(2, Math.round(G.L / 2.2)); for (let j = 0; j < n; j++) { const t = G.L * (j + 0.5) / n; fylWin(K, G, t - 0.38, t + 0.38, y + 1.1, y + 1.86, "o"); } } else fylWin(K, G, 0.06, G.L - 0.06, y + 0.8, y + 2.1, "p"); } }); fylBox(K, [a - 0.02, b - 2.1, 5.99, 6], y, T, hull, "b"); fylBand(K, S, c, y + 0.05, y + 0.35, stripe); fylLid(K, [...S, S[0]], c, T, FYL_FLAT, 0.01, plank, { e: 0.14, th: 0.24 }); fylFine(K, () => { for (let i = 1; i + 2 < S.length; i++) fylTri(K, [...S[i], y], [...S[i + 1], y], [c[0], 6, y], [0, 0, -1], shade(hull, 0.7)); }); rail(S, c, T); fylFine(K, () => fylWin(K, fylSide(K, 3, K.d - 6), m - 3.4, m - 0.4, y + 0.8, y + 2.1, "p"));
    for (const p of [a + 0.75, a + 3.4]) fylPole(K, p, 0.5, P, y, 0.12, up); for (const p of [m - 2.6, m - 0.4]) fylFunnel(K, p, 3.6, T + 0.2, 1.9, 0.55, K.hue, 0); fylDeck(K, D + 0.9, "solid", { out: 0, rc: up, h: 0.8 }); fylRest(K, a + 1.3, w - b, D + 2, fl - 1, "p");
  }
}
// 6: concrete boxes in steps, each one's roof the terrace of the one above.
function fylBoxes(K: FylKit) {
  const { w, P, fl, v, a, b, m, n1, wall, T } = K, H = FYL_H, D = 0.9, alt = K.pale ? 0xd2d0c6 : K.white, pop = K.hue, N = fl + 1; fylBase(K, (["lean", "pile", "lean", "boat", "port", "lean"] as const)[v]);
  // A box with a thick frame round its front, which is glass set back in it, and a flat roof. `rail` puts a terrace on it.
  const cube = (r: FylR, y0: number, h: number, c: number, o: { glass?: readonly [number, number]; rail?: FylRail; top?: number; ends?: string; frame?: boolean; under?: boolean; door?: boolean } = {}) => {
    const y1 = y0 + h, [g0, g1] = o.glass ?? [0, 1], L = r[1] - r[0], u = r[0] + Math.max(0.28, L * g0), z = r[1] - Math.max(0.28, L * (1 - g1)); fylBox(K, r, y0, y1, c, "fblrt", o.top ?? 0xb9b2a0); if (o.under) fylFine(K, () => fylBox(K, [r[0], r[1], r[2], Math.min(r[3], r[2] + 2.6)], y0 + 0.004, y0 + 0.01, c, "u"));
    if (g1 > g0) { const G = fylSide(K, 0, r[2]); fylWin(K, G, u, z, y0 + (o.door ? 0.06 : 0.4), y1 - 0.45, "g", Math.max(2, Math.round((z - u) / 1.5))); if (o.frame) fylFine(K, () => { fylBox(K, [r[0], r[1], r[2] - 0.3, r[2]], y1 - 0.22, y1, c, "ftulr"); for (const p of [r[0], r[1] - 0.2]) fylBox(K, [p, p + 0.2, r[2] - 0.3, r[2]], y0, y1 - 0.22, c, "flr"); }); }
    if (o.rail) { const e = o.ends ?? "lr", q = r[2] + 0.06; fylRail(K, [...(e.includes("l") ? [[r[0] + 0.05, r[3] - 0.1] as const] : []), [r[0] + 0.05, q], [r[1] - 0.05, q], ...(e.includes("r") ? [[r[1] - 0.05, r[3] - 0.1] as const] : [])], y1, o.rail, [(r[0] + r[1]) / 2, r[3]], o.rail === "solid" ? c : K.white, 0.9); }
  };
  const slab = (r: FylR, y: number, c = K.white) => fylPlate(K, r, y, 0.2, c, 0xb9b2a0, 0.24);
  if (v === 0) {   // boxes that climb to one end like stairs
    const s = (b - a - 3.4) / fl; for (let f = 0; f < N; f++) { const r: FylR = [a + s * f, b, D + 0.95 * f, n1 - 0.015 * f]; cube(r, P + f * H + (f ? 0.01 : 0), f === fl ? 2.6 : H, [wall, alt, pop, wall][f === fl ? 0 : f === 0 ? 0 : 1], { glass: f === fl ? [0.08, 0.92] : [0.05, 0.94], rail: f < fl ? "glass" : undefined, ends: "l", frame: f < 2, door: f === 0 }); if (f === fl) slab(r, P + f * H + 2.61); } fylFine(K, () => { for (let f = 0; f < N; f++) sbQ(fylSide(K, 0, D + 0.95 * f), b - 0.16, b, 0.02, P + f * H, P + f * H + 2.3, pop); }); fylRest(K, a, w - b, D + 2.4, 1, "g"); fylFine(K, () => { for (let f = 1; f < N; f++) fylWin(K, fylSide(K, 2, w - b), 4.5, 6.5, P + f * H + 0.8, P + f * H + 2.1, "g"); }); for (let f = 1; f < N; f++) fylBack(K, b - 2.7, b - 0.9, f, "g", K.d - n1 + 0.015 * f);
  } else if (v === 1) {   // boxes shifted left and right by turns, each hanging out over the one below
    const g = 1.35; for (let f = 0; f < fl; f++) { const l = f % 2 === 0, r: FylR = [l ? a + g : a, l ? b : b - g, D + 0.9 - f * 0.55, n1 - 0.015 * f]; cube(r, P + f * H, H - 0.02, [alt, wall, alt][f], { glass: l ? [0.3, 0.95] : [0.05, 0.7], frame: true, under: f > 0, rail: f === fl - 1 ? "glass" : undefined, top: 0xc9b58c, door: f === 0 }); fylFine(K, () => sbQ(fylSide(K, 0, r[2]), l ? r[0] + 0.3 : r[1] - 1.9, l ? r[0] + 1.9 : r[1] - 0.3, 0.03, P + f * H + 0.4, P + f * H + 2.3, pop)); fylWin(K, fylSide(K, 1, r[0]), 3, 5, P + f * H + 0.7, P + f * H + 2.2, "g"); fylWin(K, fylSide(K, 2, w - r[1]), 3.4, 5.4, P + f * H + 0.7, P + f * H + 2.2, "g"); }
    const r: FylR = [m - 1.6, m + 1.6, 3.4, 6.6]; cube(r, T, 2.3, pop, { glass: [0, 1] }); slab(r, T + 2.3); fylRest(K, -1, -1, D + 1, fl, "g");
  } else if (v === 2) {   // a pyramid of terraces with planted edges
    for (let f = 0; f < N; f++) { const e = f * Math.min(1.25, (w - 4.4) / 2 / fl), r: FylR = [a + e, b - e, D + 0.95 * f, n1 - 0.02 * f]; cube(r, P + f * H + (f ? 0.01 : 0), f === fl ? 2.5 : H, f % 2 ? alt : wall, { glass: [0.07, 0.93], rail: f < fl ? "solid" : undefined, door: f === 0 }); if (f === fl) slab(r, P + f * H + 2.51, pop); else fylFine(K, () => { const y = P + (f + 1) * H + 0.84; for (const [p, q] of [[r[0] + 0.35, m - 0.8], [m + 0.8, r[1] - 0.35]]) fylBox(K, [p, q, r[2] + 0.14, r[2] + 0.5], y - 0.3, y + 0.34, 0x5f8a4a, "ftb"); }); } fylRest(K, a, a, D + 1.4, 1, "g"); fylFine(K, () => { for (let f = 1; f < fl; f++) for (const e of [1, 2]) fylWin(K, fylSide(K, e, a + f * Math.min(1.25, (w - 4.4) / 2 / fl)), 4.4, 6.2, P + f * H + 0.8, P + f * H + 2.1, "g"); }); for (let f = 1; f < N; f++) fylBack(K, m - 1.1, m + 1.1, f, "g", K.d - n1 + 0.02 * f);
  } else if (v === 3) {   // a rack of deep frames, some of them glazed and some of them open balconies in colour
    const k = 3, q = (b - a) / k, y1 = P + fl * H; fylBox(K, [a, b, D + 1.3, n1], P, y1, alt, "fblrt", 0xb9b2a0); for (let f = 0; f <= fl; f++) fylSlim(K, [a - 0.02, b + 0.02, D - 0.1, D + 1.32], P + f * H - (f ? 0.12 : -0.03), P + f * H + 0.12, wall, "ftlr", "u"); for (let i = 0; i <= k; i++) { const p = a + (b - a - 0.24) * i / k; fylSlim(K, [p, p + 0.24, D - 0.08, D + 1.29], P + 0.12, y1 - 0.12, wall, "f", "lr"); }
    for (let f = 0; f < fl; f++) for (let i = 0; i < k; i++) { const open = (i + f + K.seed) % 3 === 0, p = a + q * i + 0.3, z = a + q * (i + 1) - 0.1; if (open) { sbQ(fylSide(K, 0, D + 1.3), p, z, 0.02, P + f * H + 0.12, P + f * H + 2.68, pop); fylWin(K, fylSide(K, 0, D + 1.27), p + 0.4, z - 0.4, P + f * H + 0.16, P + f * H + 2.3, "d", 2); fylRail(K, [[p, D], [z, D]], P + f * H + 0.12, "wire", [m, 5], K.white); } else fylWin(K, fylSide(K, 0, D + (f % 2 ? 0.45 : 1.27)), p, z, P + f * H + 0.16, P + f * H + 2.64, "g", 2); }
    const r: FylR = [a + (K.M(12) < 0.5 ? 0.6 : q * 1.4), 0, 3.6, 6.8]; const s: FylR = [r[0], r[0] + 3.6, 3.6, 6.8]; cube(s, y1, 2.3, pop); slab(s, y1 + 2.3, wall); fylRest(K, a, a, D + 1.6, fl, "g");
  } else if (v === 4) {   // two slim towers of different heights and a glazed bridge between them
    const x = a + w * 0.36, z = b - w * 0.28, y = T + 0.9; for (const [p, q, n, t, c, k] of [[a, x, D, T - 0.8, wall, 0], [z, b, D + 0.9, y, alt, 1]] as const) { fylBox(K, [p, q, n, n1], P, t, c, "fblr"); slab([p, q, n, n1 - 0.02], t); for (let f = 0; f < fl; f++) { fylWins(K, p, q, n, 1, P + f * H + 0.5, P + f * H + 2.1, k ? "o" : "g", k ? 0.36 : 0.74, 3); fylFine(K, () => { if (!k) fylBox(K, [p + 0.25, q - 0.25, n - 0.4, n + 0.01], P + f * H + 2.2, P + f * H + 2.32, pop, "ftulr"); }); } }
    const n = D + 2; fylBox(K, [x, z, n, n1 - 0.6], P, T - 1.6, K.white, "fbt", 0xc9b58c); fylBox(K, [x, z, n1 - 0.6, n1], P, P + 2.7, pop, "bt"); fylWin(K, fylSide(K, 0, n), x + 0.2, z - 0.2, P + 0.06, P + 2.4, "d"); for (let f = 1; f < fl; f++) fylWin(K, fylSide(K, 0, n), x + 0.2, z - 0.2, P + f * H, Math.min(T - 1.8, P + f * H + 2.5), "g"); for (let f = 1; f < fl; f++) fylFine(K, () => sbQ(fylSide(K, 0, n), x, z, 0.06, P + f * H - 0.34, P + f * H - 0.06, pop)); fylRail(K, [[x, n + 0.05], [z, n + 0.05]], T - 1.6, "glass", [m, 6]); fylRest(K, a, w - b, D + 1.4, fl, "g", false); for (let f = 0; f < fl; f++) { fylBack(K, a + 0.8, x - 0.8, f, f < fl - 1 ? "g" : "b"); fylBack(K, z + 0.7, b - 0.7, f); }
  } else {   // a terrace house whose boxes step both ways, down the slope and along it, with a long pale wall that holds them
    const c = [wall, alt, wall], s = (b - a) / 3; for (let i = 0; i < 3; i++) { const t = P + (i === 0 ? fl - 1 : fl) * H + (i === 2 ? 2.4 : 0), r: FylR = [a + s * i, a + s * (i + 1), D + 1.15 * i, n1 - 0.01 * i]; fylBox(K, r, P, t, c[i], (i ? "fbt" : "flbt") + (i === 2 ? "r" : ""), 0xc9b58c); if (i) fylBox(K, [r[0], r[1], r[2] - 0.0, n1], P + (i === 1 ? fl - 1 : fl) * H, t, c[i], "l"); fylFine(K, () => { if (i < 2) fylBox(K, [r[1] - 0.01, r[1], r[2], r[2] + 1.15], P, t, c[i], "r"); }); const fn = Math.round((t - P) / H + 0.1); for (let f = 0; f < fn; f++) { fylWins(K, r[0], r[1], r[2], 1, P + f * H + (f ? 0.5 : 0.06), P + f * H + 2.3, "g", 0.72, 3); fylFine(K, () => fylBox(K, [r[0] + 0.12, r[1] - 0.12, r[2] - 0.32, r[2] + 0.01], P + f * H + 2.42, P + f * H + 2.56, f % 2 ? pop : K.white, "ftu")); } if (i < 2) fylRail(K, [...(i ? [] : [[r[0] + 0.05, n1 - 0.1] as const]), [r[0] + 0.05, r[2] + 0.05], [r[1] - 0.02, r[2] + 0.05]], t, "glass", [r[1], n1], K.white, 0.9); else slab([r[0] + 0.1, r[1], r[2], r[3]], t); }
    fylBox(K, [b - 0.02, b + 0.2, D - 0.5, 4.4], P, P + H * 1.3, pop, "flrbt"); fylStack(K, a + s * 1.5, 6.4, T, T + 1.6, pop); fylBack(K, b - s * 0.75, b - s * 0.25, fl - 1, "g", K.d - n1 + 0.02); fylRest(K, a, w - b, D + 2.6, fl - 1, "g");
  }
  fylDeck(K, D + (v === 1 ? 0.9 : v === 3 ? 1.3 : v === 4 ? 2 : v === 5 ? 2.3 : 0), v % 2 ? "wire" : "glass", { rc: K.white });
}
// 7: a sail house of timber and glass, under roofs like sails with masts between them.
function fylSail(K: FylKit) {
  const { w, P, fl, v, a, b, m, n1, T } = K, H = FYL_H, D = 1.3, wood = K.pale ? FYL_TIMBER : K.wall, sail = K.white, under = 0xc89a60; fylBase(K, (["lean", "pile", "port", "pile", "arch", "pile"] as const)[v]);
  // A room under a line that runs over p0..p1: walls of boards at its ends, a front of glass up to `gl`, and the sail over it.
  const room = (L: FylLine, p0: number, p1: number, n0: number, z: number, o: { over?: number; c?: number; ends?: string; back?: number } = {}) => { const e = 0.03, C = fylCut(L, p0, p1, e), l = C[0][1], r = C[C.length - 1][1], ends = o.ends ?? "lr", y = Math.min(l, r, P + (fl - 1) * H); fylBox(K, [p0, p1, z - 0.01, z], P, y, wood, "b"); fylEnd(K, 3, K.d - z, y, C, shade(wood, 0.95)); if (ends.includes("l")) fylBox(K, [p0, p1, n0, z], P, l, wood, "l"); if (ends.includes("r")) fylBox(K, [p0, p1, n0, z], P, r, wood, "r");
    fylEnd(K, 0, n0, P, C, null); fylFine(K, () => { const k = Math.max(2, Math.round((p1 - p0) / 1.5)), G = fylSide(K, 0, n0); for (let i = 0; i <= k; i++) { const t = p0 + (p1 - p0 - 0.12) * i / k; sbQ(G, t, t + 0.12, 0.04, P, fylOn(C, t + 0.06) - 0.02, K.white); } for (let f = 1; f < fl; f++) if (P + f * H < Math.max(l, r)) { const q = C.findIndex(([, u]) => u > P + f * H + 0.2); if (q >= 0) sbQ(G, Math.max(p0, l > P + f * H + 0.2 ? p0 : C[q][0]), r > P + f * H + 0.2 ? p1 : C[C.length - 1 - [...C].reverse().findIndex(([, u]) => u > P + f * H + 0.2)][0], 0.06, P + f * H - 0.14, P + f * H + 0.14, wood); } }); fylRoof(K, "n", n0 - (o.over ?? 0.9), (o.back ?? z) + 0.25, L, { c: o.c ?? sail, th: 0.16, edge: o.c === undefined ? K.line === FYL_CREAM ? K.roof : K.line : K.white, under, low: true }); };
  const stay = (A: FylP, B: FylP) => fylFine(K, () => fylBar(K, A, B, 0.05, FYL_TAR)), mast = (p: number, n: number, y: number, c = FYL_WARM) => { fylPole(K, p, n, P, y, 0.12, K.white, 3); fylLamp(K, p, n, y, c, 0.12); };
  if (v === 0) {   // one great sail that rises from one end to the other
    const L = fylSweep(a - 0.25, b + 0.25, P + 2.5, T + 1.6 - P - 2.5, 1.1, 4); room(L, a, b, D, n1); mast(b - 1.1, D - 0.6, T + 3.3); stay([b - 1.1, D - 0.6, T + 3.2], [a - 0.2, D - 0.6, P + 2.7]); stay([b - 1.1, D - 0.6, T + 3.2], [b + 0.2, D - 0.6, T + 1.7]); fylDeck(K, D, "glass", { p0: m, p1: b - 0.1, y: P + H, out: -0.35, rc: K.white });
  } else if (v === 1) {   // two sails that rise away from each other, of two heights
    const x = m + 0.5, L = fylSweep(a - 0.25, x + 0.1, T + 1.3, -(T + 1.3 - P - 2.7), 0.8, 3), R = fylSweep(x - 0.5, b + 0.25, P + 3, T - 0.2 - P - 3, 0.7, 3); room(L, a, x - 0.2, D, n1); room(R, x - 0.2, b, D + 1.1, n1, { ends: "r", back: n1 - 0.08, c: K.hue === FYL_GOLD ? FYL_SEA : K.hue, over: 0.8 }); fylBox(K, [x - 0.2, x - 0.19, D, D + 1.12], P, P + 2.7, wood, "r"); mast(x + 0.1, D - 0.2, T + 2.6); stay([x + 0.1, D - 0.2, T + 2.5], [a, D - 0.5, T + 1.4]); stay([x + 0.1, D - 0.2, T + 2.5], [b, D + 0.4, T]);
  } else if (v === 2) {   // a roof in three waves over a long front
    const y = T - 0.3, N = 9, L: FylLine = Array.from({ length: N + 1 }, (_, i) => [a - 0.25 + (b - a + 0.5) * i / N, y + [0, 1.25, 1.1][i % 3]] as const); room(L, a, b, D, n1, { over: 1 }); fylBox(K, [a, b, D - 0.9, D + 0.02], P + (fl - 1) * H - 0.1, P + (fl - 1) * H + 0.1, K.white, "ftu", 0xc9b58c); fylRail(K, [[a, D], [a, D - 0.86], [b, D - 0.86], [b, D]], P + (fl - 1) * H + 0.1, "wire", [m, D]); for (const i of [0, 1, 2]) fylPole(K, a + 0.12 + (b - a - 0.24) * i / 2, D - 0.75, P, y, 0.09, K.white, 3);
  } else if (v === 3) {   // a tall pointed sail of glass, its two edges bowed like a spinnaker's, over a low timber house
    const y = P + 2.75, c = m, g = 2.7, h = T + 2.1 - y + 2.75, L: FylLine = [[c - g - 0.55, P + 0.55], [c - g * 0.8, P + h * 0.5], [c, P + h], [c + g * 0.8, P + h * 0.5], [c + g + 0.55, P + 0.55]]; fylBox(K, [a, b, D + 1, n1], P, y, wood, "fblr"); fylPlate(K, [a, b, D + 1, n1], y, 0.24, K.white, 0xc9b58c); room(L, c - g - 0.2, c + g + 0.2, D - 0.1, n1 - 1.4, { ends: "", over: 0.7 }); for (const [p, q] of [[a, c - g - 0.3], [c + g + 0.3, b]]) fylRow(K, p, q, D + 1, 1, 0, "g", 0.7, 1.7);
    fylRail(K, [[a + 0.02, n1], [a + 0.02, D + 0.95], [c - g * 0.95, D + 0.95]], y + 0.26, "wire", [m, 6]); fylRail(K, [[c + g * 0.95, D + 0.95], [b - 0.02, D + 0.95], [b - 0.02, n1]], y + 0.26, "wire", [m, 6]); fylLamp(K, c, D - 0.4, P + h + 0.2, FYL_WARM); fylRest(K, a, a, D + 1.6, 1, "g"); return void fylDeck(K, D + 1, "wire");
  } else if (v === 4) {   // three shells one behind another, each a little higher, that all look down the slope
    const N = 3; for (let i = 0; i < N; i++) { const g = (b - a) / 2 - 0.05 - i * 0.55, n = D + i * 2.15, h = (T - P) * (0.62 + 0.2 * i) + 0.3, z = i === N - 1 ? n1 : n + 2.6, L: FylLine = [[m - g - 0.1, P + 0.3], [m - g * 0.78, P + h * 0.62], [m, P + h + 0.6], [m + g * 0.78, P + h * 0.62], [m + g + 0.1, P + 0.3]], C = fylCut(L, m - g, m + g, 0.03); if (i === 0) { fylEnd(K, 0, n, P, C, null); fylFine(K, () => { for (let j = 0; j <= 6; j++) { const t = m - g + (2 * g - 0.12) * j / 6; sbQ(fylSide(K, 0, n), t, t + 0.12, 0.04, P, fylOn(C, t + 0.06) - 0.02, K.white); } for (let f = 1; f < fl; f++) if (P + f * H < P + h * 0.6) sbQ(fylSide(K, 0, n), m - g * 0.84, m + g * 0.84, 0.06, P + f * H - 0.14, P + f * H + 0.14, wood); }); } else { fylEnd(K, 0, n, P + h * 0.5, fylCut(L, m - g * 0.8, m + g * 0.8, 0.03), null); fylFine(K, () => sbQ(fylSide(K, 0, n), m - 0.08, m + 0.08, 0.04, P + h * 0.5, P + h + 0.5, K.white)); } fylRoof(K, "n", n - 0.75, z + (i === N - 1 ? 0.2 : 0), L, { c: i === 1 ? shade(sail, 0.94) : sail, th: 0.14, edge: K.line === FYL_CREAM ? K.roof : K.line, under, low: i === 0 }); if (i === N - 1) { fylEnd(K, 3, K.d - n1, P, C, wood); fylWin(K, fylSide(K, 3, K.d - n1), m - 1.1, m + 1.1, P + H + 0.6, P + H + 2, "g"); } } fylDoor(K, 3, K.d - n1, K.up, P); fylGarden(K, D, m, 1.7); return void fylDeck(K, D, "wire");
  } else {   // two wings that rise from a gutter in the middle, over a front of glass under a mast
    const q = m - 0.7, L: FylLine = [[a - 0.28, T + 1.5], [a + (q - a) * 0.55, T - 0.1], [q, T - 0.9], [q + (b - q) * 0.45, T - 0.3], [b + 0.28, T + 0.9]]; room(L, a, b, D + 0.4, n1, { over: 1.3 }); mast(q, D - 0.3, T + 3.1, FYL_PORT); stay([q, D - 0.3, T + 3], [a - 0.2, D - 0.6, T + 1.6]); stay([q, D - 0.3, T + 3], [b + 0.2, D - 0.6, T + 1]); fylDeck(K, D + 0.4, "glass", { p0: q, p1: b - 0.1, y: P + (fl - 1) * H, out: -0.35, rc: K.white });
  }
  // (Their ends and their backs.)
  const lo = v === 0 ? 0.15 : v === 1 ? 0.2 : 0; for (const [e, n] of [[1, 3], [2, 4.4]] as const) for (let f = 0; f < fl; f++) { const y = P + f * H, tall = v === 0 ? (e === 1 ? 1 : fl) : v === 1 ? (e === 1 ? fl : Math.max(1, fl - 1)) : fl - 1; if (f < tall) { const go = () => fylWin(K, fylSide(K, e, a), n + lo, n + 1.9 + lo, y + 0.7, y + 2.1, "g"); if (f) fylFine(K, go); else go(); } } for (let f = 1; f < fl; f++) for (const p of v === 0 ? [m + 1.7, b - 1.3] : v === 1 ? (f > 1 ? [a + 1.1] : [a + 1.5, b - 1.2]) : [a + 1.6, b - 1.6]) fylBack(K, p - 0.8, p + 0.8, f); fylRest(K, -1, -1, D, 1, "g"); fylDeck(K, D + (v === 1 ? 1.1 : v === 5 ? 0.4 : 0), "wire");
}

const FYL_DRAW: readonly ((K: FylKit) => void)[] = [fylCottage, fylJetty, fylVilla, fylIron, fylLookout, fylLiner, fylBoxes, fylSail];
export function fylHouse(s: Batch, R: Recipe, b: Rect, rnd: Rand) { FYL_DRAW[(R.design as number) % FYL_KINDS](fylStart(s, R, b, rnd)); }
