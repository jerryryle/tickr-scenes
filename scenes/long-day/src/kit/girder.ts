// What the girder style's buildings are drawn with, that they call too often to be drawn from a table (docs/building-tables.md).
// Their designs are in src_world/designs/girder/.
import type { Batch } from "../geom.ts";
import type { Rand } from "../rng.ts";
import type { SbCrop, SbFace, SbP3, SbRect } from "../streetblocks.ts";
import type { Building, Flank } from "../streetbuild.ts";
import type { Entry } from "../streetdoors.ts";
import { frontRect } from "../citykit.ts";
import { lerpColor, shade } from "../colour.ts";
import { WALLS } from "../contents.ts";
import { FACADE } from "../facadetiles.ts";
import { PLACED, toTile } from "../placed.ts";
import { hash2 } from "../rng.ts";
import { SB_G, SB_LOW, SB_OVER, sbEntry, sbFace, sbFlat, sbLot, sbModel, sbPic, sbPt, sbQ, sbRound, sbSlope, sbVar, sbWall } from "../streetblocks.ts";
import { drawEntry, entryCut, entryOf } from "../streetdoors.ts";
import { HOUSE_GLASS, houseArc, houseEnd, houseEven, houseFlat, houseHi, houseHoles, houseInsetPast, houseLess, houseLo, houseOut, houseRow, houseTop } from "./house.ts";
import { KIT_LIGHT, kitFine, kitFineIn, kitLight } from "./kit.ts";
import { SHOP_BARS, SHOP_FRAME, SHOP_PANE, shopGlass, shopOut, shopOutline, shopPoly } from "./shop.ts";

export type GdhPt = readonly [p: number, n: number, y: number];
export type GdhLine = readonly (readonly [x: number, y: number])[];
export type GdhSkin = "clap" | "shingle" | "brick" | "metal" | "plain";
export interface GdhHole { a: number; z: number; u: number; v: number; k: string; s?: number }   // (s: how wide its shutters are)
export interface GdhWall { F: SbFace; o: number; a: number; z: number; u: number; v: number; H: GdhHole[]; side?: boolean }
export interface GdhKit {
  b: Building; s: Batch; M: (k: number) => number; Mi: (k: number, n: number) => number;
  R: SbRect; F: SbFace; w: number; d: number; rear: number; cell: number;   // (F: the front's face, along p. rear: how far in a roof may reach at the back)
  a: number; z: number; W: number;                             // where the house's body begins and ends along p, and its width
  E: Entry | null; pd: number; q0: number; q1: number;         // the entrance, the door's middle, and the stretch of the front it takes
  near: number;                                                // as far along the front as something may stand out before the wall beside the door
  ky: number; h1: number; fh: number; top: number;             // the height nothing hangs under at the door, the ground floor's ceiling, an upper storey's height, and the walls' top
  ends: readonly [Flank, Flank]; left: boolean; room: number;  // (room: how far something may stand out before the front at the ground)
  planes: { k: string; at: number; a: number; z: number; u: number; v: number }[]; big: boolean; many: boolean; era: 1 | 2;   // (era: before 1932, and since)
  skin: GdhSkin; boards: boolean; sh: boolean;                 // the walls' cladding, whether they have corner boards and a frieze, and whether the windows have shutters
  wall: number; two: number; trim: number; shut: number; roof: number; bar: number; stone: number; brick: number;   // the wall, a second wall, the trim, shutters, the roof, window frames, granite and the chimneys
}
const GDH_TWO: SbCrop = [FACADE.VICT_SASH, 44, 24, 84, 98];   // a plain pane, and a sash of four, both lit in warm light
export function gdhStart(b: Building, s: Batch, rnd: Rand, big = false): GdhKit {
  const { M, Mi } = sbModel(b), R = sbLot(b), F0 = sbFace(b, s, R, 0), w = F0.L, E = entryOf(b), door = b.door - b.a0, left = door > w / 2 - 0.01, k = E ? [E.keep[0] - b.a0, E.keep[1] - b.a0] : [door - 0.85, door + 0.85];
  const F = left ? F0 : { ...F0, a: R.a1, da: -1, c0: F0.c1, c1: F0.c0 }, [q0, q1] = left ? k : [w - k[1], w - k[0]], ky = E ? E.top + 0.58 : SB_G + 3.03;
  const ends: readonly [Flank, Flank] = left ? [b.flank[0], b.flank[1]] : [b.flank[1], b.flank[0]], set = (e: 0 | 1) => Math.max(0, Math.min(ends[e] === "party" ? 0 : 0.26, (e ? w - q1 : q0) - 0.1)), a = set(0), z = w - set(1), lum = kitLight(b.wall);
  // (Street trees and what the city hangs on a wall ask where the walls are, as facadeBox would tell them.)
  const r = frontRect(b.side, R.a0, R.a1, R.n0, R.n1); for (const [x, y] of [[r.x0, r.z1], [r.x1, r.z1], [r.x1, r.z0], [r.x0, r.z0]]) PLACED.foot.push(...toTile(x, y)); WALLS.at = { x0: r.x0, z0: r.z0, x1: r.x1, z1: r.z1, top: ky + 0.2 };
  const h1 = ky + 0.14, fh = 2.85, era = b.year < 1932 ? 1 : 2, far = (c: number) => Math.abs(kitLight(c) - lum), trim = far(b.trim) > 0.13 ? b.trim : lum > 0.62 ? 0x3f5560 : 0xf2ecdc, enamel = b.mat === "metal" && b.year >= 1932;
  const shut = [b.trim, b.accent].sort((p, q) => far(q) - far(p))[0], dark = lum > 0.5 ? 0x2f3f3a : 0xe8e0cc;
  // (An enamelled wall's second tone is cream, or on a cream wall one of the works' clear colours.)
  const two = enamel ? (lum > 0.8 ? [0x9ccabc, 0xf0d488, 0xa8c8dc, 0xe8a888, 0x7fb0a8][Mi(90, 5)] : 0xf2ecd8) : lum > 0.5 ? lerpColor(b.wall, 0x5a6068, 0.4) : lerpColor(b.wall, 0xe8e0cc, 0.45);
  return { b, s, M, Mi, R, F, w, d: b.d, rear: b.d + Math.min(0.28, Math.max(0.02, 13.95 - b.n0 - b.d)), cell: Math.floor(rnd() * 40), a, z, W: z - a, E, pd: left ? door : w - door, q0, q1, near: q0 - 0.16, ky, h1, fh, top: h1 + (b.floors - 1) * fh, ends, left, room: Math.max(0, b.n0 - 0.26), planes: [], big, many: big || b.floors * w > 30, era,
    skin: b.mat === "brick" ? "brick" : b.mat === "metal" && era < 2 ? "metal" : b.mat === "wood" ? "clap" : "plain", boards: b.mat === "wood" && era < 2, sh: false, wall: b.wall, two, trim, shut: far(shut) > 0.25 ? shut : dark, roof: b.roof,
    bar: era < 2 ? 0xf2eee2 : kitLight(b.trim) < 0.4 ? b.trim : 0x34393d, stone: lerpColor(0x9c9d9a, b.wall, 0.12), brick: M(8) < 0.6 ? 0x96594a : 0x8a8d8c };
}

// ---- faces -------------------------------------------------------------------------------------------
// A triangle and a quad by corners [p, n, y], facing roughly h. A corner that would leave the lot is drawn at its edge.
export function gdhTri(K: GdhKit, P: GdhPt, Q: GdhPt, R: GdhPt, h: GdhPt, c: number, tag = 0) {
  const g = (v: GdhPt) => { const n = Math.max(v[1], 0.02 - K.b.n0 - (v[2] >= SB_LOW ? SB_OVER : 0)); return sbPt(K.F, houseLo(K, houseHi(K, v[0], v[2], n), v[2], n), -n); }, p = g(P), q = g(Q), r = g(R), O = sbPt(K.F, 0, 0), H = sbPt(K.F, h[0], -h[1]);
  if (tag) K.s.aux.set(0, 0, tag); K.s.tri(p[0], P[2], p[1], q[0], Q[2], q[1], r[0], R[2], r[1], c, [H[0] - O[0], h[2], H[1] - O[1]], tag < 0); if (tag) K.s.aux.set(0, 0, -1);
}
export const gdhQuad = (K: GdhKit, P: GdhPt, Q: GdhPt, R: GdhPt, S: GdhPt, h: GdhPt, c: number, tag = 0) => { gdhTri(K, P, Q, R, h, c, tag); gdhTri(K, P, R, S, h, c, tag); };
// A board across a wall. `far` keeps it from afar. It stops either side of the door.
export function gdhBand(K: GdhKit, W: GdhWall, y0: number, y1: number, c: number, far = false, a = W.a, z = W.z, e = 0.016) {
  y0 = Math.max(y0, W.u); y1 = Math.min(y1, W.v); if (y1 - y0 < 0.05) return; if (W.o + e > 0.05 && !W.side) { a = Math.max(a, houseLo(K, 0, 0, -1)); z = Math.min(z, houseHi(K, K.w, 0, -1)); }
  const m = K.s.mark(); for (const [p, q] of houseLess(a, z, W.H.filter((h) => h.k === "door"), y0, y1)) sbQ(W.F, p, q, W.o + e, y0, y1, c); if (!far) K.s.fineFrom(m);
}

// ---- windows -------------------------------------------------------------------------------------------
// After dark a `share` of the great panes glow a lantern's gold (facade.ts, aux.z -5).
export const gdhGlow = (K: GdhKit, share = 0.8) => (hash2(K.cell++, K.b.model, 0x91, 7) < share ? -5 : -1);
// A window: a pane, which stays from afar, in its case, with shutters or a cap. The letters are houseHoles'.
export function gdhPane(K: GdhKit, F: SbFace, o: number, h: GdhHole, plain = false) {
  const { a, z, u, v, k } = h, m = (a + z) / 2, W = z - a, H = v - u, bar = K.bar, e = 0.075, pic = K.era === 2 ? KIT_LIGHT : GDH_TWO; if (W < 0.2 || H < 0.2) return;
  if (k === "D") {   // A painted door under a strip of glass, with its step.
    sbQ(F, a, z, o + 0.044, u, v - 0.4, K.shut); kitFine(K, () => { sbQ(F, a - 0.12, z + 0.12, o + 0.03, u, v + 0.16, K.bar); sbPic(F, a, z, o + 0.044, v - 0.32, v, KIT_LIGHT, 0xffffff, K.cell++); sbQ(F, a - 0.16, z + 0.16, o + 0.2, SB_G, u, K.stone); sbFlat(F, a - 0.16, z + 0.16, o, o + 0.2, u, shade(K.stone, 1.1)); }); return;
  }
  if (k === "G") {   // A great window in a grid of bars.
    sbQ(F, a, z, o + 0.044, u, v, HOUSE_GLASS, gdhGlow(K)); kitFine(K, () => { sbQ(F, a - 0.09, z + 0.09, o + 0.03, u - 0.09, v + 0.09, bar); const n = sbRound(W / 1.1, 1, 5), q = sbRound(H / 1.6, 1, 4); for (let i = 1; i < n; i++) sbQ(F, a + W * i / n - 0.035, a + W * i / n + 0.035, o + 0.058, u, v, bar); for (let i = 1; i < q; i++) sbQ(F, a, z, o + 0.066, u + H * i / q - 0.035, u + H * i / q + 0.035, bar); }); return;
  }
  if (k === "o") { const r = W / 2, y = (u + v) / 2, at = (q: number, n: number): [number, number][] => Array.from({ length: n }, (_, i) => [m + Math.cos((i + 0.5) / n * Math.PI * 2) * (r + q), y + Math.sin((i + 0.5) / n * Math.PI * 2) * (r + q)]); kitFine(K, () => houseFlat(K, F, o + 0.03, at(0.15, 8), K.bar)); houseFlat(K, F, o + 0.044, at(0, 6), 0xffffff, true); return; }
  if (k === "f") { houseFlat(K, F, o + 0.044, houseArc(m, W / 2, u, H, 4), 0xffffff, true); kitFine(K, () => { houseFlat(K, F, o + 0.03, houseArc(m, W / 2, u - 0.06, H, 5, 0.16), K.bar); for (const q of W > 1 ? [-0.4, 0, 0.4] : [0]) sbQ(F, m + q * W / 2 - 0.03, m + q * W / 2 + 0.03, o + 0.058, u, u + H * (q ? 0.88 : 0.97), K.bar); }); return; }
  if (k === "g") {   // Glass from floor to ceiling, a room's width to each picture.
    const r = sbRound(W / 4, 1); for (let i = 0; i < r; i++) if (K.era === 2) sbQ(F, a + W * i / r, a + W * (i + 1) / r, o + 0.044, u, v, HOUSE_GLASS, gdhGlow(K, 0.5)); else sbPic(F, a + W * i / r, a + W * (i + 1) / r, o + 0.044, u, v, KIT_LIGHT, 0xffffff, K.cell++); kitFine(K, () => { sbQ(F, a - e, z + e, o + 0.03, u - 0.05, v + e, bar); const n = sbRound(W / 1.5, 1, 6); for (let i = 1; i < n; i++) sbQ(F, a + W * i / n - 0.04, a + W * i / n + 0.04, o + 0.058, u, v, bar); }); return;
  }
  const two = k === "p"; if (two) { sbPic(F, a, m - 0.06, o + 0.044, u, v, pic, 0xffffff, K.cell++); sbPic(F, m + 0.06, z, o + 0.044, u, v, pic, 0xffffff, K.cell++); } else sbPic(F, a, z, o + 0.044, u, v, k === "q" || k === "e" ? KIT_LIGHT : pic, 0xffffff, K.cell++);
  const arch = k === "a" || k === "l"; if (arch) { const m0 = K.s.mark(); houseFlat(K, F, o + 0.044, k === "l" ? [[a, v], [z, v], [m, v + W * 0.8]] : houseArc(m, W / 2, v, W / 2, 3), 0xffffff, true); if (K.many) K.s.fineFrom(m0); }
  kitFine(K, () => {
    sbQ(F, a - e, z + e, o + 0.03, u - e, v + (arch ? 0 : e), bar); if (arch) houseFlat(K, F, o + 0.03, k === "l" ? [[a - 0.12, v], [z + 0.12, v], [m, v + W * 0.8 + 0.2]] : houseArc(m, W / 2, v, W / 2, 3, 0.12), bar); if (plain) return;
    if (k === "q") { sbQ(F, a + W * 0.24 - 0.035, a + W * 0.24 + 0.035, o + 0.058, u, v, bar); sbQ(F, a + W * 0.76 - 0.035, a + W * 0.76 + 0.035, o + 0.058, u, v, bar); } else if (k === "e") for (const q of [0.33, 0.67]) sbQ(F, a + W * q - 0.025, a + W * q + 0.025, o + 0.058, u, v, bar);
    if (h.s) for (const q of [-1, 1]) { const t = q < 0 ? a - e - h.s : z + e; sbQ(F, t, t + h.s, o + 0.035, u - 0.04, v + 0.04, K.shut); } if (!arch && !K.many && K.era < 2 && (k === "w" || k === "p" || k === "t")) sbQ(F, a - 0.14, z + 0.14, o + 0.06, v + e, v + 0.2, K.trim);
  });
}

// ---- masses ---------------------------------------------------------------------------------------------
// Cladding on a face, cropped from the tile of its kind where that has no window.
function gdhClad(K: GdhKit, F: SbFace, t0: number, t1: number, o: number, y0: number, y1: number, c: number, k: GdhSkin) {
  if (t1 - t0 < 0.01 || y1 - y0 < 0.01) return; const L = t1 - t0, H = y1 - y0;
  if (k === "brick") sbQ(F, t0, t1, o, y0, y1, c, FACADE.VICT_PLAIN, t0 / 3.4 + 9, L / 3.4, y0 / 3.4, H / 3.4); else if (k === "clap") sbQ(F, t0, t1, o, y0, y1, c, sbVar(FACADE.SIDING, 0), 0.02, 0.26, y0 / 3, H / 3); else if (k === "shingle") sbQ(F, t0, t1, o, y0, y1, c, sbVar(FACADE.SIDING, 3), 0.02, 0.13, y0 / 1.8, H / 1.8);
  else if (k === "metal") sbQ(F, t0, t1, o, y0, y1, c, sbVar(FACADE.INDUSTRIAL, 0), t0 / 4 + 9, L / 4, 0.1, 0.55); else sbQ(F, t0, t1, o, y0, y1, c);
}
export interface GdhSpec { fr?: string; sd?: string; parts?: string; top?: number; lv?: number[]; blind?: boolean; skin?: GdhSkin; boards?: boolean; foot?: boolean; frieze?: number; deco?: (W: GdhWall) => void; not?: readonly (readonly [p0: number, p1: number, y0: number])[] }
// `not` lists what stands before its front, from p0 to p1 and from y0 up: a window that would meet it is left out.
// A solid with walls: its front's windows by `fr`, whose storeys "/" parts from the ground up, those of an end on a street by `sd`, and small ones on an end over a gap and on its back. A clapboard front gets corner boards, a frieze and a granite foot.
export function gdhMass(K: GdhKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c: number, o: GdhSpec = {}): GdhWall {
  n0 = houseOut(K, y0, n0); p0 = Math.max(0, p0); p1 = Math.min(K.w, p1); if (n0 < -0.01) { if (K.ends[0] !== "street") p0 = Math.max(p0, 0.055); if (K.ends[1] !== "street") p1 = Math.min(p1, K.w - 0.055); }
  const F = K.F, parts = o.parts ?? "fblr", rows = (o.fr ?? ".").split("/"), nr = rows.length, back: GdhWall = { F, o: -n0, a: p0, z: p1, u: y0, v: y1, H: [] }, skin = o.skin ?? K.skin; if (p1 - p0 < 0.2 || n1 - n0 < 0.2 || y1 - y0 < 0.05) return back; houseTop(K, y1);
  if (parts.includes("l")) back.a = p0 += houseInsetPast(K, "l", p0, n0, n1, y0, y1); if (parts.includes("r")) back.z = p1 += houseInsetPast(K, "r", p1, n0, n1, y0, y1); if (parts.includes("b")) n1 += houseInsetPast(K, "b", n1, p0, p1, y0, y1);   // (all four walls share the corners that these leave)
  const lv = o.lv ?? (nr > 1 && y0 < 1 ? [y0, ...houseEven(K.h1, y1, nr - 1)] : houseEven(y0, y1, nr)), all = (R: readonly string[], t0: number, t1: number, door: boolean) => R.flatMap((r, i) => houseHoles(K, r, t0, t1, lv[Math.min(i, nr - 1)], lv[Math.min(i, nr - 1) + 1], door && i === 0));
  const dress = (V: GdhWall) => {
    const door = V.H.some((h) => h.k === "door"); if (o.foot !== false && y0 < 1 && skin !== "plain") gdhBand(K, V, y0, y0 + 0.4, K.stone); o.deco?.(V); if (!(o.boards ?? (K.boards && skin === "clap"))) return;
    const f = o.frieze ?? 0.3; if (f) gdhBand(K, V, y1 - f, y1, K.trim, f > 0.4); if (y1 - y0 > 1.5) kitFine(K, () => { for (const [t, q] of [[V.a, 0.17], [V.z - 0.17, 0.17]]) { const lo = Math.max(t, V.a + (n0 < -0.01 && !V.side ? 0.01 : 0)); const u = door && lo < K.q1 + 0.05 && lo + q > K.q0 - 0.05 ? K.ky : y0 + (y0 < 1 ? 0.4 : 0); sbQ(V.F, lo, lo + q, V.o + 0.016, u, y1 - f, K.trim); } });
  };
  if (parts.includes("f")) {
    const door = Math.abs(n0) < 0.12 && y0 < 1 && p0 < K.pd && p1 > K.pd; n0 += houseInsetPast(K, "f", n0, p0, p1, y0, y1); const C = door ? entryCut(K.b) : null, H = all(rows, p0, p1, door).filter((h) => !o.not?.some(([q0, q1, u]) => h.z + 0.18 > q0 && h.a - 0.18 < q1 && h.v > u)); back.o = -n0;
    if (C) { const L = K.E!.lane - 0.01, a = K.pd - L, z = K.pd + L; gdhClad(K, F, p0, a, -n0, y0, y1, c, skin); gdhClad(K, F, z, p1, -n0, y0, y1, c, skin); gdhClad(K, F, a, z, -n0, C.y1 - 0.01, y1, c, skin); } else gdhClad(K, F, p0, p1, -n0, y0, y1, c, skin);
    back.H = door ? [...H, { a: K.q0 - 0.03, z: K.q1 + 0.03, u: 0, v: K.ky - 0.05, k: "door" }] : H; dress(back); const thin = H.length > (K.big ? 5 : 13); back.H.forEach((h, i) => { if (h.k === "door") return; const m0 = K.s.mark(); gdhPane(K, F, -n0, h); if (thin && i % 2) K.s.fineFrom(m0); });   // (a front of many windows keeps every other pane from afar)
  }
  for (const e of [0, 1] as const) if (parts.includes(e ? "r" : "l")) {
    const S = houseEnd(K, e), at = e ? p1 - K.w : -p0, edge = e ? p1 > K.z - 0.4 : p0 < K.a + 0.4, fl = K.ends[e], street = edge && fl === "street", len = n1 - n0, tall = y1 - y0 > 2;
    const sd = street ? (o.sd ?? (tall ? rows.map((r) => houseRow(len, `${/[^.GgD]/.exec(r)?.[0] ?? "w"}`, 3.1)).join("/") : ".")).split("/") : edge && fl === "gap" && tall && !o.blind && len > 4 ? rows.map(() => (K.many ? "..W.." : ".W.W.")) : ["."], H = all(sd, n0, n1, false);
    gdhClad(K, S, n0, n1, at, y0, y1, shade(c, 0.95), skin); const V: GdhWall = { F: S, o: at, a: n0, z: n1, u: y0, v: y1, H, side: true }; if (street) dress(V); H.forEach((h, i) => { const m0 = K.s.mark(); gdhPane(K, S, at, h, !street || K.many); if (!street || (K.big && i % 2)) K.s.fineFrom(m0); });
  }
  if (parts.includes("b")) { const B = { ...F, n: F.n + n1, on: 1 }; gdhClad(K, B, p0, p1, 0, y0, y1, shade(c, 0.93), skin); if (y1 - y0 > 2 && !o.blind) kitFine(K, () => { const m = sbRound((p1 - p0) / (K.big ? 7 : 4.4), 1, 5), q = (p1 - p0) / m; for (let r = 0; r < nr; r++) for (let i = 0; i < m; i++) { const t = p0 + q * (i + 0.5), u = lv[r] + 0.9, v = Math.min(lv[r + 1] - 0.45, u + 1.5), h = Math.min(0.44, q / 2 - 0.2); if (v - u < 0.5 || h < 0.2) continue; sbPic(B, t - h, t + h, 0.02, u, v, GDH_TWO, 0xffffff, K.cell++); } }); }
  if (o.top !== undefined) sbFlat(F, p0, p1, -n1, -n0, y1 - 0.004, o.top); else if (parts.length > 1) kitFine(K, () => sbFlat(F, p0, p1, -n1, -n0, y1 - 0.035, shade(c, 0.86)));   // (its walls are closed on top, so that no chink under a roof shows their insides)
  return back;
}

// ---- columns, porches and decks ---------------------------------------------------------------------------------
// The front door, with its steps and path.
export function gdhDoor(K: GdhKit) {
  const { b, s, E } = K, m = s.mark(), old = b.year < 1950; if (!E) { sbEntry(b, sbFace(b, s, K.R, 0), b.door - b.a0, "plain", SB_G + 3); s.fineFrom(m + 12); return; }
  drawEntry(s, b, { stone: K.stone, wood: K.bar, wall: shade(K.wall, 0.8), head: old && b.model % 4 ? 1 : 0, headC: K.trim }); s.fineFrom(m + 12);
}

// ---- steel: sheets, panels, beams and vaults ------------------------------------------------------------------
// A line's height at x.
export function gdhOn(L: GdhLine, x: number): number { for (let i = 1; i < L.length; i++) if (x <= L[i][0] || i === L.length - 1) { const [x0, y0] = L[i - 1], [x1, y1] = L[i]; return y0 + (y1 - y0) * (x - x0) / (x1 - x0 || 1); } return L[0][1]; }
export const GDS_PANES: SbCrop = [sbVar(FACADE.VICT_SASH, 3), 39, 19, 90, 97];   // a small-paned sash, and a piece of a plain one's glass
// What a wall's picture is: none, ribbed sheet or brick.
export type GdsSkin = "plain" | "rib" | "brick";
export interface GdsKit {
  b: Building; s: Batch; M: (k: number) => number; Mi: (k: number, n: number) => number; k: number;
  F: SbFace; L: number; d: number; up: number; E: Entry | null; cell: number;   // (`up`: the storeys over the ground floor)
  big: boolean;    // whether it is a wide building, whose windows are drawn with fewer pieces
  t: number; k0: number; k1: number;   // the door's middle on the front, and the stretch the entrance takes
  far: 0 | 1;      // the end with more room beside the door: 0 the left, 1 the right
  c: number; skin: GdsSkin; line: number; dark: number; accent: number; two: number; roof: number;   // the wall and its picture, its trim, a dark tone, the door's colour, a second tone of enamel and the roof's
}
// The picture of a wall on what fn draws in plain colour, laid out by its place in the world, so that it runs on from piece to piece.
export function gdsTex(s: Batch, skin: GdsSkin, fn: () => void) {
  const m = s.mark(); fn(); if (skin === "plain") return; const { pos, aux } = s.view(); if (!aux) return;
  const [tile, across, up] = skin === "rib" ? [sbVar(FACADE.INDUSTRIAL, 1), 2.6, 0] : [FACADE.VICT_PLAIN, 3.2, 3.2];
  for (let i = m; i < s.mark(); i++) if (aux[i * 3 + 2] === -1) { aux[i * 3] = (pos[i * 3] + pos[i * 3 + 2]) / across; aux[i * 3 + 1] = up ? pos[i * 3 + 1] / up : 0.4; aux[i * 3 + 2] = tile; }
}
// A bar along a face from y0 to y1, `out` proud. It turns a street corner, where the side's bar meets it. `parts`: its front, ends, top and underside; all but `keep` go when far off.
export function gdsBar(F: SbFace, t0: number, t1: number, y0: number, y1: number, out: number, c: number, parts = "fetu", keep = "", back = 0) {
  out = shopOut(F, y0, out); if (out - back < 0.012) return;
  const w0 = F.c0 && t0 < 0.02, w1 = F.c1 && t1 > F.L - 0.02, a = w0 ? -out : Math.max(t0, 0.026), z = w1 ? F.L + out : Math.min(t1, F.L - 0.026), a1 = w0 && F.which ? 0 : a, z1 = w1 && F.which ? F.L : z; if (z - a < 0.02) return;
  const draw = (p: string) => {
    if (p === "f") sbQ(F, a, z, out, y0, y1, c); if (p === "t") sbFlat(F, a1, z1, back, out, y1, shade(c, 1.06)); if (p === "u") sbFlat(F, a1, z1, back, out, y0, shade(c, 0.7), -1);
    if (p === "e") { if (!w0) sbWall(F, a, back, a, out, -1, 0, y0, y1, shade(c, 0.9)); if (!w1) sbWall(F, z, back, z, out, 1, 0, y0, y1, shade(c, 0.9)); }
  };
  for (const p of parts) if (keep.includes(p)) draw(p); else kitFineIn(F.s, () => draw(p));
}
// A free-standing block: its front, sides, back and top, and its underside where `foot` gives that a colour.
export function gdsBlock(F: SbFace, t0: number, t1: number, o0: number, o1: number, y0: number, y1: number, c: number, top: number | null = c, foot: number | null = null) {
  if (foot !== null) sbFlat(F, t0, t1, o0, o1, y0, foot, -1);
  sbQ(F, t0, t1, o1, y0, y1, c); sbWall(F, t0, o0, t0, o1, -1, 0, y0, y1, c); sbWall(F, t1, o0, t1, o1, 1, 0, y0, y1, c); sbWall(F, t0, o0, t1, o0, 0, -1, y0, y1, c); if (top !== null) sbFlat(F, t0, t1, o0, o1, y1, top);
}

// ---- windows -------------------------------------------------------------------------------------------
export type GdsShape = "flat" | "seg" | "round";
// `frame`, `sill` and `hood` are the colours of a window's surround, its sill and the lintel over it, each left out where it has none. A `glow` window is broad glass with bars [across, up].
export interface GdsWinOpt { shape?: GdsShape; frame?: number; sill?: number; hood?: number; crop?: SbCrop; glow?: boolean; bars?: readonly [number, number]; bar?: number; grow?: number; share?: number }
export function gdsWin(K: GdsKit, F: SbFace, m: number, w: number, y0: number, y1: number, o: GdsWinOpt = {}, room = 9) {
  const { s } = K, shape = o.shape ?? "flat", n = w > 3 ? 8 : w < 1.7 || K.big || F.which ? 4 : 6, P = shopOutline(m, w, y0, y1, shape, 0, n); if (w < 0.35 || y1 - y0 < 0.4) return;
  if (o.glow) shopGlass(K, (c) => shopPoly(F, P, SHOP_PANE, c), o.share); else if (shape === "flat") sbPic(F, m - w / 2, m + w / 2, SHOP_PANE, y0, y1, o.crop ?? GDS_PANES, 0xffffff, K.cell++); else shopPoly(F, P, SHOP_PANE, 0xffffff, KIT_LIGHT, K.cell++);
  kitFineIn(s, () => {
    const g = o.grow ?? 0.12, bars = o.bars ?? (shape !== "flat" && !o.glow ? [2, 2] as const : null);
    if (o.frame !== undefined) shopPoly(F, shopOutline(m, w, y0, y1, shape, g, n), SHOP_FRAME, o.frame);
    if (o.sill !== undefined) gdsBar(F, m - w / 2 - 0.15, m + w / 2 + 0.15, y0 - 0.16, y0, K.big ? 0.058 : 0.1, o.sill, K.big ? "f" : "ft");
    if (o.hood !== undefined && shape === "flat") gdsBar(F, m - w / 2 - 0.16, m + w / 2 + 0.16, y1 + g + 0.01, y1 + g + 0.24, K.big ? 0.058 : 0.11, o.hood, K.big ? "f" : "fu");
    if (bars) { const c = o.bar ?? (o.glow ? K.dark : K.line), e = w > 2.6 ? 0.05 : 0.032, r = w / 2, rise = shape === "round" ? Math.min(r, (y1 - y0) * 0.8) : shape === "seg" ? w * 0.18 : 0, ys = y1 - rise, [a, u] = bars;
      for (let i = 1; i < a; i++) { const x = -r + w * i / a, top = ys + (shape === "round" ? Math.sqrt(Math.max(0, 1 - (x / r) ** 2)) : 1 - (x / r) ** 2) * rise * 0.94; sbQ(F, m + x - e, m + x + e, SHOP_BARS, y0, top, c); }
      for (let i = 1; i <= u; i++) { const y = y0 + (ys - y0) * i / (rise ? u : u + 1); sbQ(F, m - r, m + r, SHOP_BARS + 0.014, y - e, y + e, c); } }
  });
}

// ---- steel ---------------------------------------------------------------------------------------------
// A square strut w thick (and `th` deep) between two points in space, shut at its ends where `ends`. Its back goes when far off.
export function gdsStrut(F: SbFace, p: SbP3, q: SbP3, w: number, c: number, th = w, ends = false) {
  const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = Math.hypot(...d) || 1, [x, z, y] = d.map((v) => v / l), h = Math.hypot(x, y), u = h > 0.1 ? [-y / h, 0, x / h] : [1, 0, 0], v = [z * u[2] - y * u[1], y * u[0] - x * u[2], x * u[1] - z * u[0]];
  for (const [n, m, a, e] of [[u, v, w, th], [v, u, th, w]] as const) for (const k of [-1, 1]) { const at = (P: SbP3, j: number): SbP3 => [P[0] + (n[0] * k * a + m[0] * j * e) / 2, P[1] + (n[1] * k * a + m[1] * j * e) / 2, P[2] + (n[2] * k * a + m[2] * j * e) / 2], up = n[2] * k; const face = () => sbSlope(F, at(p, -1), at(q, -1), at(q, 1), at(p, 1), [n[0] * k, n[1] * k, up], shade(c, up > 0.3 ? 1.1 : up < -0.3 ? 0.72 : Math.abs(n[1]) > 0.5 ? 1 : 0.9)); if (n[1] * k < -0.7) kitFineIn(F.s, face); else face(); }
  if (ends) for (const [P, k] of [[p, -1], [q, 1]] as const) { const at = (i: number, j: number): SbP3 => [P[0] + (u[0] * i * w + v[0] * j * th) / 2, P[1] + (u[1] * i * w + v[1] * j * th) / 2, P[2] + (u[2] * i * w + v[2] * j * th) / 2]; sbSlope(F, at(-1, -1), at(1, -1), at(1, 1), at(-1, 1), [x * k, z * k, y * k], shade(c, 0.85)); }
}
