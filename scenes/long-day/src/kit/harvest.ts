// What the harvest style's buildings are drawn with, that they call too often to be drawn from a table (docs/building-tables.md).
// Their designs are in src_world/designs/harvest/.
import type { Batch } from "../geom.ts";
import type { Rand } from "../rng.ts";
import type { SbCrop, SbFace, SbRect } from "../streetblocks.ts";
import type { Building, Flank } from "../streetbuild.ts";
import type { Entry } from "../streetdoors.ts";
import type { ShopSkin } from "./shop.ts";
import { frontRect } from "../citykit.ts";
import { lerpColor, shade } from "../colour.ts";
import { WALLS } from "../contents.ts";
import { FACADE } from "../facadetiles.ts";
import { PLACED, toTile } from "../placed.ts";
import { SB_G, SB_LOW, sbEntry, sbFace, sbFlat, sbLot, sbModel, sbPic, sbQ, sbRound, sbSeam, sbVar, sbWall } from "../streetblocks.ts";
import { drawEntry, entryCut, entryOf } from "../streetdoors.ts";
import { HOUSE_GLASS, houseArc, houseBand, houseEnd, houseEven, houseFlat, houseGlow, houseHi, houseHoles, houseHoleW, houseInsetPast, houseLess, houseLo, houseOut, houseQuadTag, houseRow, houseTop, houseTriTag } from "./house.ts";
import { KIT_LIGHT, kitFine, kitFineIn, kitLight } from "./kit.ts";
import { SHOP_BARS, SHOP_FRAME, SHOP_PANE, shopGlass, shopOut, shopOutline, shopPoly } from "./shop.ts";

export type HvhPt = readonly [p: number, n: number, y: number];
export type HvhLine = readonly (readonly [x: number, y: number])[];
export type HvhSkin = "clap" | "shingle" | "board" | "metal" | "stone" | "brick" | "plain";
interface HvhHole { a: number; z: number; u: number; v: number; k: string; s?: number }   // (s: how wide its shutters are)
interface HvhWall { F: SbFace; o: number; a: number; z: number; u: number; v: number; H: HvhHole[]; side?: boolean }
export interface HvhKit {
  b: Building; s: Batch; M: (k: number) => number; Mi: (k: number, n: number) => number;
  R: SbRect; F: SbFace; w: number; d: number; rear: number; cell: number;   // (F: the front's face, along p. rear: how far in a roof may reach at the back)
  a: number; z: number; W: number;                             // where the house's body begins and ends along p, and its width
  E: Entry | null; pd: number; q0: number; q1: number;         // the entrance, the door's middle, and the stretch of the front it takes
  near: number;                                                // as far along the front as something may stand out before the wall beside the door
  ky: number; h1: number; fh: number; top: number;             // the height nothing hangs under at the door, the ground floor's ceiling, an upper storey's height, and the walls' top
  ends: readonly [Flank, Flank]; left: boolean; room: number;  // (room: how far something may stand out before the front at the ground)
  eave: number;                                                // the top of the wall behind the porch, where that is low
  hides: (readonly [p0: number, p1: number, n0: number, n1: number, u: number, v: number])[];   // (what stands before the walls: hvhHide)
  planes: { k: string; at: number; a: number; z: number; u: number; v: number }[]; big: boolean; many: boolean; era: 0 | 1 | 2;   // (era: before 1885, before 1950, and since)
  skin: HvhSkin; boards: boolean; sh: boolean;                 // the walls' cladding, whether they have corner boards and a frieze, and whether the windows have shutters
  wall: number; two: number; trim: number; shut: number; roof: number; bar: number; stone: number; brick: number; leaf: number;   // the wall, a second wall, the trim, shutters, the roof, window frames, fieldstone, the chimneys and the vines
}
const HVH_SASH: SbCrop = [sbVar(FACADE.VICT_SASH, 3), 42, 24, 87, 96], HVH_TWO: SbCrop = [FACADE.VICT_SASH, 44, 24, 84, 98];   // a plain pane, a sash of small panes and one of four, all lit in warm light
function hvhStart(b: Building, s: Batch, rnd: Rand, big = false, tall = 0): HvhKit {
  const { M, Mi } = sbModel(b), R = sbLot(b), F0 = sbFace(b, s, R, 0), w = F0.L, E = entryOf(b), door = b.door - b.a0, left = door > w / 2 - 0.01, k = E ? [E.keep[0] - b.a0, E.keep[1] - b.a0] : [door - 0.85, door + 0.85];
  const F = left ? F0 : { ...F0, a: R.a1, da: -1, c0: F0.c1, c1: F0.c0 }, [q0, q1] = left ? k : [w - k[1], w - k[0]], ky = E ? E.top + 0.58 : SB_G + 3.03;
  const ends: readonly [Flank, Flank] = left ? [b.flank[0], b.flank[1]] : [b.flank[1], b.flank[0]], set = (e: 0 | 1) => Math.max(0, Math.min(ends[e] === "party" ? 0 : 0.26, (e ? w - q1 : q0) - 0.1)), a = set(0), z = w - set(1), lum = kitLight(b.wall);
  // (Street trees and what the city hangs on a wall ask where the walls are, as facadeBox would tell them.)
  const r = frontRect(b.side, R.a0, R.a1, R.n0, R.n1); for (const [x, y] of [[r.x0, r.z1], [r.x1, r.z1], [r.x1, r.z0], [r.x0, r.z0]]) PLACED.foot.push(...toTile(x, y)); WALLS.at = { x0: r.x0, z0: r.z0, x1: r.x1, z1: r.z1, top: ky + 0.2 };
  const h1 = ky + 0.14 + tall, fh = 2.85, era = b.year < 1885 ? 0 : b.year < 1950 ? 1 : 2, far = (c: number) => Math.abs(kitLight(c) - lum), trim = far(b.trim) > 0.13 ? b.trim : lum > 0.7 ? shade(b.wall, 0.8) : 0xf2ecdc;
  const shut = [b.trim, b.accent].sort((p, q) => far(q) - far(p))[0], dark = lum > 0.5 ? 0x2f3f3a : 0xe8e0cc;
  return { b, s, M, Mi, R, F, w, d: b.d, rear: b.d + Math.min(0.28, Math.max(0.02, 13.95 - b.n0 - b.d)), cell: Math.floor(rnd() * 40), a, z, W: z - a, E, pd: left ? door : w - door, q0, q1, near: q0 - 0.16, ky, h1, fh, top: h1 + (b.floors - 1) * fh, ends, left, room: Math.max(0, b.n0 - 0.26), eave: 99, hides: [], planes: [], big, many: big || b.floors * w > 30, era,
    skin: b.mat === "stone" || b.mat === "brick" || b.mat === "metal" ? b.mat : b.mat === "wood" ? (b.year < 1945 ? "clap" : "board") : "plain", boards: b.mat === "wood" && b.year < 1970, sh: b.year < 1950 && b.mat !== "wood" && M(9) < 0.6, wall: b.wall, two: lum > 0.5 ? lerpColor(b.wall, 0x8a5a38, 0.42) : lerpColor(b.wall, 0xf0dcb0, 0.5), trim, shut: far(shut) > 0.25 ? shut : dark, roof: b.roof,
    bar: b.year < 1950 ? 0xf2eee2 : kitLight(b.trim) < 0.4 ? b.trim : 0x34393d, stone: lerpColor(0xc0a878, b.wall, 0.15), brick: b.mat === "stucco" ? shade(b.wall, 0.94) : M(8) < 0.5 ? 0xa05a3c : 0xb8a27a, leaf: lerpColor(0x6f8438, 0x8a8a3a, M(7)) };
}
// The place p for something round of radius r, moved in from the ends of the lot where it would pass them.
export const hvhWithin = (K: HvhKit, p: number, r: number) => { const a = houseLo(K, 0, 0, -1) + r, z = houseHi(K, K.w, 0, -1) - r; return a > z ? (a + z) / 2 : Math.max(a, Math.min(z, p)); };

// ---- faces -------------------------------------------------------------------------------------------
// Closes the slit between a wall whose top is at y and what stands on it. `k`, `at` and a..z are as houseInsetPast's.
function hvhLap(K: HvhKit, k: string, at: number, a: number, z: number, y: number) {
  const h = k === "l" ? -1 : k === "r" ? 1 : 0, v = k === "f" ? 1 : k === "b" ? -1 : 0; if (h) sbSeam(K.F, at, -z, at, -a, h, 0, y, 0.03); else sbSeam(K.F, a, -at, z, -at, 0, v, y, 0.03);
}

// ---- windows -------------------------------------------------------------------------------------------
// A window: a pane, which stays from afar, in its case, with shutters or a cap. The letters are houseHoles'.
export function hvhPane(K: HvhKit, F: SbFace, o: number, h: HvhHole, plain = false) {
  const { a, z, u, v, k } = h, m = (a + z) / 2, W = z - a, H = v - u, bar = K.bar, e = 0.075, pic = K.era === 2 ? KIT_LIGHT : K.era ? HVH_TWO : HVH_SASH; if (W < 0.2 || H < 0.2) return;
  if (k === "D") {   // A painted door under a strip of glass, with its step.
    sbQ(F, a, z, o + 0.044, u, v - 0.4, K.shut); kitFine(K, () => { sbQ(F, a - 0.12, z + 0.12, o + 0.03, u, v + 0.16, K.bar); sbPic(F, a, z, o + 0.044, v - 0.32, v, KIT_LIGHT, 0xffffff, K.cell++); sbQ(F, a - 0.16, z + 0.16, o + 0.2, SB_G, u, K.stone); sbFlat(F, a - 0.16, z + 0.16, o, o + 0.2, u, shade(K.stone, 1.1)); }); return;
  }
  if (k === "G") {   // A great window in a grid of bars.
    sbQ(F, a, z, o + 0.044, u, v, HOUSE_GLASS, houseGlow(K)); kitFine(K, () => { sbQ(F, a - 0.09, z + 0.09, o + 0.03, u - 0.09, v + 0.09, bar); const n = sbRound(W / 1.1, 1, 5), q = sbRound(H / 1.6, 1, 4); for (let i = 1; i < n; i++) sbQ(F, a + W * i / n - 0.035, a + W * i / n + 0.035, o + 0.058, u, v, bar); for (let i = 1; i < q; i++) sbQ(F, a, z, o + 0.066, u + H * i / q - 0.035, u + H * i / q + 0.035, bar); }); return;
  }
  if (k === "o") { const r = W / 2, y = (u + v) / 2, at = (q: number, n: number): [number, number][] => Array.from({ length: n }, (_, i) => [m + Math.cos((i + 0.5) / n * Math.PI * 2) * (r + q), y + Math.sin((i + 0.5) / n * Math.PI * 2) * (r + q)]); kitFine(K, () => houseFlat(K, F, o + 0.03, at(0.15, 8), K.bar)); houseFlat(K, F, o + 0.044, at(0, 6), 0xffffff, true); return; }
  if (k === "f") { houseFlat(K, F, o + 0.044, houseArc(m, W / 2, u, H, 4), 0xffffff, true); kitFine(K, () => { houseFlat(K, F, o + 0.03, houseArc(m, W / 2, u - 0.06, H, 5, 0.16), K.bar); for (const q of W > 1 ? [-0.4, 0, 0.4] : [0]) sbQ(F, m + q * W / 2 - 0.03, m + q * W / 2 + 0.03, o + 0.058, u, u + H * (q ? 0.88 : 0.97), K.bar); }); return; }
  if (k === "g") {   // Glass from floor to ceiling, a room's width to each picture.
    const r = sbRound(W / 4, 1); for (let i = 0; i < r; i++) sbPic(F, a + W * i / r, a + W * (i + 1) / r, o + 0.044, u, v, KIT_LIGHT, 0xffffff, K.cell++); kitFine(K, () => { sbQ(F, a - e, z + e, o + 0.03, u - 0.05, v + e, bar); const n = sbRound(W / 1.5, 1, 6); for (let i = 1; i < n; i++) sbQ(F, a + W * i / n - 0.04, a + W * i / n + 0.04, o + 0.058, u, v, bar); }); return;
  }
  const two = k === "p"; if (two) { sbPic(F, a, m - 0.06, o + 0.044, u, v, pic, 0xffffff, K.cell++); sbPic(F, m + 0.06, z, o + 0.044, u, v, pic, 0xffffff, K.cell++); } else sbPic(F, a, z, o + 0.044, u, v, k === "q" || k === "e" ? KIT_LIGHT : pic, 0xffffff, K.cell++);
  const arch = k === "a" || k === "l"; if (arch) { const m0 = K.s.mark(); houseFlat(K, F, o + 0.044, k === "l" ? [[a, v], [z, v], [m, v + W * 0.8]] : houseArc(m, W / 2, v, W / 2, 3), 0xffffff, true); if (K.many) K.s.fineFrom(m0); }
  kitFine(K, () => {
    sbQ(F, a - e, z + e, o + 0.03, u - e, v + (arch ? 0 : e), bar); if (arch) houseFlat(K, F, o + 0.03, k === "l" ? [[a - 0.12, v], [z + 0.12, v], [m, v + W * 0.8 + 0.2]] : houseArc(m, W / 2, v, W / 2, 3, 0.12), bar); if (plain) return;
    if (k === "q") { sbQ(F, a + W * 0.24 - 0.035, a + W * 0.24 + 0.035, o + 0.058, u, v, bar); sbQ(F, a + W * 0.76 - 0.035, a + W * 0.76 + 0.035, o + 0.058, u, v, bar); } else if (k === "e") for (const q of [0.33, 0.67]) sbQ(F, a + W * q - 0.025, a + W * q + 0.025, o + 0.058, u, v, bar);
    if (h.s) for (const q of [-1, 1]) { const t = q < 0 ? a - e - h.s : z + e; sbQ(F, t, t + h.s, o + 0.035, u - 0.04, v + 0.04, K.shut); } if (!arch && !K.many && K.era < 2 && (k === "w" || k === "p" || k === "t")) sbQ(F, a - 0.14, z + 0.14, o + 0.06, v + e, v + 0.2, K.trim);
  });
}
// The windows H of the wall at `at` that nothing told of covers. The wall is a front, or (`e`) an end of the house, along which the windows then run by depth.
function hvhSeen(K: HvhKit, H: HvhHole[], at: number, e?: 0 | 1): HvhHole[] {
  for (const [p0, p1, n0, n1, u, v] of K.hides) {
    const [a, z, q0, q1] = e === undefined ? [p0, p1, n0, n1] : [n0, n1, p0, p1]; if (!(e ? q1 > at + 0.07 && q0 < at : q0 < at - 0.07 && q1 > at)) continue;
    H = H.flatMap((h) => { const r = 0.09 + (h.s ?? 0); if (h.u >= v || h.v <= u || h.a - r >= z || h.z + r <= a) return [h]; return h.k !== "g" ? [] : houseLess(h.a, h.z, [{ a: a - 0.1, z: z + 0.1, u, v, k: "" }], h.u, h.v).filter(([p, q]) => q - p > 0.6).map(([p, q]) => ({ ...h, a: p, z: q })); });
  }
  return H;
}

// ---- masses ---------------------------------------------------------------------------------------------
// Cladding on a face, cropped from the tile of its kind where that has no window.
export function hvhClad(K: HvhKit, F: SbFace, t0: number, t1: number, o: number, y0: number, y1: number, c: number, k: HvhSkin) {
  if (t1 - t0 < 0.01 || y1 - y0 < 0.01) return; const L = t1 - t0, H = y1 - y0;
  if (k === "clap") sbQ(F, t0, t1, o, y0, y1, c, sbVar(FACADE.SIDING, 0), 0.02, 0.26, y0 / 3, H / 3); else if (k === "shingle") sbQ(F, t0, t1, o, y0, y1, c, sbVar(FACADE.SIDING, 3), 0.02, 0.13, y0 / 1.8, H / 1.8);
  else if (k === "stone") sbQ(F, t0, t1, o, y0, y1, c, sbVar(FACADE.VICT_PLAIN, 2), t0 / 4.6 + 9, L / 4.6, y0 / 4.6, H / 4.6); else if (k === "brick") sbQ(F, t0, t1, o, y0, y1, c, FACADE.VICT_PLAIN, t0 / 3.4 + 9, L / 3.4, y0 / 3.4, H / 3.4); else if (k === "board" || k === "metal") sbQ(F, t0, t1, o, y0, y1, c, sbVar(FACADE.INDUSTRIAL, 0), t0 / (k === "metal" ? 4 : 2.6) + 9, L / (k === "metal" ? 4 : 2.6), 0.1, 0.55); else sbQ(F, t0, t1, o, y0, y1, c);
}
export interface HvhSpec { fr?: string; sd?: string; parts?: string; top?: number; lv?: number[]; blind?: boolean; skin?: HvhSkin; boards?: boolean; foot?: boolean; frieze?: number; deco?: (W: HvhWall) => void }
// A solid with walls: its front's windows by `fr`, whose storeys "/" parts from the ground up, those of an end on a street by `sd`, and small ones on an end over a gap and on its back. A clapboard front gets corner boards, a frieze and a stone foot.
export function hvhMass(K: HvhKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c: number, o: HvhSpec = {}): HvhWall {
  n0 = houseOut(K, y0, n0); p0 = Math.max(0, p0); p1 = Math.min(K.w, p1); const w0 = p0, w1 = p1; if (n0 < -0.01) { if (K.ends[0] !== "street") p0 = Math.max(p0, 0.055); if (K.ends[1] !== "street") p1 = Math.min(p1, K.w - 0.055); if (y0 > 1) hvhShim(K, w0, w1, p0, p1, 0, n1, y0, shade(c, 0.85)); }
  const F = K.F, parts = o.parts ?? "fblr", rows = (o.fr ?? ".").split("/"), nr = rows.length, back: HvhWall = { F, o: -n0, a: p0, z: p1, u: y0, v: y1, H: [] }, skin = o.skin ?? K.skin; if (p1 - p0 < 0.2 || n1 - n0 < 0.2 || y1 - y0 < 0.05) return back; houseTop(K, y1);
  const lv = o.lv ?? (nr > 1 && y0 < 1 ? [y0, ...houseEven(K.h1, y1, nr - 1)] : houseEven(y0, y1, nr)), all = (R: readonly string[], t0: number, t1: number, door: boolean) => R.flatMap((r, i) => houseHoles(K, r, t0, t1, lv[Math.min(i, lv.length - 2)], lv[Math.min(i, lv.length - 2) + 1], door && i === 0));
  const dress = (V: HvhWall) => {
    const door = V.H.some((h) => h.k === "door"); if (o.foot !== false && y0 < 1 && skin !== "stone") houseBand(K, V, y0, y0 + 0.4, K.stone); o.deco?.(V); if (!(o.boards ?? (K.boards && skin === "clap"))) return;
    const f = o.frieze ?? 0.3; if (f) houseBand(K, V, y1 - f, y1, K.trim, f > 0.4); if (y1 - y0 > 1.5) kitFine(K, () => { for (const [t, q] of [[V.a, 0.17], [V.z - 0.17, 0.17]]) { const lo = Math.max(t, V.a + (n0 < -0.01 && !V.side ? 0.01 : 0)); const u = door && lo < K.q1 + 0.05 && lo + q > K.q0 - 0.05 ? K.ky : y0 + (y0 < 1 ? 0.4 : 0); sbQ(V.F, lo, lo + q, V.o + 0.016, u, y1 - f, K.trim); } });
  };
  const X = ([0, 1] as const).map((e) => { const q = e ? p1 : p0, k = e ? "r" : "l"; if (!parts.includes(k)) return { q, x: q, over: [] }; const over = K.planes.filter((v) => v.k === k && Math.abs(v.at - q) < 0.0125 && v.z - v.a > 0.5 && v.v - v.u > 1); return { q, x: q + houseInsetPast(K, k, q, n0, n1, y0, y1), over }; }); p0 = X[0].x; p1 = X[1].x; back.a = p0; back.z = p1;
  if (parts.includes("f")) {
    const door = Math.abs(n0) < 0.12 && y0 < 1 && p0 < K.pd && p1 > K.pd, at0 = n0; n0 += houseInsetPast(K, "f", n0, p0, p1, y0, y1); const C = door ? entryCut(K.b) : null, H = hvhSeen(K, all(rows, p0, p1, door), at0); back.o = -n0;
    if (C) { const L = K.E!.lane - 0.01, a = K.pd - L, z = K.pd + L; hvhClad(K, F, p0, a, -n0, y0, y1, c, skin); hvhClad(K, F, z, p1, -n0, y0, y1, c, skin); hvhClad(K, F, a, z, -n0, C.y1 - 0.01, y1, c, skin); } else hvhClad(K, F, p0, p1, -n0, y0, y1, c, skin);
    back.H = door ? [...H, { a: K.q0 - 0.03, z: K.q1 + 0.03, u: 0, v: K.ky - 0.05, k: "door" }] : H; dress(back); const thin = H.length > (K.big ? 5 : 13); back.H.forEach((h, i) => { if (h.k === "door") return; const m0 = K.s.mark(); hvhPane(K, F, -n0, h); if (thin && i % 2) K.s.fineFrom(m0); });   // (a front of many windows keeps every other pane from afar)
  }
  if (parts.includes("b")) n1 += houseInsetPast(K, "b", n1, p0, p1, y0, y1);
  for (const e of [0, 1] as const) if (parts.includes(e ? "r" : "l")) {
    const S = houseEnd(K, e), { q, x, over } = X[e], at = e ? x - K.w : -x, edge = e ? p1 > K.z - 0.4 : p0 < K.a + 0.4, fl = K.ends[e], street = edge && fl === "street", len = n1 - n0, tall = y1 - y0 > 2;
    const sd = street ? (o.sd ?? (tall ? rows.map((r) => houseRow(len, `${/[^.GgD]/.exec(r)?.[0] ?? "w"}`, 3.1)).join("/") : ".")).split("/") : edge && fl === "gap" && tall && !o.blind && len > 4 ? rows.map(() => (K.many ? "..W.." : ".W.W.")) : ["."], H = hvhSeen(K, all(sd, n0, n1, false), q, e).filter((h) => !over.some((v) => h.a - 0.09 - (h.s ?? 0) < v.z && h.z + 0.09 + (h.s ?? 0) > v.a && h.u < v.v && h.v > v.u));   // (none where a wall already stands on this one)
   
    hvhClad(K, S, n0, n1, at, y0, y1, shade(c, 0.95), skin); const V: HvhWall = { F: S, o: at, a: n0, z: n1, u: y0, v: y1, H, side: true }; if (street) dress(V); H.forEach((h, i) => { const m0 = K.s.mark(); hvhPane(K, S, at, h, !street || K.many); if (!street || (K.big && i % 2)) K.s.fineFrom(m0); });
  }
  if (parts.includes("b")) { const B = { ...F, n: F.n + n1, on: 1 }; hvhClad(K, B, p0, p1, 0, y0, y1, shade(c, 0.93), skin); if (y1 - y0 > 2 && !o.blind) kitFine(K, () => { const m = sbRound((p1 - p0) / (K.big ? 7 : 4.4), 1, 5), q = (p1 - p0) / m; for (let r = 0; r < nr; r++) for (let i = 0; i < m; i++) { const t = p0 + q * (i + 0.5), u = lv[r] + 0.9, v = Math.min(lv[r + 1] - 0.45, u + 1.5), h = Math.min(0.44, q / 2 - 0.2); if (v - u < 0.5 || h < 0.2) continue; sbPic(B, t - h, t + h, 0.02, u, v, K.era ? HVH_TWO : HVH_SASH, 0xffffff, K.cell++); } }); }
  for (const [k, q, u, v] of [["l", p0, n0, n1], ["r", p1, n0, n1], ["f", n0, p0, p1], ["b", n1, p0, p1]] as const) if (parts.includes(k)) hvhLap(K, k, q, u, v, y1);
  if (o.top !== undefined) sbFlat(F, p0, p1, -n1, -n0, y1 - 0.004, o.top);
  return back;
}
// Strips that close the top of the walls p0..p1 where the roof on them, over the pavement, stands a little in from the neighbours: at a and z.
export const hvhShim = (K: HvhKit, p0: number, p1: number, a: number, z: number, n0: number, n1: number, y: number, c: number) => kitFine(K, () => { for (const [q, v] of [[p0, a], [z, p1]]) if (v - q > 0.01 && v - q < 0.1) sbFlat(K.F, q, v, -Math.min(n1, K.rear), -Math.max(0, n0), y - 0.004, shade(c, 0.9)); });

// ---- roofs ------------------------------------------------------------------------------------------------
export interface HvhLid { fo?: number; bo?: number; e0?: number; e1?: number; th?: number; c?: number; edge?: number; end?: number | null; back?: boolean; open?: boolean; fr?: HvhHole[]; base?: number; rows?: number; riser?: number; glass?: boolean; dark?: boolean; sky?: readonly (readonly [seg: number, u0: number, u1: number, l0: number, l1: number])[] }
// A roof whose profile is the points `line` ([x, the wall's top there]), drawn out from l0 to l1: along the depth ("N": x is p) or along the street ("P": x is n). A step straight up in the line is a wall, or (`glass`) a row of panes.
// Its slopes run on past the line's two ends by e0 and e1, and past l0 and l1 by `fo` and `bo`. Its two ends are walls of colour `end` (null: open) down to `base`, with windows `fr` on the front one (`dark`: and none on an end over a street). `open` leaves out the wall under a high eave.
// `sky` lays lights in its slopes: which, from u0 to u1 up it, and from l0 to l1.
export function hvhLid(K: HvhKit, ax: "N" | "P", line: HvhLine, l0: number, l1: number, o: HvhLid = {}) {
  if (line[line.length - 1][0] - line[0][0] < 0.5 || l1 - l0 < 0.2) return;
  const [w0, w1] = ax === "N" ? [line[0][0], line[line.length - 1][0]] : [l0, l1];
  if (ax === "N" && l0 < -0.01) line = line.map(([x, y]) => [Math.max(houseLo(K, 0, 0, -1), Math.min(houseHi(K, K.w, 0, -1), x)), y] as const); else if (ax === "P" && line[0][0] < -0.01) { l0 = Math.max(l0, houseLo(K, 0, 0, -1)); l1 = Math.min(l1, houseHi(K, K.w, 0, -1)); }
  if (ax === "P") { l0 = houseLo(K, l0, 0, line[0][0]); l1 = houseHi(K, l1, 0, line[0][0]); }
  // (A roof over the pavement stands a little in from its neighbours. A strip closes the top of the wall there, and a gable leans in from the wall's top to the roof.)
  const leans = [false, false]; if (o.end !== null || o.base !== undefined) kitFine(K, () => { const M = line.length - 1, y = o.base ?? Math.min(line[0][1], line[M][1]); for (const [q, p, v] of ax === "N" ? [[w0, line[0][0], line[0][1]], [w1, line[M][0], line[M][1]]] : [[w0, l0, y], [w1, l1, y]]) if (Math.abs(p - q) > 0.01 && Math.abs(p - q) < 0.1) {
    if (ax === "N") { sbFlat(K.F, Math.min(p, q), Math.max(p, q), -l1, -Math.max(0, l0), v - 0.004, shade(o.end ?? K.wall, 0.9)); continue; }
    if (o.end === null) sbFlat(K.F, Math.min(p, q), Math.max(p, q), -line[M][0], -Math.max(0, line[0][0]), v - 0.004, shade(K.wall, 0.9)); else leans[q === w0 ? 0 : 1] = true;
  } });
  const c = o.c ?? K.roof, edge = o.edge ?? K.trim, th = o.th ?? 0.17, P = (x: number, l: number, y: number): HvhPt => (ax === "N" ? [x, l, y] : [l, x, y]), m = line.length - 1, yb = o.base ?? Math.min(line[0][1], line[m][1]), L = line.map((q) => [q[0], q[1]] as [number, number]), front = ax === "N", hi = Math.max(...line.map((v) => v[1]));
  const eave = front ? Math.min(...line.map((q) => q[1])) : line[0][1], ahead = front ? 0 : line[0][0] - (o.e0 ?? 0.3); let f = front ? houseOut(K, eave - 0.55, l0 - (o.fo ?? 0.28)) : houseLo(K, l0 - (o.fo ?? 0.22), eave, ahead), g = front ? Math.min(l1 + (o.bo ?? 0.2), K.rear) : houseHi(K, l1 + (o.bo ?? 0.22), eave, ahead);
  for (const [i, j, e, k] of [[0, 1, o.e0 ?? 0.3, -1], [m, m - 1, o.e1 ?? 0.3, 1]]) { const [x, y] = line[i], s = (line[j][1] - y) / (line[j][0] - x || 1), x2 = front ? (k < 0 ? houseLo(K, x - e, y - 0.3, f) : houseHi(K, x + e, y - 0.3, f)) : k < 0 ? houseOut(K, y - 0.3, x - e) : Math.min(x + e, K.rear); if (Math.abs(line[j][0] - x) > 0.02 && Math.abs(x2 - x) > 0.001) L[i] = [x2, y + (x2 - x) * s]; }
  // (Its edges and its end walls keep out of the planes that other faces lie in. One that so stands back from the wall under it reaches 0.15 m down behind that.)
  { const lo = Math.min(...L.map((q) => q[1])); f += houseInsetPast(K, front ? "f" : "l", f, L[0][0], L[m][0], lo, hi + th); g += houseInsetPast(K, front ? "b" : "r", g, L[0][0], L[m][0], lo, hi + th);
    for (const [i, k] of [[0, front ? "l" : "f"], [m, front ? "r" : "b"]] as const) { const [x, y] = L[i], j = i ? m - 1 : 1; if (Math.abs(line[j][0] - line[i][0]) < 0.02) continue; const e = houseInsetPast(K, k, x, f, g, y, y + th); L[i] = [x + e, y + e * (line[j][1] - line[i][1]) / (line[j][0] - line[i][0])]; } }
  houseTop(K, hi + th);
  for (let i = 0; i < m; i++) {
    const [x0, y0] = L[i], [x1, y1] = L[i + 1], dx = x1 - x0, dy = y1 - y0, h = P(-dy, 0, dx);
    if (Math.abs(dx) < 0.02) { const lo = Math.min(y0, y1) + th - 0.02, up = Math.max(y0, y1) + th; if (up - lo < 0.05) continue; houseQuadTag(K, P(x0, l0, lo), P(x0, l1, lo), P(x0, l1, up), P(x0, l0, up), h, o.riser ?? K.wall); const g0 = Math.max(y0, y1), v0 = Math.min(y0, y1); kitFine(K, () => { for (const [q, w] of [[f, l0], [l1, g]]) if (w - q > 0.04) { houseQuadTag(K, P(x0, q, g0), P(x0, w, g0), P(x0, w, g0 + th), P(x0, q, g0 + th), h, edge); houseQuadTag(K, P(x0, q, v0), P(x0, w, v0), P(x0, w, v0 + th), P(x0, q, v0 + th), P(dy, 0, -dx), edge); } });
      if (o.glass && up - lo > 0.5) { const e = y1 > y0 ? -0.03 : 0.03, a = l0 + 0.25, z = l1 - 0.25, u = lo + 0.18, v = up - 0.16, n = sbRound((z - a) / 1.4, 2, 7); houseQuadTag(K, P(x0 + e, a, u), P(x0 + e, z, u), P(x0 + e, z, v), P(x0 + e, a, v), h, HOUSE_GLASS, houseGlow(K)); kitFine(K, () => { for (let j = 1; j < n; j++) { const l = a + (z - a) * j / n; houseQuadTag(K, P(x0 + e * 1.6, l - 0.05, u), P(x0 + e * 1.6, l + 0.05, u), P(x0 + e * 1.6, l + 0.05, v), P(x0 + e * 1.6, l - 0.05, v), h, K.bar); } }); } continue; }
    const col = shade(c, dy > 0 ? 1.03 : 0.95), len = Math.hypot(dx, dy), n = o.rows ?? sbRound(len / 1.3, 1, 4); houseQuadTag(K, P(x0, f, y0 + th), P(x1, f, y1 + th), P(x1, g, y1 + th), P(x0, g, y0 + th), h, col);
    const m0 = K.s.mark(); houseQuadTag(K, P(x0, f, y0), P(x1, f, y1), P(x1, f, y1 + th), P(x0, f, y0 + th), P(0, -1, 0), edge); if (o.fo === 0 || m > 2 || K.big || !front) K.s.fineFrom(m0);
    kitFine(K, () => { houseQuadTag(K, P(x0, g, y0), P(x1, g, y1), P(x1, g, y1 + th), P(x0, g, y0 + th), P(0, 1, 0), shade(edge, 0.92)); houseQuadTag(K, P(x0, f, y0), P(x1, f, y1), P(x1, g, y1), P(x0, g, y0), P(dy, 0, -dx), shade(c, 0.5));
      if (len > 1.2) { const e = 0.045 / len, at = (u: number, l: number) => P(x0 + dx * u, l, y0 + dy * u + th + 0.02); for (let j = 1; j < n; j++) houseQuadTag(K, at(j / n - e, f), at(j / n + e, f), at(j / n + e, g), at(j / n - e, g), h, shade(col, 0.82)); } });
  }
  for (const [i, u0, u1, a, z] of o.sky ?? []) { const [x0, y0] = line[i], dx = line[i + 1][0] - x0, dy = line[i + 1][1] - y0, len = Math.hypot(dx, dy), k = dx < 0 ? -1 : 1, nx = -dy / len * k, ny = dx / len * k, at = (u: number, l: number, e: number) => P(x0 + dx * u + nx * e, l, y0 + dy * u + th + ny * e), h = P(nx, 0, ny), q = 0.09 / len; if (z - a < 0.3) continue; houseQuadTag(K, at(u0, a, 0.055), at(u0, z, 0.055), at(u1, z, 0.055), at(u1, a, 0.055), h, HOUSE_GLASS, houseGlow(K)); kitFine(K, () => houseQuadTag(K, at(u0 - q, a - 0.09, 0.038), at(u0 - q, z + 0.09, 0.038), at(u1 + q, z + 0.09, 0.038), at(u1 + q, a - 0.09, 0.038), h, K.bar)); }
  for (const [i, k] of [[0, -1], [m, 1]]) if (Math.abs(line[i][0] - line[i ? i - 1 : 1][0]) > 0.02) { const [x, y] = L[i], u = (x - line[i][0]) * k < 0 ? Math.min(y, line[i][1]) - 0.15 : y, m0 = K.s.mark(); houseQuadTag(K, P(x, f, y), P(x, g, y), P(x, g, y + th), P(x, f, y + th), P(k, 0, 0), shade(edge, 0.96)); if (front || i) K.s.fineFrom(m0); if (u < y) kitFine(K, () => houseQuadTag(K, P(x - k * 0.014, l0, u), P(x - k * 0.014, l1, u), P(x - k * 0.014, l1, y), P(x - k * 0.014, l0, y), P(k, 0, 0), shade(edge, 0.96))); }
  if (o.end === null) return; const end = o.end ?? K.wall;
  if (!o.open) for (const [i, k] of [[0, front ? "l" : "f"], [m, front ? "r" : "b"]] as const) if (line[i][1] - yb > 0.3) { const x = line[i][0], e = x + houseInsetPast(K, k, x, l0, l1, yb, line[i][1]); houseQuadTag(K, P(e, l0, yb), P(e, l1, yb), P(e, l1, line[i][1]), P(e, l0, line[i][1]), P(i ? 1 : -1, 0, 0), shade(end, 0.95)); }   // (the wall under a high end)
  for (const [l, k, q] of [[l0, front ? "f" : "l", -1], [l1, front ? "b" : "r", 1]] as const) {
    if (q > 0 && front && o.back === false) continue; const back = houseInsetPast(K, k, l, line[0][0], line[m][0], yb, hi), at = l + back - (back ? q * 0.014 : 0), ye = yb - (back ? 0.15 : 0), col = shade(end, (front && q < 0 ? 1 : 0.94) * (end === K.wall && K.skin !== "plain" ? 0.93 : 1));   // (the tiles' cladding is a little darker than its colour)
    const V = (x: number, y: number) => P(x, at, y); const e = q < 0 ? 0 : 1, w = e ? w1 : w0; if (leans[e]) {
      const N = line.flatMap(([x, h], i) => { const n = line[i + 1]; return n && x < -0.01 && n[0] > 0.01 ? [[x, h], [0, h + (n[1] - h) * x / (x - n[0])]] : [[x, h]]; });
      const lean = (h: number) => w + (at - w) * Math.min(1, Math.max(0, h - yb) / Math.max(0.3, hi - yb));   // (one plane from the wall's top to the ridge, closed over by a strip under the roof's edge)
      for (let i = 1; i < N.length; i++) { const [x0, h0] = N[i - 1], [x1, h1] = N[i], a = Math.max(yb, h0), b = Math.max(yb, h1), over = x1 <= 0, s = over ? at : w, u = over ? at : lean(a), v = over ? at : lean(b); if (x1 - x0 < 0.02) continue;
        if (b > yb + 0.01) houseTriTag(K, [s, x0, yb], [s, x1, yb], [v, x1, b], [q, 0, 0], col); if (a > yb + 0.01) houseTriTag(K, [s, x0, yb], [v, x1, b], [u, x0, a], [q, 0, 0], col);
        if (!over) { kitFine(K, () => houseQuadTag(K, [u, x0, a], [v, x1, b], [at - q * 0.1, x1, b + 0.05], [at - q * 0.1, x0, a + 0.05], [0, 0, 1], shade(edge, 0.92))); if (x0 === 0 && line[0][0] < 0) houseQuadTag(K, [at, 0.036, yb], [w, 0.036, yb], [u, 0.036, a], [at, 0.036, a], [0, -1, 0], col); }
      } continue;
    } const tri = (A: HvhPt, B: HvhPt, C: HvhPt) => houseTriTag(K, A, B, C, P(0, q, 0), col);
    for (let i = 0; i < m; i++) { const [x0, h0] = line[i], [x1, h1] = line[i + 1], y0 = Math.max(yb, h0), y1 = Math.max(yb, h1); if (x1 - x0 < 0.02) continue; if (y0 - ye > 0.01) tri(V(x0, ye), V(x0, y0), V(x1, y1)); if (y1 - ye > 0.01) tri(V(x0, ye), V(x1, ye), V(x1, y1)); }
    if (front && q < 0) for (const h of hvhSeen(K, o.fr ?? [], l)) hvhPane(K, K.F, -at, h); else if (!front) { const e = q < 0 ? 0 : 1; if (!o.dark && K.ends[e] === "street" && (e ? l1 > K.z - 0.4 : l0 < K.a + 0.4) && hi - yb > 2.4) hvhPane(K, houseEnd(K, e), e ? at - K.w : -at, houseHoleW(line[line.findIndex((v) => v[1] === hi)][0], 0.9, yb + 0.5, Math.min(yb + 1.7, hi - 0.9)), K.many); }
  }
}

// ---- dormers, bays, drums, chimneys and cupolas ------------------------------------------------------------------
export type HvhProf = readonly (readonly [r: number, y: number, c?: number])[];
// A many-sided shape turned round (p, n): `prof` gives its radius to its corners by height, and the colour of the ring that ends there. `wins` are [foot, head, letter] of windows on its faces toward the street. `half` leaves out the sides toward the house below `low`, and `wall` is where the wall it stands in lies: a face that this wall crosses has no windows. Nor has a face on side `wing`, -1 or 1, which looks into a wing.
export function hvhDrum(K: HvhKit, p: number, n: number, prof: HvhProf, c: number, o: { sides?: number; wins?: readonly (readonly [number, number, string?])[]; half?: number; low?: number; cap?: number; w?: number; wall?: number; wing?: number } = {}) {
  p = hvhWithin(K, p, Math.max(...prof.map((v) => v[0])) + 0.06);
  const m = o.sides ?? 8, at = (i: number, r: number, y: number): HvhPt => { const f = (i + 0.5) / m * Math.PI * 2, q = houseOut(K, y, n - Math.cos(f) * r); return [houseLo(K, houseHi(K, p + Math.sin(f) * r, y, q), y, q), q, y]; }; if (prof[0][1] < SB_LOW) n = Math.max(n, prof[0][0] - K.b.n0 + 0.08); const face = n - prof[0][0] * Math.cos(Math.PI / m); if (face > -0.09 && face < 0.02) n -= face + 0.1;   // (its front face keeps out of the planes of a wall and its windows)
  houseTop(K, prof[prof.length - 1][1]);
  for (let i = 0; i < m; i++) { const f = i / m * Math.PI * 2, h: HvhPt = [Math.sin(f), -Math.cos(f), 0.15], face = Math.cos(f);
    for (let j = 1; j < prof.length; j++) { const [r0, y0] = prof[j - 1], [r1, y1, q] = prof[j]; if (o.half !== undefined && face < o.half && y1 <= (o.low ?? 99)) continue; const col = shade(q ?? c, 0.9 + 0.12 * Math.max(0, face)), g: HvhPt = [h[0], h[1], (r0 - r1) / Math.max(0.05, Math.abs(y1 - y0))]; if (r0 > 0.02) houseTriTag(K, at(i - 1, r0, y0), at(i, r0, y0), at(i, r1, y1), g, col); if (r1 > 0.02) houseTriTag(K, at(i - 1, r0, y0), at(i, r1, y1), at(i - 1, r1, y1), g, col); }
    const [r0] = prof[0], A = at(i - 1, r0, 0), B = at(i, r0, 0), L = Math.hypot(B[0] - A[0], B[1] - A[1]), G: SbFace = { ...K.F, a: K.F.a + K.F.da * A[0], n: K.F.n + A[1], da: K.F.da * (B[0] - A[0]) / L, dn: (B[1] - A[1]) / L, oa: K.F.da * h[0], on: h[1], L };
    if (face > 0.4 && Math.sin(f) * (o.wing ?? 0) < 0.3 && (o.wall === undefined || Math.max(A[1], B[1]) < o.wall + 0.15)) for (const [u, v, k] of o.wins ?? []) { const w = Math.min(o.w ?? 0.44, L * 0.34), m0 = K.s.mark(); hvhPane(K, G, 0, { a: L / 2 - w, z: L / 2 + w, u, v, k: k ?? "W" }, true); if (face < 0.9) K.s.fineFrom(m0); } }
  if (o.cap !== undefined) { const [r, y] = prof[prof.length - 1]; for (let i = 1; i < m - 1; i++) houseTriTag(K, at(0, r, y), at(i, r, y), at(i + 1, r, y), [0, 0, 1], o.cap); }
}

// ---- columns, porches and decks ---------------------------------------------------------------------------------
// Columns at the places `ps`, whose middles stand at n: round ones of three faces and a back, or (`sq`) square posts. Those before the door step aside, or where they begin higher stay. Returns the places where they stand.
export function hvhCols(K: HvhKit, ps: readonly number[], n: number, y0: number, y1: number, r: number, o: { sq?: boolean; c?: number; cap?: boolean } = {}) {
  const c = o.c ?? K.trim, F = K.F, done: number[] = [];
  for (let p of ps) {
    p = Math.max(houseLo(K, 0, 0, -1) + r + 0.075, Math.min(houseHi(K, K.w, 0, -1) - r - 0.075, p)); if (y0 < K.ky && p + r > K.q0 - 0.06 && p - r < K.q1 + 0.06) { const lo = K.q0 - 0.08 - r, hi = K.q1 + 0.08 + r; p = p < K.pd || hi > K.w - 0.14 - r ? lo : hi; } if (done.some((q) => Math.abs(q - p) < 2 * r + 0.25)) continue; done.push(p);
    if (o.sq) { sbQ(F, p - r, p + r, -n + r, y0, y1, c); kitFine(K, () => { for (const k of [-1, 1]) sbWall(F, p + k * r, -n - r, p + k * r, -n + r, k, 0, y0, y1, shade(c, 0.9)); sbWall(F, p - r, -n - r, p + r, -n - r, 0, -1, y0, y1, shade(c, 0.85)); }); }
    else { sbQ(F, p - r * 0.55, p + r * 0.55, -n + r, y0, y1, c); kitFine(K, () => { for (const k of [-1, 1]) houseQuadTag(K, [p + k * r * 0.55, n - r, y0], [p + k * r, n + r * 0.3, y0], [p + k * r, n + r * 0.3, y1], [p + k * r * 0.55, n - r, y1], [k, -0.5, 0], shade(c, 0.86)); sbWall(F, p - r, -n - r * 0.3, p + r, -n - r * 0.3, 0, -1, y0, y1, shade(c, 0.8)); }); }
    if (o.cap !== false) kitFine(K, () => { sbQ(F, p - r - 0.07, p + r + 0.07, -n + r + 0.05, y1 - 0.18, y1 - 0.01, c); if (!o.sq) sbQ(F, p - r - 0.07, p + r + 0.07, -n + r + 0.05, y0, y0 + 0.16, c); });
  }
  return done;
}
// The front door, with its steps and path.
export function hvhDoor(K: HvhKit) {
  const { b, s, E } = K, m = s.mark(), old = b.year < 1950; if (!E) { sbEntry(b, sbFace(b, s, K.R, 0), b.door - b.a0, "plain", SB_G + 3); s.fineFrom(m + 12); return; }
  drawEntry(s, b, { stone: K.stone, wood: K.bar, wall: shade(K.wall, 0.8), head: old && b.model % 4 ? (b.mat === "stucco" ? 2 : 1) : 0, headC: b.mat === "stucco" ? K.stone : K.trim }); s.fineFrom(m + 12);
}

// ---- arches, galleries, pergolas, tanks and stairs ------------------------------------------------------------------
// What every drawer starts from: the kit, with the building's storeys, its walls' top and its middle. `tall` is how much higher than a cottage's its ground floor is, which leaves room for arches over the door.
export function hvhPlan(b: Building, s: Batch, rnd: Rand, big = false, tall = 0) { const K = hvhStart(b, s, rnd, big, tall), { a, z, W, d } = K; return { ...K, K, f: b.floors, y: K.top + 0.2, x: (t: number) => a + W * t, m: (a + z) / 2, N: d - 0.05, room: K.room }; }
export const HVS_PANES: SbCrop = [sbVar(FACADE.VICT_SASH, 3), 39, 19, 90, 97];
export interface HvsKit {
  b: Building; s: Batch; M: (k: number) => number; Mi: (k: number, n: number) => number; k: number;
  F: SbFace; L: number; d: number; up: number; E: Entry | null; cell: number;   // (`up`: the storeys over the ground floor)
  big: boolean;    // whether it is a wide building, whose windows are drawn with fewer pieces
  t: number; k0: number; k1: number;   // the door's middle on the front, and the stretch the entrance takes
  tower?: [number, number];   // the side front that a turret stands before, and how far along it
  far: 0 | 1;      // the end with more room beside the door: 0 the left, 1 the right
  c: number; skin: ShopSkin; line: number; shut: number; dark: number; accent: number; roof: number;   // the wall and its picture, its trim, its shutters, a dark tone, the door's colour and the roof's
}
// The picture of a wall on what fn draws in plain colour, laid out by its place in the world, so that it runs on from piece to piece.
export function hvsTex(s: Batch, skin: ShopSkin, fn: () => void) {
  const m = s.mark(); fn(); if (skin === "plain") return; const { pos, aux } = s.view(); if (!aux) return;
  const [tile, across, up] = skin === "clap" ? [FACADE.SIDING, 0, 3.2] : skin === "board" ? [sbVar(FACADE.INDUSTRIAL, 1), 2.6, 0] : skin === "stone" ? [FACADE.VICT_PLAIN, 5.6, 5.6] : [FACADE.VICT_PLAIN, 3.2, 3.2];
  for (let i = m; i < s.mark(); i++) if (aux[i * 3 + 2] === -1) { aux[i * 3] = across ? (pos[i * 3] + pos[i * 3 + 2]) / across : 0.1; aux[i * 3 + 1] = up ? pos[i * 3 + 1] / up : 0.4; aux[i * 3 + 2] = tile; }
}

// ---- pieces -------------------------------------------------------------------------------------------
// A bar along a face from y0 to y1, `out` proud. It turns a street corner, where the side's bar meets it. `parts`: its front, ends, top and underside; all but `keep` go when far off.
export function hvsBar(F: SbFace, t0: number, t1: number, y0: number, y1: number, out: number, c: number, parts = "fetu", keep = "", back = 0) {
  out = shopOut(F, y0, out); if (out - back < 0.012) return;
  const w0 = F.c0 && t0 < 0.02, w1 = F.c1 && t1 > F.L - 0.02, a = w0 ? -out : Math.max(t0, 0.015), z = w1 ? F.L + out : Math.min(t1, F.L - 0.015), a1 = w0 && F.which ? 0 : a, z1 = w1 && F.which ? F.L : z; if (z - a < 0.02) return;
  const draw = (p: string) => {
    if (p === "f") sbQ(F, a, z, out, y0, y1, c); if (p === "t") sbFlat(F, a1, z1, back, out, y1, shade(c, 1.06)); if (p === "u") sbFlat(F, a1, z1, back, out, y0, shade(c, 0.7), -1);
    if (p === "e") { if (!w0) sbWall(F, a, back, a, out, -1, 0, y0, y1, shade(c, 0.9)); if (!w1) sbWall(F, z, back, z, out, 1, 0, y0, y1, shade(c, 0.9)); }
  };
  for (const p of parts) if (keep.includes(p)) draw(p); else kitFineIn(F.s, () => draw(p)); if (parts.includes("t") && !parts.includes("e") && (F.which || out > 0.2)) kitFineIn(F.s, () => draw("e"));   // (its ends show at the back of a side street and over a lower neighbour)
}

// ---- windows -------------------------------------------------------------------------------------------
export type HvsShape = "flat" | "seg" | "round";
// `frame`, `sill`, `hood` and `shut` are the colours of a window's surround, its sill, the lintel over it and its shutters, each left out where it has none. A `glow` window is broad glass with bars [across, up].
export interface HvsWinOpt { shape?: HvsShape; frame?: number; sill?: number; hood?: number; shut?: number; crop?: SbCrop; glow?: boolean; bars?: readonly [number, number]; bar?: number; grow?: number; share?: number }
export function hvsWin(K: HvsKit, F: SbFace, m: number, w: number, y0: number, y1: number, o: HvsWinOpt = {}, room = 9) {
  const { s } = K, shape = o.shape ?? "flat", n = w > 3 ? 8 : w < 1.7 || K.big || F.which ? 4 : 6, P = shopOutline(m, w, y0, y1, shape, 0, n); if (w < 0.35 || y1 - y0 < 0.4) return;
  if (o.glow) shopGlass(K, (c) => shopPoly(F, P, SHOP_PANE, c), o.share); else if (shape === "flat") sbPic(F, m - w / 2, m + w / 2, SHOP_PANE, y0, y1, o.crop ?? HVS_PANES, 0xffffff, K.cell++); else shopPoly(F, P, SHOP_PANE, 0xffffff, KIT_LIGHT, K.cell++);
  kitFineIn(s, () => {
    const g = o.grow ?? 0.12, bars = o.bars ?? (shape !== "flat" && !o.glow ? [2, 2] as const : null);
    if (o.frame !== undefined) shopPoly(F, shopOutline(m, w, y0, y1, shape, g, n), SHOP_FRAME, o.frame);
    if (o.sill !== undefined) hvsBar(F, m - w / 2 - 0.15, m + w / 2 + 0.15, y0 - 0.16, y0, K.big ? 0.058 : 0.1, o.sill, K.big ? "f" : "ft");
    if (o.hood !== undefined && shape === "flat") hvsBar(F, m - w / 2 - 0.16, m + w / 2 + 0.16, y1 + g + 0.01, y1 + g + 0.24, K.big ? 0.058 : 0.11, o.hood, K.big ? "f" : "fu");
    if (o.shut !== undefined) { const e = Math.min(w * 0.46, room - w / 2 - 0.1), top = shape === "flat" ? y1 : y1 - w * 0.2; if (e > 0.16) for (const k of [-1, 1]) sbQ(F, m + k * (w / 2 + g + 0.02 + e / 2) - e / 2, m + k * (w / 2 + g + 0.02 + e / 2) + e / 2, 0.036, y0, top, o.shut); }
    if (bars) { const c = o.bar ?? (o.glow ? K.dark : K.line), e = w > 2.6 ? 0.05 : 0.032, r = w / 2, rise = shape === "round" ? Math.min(r, (y1 - y0) * 0.8) : shape === "seg" ? w * 0.18 : 0, ys = y1 - rise, [a, u] = bars;
      for (let i = 1; i < a; i++) { const x = -r + w * i / a, top = ys + (shape === "round" ? Math.sqrt(Math.max(0, 1 - (x / r) ** 2)) : 1 - (x / r) ** 2) * rise * 0.94; sbQ(F, m + x - e, m + x + e, SHOP_BARS, y0, top, c); }
      for (let i = 1; i <= u; i++) { const y = y0 + (ys - y0) * i / (rise ? u : u + 1); sbQ(F, m - r, m + r, SHOP_BARS + 0.014, y - e, y + e, c); } }
  });
}
// `n` windows evenly over t0..t1. On the front, a window that would stand in the entrance starts over it.
export function hvsRank(K: HvsKit, F: SbFace, t0: number, t1: number, n: number, w: number, y0: number, y1: number, o: HvsWinOpt = {}) {
  if (K.tower && F.which === K.tower[0]) t0 = Math.max(t0, K.tower[1]); const e = (t1 - t0) / n, W = Math.min(w, e - 0.36); for (let i = 0; i < n; i++) { const m = t0 + e * (i + 0.5), u = m + F.a - K.F.a, hit = !F.which && F.n < K.F.n + 0.02 && u - W / 2 < K.k1 + 0.3 && u + W / 2 > K.k0 - 0.3, f = hit ? Math.max(y0, (K.E ? K.E.top : SB_G + 2.6) + 0.85) : y0; if (y1 - f > 0.7) hvsWin(K, F, m, W, f, y1, o, e / 2); }
}

// ---- ground floors --------------------------------------------------------------------------------------
// Closes the slit between the top of the four walls of a box, w across and Q deep behind F, and what stands on them.
export function hvsLap(F: SbFace, w: number, Q: number, y: number) {
  if (w < 0.2 || Q < 0.2) return; for (const [t0, o0, t1, o1, h, v] of [[0, 0, w, 0, 0, 1], [0, -Q, w, -Q, 0, -1], [0, -Q, 0, 0, -1, 0], [w, -Q, w, 0, 1, 0]]) sbSeam(F, t0, o0, t1, o1, h, v, y, 0.03);
}
