// Building types: the public streets of Ravensgate, a Victorian castle town (docs/histories/ravensgate.md): its public houses, chambers, banks, stores, arcades and the coal exchange.
// They are drawn with the kit in streetferry.ts and the shared pieces in streetraven.ts, in the kit's frame: p along the front with the door in the farther half, n in from the front wall's line and y up.
//
// Each type has one strong idea over a quiet wall. A building's **line** (rvgLine) is the plan of its walls that face a street, from left to right: the front, the side on a side street, and the corner between them, which may be cut off or round.
// Its walls (rvgBody), its cornices (rvgLedge), its parapet (rvgParapet) and its windows (rvgFaces, rvgRow) all follow that line, so a corner building has two fronts.
import type { BuildingType } from "./streetbuild.ts";
import type { SbCrop, SbDraw, SbFace } from "./streetblocks.ts";
import type { FykKit, FykLine, FykP, FykPane, FykPath, FykSkin } from "./streetferry.ts";
import { lerpColor, shade } from "./colour.ts";
import { FACADE } from "./facadetiles.ts";
import { SB_ARCHED, SB_G, SB_LOW, sbArch, sbPic, sbQ, sbRound, sbVar } from "./streetblocks.ts";
import { ENTRY } from "./streetdoors.ts";
import { FYK_WARM, fykArc, fykBar, fykBox, fykCurve, fykDoor, fykFace, fykFit, fykFloor, fykGrow, fykHip, fykLid, fykMass, fykPipe, fykRoof, fykSkinQ, fykSolid, fykStack, fykTaper } from "./streetferry.ts";
import { RVN_SHOPS, rvnRoof, rvnStart } from "./streetraven.ts";
import { houseEnd, houseGable, houseLess, houseQuad, houseTop, houseTri, houseY } from "./kit/house.ts";
import { KIT_LIGHT, KIT_SHINE, kitFine } from "./kit/kit.ts";
import { towerCurve } from "./kit/tower.ts";

const RVG_IRON = 0x23282a, RVG_GILT = 0xd2a94e, RVG_RED = 0x9a3f2e, RVG_BLACK = 0x35302f, RVG_ETCHED = 0xdcb66c, RVG_OPAL = 0xe9c88c, RVG_VAULT = 0xb0a074;   // (the last three are glass that glows in its own colour after dark: etched, opal and a sooty roof's)
// Windows' pictures: a pair of lancets, one tall lancet, sashes under a pediment, under a cornice and in a plain moulded frame.
const RVG_LANCETS: SbCrop = [FACADE.VICT_GOTHIC, 26, 8, 102, 110], RVG_LANCET: SbCrop = [sbVar(FACADE.VICT_GOTHIC, 2), 36, 4, 92, 116], RVG_PEDIMENT: SbCrop = [FACADE.VICT_GRAND, 28, 4, 100, 110], RVG_HOODED: SbCrop = [sbVar(FACADE.VICT_GRAND, 3), 30, 10, 98, 110], RVG_FRAMED: SbCrop = [sbVar(FACADE.VICT_SASH, 2), 34, 9, 94, 110];

type RvgCut = readonly [number, number];   // how much of the corner at p = 0 and at p = K.w is cut off
const rvgStreet = (K: FykKit, e: 0 | 1) => K.ends[e] === "street";
// The end where a corner piece stands: on the side street, or else over a gap, or else -1. And the end for a tower, which is the one away from the door when neither is free.
const rvgCorner = (K: FykKit): -1 | 0 | 1 => (rvgStreet(K, 0) ? 0 : rvgStreet(K, 1) ? 1 : K.ends[0] === "gap" ? 0 : K.ends[1] === "gap" ? 1 : -1);
const rvgTowerEnd = (K: FykKit): 0 | 1 => (rvgStreet(K, 1) && !rvgStreet(K, 0) ? 1 : 0);
// The line of the walls with its corners cut, in m stretches each (1: straight across).
function rvgLine(K: FykKit, [c, e]: RvgCut = [0, 0], m = 1): FykPath {
  const { w, d } = K, L: (readonly [number, number])[] = []; if (rvgStreet(K, 0)) L.push([0, d]); if (c) L.push(...(m > 1 ? fykArc(c, c, c, c, 0, 90, m) : [[0, c], [c, 0]] as const)); else L.push([0, 0]);
  if (e) L.push(...(m > 1 ? fykArc(w - e, e, e, e, 90, 180, m) : [[w - e, 0], [w, e]] as const)); else L.push([w, 0]); if (rvgStreet(K, 1)) L.push([w, d]); return L;
}
// The walls from y0 to y1 with those corners.
function rvgBody(K: FykKit, y0: number, y1: number, c: number, o: { cut?: RvgCut; m?: number; k?: FykSkin; rows?: number; n?: number } = {}) {
  const { w, d } = K, [a, z] = o.cut ?? [0, 0], S = { k: o.k, rows: o.rows, fr: ".", sd: ".", bare: true }, n = o.n ?? 0; if (!a && !z) { fykMass(K, 0, w, n, d, y0, y1, c, S); return; }
  fykMass(K, a, w - z, 0, d, y0, y1, c, { ...S, parts: "f" }); fykMass(K, 0, w, a, d, y0, y1, c, { ...S, parts: "l" }); fykMass(K, 0, w, z, d, y0, y1, c, { ...S, parts: "r" }); fykMass(K, 0, w, 1, d, y0, y1, c, { ...S, parts: "b" }); fykSolid(K, "fb", a, w - z, 0, d, y0, y1);
  const L = rvgLine(K, o.cut, o.m), at = (p: number) => L.findIndex((q) => q[0] === p); if (a) fykCurve(K, L.slice(rvgStreet(K, 0) ? 1 : 0, at(a) + 1), y0, y1, c, { k: o.k }); if (z) fykCurve(K, L.slice(at(w - z), L.length - (rvgStreet(K, 1) ? 1 : 0)), y0, y1, c, { k: o.k });
}
// A ledge along a line, `out` proud of it: a cornice, a band or a sill. Its two ends are closed.
function rvgLedge(K: FykKit, L: FykPath, y0: number, y1: number, out: number, c: number, o: { from?: number } = {}) {
  const A = fykFit(K, fykGrow(L, o.from ?? -0.02), y0), B = fykFit(K, fykGrow(L, out), y0), m = L.length - 1; houseTop(K, y1);
  for (let i = 0; i < m; i++) {
    const [a, b, p, q] = [B[i], B[i + 1], A[i], A[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, h: FykP = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l, 0]; houseQuad(K, [...a, y0], [...b, y0], [...b, y1], [...a, y1], h, shade(c, h[1] < -0.5 ? 1 : 0.95));
    const upper = () => houseQuad(K, [...a, y1], [...b, y1], [...q, y1], [...p, y1], [0, 0, 1], shade(c, 1.05)), under = () => houseQuad(K, [...a, y0], [...b, y0], [...q, y0], [...p, y0], [0, 0, -1], shade(c, 0.55)); if (out > 0.3 || o.from) upper(); else kitFine(K, upper); if (out > 0.3) under(); else kitFine(K, under);
  }
  kitFine(K, () => { for (const [i, s] of [[0, -1], [m, 1]]) houseQuad(K, [...A[i], y0], [...B[i], y0], [...B[i], y1], [...A[i], y1], [s, 0, 0], shade(c, 0.9)); });
}
// The plain walls run on up behind the cornice, from the body's top to the roof at y: the back, and each side that a neighbour adjoins.
function rvgSkirt(K: FykKit, y: number, c: number) {
  const { w, d } = K, u = y - 0.85, q = (p0: number, n0: number, p1: number, n1: number, h: FykP, k: number) => houseQuad(K, [p0, n0, u], [p1, n1, u], [p1, n1, y + 0.03], [p0, n0, y + 0.03], h, shade(c, k));
  q(0, d - 0.012, w, d - 0.012, [0, 1, 0], 0.92); for (const e of [0, 1] as const) if (!rvgStreet(K, e)) { const p = e ? w - 0.012 : 0.012; q(p, 0, p, d, [e ? 1 : -1, 0, 0], 0.9); }
}
// A flat roof at y behind the line, inside a parapet `h` tall with a coping.
function rvgParapet(K: FykKit, L: FykPath, y: number, h: number, c: number, cap: number) {
  rvgSkirt(K, y, c);
  const { w, d } = K, Q: FykP[] = [[0, d, y + 0.02], ...L.map(([p, n]): FykP => [p, n, y + 0.02]), [w, d, y + 0.02]], I = fykFit(K, fykGrow(L, -0.25), y); for (let i = 0; i + 1 < Q.length; i++) if (Q[i][1] < d || Q[i + 1][1] < d) houseTri(K, [w / 2, d, y + 0.02], Q[i], Q[i + 1], [0, 0, 1], shade(K.roof, 0.9));
  for (let i = 0; i + 1 < L.length; i++) { const [a, b] = [L[i], L[i + 1]], G = fykFace(K, a[0], a[1], b[0], b[1]); fykSkinQ(G, 0, G.L, 0, y, y + h, shade(c, G.on < -0.5 ? 1 : 0.95), "plain"); houseQuad(K, [...I[i], y], [...I[i + 1], y], [...I[i + 1], y + h], [...I[i], y + h], [G.oa * -K.F.da, -G.on, 0], shade(c, 0.8)); }
  for (const e of [0, 1] as const) if (!rvgStreet(K, e)) fykBox(K, e ? w - 0.25 : 0.01, e ? w - 0.01 : 0.25, 0.25, d, y - 0.05, y + h, shade(c, 0.9), "lrt"); rvgLedge(K, L, y + h, y + h + 0.16, 0.08, cap, { from: -0.3 });
}
// The fronts: the front between its corners, and each side on a side street, as stretches t0..t1 of a face.
interface RvgFront { G: SbFace; t0: number; t1: number; main: boolean }
const rvgFaces = (K: FykKit, [a, z]: RvgCut = [0, 0], e = 0.25): RvgFront[] => [{ G: K.F, t0: a + e, t1: K.w - z - e, main: true }, ...([0, 1] as const).filter((i) => rvgStreet(K, i)).map((i) => ({ G: houseEnd(K, i), t0: (i ? z : a) + e, t1: K.d - e, main: false }))];
const rvgBays = (W: RvgFront, pitch: number, hi = 12) => sbRound((W.t1 - W.t0) / pitch, 1, hi);
// Whether a..z of the front from the height u up is clear of the entrance.
const rvgClear = (K: FykKit, W: RvgFront, a: number, z: number, u: number) => !W.main || u > K.ky || z < K.q0 - 0.12 || a > K.q1 + 0.12;
// A row of n windows, each `w` wide from u to v.
function rvgRow(K: FykKit, W: RvgFront, n: number, w: number, u: number, v: number, k: SbCrop, c: number, o: { at?: number; skip?: (i: number) => boolean } = {}) {
  const q = (W.t1 - W.t0) / n, h = Math.min(w, q - 0.3) / 2; for (let i = 0; i < n; i++) { const t = W.t0 + q * (i + 0.5); if (!o.skip?.(i) && rvgClear(K, W, t - h, t + h, u)) sbPic(W.G, t - h, t + h, o.at ?? 0.06, u, v, k, W.main ? c : shade(c, 0.95), K.cell++); }
}
// A flat piece of a face that shines in its own colour after dark.
const rvgShine = (G: SbFace, a: number, z: number, o: number, u: number, v: number, c: number) => sbQ(G, a, z, o, u, v, c, KIT_SHINE);
// A quad of glass by corners [p, n, y] that shines so.
const rvgGlow = (K: FykKit, A: FykP, B: FykP, C: FykP, D: FykP, h: FykP, c: number) => houseQuad(K, A, B, C, D, h, c, KIT_SHINE);
// Bands of brick or stone round the fronts, from u to v, clear of the entrance.
function rvgStripe(K: FykKit, F: readonly RvgFront[], u: number, v: number, c: number, o = 0.022) { for (const W of F) for (const [a, z] of W.main && u < K.ky ? houseLess(W.t0, W.t1, [{ a: K.q0, z: K.q1, u: 0, v: K.ky, k: "" }], u, v) : [[W.t0, W.t1]]) sbQ(W.G, a, z, o, u, v, W.main ? c : shade(c, 0.95)); }
// A dome or a spire on a ring: `R` is its profile (shares of the radius and heights), `glass` makes it shine after dark, and `ribs` are drawn near by.
const RVG_ROUND: readonly (readonly [number, number])[] = [[1, 0], [0.93, 0.36], [0.71, 0.7], [0.38, 0.93], [0, 1]], RVG_BULB: readonly (readonly [number, number])[] = [[0.96, 0], [1.06, 0.2], [0.86, 0.5], [0.42, 0.72], [0.1, 0.92], [0, 1]], RVG_TALL: readonly (readonly [number, number])[] = [[1, 0], [0.96, 0.34], [0.72, 0.7], [0.3, 0.93], [0, 1]];
function rvgDome(K: FykKit, p: number, n: number, r: number, y: number, h: number, R: readonly (readonly [number, number])[], c: number, o: { seg?: number; glass?: boolean; rib?: number } = {}) {
  const m = o.seg ?? 8, at = (i: number, j: number, e = 0): FykP => { const f = (i + 0.5) / m * Math.PI * 2; return [p + Math.sin(f) * (r * R[j][0] + e), n - Math.cos(f) * (r * R[j][0] + e), y + h * R[j][1] + e * 0.5]; }; houseTop(K, y + h);
  for (let j = 0; j + 1 < R.length; j++) for (let i = 0; i < m; i++) {
    const f = (i + 1) / m * Math.PI * 2, up = (R[j][0] - R[j + 1][0]) * r, v = (R[j + 1][1] - R[j][1]) * h, H: FykP = [Math.sin(f) * v, -Math.cos(f) * v, up], q = o.glass ? shade(c, 1.04 - 0.07 * j + (i % 2) * 0.05) : shade(c, i % 2 ? 0.95 : 1.03), tag = o.glass ? KIT_SHINE : undefined, A = at(i, j), B = at(i + 1, j), C = at(i + 1, j + 1), D = at(i, j + 1); if (R[j + 1][0] > 0.02) houseQuad(K, A, B, C, D, H, q, tag); else houseTri(K, A, B, D, H, q, tag);
    if (o.rib !== undefined && R[j][0] > 0.3) kitFine(K, () => { const k = 0.05 / r, t = (P: FykP, s: number): FykP => { const g = (i + 0.5) / m * Math.PI * 2 + s * k; const l = Math.hypot(P[0] - p, P[1] - n); return [p + Math.sin(g) * l, n - Math.cos(g) * l, P[2]]; }, U = at(i, j, 0.05), V = at(i, j + 1, 0.05); houseQuad(K, t(U, -1), t(U, 1), t(V, 1), t(V, -1), [Math.sin(f), -Math.cos(f), 0.6], o.rib!); });
  }
}
const rvgRing = (p: number, n: number, r: number, m = 8): FykPath => fykArc(p, n, r, r, -90 + 180 / m, 270 + 180 / m, m);   // (a closed ring whose flat sides face as rvgDome's do)
const rvgFinial = (K: FykKit, p: number, n: number, y: number, h: number, c = RVG_GILT) => { fykPipe(K, p, n, y - 0.1, y + h, 0.07, c, 3); kitFine(K, () => fykBox(K, p - 0.15, p + 0.15, n - 0.15, n + 0.15, y + h * 0.3, y + h * 0.3 + 0.3, c, "flrt")); };
// A clock in the plane of a wall at (p, n) that looks to the street (0) or along it (-1, 1): a pale face that glows after dark, in a dark ring.
function rvgClock(K: FykKit, p: number, n: number, y: number, r: number, dir: -1 | 0 | 1) {
  const at = (u: number, v: number, e: number): FykP => (dir ? [p + dir * e, n - dir * u, y + v] : [p + u, n - e, y + v]), h: FykP = dir ? [dir, 0, 0] : [0, -1, 0], disc = (R: number, e: number, c: number, tag?: number) => { for (let i = 1; i < 7; i++) { const q = (j: number) => at(Math.cos((j + 0.5) * Math.PI / 4) * R, Math.sin((j + 0.5) * Math.PI / 4) * R, e); houseTri(K, q(0), q(i), q(i + 1), h, c, tag); } };
  const hand = (f: number, l: number, w: number) => { const s = Math.sin(f), c = Math.cos(f); houseQuad(K, at(-c * w, s * w, 0.1), at(c * w, -s * w, 0.1), at(s * l + c * w, c * l - s * w, 0.1), at(s * l - c * w, c * l + s * w, 0.1), h, RVG_IRON); }, m = K.Mi(90, 12) / 12;
  disc(r * 1.18, 0.04, RVG_IRON); disc(r, 0.07, 0xf0e2bc, KIT_SHINE); hand(m * Math.PI * 2, r * 0.82, r * 0.06); hand((K.Mi(91, 12) + m) * Math.PI / 6, r * 0.55, r * 0.09);
}

// ---- ginpalace ---------------------------------------------------------------------------------------
// A public house: a ground floor of dark glazed tiles whose etched windows all shine, under a plain old upper house, with one great lamp. On a street corner the corner is cut off, with a pair of glazed doors in it and the lamp over them. Its heads: a round pediment on a parapet; a shaped gable; a slate mansard with dormers.
const rvgGin: SbDraw = (b, _g, s, rnd) => {
  if (!b.floors) return;
  const K = rvnStart(b, s, rnd, { gh: 4.2, fh: 3.1 }), { w, d, h1, M, Mi, F } = K, T = houseY(K, b.floors), e = rvgCorner(K), st = e >= 0 && rvgStreet(K, e as 0 | 1), c = 1.5, ok = st && (e ? K.q1 < w - c - 0.2 : K.q0 > c + 0.2), cut: RvgCut = ok ? (e ? [0, c] : [c, 0]) : [0, 0], L = rvgLine(K, cut), tile = lerpColor(K.hue, 0xffffff, 0.06), Fs = rvgFaces(K, cut, 0.2), f0 = h1 - 0.95, W = K.trim;
  rvgBody(K, SB_G, h1, tile, { cut, k: "plain" }); rvgBody(K, h1, T, K.wall, { cut, rows: b.floors - 1 });
  // The etched windows, in round-headed frames of tile.
  const etched = (G: SbFace, a: number, z: number) => { const n = sbRound((z - a) / 1.75, 1, 6), q = (z - a) / n, y = SB_G + 1; if (z - a < 0.7) return; for (let i = 0; i < n; i++) { const t0 = a + q * i + 0.13, t1 = a + q * (i + 1) - 0.13; rvgShine(G, t0, t1, 0.03, y, f0 - 0.15, RVG_ETCHED); kitFine(K, () => { sbArch(G, t0, t1, f0 - 0.6, 0.38, f0 - 0.13, 0.05, tile, 4); sbQ(G, (t0 + t1) / 2 - 0.03, (t0 + t1) / 2 + 0.03, 0.045, y, f0 - 0.25, tile); sbQ(G, t0, t1, 0.055, y + 0.85, y + 0.92, tile); }); } sbQ(G, a, z, 0.05, y - 0.14, y - 0.03, RVG_GILT); };
  for (const V of Fs) for (const [a, z] of V.main ? houseLess(V.t0, V.t1, [{ a: K.q0 - 0.1, z: K.q1 + 0.1, u: 0, v: 9, k: "" }], 0, 1) : [[V.t0, V.t1 - d * 0.3]]) etched(V.G, a, z);
  rvgLedge(K, L, f0, h1, 0.07, shade(K.hue, 0.8)); rvgLedge(K, L, h1, h1 + 0.2, 0.3, W); kitFine(K, () => { for (const V of Fs) for (const y of [f0 + 0.05, h1 - 0.12]) sbQ(V.G, V.t0, V.t1, 0.092, y, y + 0.06, RVG_GILT); });
  const crop = Mi(1, 2) ? RVG_FRAMED : SB_ARCHED; for (const V of Fs) { const n = rvgBays(V, 2.3, 6); for (let i = 1; i < b.floors; i++) { const y = houseY(K, i); rvgRow(K, V, n, 1.25, y + 0.6, y + 2.65, crop, W, { skip: (j) => !V.main && j > n * 0.6 }); } }
  const G = ok ? (e ? fykFace(K, w - c, 0, w, c) : fykFace(K, 0, c, c, 0)) : null; if (G) { const m = G.L / 2; rvgShine(G, m - 0.68, m + 0.68, 0.035, SB_G + 0.95, SB_G + 2.3, RVG_ETCHED); sbQ(G, m - 0.68, m + 0.68, 0.035, SB_G + 0.05, SB_G + 0.95, 0x4a2a1c); sbQ(G, m - 0.68, m + 0.68, 0.03, SB_G + 2.3, SB_G + 2.42, RVG_GILT); rvgShine(G, m - 0.68, m + 0.68, 0.035, SB_G + 2.42, f0 - 0.1, RVG_ETCHED); sbQ(G, m - 0.04, m + 0.04, 0.05, SB_G + 0.05, SB_G + 2.3, 0x4a2a1c); for (let i = 1; i < b.floors; i++) { const y = houseY(K, i); sbPic(G, m - 0.6, m + 0.6, 0.06, y + 0.6, y + 2.65, crop, W, K.cell++); } }
  // The head.
  const v = b.model % 3; if (v === 2) { rvgLedge(K, L, T, T + 0.3, 0.4, W); fykHip(K, [0.1, w - 0.1, 0.1, d], T + 0.12, 2.5, 0.02, K.roof, W, 0.55); const n = sbRound(w / 3.4, 1, 3); for (let i = 0; i < n; i++) { const p = w * (i + 0.5) / n; if (p < 1.2 || p > w - 1.2) continue; fykMass(K, p - 0.75, p + 0.75, 0.35, 2.6, T + 0.3, T + 1.9, W, { k: "plain", fr: "w", bare: true, parts: "flr" }); fykRoof(K, "N", houseGable(p - 0.75, p + 0.75, T + 1.9, 0.55), 0.35, 2.8, { fo: 0.12, bo: 0, e0: 0.12, e1: 0.12, th: 0.1, end: W, back: false, lines: "none" }); } }
  else {
    rvgLedge(K, L, T, T + 0.35, 0.45, W); rvgParapet(K, L, T + 0.35, 0.7, K.wall, W); const m = ok ? (e ? (w - c) / 2 : (w + c) / 2) : w / 2, h = Math.min(m - cut[0], w - cut[1] - m, v ? 2.2 : 1.9), y = T + 0.9;
    const H: FykLine = v ? [[m - h, y + 0.5], [m - h * 0.62, y + 0.9], [m - h * 0.5, y + 1.9], [m, y + 2.7], [m + h * 0.5, y + 1.9], [m + h * 0.62, y + 0.9], [m + h, y + 0.5]] : towerCurve(m - h, m + h, y + 0.3, 1.25, 6);
    fykRoof(K, "N", H, 0.02, 0.42, { fo: 0.12, bo: 0.02, e0: 0, e1: 0, th: 0.16, c: W, edge: W, end: K.wall, base: y - 0.4, lines: "none" }); sbPic(F, m - 0.5, m + 0.5, 0.04, y + 0.2, y + (v ? 1.7 : 1.1), v ? crop : KIT_LIGHT, v ? W : 0xffffff, K.cell++);
  }
  fykStack(K, e === 1 ? 0.1 : w - 1.2, e === 1 ? 1.2 : w - 0.1, d * 0.6, d * 0.6 + 0.6, T, T + 3.6 + M(4), shade(K.wall, 0.85), { cap: shade(K.wall, 0.7), pots: 3 });
  // The lamp, over the corner door or over the front door.
  const [p, n] = ok ? (e ? [w - 0.28, 0.28] : [0.28, 0.28]) : [Math.min(w - 0.6, K.pd), -0.41], y = Math.max(SB_LOW + 0.05, h1 + (ok ? -0.2 : 0.25)), r = 0.41; fykTaper(K, [p - r * 0.6, p + r * 0.6, n - r * 0.6, n + r * 0.6], y - 0.02, [p - r - 0.05, p + r + 0.05, n - r - 0.05, n + r + 0.05], y + 0.02, RVG_IRON, { parts: "flr" });
  fykBox(K, p - r, p + r, n - r, n + r, y, y + 1.15, FYK_WARM, "flrb", FYK_WARM, KIT_SHINE); fykTaper(K, [p - r - 0.1, p + r + 0.1, n - r - 0.1, n + r + 0.1], y + 1.15, [p - 0.08, p + 0.08, n - 0.08, n + 0.08], y + 1.6, RVG_IRON, {}); rvgFinial(K, p, n, y + 1.6, 0.3);
  kitFine(K, () => { for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) fykBar(K, [p + i * r, n + j * r, y], [p + i * r, n + j * r, y + 1.15], 0.07, RVG_IRON); }); fykBar(K, ok ? [e ? w - 0.7 : 0.7, 0.7, y + 1.35] : [p, 0.05, y + 1.35], [p, n, y + 1.35], 0.1, RVG_IRON);
  fykDoor(K, { wall: tile, wood: shade(K.hue, 1.2), hood: false });
};

// ---- gothicchambers ----------------------------------------------------------------------------------
// Lawyers' and merchants' chambers: yellow brick with a red and a black stripe on every storey, pointed windows in pairs, a steep slate roof, and a turret with a spire at one end. Its shapes: one broad gable at the other end; a row of small gables; no gable, but a taller turret.
const rvgGothic: SbDraw = (b, _g, s, rnd) => {
  if (!b.floors) return;
  const K = rvnStart(b, s, rnd, { gh: 4.2, fh: 3.35 }), { w, d, h1, M, F } = K, f = b.floors, T = houseY(K, f), v = b.model % 3, e = rvgTowerEnd(K), st = rvgStreet(K, e), X = (p: number) => (e ? w - p : p), Fs = rvgFaces(K, [0, 0], 0), L = rvgLine(K), stone = 0xd9ceb4;
  rvgBody(K, SB_G, T, K.wall, { rows: f }); rvgStripe(K, Fs, SB_G, SB_G + 0.6, shade(stone, 0.8), 0.04);
  for (let i = 0; i < f; i++) { const y = houseY(K, i), t = i ? 2.05 : 2.6; if (i) rvgStripe(K, Fs, y - 0.14, y + 0.3, RVG_RED); rvgStripe(K, Fs, y + t, y + t + 0.3, RVG_RED); kitFine(K, () => rvgStripe(K, Fs, y + t - 0.55, y + t - 0.37, RVG_BLACK)); }
  // (The bays leave the turret's stretch of the wall to it.)
  const r = 1.65, own = st ? 2 * r - 0.8 : 2 * r + 0.15, fr = Fs.map((W) => ({ ...W, t0: W.main ? (e ? 0.3 : own) : st && W.G.which === (K.left === (e === 0) ? 1 : 2) ? own : 0.3, t1: W.main && e ? w - own : W.t1 - 0.3 }));
  for (const W of fr) { const n = rvgBays(W, 2.75); for (let i = 0; i < f; i++) { const y = houseY(K, i); if (i) rvgRow(K, W, n, 1.75, y + 0.5, y + 2.85, i === f - 1 && f > 3 ? RVG_LANCET : RVG_LANCETS, K.wall); else rvgRow(K, { ...W, t0: W.main && !e ? 0.3 : W.t0, t1: W.main && e ? w - 0.3 : W.t1 }, n + 1, 2, y + 0.75, y + 3.45, RVG_LANCETS, K.wall); } }
  rvgLedge(K, L, h1 - 0.12, h1 + 0.12, 0.12, stone); rvgLedge(K, L, T - 0.3, T + 0.02, 0.22, stone);
  const rise = Math.min(4.6, d * 0.36), slope = (y: number) => (y - T) / rise * d / 2; rvnRoof(K, T, rise, { stacks: [e === 1 || v === 2, e === 0], pots: 4 });
  const gable = (p: number, g: number, q: number, k: SbCrop, ww: number) => { fykRoof(K, "N", houseGable(p - g, p + g, T + 0.05, q), 0, Math.min(d / 2, slope(T + q) + 0.4), { fo: 0.14, bo: 0, e0: 0, e1: 0, th: 0.2, edge: stone, end: K.wall, back: false, lines: "none", base: T }); sbPic(F, p - ww / 2, p + ww / 2, 0.05, T + 0.25, T + 0.25 + ww * 1.35, k, K.wall, K.cell++); if (g > 2) sbQ(F, p - g * 0.62, p + g * 0.62, 0.03, T + 0.02, T + 0.2, RVG_RED); kitFine(K, () => fykPipe(K, p, 0.05, T + q, T + q + 0.8, 0.07, RVG_IRON, 3)); };
  const A = fr[0], room = A.t1 - A.t0, n = rvgBays(A, 2.75), q = room / n; if (v === 0) { const g = Math.min(3.4, room * 0.32), p = e ? A.t0 - 0.2 + g : A.t1 + 0.2 - g; gable(p, g, Math.min(4.2, g * 1.35), RVG_LANCETS, Math.min(2, g * 0.8)); } else if (v === 1) for (let i = n > 2 ? 1 : 0; i < n; i += 2) gable(A.t0 + q * (i + 0.5), Math.min(1.5, q * 0.52), 2.5, RVG_LANCET, 0.85);
  // The turret grows out of the wall over the pavement and stands clear of the roof.
  const cp = X(st ? r - 0.82 : r + 0.07), cn = r - 0.82, top = T + (v === 2 ? 4 : 2.6), a0 = st ? (e ? 0 : -90) : 0, P = fykArc(cp, cn, r, r, a0, a0 + (st ? 270 : 180), st ? 7 : 5), y0 = SB_LOW + 0.06, small = P.map(([p, m]) => [cp + (p - cp) * 0.12, cn + (m - cn) * 0.12] as const), lv = Array.from({ length: f - 2 }, (_, i) => houseY(K, i + 2)).filter((y) => y < T - 1);
  fykCurve(K, small, y0, h1 + 1, shade(stone, 0.92), { to: fykFit(K, P, h1 + 1) }); fykCurve(K, P, h1 + 1, T, K.wall, { levels: lv, fr: (i) => (i % 2 ? "." : "w"), k: "brick" }); const R = rvgRing(cp, cn, r); fykCurve(K, R, T, top, K.wall, { fr: (_i, face) => (face > 0.1 ? "w" : "."), k: "brick", rows: 1 });
  for (const y of [...lv, T, top - 0.35]) rvgLedge(K, y < T ? P : R, y - 0.1, y + 0.28, 0.05, y === T ? stone : RVG_RED); fykLid(K, R, [cp, cn], top, [[1, 0], [0.8, 0.9], [0, 5.4 + M(5) * 1.2]], K.roof, { e: 0.22, edge: stone, th: 0.2 }); rvgFinial(K, cp, cn, top + 5.7 + M(5) * 1.2, 0.9);
  K.line = stone; fykDoor(K, { head: 2, stone });
};

// ---- palazzobank -------------------------------------------------------------------------------------
// A bank: a cliff of pale stone with small barred windows low down, tall ones under pediments on the first floor and one deep cornice over all. It has nothing on its roof but two broad chimneys. Its shapes: plain, with a hipped roof; with arched windows on the first floor; with a balustrade over the cornice.
const rvgPalazzo: SbDraw = (b, _g, s, rnd) => {
  if (!b.floors) return;
  const K = rvnStart(b, s, rnd, { gh: 4.4, fh: 3.6 }), { w, d, h1, wall, trim } = K, f = b.floors, T = houseY(K, f), v = b.model % 3, Fs = rvgFaces(K, [0, 0], 0), L = rvgLine(K), low = shade(wall, 0.86);
  rvgBody(K, SB_G, h1, low, { k: "plain" }); rvgBody(K, h1, T + 0.3, wall, { k: "plain" }); rvgStripe(K, Fs, SB_G, SB_G + 0.7, shade(low, 0.88), 0.06);
  kitFine(K, () => { for (let i = 0; i < 5; i++) rvgStripe(K, Fs, SB_G + 1.25 + i * 0.6, SB_G + 1.32 + i * 0.6, shade(low, 0.72), 0.025); });
  for (const W of Fs) {
    const I = { ...W, t0: W.t0 + 0.5, t1: W.t1 - 0.5 }, n = rvgBays(I, 3.5, 9), q = (I.t1 - I.t0) / n; for (let i = 0; i < n; i++) { const t = I.t0 + q * (i + 0.5); if (!rvgClear(K, W, t - 0.75, t + 0.75, 1)) continue; sbQ(W.G, t - 0.72, t + 0.72, 0.045, SB_G + 1.55, SB_G + 3.15, shade(low, 1.12)); sbPic(W.G, t - 0.46, t + 0.46, 0.07, SB_G + 1.8, SB_G + 2.95, KIT_LIGHT, 0xffffff, K.cell++); kitFine(K, () => { for (const x of [-0.16, 0.16]) sbQ(W.G, t + x - 0.03, t + x + 0.03, 0.095, SB_G + 1.8, SB_G + 2.95, RVG_IRON); }); }
    for (let i = 1; i < f; i++) { const y = houseY(K, i); if (i === 1) rvgRow(K, I, n, 1.75, y + 0.45, y + 3.1, v === 1 ? SB_ARCHED : RVG_PEDIMENT, trim); else if (i === f - 1 && f > 2) rvgRow(K, I, n, 1.2, y + 0.55, y + 2.35, RVG_FRAMED, trim); else rvgRow(K, I, n, 1.45, y + 0.5, y + 2.8, RVG_HOODED, trim); }
  }
  rvgLedge(K, L, h1 - 0.1, h1 + 0.28, 0.16, trim); kitFine(K, () => { for (let i = 2; i < f; i++) rvgLedge(K, L, houseY(K, i) - 0.05, houseY(K, i) + 0.12, 0.07, trim); });
  rvgLedge(K, L, T - 0.25, T + 0.3, 0.3, trim); rvgLedge(K, L, T + 0.3, T + 0.75, 0.82, trim); const y = T + 0.75; kitFine(K, () => { const n = sbRound(w / 1.3, 4, 20); for (let i = 0; i <= n; i++) { const p = 0.2 + (w - 0.4) * i / n; fykBox(K, p - 0.13, p + 0.13, -0.66, -0.3, T + 0.02, T + 0.29, shade(trim, 0.9), "flr"); } });
  if (v === 2) { rvgParapet(K, L, y, 0.75, wall, trim); for (const W of Fs) { const n = rvgBays(W, 3.5, 9), q = (W.t1 - W.t0) / n; for (let i = 0; i < n; i++) sbQ(W.G, W.t0 + q * i + 0.45, W.t0 + q * (i + 1) - 0.45, 0.02, y + 0.14, y + 0.62, shade(wall, 0.66)); } } else { rvgSkirt(K, y - 0.12, wall); fykHip(K, [0, w, 0, d], y - 0.12, 1.7, 0.02, K.roof, shade(trim, 0.8), 0.8); }
  for (const e of [0, 1]) { const p = e ? w - 2.6 : 0.6; if (e && w < 14) continue; fykStack(K, p, p + 2, d * 0.55, d * 0.55 + 0.8, y - 0.2, y + 3, wall, { cap: trim, pots: 5 }); }
  K.line = trim; fykDoor(K, { head: 1, stone: trim, wood: K.hue });
};

// ---- coalexchange ------------------------------------------------------------------------------------
// The coal exchange: a hall behind a row of giant columns, under a round dome of iron and glass that glows after dark. Its floor of merchants has no windows on the street but tall ones behind the columns. There is one in the town, so its model changes little: a dome on a tall or a low drum.
const rvgCoal: SbDraw = (b, _g, s, rnd) => {
  if (!b.floors) return;
  const K = rvnStart(b, s, rnd, { open: true, gh: 4.4, fh: 4 }), { w, d, wall, trim, F, h1 } = K, T = houseY(K, b.floors), N = K.N, L = rvgLine(K), Fs = rvgFaces(K, [0, 0], 0), H = T + 1.5, back = shade(wall, 0.82);
  // The columns stand at even spaces out from the door. What is left at either end is a plain pier with a niche of a window.
  const q = w < 26 ? 3.3 : 3.7, left = Math.floor((K.pd - q / 2 - 0.9) / q), right = Math.floor((w - K.pd - q / 2 - 0.9) / q), P = Array.from({ length: Math.max(0, left) + Math.max(0, right) + 2 }, (_, i) => K.pd - q / 2 + (i - Math.max(0, left)) * q), p0 = P[0] - 0.75, p1 = P[P.length - 1] + 0.75, sill = Math.max(K.sill, SB_G + 0.05);
  if (N) { fykMass(K, 0, w, N, d, SB_G, T, wall, { rows: 2, sd: ".", fr: ".", bare: true }); fykFloor(K, 0, w, shade(wall, 0.75)); for (const [a, z] of [[0, p0], [p1, w]]) fykMass(K, a, z, 0, N + 0.05, sill - 0.1, T, wall, { fr: ".", sd: ".", bare: true }); houseQuad(K, [p0, 0, T - 0.02], [p1, 0, T - 0.02], [p1, N, T - 0.02], [p0, N, T - 0.02], [0, 0, -1], shade(wall, 0.6)); sbQ(F, p0, p1, 0.02 - N, K.ky + 0.5, T, back); }
  else rvgBody(K, SB_G, T, wall, { rows: 2 });
  for (let i = 0; i + 1 < P.length; i++) { const t = (P[i] + P[i + 1]) / 2, door = Math.abs(t - K.pd) < 0.5, u = door ? K.ky + 0.9 : SB_G + 1.5, v = T - 0.7; sbPic(F, t - 0.85, t + 0.85, 0.06 - N, u, v, SB_ARCHED, trim, K.cell++); }
  for (const [a, z] of [[0, p0], [p1, w]]) if (z - a > 1.9) sbPic(F, (a + z) / 2 - 0.6, (a + z) / 2 + 0.6, 0.05, h1 + 0.2, h1 + 2.4, RVG_HOODED, trim, K.cell++);
  for (const p of P) { const n = N ? 0.5 : -0.02, r = N ? 0.44 : 0.3; if (p < 0.6 || p > w - 0.6) continue; fykPipe(K, p, n, sill, T - 0.3, r, trim, 7); kitFine(K, () => { fykBox(K, p - r - 0.12, p + r + 0.12, Math.max(-0.33, n - r - 0.12), n + r + 0.1, T - 0.42, T, trim, "flru"); fykBox(K, p - r - 0.1, p + r + 0.1, Math.max(-0.33, n - r - 0.1), n + r + 0.1, sill, sill + 0.35, trim, "flrt"); }); }
  for (const W of Fs) if (!W.main) { const n = rvgBays(W, 4, 4); rvgRow(K, { ...W, t0: W.t0 + 0.6, t1: W.t1 - 0.6 }, n, 1.5, SB_G + 2, T - 0.9, SB_ARCHED, trim); }
  rvgBody(K, T, H, wall, { k: "plain" }); rvgLedge(K, L, T, T + 0.3, 0.1, trim); rvgLedge(K, L, H - 0.35, H, 0.6, trim); rvgParapet(K, L, H, 0.5, wall, trim);
  // The dome, on a drum with lit windows.
  const r = Math.min(6.2, w * 0.27, (d - 1.4) / 2), cp = w / 2, cn = Math.min(d - r - 0.4, Math.max(r + 0.7, d * 0.52)), m = 12, y1 = H + (K.Mi(1, 2) ? 2.2 : 1.6), R = rvgRing(cp, cn, r, m); fykCurve(K, R, H, y1, wall, { k: "plain" }); for (let i = 0; i < m; i++) { const G = fykFace(K, R[i][0], R[i][1], R[i + 1][0], R[i + 1][1]); if (G.on < 0.3) rvgShine(G, G.L * 0.24, G.L * 0.76, 0.03, H + 0.7, y1 - 0.3, RVG_VAULT); }
  rvgLedge(K, R, y1 - 0.2, y1 + 0.1, 0.25, trim); rvgDome(K, cp, cn, r, y1 + 0.1, r * 0.92, RVG_ROUND, RVG_VAULT, { seg: m, glass: true, rib: 0x4c5a58 }); const y2 = y1 + r * 0.92 - 0.15; fykCurve(K, rvgRing(cp, cn, r * 0.17, 6), y2 - 0.3, y2 + 1.1, trim, { k: "plain" }); fykLid(K, rvgRing(cp, cn, r * 0.17, 6), [cp, cn], y2 + 1.1, [[1, 0], [0.6, 0.55], [0, 0.8]], K.roof, { e: 0.15 }); rvgFinial(K, cp, cn, y2 + 1.8, 1.2);
  fykDoor(K, { wood: K.hue, stone: shade(wall, 0.9), hood: false });
};

// ---- ironstore ---------------------------------------------------------------------------------------
// A department store: four floors of plate glass between thin iron columns, with a line of gaslight under every ceiling. A round corner under a dome stands at the end that is free, and a store between two neighbours has a round gable in the middle. The model changes the dome, the gable and how wide the bays are.
const rvgStore: SbDraw = (b, _g, s, rnd) => {
  if (!b.floors) return;
  const K = rvnStart(b, s, rnd, { gh: 4.3, fh: 3.5 }), { w, d, h1, wall, trim, M, Mi } = K, f = b.floors, T = houseY(K, f), e = rvgCorner(K), c = 2.5, m = 4, ok = e >= 0 && (e ? K.q1 < w - c - 0.1 : K.q0 > c + 0.1), cut: RvgCut = ok ? (e ? [0, c] : [c, 0]) : [0, 0], L = rvgLine(K, cut, m), Fs = rvgFaces(K, cut, ok ? 0.12 : 0.2), hue = Math.max(0, RVN_SHOPS.indexOf(b.accent)), glass: SbCrop = [sbVar(FACADE.VICT_SHOPWIN, hue), 9, 30, 119, 106], pitch = 2.9 + M(2) * 0.7;
  rvgBody(K, SB_G, T, wall, { cut, m, k: "plain", rows: f });
  const floor = (G: SbFace, a: number, z: number, n: number, main: boolean) => { const q = (z - a) / n; for (let i = 0; i < f; i++) { const y = houseY(K, i), v = houseY(K, i + 1) - (i ? 0.32 : 1.02), u = y + (i ? 0.38 : 0.55); for (const [x0, x1] of main && !i ? houseLess(a, z, [{ a: K.q0 - 0.08, z: K.q1 + 0.08, u: 0, v: 9, k: "" }], 0, 1) : [[a, z]]) { const k = sbRound((x1 - x0) / q, 1), g = (x1 - x0) / k; if (x1 - x0 < 0.5) continue; for (let j = 0; j < k; j++) sbPic(G, x0 + g * j + 0.05, x0 + g * (j + 1) - 0.05, 0.03, u, v - 0.5, glass, 0xffffff, K.cell++); rvgShine(G, x0 + 0.05, x1 - 0.05, 0.03, v - 0.5, v, RVG_OPAL); if (!i) sbQ(G, x0, x1, 0.045, y, u, K.hue); kitFine(K, () => sbQ(G, x0, x1, 0.05, v - 0.55, v - 0.47, wall)); } }
    for (let j = 0; j <= n; j++) { const t = a + q * j; for (const [u, v] of main && t > K.q0 - 0.1 && t < K.q1 + 0.1 ? [[K.ky, T]] : [[SB_G, T]]) { sbQ(G, t - 0.1, t + 0.1, 0.095, u, v, trim); kitFine(K, () => { for (let i = 1; i <= f; i++) { const y = houseY(K, i) - (i === 1 ? 1.05 : 0.36); sbQ(G, t - 0.2, t + 0.2, 0.12, y - 0.16, y, trim); } }); } } };
  for (const W of Fs) floor(W.G, W.t0, W.t1, rvgBays(W, pitch, 11), W.main); if (ok) { const A = e ? L.slice(L.findIndex((q) => q[0] === w - c), L.findIndex((q) => q[0] === w - c) + m + 1) : L.slice(rvgStreet(K, 0) ? 1 : 0, (rvgStreet(K, 0) ? 1 : 0) + m + 1); for (let i = 0; i < m; i++) { const G = fykFace(K, ...A[i], ...A[i + 1]); floor(G, 0, G.L, 1, false); } }
  rvgLedge(K, L, h1 - 0.98, h1 - 0.08, 0.14, K.hue); for (let i = 2; i < f; i++) rvgLedge(K, L, houseY(K, i) - 0.3, houseY(K, i) + 0.3, 0.13, wall); rvgLedge(K, L, T - 0.28, T + 0.35, 0.16, wall); rvgLedge(K, L, T + 0.35, T + 0.65, 0.55, trim); rvgParapet(K, L, T + 0.65, 0.7, wall, trim);
  const y = T + 1.3, lead = lerpColor(K.roof, 0x6a8a84, 0.55);
  if (ok) {
    const r = 2.3, p = e ? w - c : c, n = c, R = rvgRing(p, n, r), v = Mi(1, 3); fykCurve(K, R, T + 0.4, y + 1.7, wall, { k: "plain" }); for (let i = 0; i < 8; i++) { const G = fykFace(K, ...R[i], ...R[i + 1]); rvgShine(G, G.L * 0.2, G.L * 0.8, 0.03, y + 0.3, y + 1.4, RVG_OPAL); } rvgLedge(K, R, y + 1.55, y + 1.85, 0.3, trim);
    const h = [2.6, 3.8, 3.4][v]; rvgDome(K, p, n, r, y + 1.85, h, [RVG_ROUND, RVG_BULB, RVG_TALL][v], lead, { rib: RVG_GILT }); rvgFinial(K, p, n, y + 1.75 + h, 1.7);
  } else {
    // (The gable stands clear of the entrance's own board, over the parapet in the middle of the front.)
    const g = Math.min(4, w * 0.22), r = Mi(1, 2) ? g : g * 0.72, B = towerCurve(w / 2 - g, w / 2 + g, y + 0.5, r, 8), I = towerCurve(w / 2 - g * 0.78, w / 2 + g * 0.78, y + 0.5, r * 0.78, 8); fykMass(K, w / 2 - g, w / 2 + g, -0.12, 0.7, T + 0.65, y + 0.5, wall, { k: "plain", bare: true }); fykRoof(K, "N", B, -0.12, 0.7, { fo: 0.16, bo: 0.05, e0: 0.05, e1: 0.05, th: 0.22, c: trim, edge: trim, end: wall, lines: "none" });
    for (let i = 0; i < 8; i++) houseTri(K, [w / 2, -0.17, y + 0.5], [I[i][0], -0.17, I[i][1]], [I[i + 1][0], -0.17, I[i + 1][1]], [0, -1, 0], RVG_OPAL, KIT_SHINE); for (const i of [2, 4, 6]) fykBar(K, [w / 2, -0.2, y + 0.5], [I[i][0], -0.2, I[i][1]], 0.12, wall); rvgFinial(K, w / 2, 0.2, y + 0.7 + r, 1.2);
  }
  fykDoor(K, { wood: K.hue, hood: false });
};

// ---- terracottaclock ---------------------------------------------------------------------------------
// Offices of red moulded clay: tall piers, a row of round arches under the eaves and a square clock tower. The tower stands at the free end, or on some wide fronts between two neighbours in the middle. Its shapes: a shaped gable at the other end; a pair of small gables; a plain steep roof.
const rvgClay: SbDraw = (b, _g, s, rnd) => {
  if (!b.floors) return;
  const K = rvnStart(b, s, rnd, { gh: 4.2, fh: 3.4 }), { w, d, h1, wall, F, M } = K, f = b.floors, T = houseY(K, f), Fs = rvgFaces(K, [0, 0], 0), L = rvgLine(K), buff = 0xd8b090, e = rvgTowerEnd(K), mid = rvgCorner(K) < 0 && w > 20 && M(1) < 0.45, k = Math.min(4.6, w * 0.3), t0 = mid ? Math.max(3, Math.min(w - 3 - k, w / 2 - k / 2)) : e ? w - k : 0, t1 = t0 + k, st = !mid && rvgStreet(K, e), v = b.model % 3;
  rvgBody(K, SB_G, T, wall, { rows: f, k: "brick" });
  // The bays run between the tower and the ends of the front.
  const own = Fs.flatMap((W): RvgFront[] => (W.main ? houseLess(0, w, [{ a: t0, z: t1, u: 0, v: 9, k: "" }], 0, 1).map(([a, z]) => ({ ...W, t0: a, t1: z })) : [st && W.G.which === (K.left === (e === 0) ? 1 : 2) ? { ...W, t0: k } : W])).filter((W) => W.t1 - W.t0 > 1.6);
  for (const W of own) { const n = rvgBays(W, 2.7), q = (W.t1 - W.t0) / n; for (let i = 1; i < f; i++) { const y = houseY(K, i); if (i === f - 1) rvgRow(K, W, n, q - 0.5, y + 0.4, y + 3, SB_ARCHED, shade(wall, 1.12)); else rvgRow(K, W, n, Math.min(1.9, q - 0.7), y + 0.6, y + 2.75, RVG_FRAMED, buff); } for (let j = 0; j <= n; j++) { const t = Math.max(W.t0 + 0.2, Math.min(W.t1 - 0.2, W.t0 + q * j)); sbQ(W.G, t - 0.2, t + 0.2, 0.09, h1 + 0.2, T - 0.2, shade(wall, 1.1)); } }
  for (const W of Fs) for (const [a, z] of W.main ? houseLess(0.3, w - 0.3, [{ a: K.q0 - 0.15, z: K.q1 + 0.15, u: 0, v: 9, k: "" }], 0, 1) : [[0.3, d - 0.3]]) { const n = sbRound((z - a) / 2.9, 1, 9), q = (z - a) / n; if (z - a < 1) continue; const G = W.G; for (let i = 0; i < n; i++) { const x0 = a + q * i + 0.2, x1 = a + q * (i + 1) - 0.2, y1 = h1 - 0.75; if (b.shop) sbPic(G, x0, x1, 0.03, SB_G + 0.55, y1, [sbVar(FACADE.VICT_SHOPWIN, b.shop % 4), 9, 30, 119, 106], 0xffffff, K.cell++); else sbPic(G, x0, x1, 0.03, SB_G + 0.9, y1, KIT_LIGHT, 0xffffff, K.cell++); kitFine(K, () => { sbArch(G, x0, x1, y1 - 0.65, 0.6, y1 + 0.02, 0.05, shade(wall, 1.05), 4); sbQ(G, (x0 + x1) / 2 - 0.04, (x0 + x1) / 2 + 0.04, 0.045, SB_G + 0.9, y1 - 0.1, buff); }); } }
  rvgStripe(K, Fs, SB_G, SB_G + 0.5, 0x6f625a, 0.06); rvgLedge(K, L, h1 - 0.12, h1 + 0.2, 0.18, buff); rvgLedge(K, L, houseY(K, f - 1) - 0.05, houseY(K, f - 1) + 0.2, 0.13, buff); rvgLedge(K, L, T - 0.2, T + 0.2, 0.37, shade(wall, 1.12));
  const rise = Math.min(4, d * 0.32); rvnRoof(K, T + 0.12, rise, { stacks: [mid || e === 1, mid || e === 0], pots: 4 });
  const gable = (p: number, g: number, h: number) => { const y = T + 0.2, H: FykLine = [[p - g, y + 0.7], [p - g * 0.7, y + 0.9], [p - g * 0.62, y + h * 0.55], [p - g * 0.36, y + h * 0.66], [p - g * 0.3, y + h * 0.95], [p, y + h * 1.12], [p + g * 0.3, y + h * 0.95], [p + g * 0.36, y + h * 0.66], [p + g * 0.62, y + h * 0.55], [p + g * 0.7, y + 0.9], [p + g, y + 0.7]]; fykRoof(K, "N", H, -0.1, 0.35, { fo: 0.1, bo: 0.02, e0: 0, e1: 0, th: 0.18, c: buff, edge: buff, end: wall, base: T, lines: "none" }); fykRoof(K, "N", houseGable(p - g * 0.6, p + g * 0.6, y, h * 0.8), 0.3, d * 0.45, { fo: 0, bo: 0, e0: 0, e1: 0, end: null, lines: "none" }); sbPic(F, p - g * 0.32, p + g * 0.32, 0.15, y + 0.3, y + h * 0.62, SB_ARCHED, buff, K.cell++); };
  if (v < 2) { const A = own[0], z = A.t1 - A.t0, g = v ? 1.7 : Math.min(2.9, z * 0.4), at = v && z > 9 ? [0.27, 0.73] : [mid ? 0.5 : e ? 0.02 + g / z : 0.98 - g / z]; for (const u of mid ? [0.5] : at) gable(A.t0 + z * u, g, v ? 3 : 4.4); if (mid && own[1]?.main) gable((own[1].t0 + own[1].t1) / 2, Math.min(g, (own[1].t1 - own[1].t0) / 2), v ? 3 : 4.4); }
  // The tower: a plain shaft with one light a storey, the clock over the roof, and a steep cap between four pinnacles.
  const o = 0.35, a = t0 + (st && !e ? -o : mid || e ? 0 : 0.06), z = t1 + (st && e ? o : mid || !e ? 0 : -0.06), n1 = k - o, y0 = SB_LOW + 0.05, Y = T + 5.6 + M(3) * 1.2, c = (a + z) / 2, cn = (n1 - o) / 2, hot = shade(wall, 1.06), half = (z - a) / 2;
  fykMass(K, a, z, -o, n1, y0, T, hot, { k: "brick", parts: st ? (e ? "fr" : "fl") : "flr", bare: true, fr: ".", sd: "." }); fykMass(K, a, z, -o, n1, T, Y, hot, { k: "brick", parts: "fblr", bare: true, fr: ".", sd: "." }); fykBox(K, a, z, -o, 0, y0 - 0.02, y0 + 0.02, shade(wall, 0.6), "u");
  for (let i = 1; i < f; i++) { const y = houseY(K, i); sbPic(F, c - 0.55, c + 0.55, o + 0.05, y + 0.6, y + 2.6, i === f - 1 ? SB_ARCHED : RVG_FRAMED, buff, K.cell++); } for (const x of [a + 0.25, z - 0.25]) sbQ(F, x - 0.24, x + 0.24, o + 0.05, y0, Y - 0.2, shade(wall, 1.18));
  if (st) { const G = houseEnd(K, e); for (let i = 1; i < f; i++) { const y = houseY(K, i); sbPic(G, cn - 0.55, cn + 0.55, o + 0.05, y + 0.6, y + 2.6, i === f - 1 ? SB_ARCHED : RVG_FRAMED, buff, K.cell++); } for (const x of [-o + 0.25, n1 - 0.25]) sbQ(G, x - 0.24, x + 0.24, o + 0.05, y0, Y - 0.2, shade(wall, 1.12)); }
  const S: FykPath = [[a, n1], [a, -o], [z, -o], [z, n1], [a, n1]], yc = Y - 1.75; rvgLedge(K, S, T + 1.4, T + 1.7, 0.1, buff); rvgLedge(K, S, Y - 0.15, Y + 0.25, 0.28, buff); rvgClock(K, c, -o, yc, 1.15, 0); rvgClock(K, a, cn, yc, 1.15, -1); rvgClock(K, z, cn, yc, 1.15, 1); sbPic(F, c - 0.5, c + 0.5, o + 0.05, T + 1.75, yc - 1.3, KIT_LIGHT, 0xffffff, K.cell++);
  const B = [a + 0.25, z - 0.25, -o + 0.25, n1 - 0.25] as const, h = 5 + M(4); fykTaper(K, B, Y + 0.25, [c - half * 0.5, c + half * 0.5, cn - half * 0.5, cn + half * 0.5], Y + 0.25 + h * 0.42, K.roof, {}); fykTaper(K, [c - half * 0.5, c + half * 0.5, cn - half * 0.5, cn + half * 0.5], Y + 0.25 + h * 0.42, [c - 0.04, c + 0.04, cn - 0.04, cn + 0.04], Y + 0.25 + h, K.roof, {}); rvgFinial(K, c, cn, Y + 0.2 + h, 1.1);
  for (const [p, n] of [[a + 0.3, -o + 0.3], [z - 0.3, -o + 0.3], [a + 0.3, n1 - 0.3], [z - 0.3, n1 - 0.3]]) { fykBox(K, p - 0.28, p + 0.28, n - 0.28, n + 0.28, Y + 0.25, Y + 1.2, buff, "flrb"); fykTaper(K, [p - 0.32, p + 0.32, n - 0.32, n + 0.32], Y + 1.2, [p - 0.02, p + 0.02, n - 0.02, n + 0.02], Y + 2.2, buff, {}); }
  K.line = buff; fykDoor(K, { head: 2, stone: buff });
};

// ---- glassarcade -------------------------------------------------------------------------------------
// An arcade: two tall arches in a plain front, each the mouth of a passage of shops that runs back through the block under a lamplit ceiling, and over the roof the long glass vault that lights them. The arches stand either side of the door, or both on one side of it where the door is near an end. Its shapes: a round vault set back from the front; one that comes out to it; a glass roof with a ridge.
const rvgArcade: SbDraw = (b, _g, s, rnd) => {
  if (!b.floors) return;
  const K = rvnStart(b, s, rnd, { gh: 5.2, fh: 3.3 }), { w, d, h1, wall, trim, F } = K, f = b.floors, T = houseY(K, f), L = rvgLine(K), Fs = rvgFaces(K, [0, 0], 0.3), v = b.model % 3, two = w - K.q1 - 0.75 >= 2.5, A: (readonly [number, number])[] = [];
  { const lo = 0.55, a = K.q0 - 0.3 - lo, z = w - K.q1 - 0.85; if (two) { const g = Math.min(4.2, a, z); A.push([K.q0 - 0.3 - g, K.q0 - 0.3], [K.q1 + 0.3, K.q1 + 0.3 + g]); } else { const g = Math.min(4.2, (a - 0.6) / 2); A.push([K.q0 - 0.9 - 2 * g, K.q0 - 0.9 - g], [K.q0 - 0.3 - g, K.q0 - 0.3]); } }
  // The ground floor, open at the arches.
  fykMass(K, 0, w, 0, d, SB_G, h1, wall, { parts: "blr", fr: ".", sd: ".", bare: true, k: "plain" }); const ys = h1 - 0.55, H: FykPane[] = A.map(([a, z]) => ({ a, z, u: 0, v: 99, k: "" })); for (const [a, z] of houseLess(0, w, H, 0, 1)) fykSkinQ(F, a, z, 0, SB_G, h1, wall, "plain"); fykSolid(K, "fb", 0, w, 0, d, h1, T);
  const D = d - 0.4; for (const [a, z] of A) {
    const r = Math.min(1.7, (z - a) / 2), y1 = ys, in2 = shade(wall, 0.9); sbArch(F, a, z, y1 - r, r, h1, 0, wall, 6); houseQuad(K, [a, 0, SB_G + 0.02], [z, 0, SB_G + 0.02], [z, D, SB_G + 0.02], [a, D, SB_G + 0.02], [0, 0, 1], 0xa89a80); rvgGlow(K, [a, 0.35, y1], [z, 0.35, y1], [z, D, y1], [a, D, y1], [0, 0, -1], RVG_OPAL); rvgGlow(K, [a, D, SB_G], [z, D, SB_G], [z, D, y1], [a, D, y1], [0, -1, 0], RVG_ETCHED); houseQuad(K, [a, 0.35, y1 - 0.01], [z, 0.35, y1 - 0.01], [z, 0.35, h1], [a, 0.35, h1], [0, 1, 0], in2);
    for (const G of [fykFace(K, a, 0, a, D), fykFace(K, z, D, z, 0)]) { const n = 3, l = G.L / n; sbQ(G, 0, G.L, 0, SB_G, y1, in2); for (let i = 0; i < n; i++) { sbPic(G, l * i + 0.35, l * (i + 1) - 0.35, 0.03, SB_G + 0.6, SB_G + 3, [sbVar(FACADE.VICT_SHOPWIN, i), 9, 30, 119, 106], 0xffffff, K.cell++); rvgShine(G, l * i + 0.35, l * (i + 1) - 0.35, 0.03, SB_G + 3, SB_G + 3.5, RVG_OPAL); } }
    // A stone arch with its keystone, and iron tracery in its head.
    const m = (a + z) / 2, O = towerCurve(a - 0.32, z + 0.32, y1 - r, r + 0.32, 6), I = towerCurve(a, z, y1 - r, r, 6); for (let i = 0; i < 6; i++) houseQuad(K, [O[i][0], -0.06, O[i][1]], [O[i + 1][0], -0.06, O[i + 1][1]], [I[i + 1][0], -0.06, I[i + 1][1]], [I[i][0], -0.06, I[i][1]], [0, -1, 0], trim); for (const [x0, x1] of [[a - 0.32, a], [z, z + 0.32]]) fykBox(K, x0, x1, -0.06, 0, SB_G, y1 - r, trim, "flr"); fykBox(K, m - 0.25, m + 0.25, -0.16, 0, y1 - 0.12, h1 + 0.02, trim, "flru");
    fykBox(K, a, z, 0.12, 0.2, y1 - r - 0.09, y1 - r + 0.09, RVG_IRON, "fu"); kitFine(K, () => { for (const i of [1, 2, 3, 4, 5]) fykBar(K, [m, 0.16, y1 - r], [I[i][0], 0.16, I[i][1]], 0.07, RVG_IRON); });
  }
  // Shop windows fill what is left of the front.
  for (const [x0, x1] of houseLess(0.4, w - 0.4, [{ a: Math.min(A[0][0], K.q0) - 0.5, z: Math.max(A[1][1], K.q1) + 0.5, u: 0, v: 9, k: "" }], 0, 1)) { const n = sbRound((x1 - x0) / 3.2, 1, 5); if (x1 - x0 > 1.5) rvgRow(K, { G: F, t0: x0, t1: x1, main: true }, n, 2.8, SB_G + 0.6, SB_G + 3.7, [sbVar(FACADE.VICT_SHOPWIN, b.shop % 4), 9, 30, 119, 106], 0xffffff); }
  for (const W of Fs) if (!W.main) { const n = rvgBays(W, 3.4, 4); rvgRow(K, W, n, 2.6, SB_G + 0.6, SB_G + 3.7, [sbVar(FACADE.VICT_SHOPWIN, b.shop % 4), 9, 30, 119, 106], 0xffffff); }
  rvgBody(K, h1, T, wall, { rows: f - 1 }); for (const W of Fs) { const n = rvgBays(W, 2.7); for (let i = 1; i < f; i++) { const y = houseY(K, i); rvgRow(K, W, n, 1.4, y + 0.6, y + 2.75, i === 1 ? SB_ARCHED : RVG_FRAMED, trim); } } rvgLedge(K, L, h1, h1 + 0.28, 0.16, trim); rvgLedge(K, L, T - 0.1, T + 0.35, 0.5, trim); rvgParapet(K, L, T + 0.35, 0.65, wall, trim);
  // The vault, over the passages.
  const c = (A[0][0] + A[1][1]) / 2, g = Math.min(3.6, (A[1][1] - A[0][0]) / 2, c - 0.4, w - c - 0.4), y = T + 1.7, n0 = v === 1 ? 0.3 : 1.2, shape = (k: number): FykLine => (v === 2 ? Array.from({ length: 9 }, (_, i) => [c - g * k + g * k * i / 4, y + g * k * 0.95 * (1 - Math.abs(i / 4 - 1))] as const) : towerCurve(c - g * k, c + g * k, y, g * k * 0.85, 8)), V = shape(1), E = shape(0.86); fykMass(K, c - g, c + g, n0, d - 0.3, T + 0.35, y, trim, { k: "plain", parts: "flrb", bare: true, fr: ".", sd: "." }); houseTop(K, y + g);
  for (let i = 0; i < 8; i++) { const [p, u] = V[i], [q, z] = V[i + 1], h: FykP = [u - z, 0, q - p], k = shade(RVG_VAULT, i % 2 ? 1.05 : 0.97); rvgGlow(K, [p, n0, u], [q, n0, z], [q, d - 0.3, z], [p, d - 0.3, u], h, k); houseTri(K, [c, n0, y], [p, n0, u], [q, n0, z], [0, -1, 0], RVG_OPAL, KIT_SHINE); houseTri(K, [c, d - 0.3, y], [p, d - 0.3, u], [q, d - 0.3, z], [0, 1, 0], RVG_VAULT);
    houseQuad(K, [p, n0 - 0.06, u], [q, n0 - 0.06, z], [E[i + 1][0], n0 - 0.06, E[i + 1][1]], [E[i][0], n0 - 0.06, E[i][1]], [0, -1, 0], trim); if (i && i % 2 === 0) fykBar(K, [c, n0 - 0.05, y], [E[i][0], n0 - 0.05, E[i][1]], 0.1, trim); }
  kitFine(K, () => { for (let j = 0; j <= 5; j++) { const n = n0 + 0.05 + (d - 0.4 - n0) * j / 5; for (let i = 0; i < 8; i++) { const [p, u] = V[i], [q, z] = V[i + 1]; houseQuad(K, [p, n, u + 0.05], [q, n, z + 0.05], [q, n + 0.14, z + 0.05], [p, n + 0.14, u + 0.05], [u - z, 0, q - p], trim); } } });
  K.line = trim; fykDoor(K, { head: 1, stone: trim, wood: K.hue });
};

const RVG_DOOR: BuildingType["entries"] = [{ e: [ENTRY.flush, 5], w: 3 }, { e: [ENTRY.flush, 2], w: 1 }], RVG_STEP: BuildingType["entries"] = [{ e: [ENTRY.flush, 5], w: 2 }, { e: [ENTRY.stoop, 5, 1, 0.35], w: 1 }, { e: [ENTRY.recess, 5, 0, 0.6], w: 1.5 }];
const RVG_HALL: BuildingType["entries"] = [{ e: [ENTRY.recess, 5, 2, 2.4], w: 3 }, { e: [ENTRY.recess, 5, 0, 2.4], w: 1 }];

export const RAVENGRAND_TYPES: Record<string, BuildingType> = {
  ginpalace: { draw: rvgGin, years: [1830, 1901], width: [6.5, 13], depth: [8.5, 14], floors: [3, 4], mats: ["brick", "stucco"], shop: "always", entries: RVG_DOOR },
  gothicchambers: { draw: rvgGothic, years: [1855, 1880], width: [11, 26], depth: [10, 14.2], floors: [3, 5], mats: ["brick"], mid: true, entries: RVG_STEP },
  palazzobank: { draw: rvgPalazzo, years: [1825, 1885], width: [11, 26], depth: [10, 14.2], floors: [3, 4], mats: ["stone"], mid: true, entries: RVG_STEP },
  coalexchange: { draw: rvgCoal, years: [1846, 1870], width: [18, 34], depth: [11, 20], floors: [2, 2], mats: ["stone"], mid: true, entries: RVG_HALL },
  ironstore: { draw: rvgStore, years: [1868, 1901], width: [12, 32], depth: [10, 14.2], floors: [4, 4], mats: ["metal", "stone"], shop: "always", mid: true, entries: RVG_DOOR },
  terracottaclock: { draw: rvgClay, years: [1884, 1901], width: [13, 32], depth: [10, 14.2], floors: [4, 5], mats: ["brick"], shop: "may", mid: true, entries: RVG_DOOR },
  glassarcade: { draw: rvgArcade, years: [1851, 1890], width: [12.5, 24], depth: [10, 14.2], floors: [3, 4], mats: ["stone", "brick"], shop: "always", mid: true, entries: RVG_DOOR },
};
