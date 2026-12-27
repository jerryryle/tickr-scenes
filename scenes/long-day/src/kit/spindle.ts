// What the spindle style's buildings are drawn with, that they call too often to be drawn from a table (docs/building-tables.md).
// Their designs are in src_world/designs/spindle/.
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
import { SB_G, sbEntry, sbFace, sbFlat, sbLot, sbModel, sbPic, sbPt, sbQ, sbRound, sbSlope, sbTri, sbVar, sbWall } from "../streetblocks.ts";
import { drawEntry, entryCut, entryOf } from "../streetdoors.ts";
import { hillLit, hillMix, hillPt, hillSide } from "./hill.ts";
import { HOUSE_GLASS, houseArc, houseBand, houseEnd, houseEven, houseFlat, houseGlow, houseHi, houseHoles, houseHoleW, houseInsetPast, houseLess, houseLo, houseOut, houseQuadTag, houseRow, houseTop, houseTriTag } from "./house.ts";
import { KIT_LIGHT, kitFine, kitFineIn, kitLight } from "./kit.ts";
import { SHOP_BARS, SHOP_FRAME, SHOP_PANE, shopBar, shopGlass, shopOutline, shopPoly } from "./shop.ts";
import { towerGrow } from "./tower.ts";

export type SdhPt = readonly [p: number, n: number, y: number];
export type SdhLine = readonly (readonly [x: number, y: number])[];
export type SdhSkin = "clap" | "shingle" | "board" | "metal" | "stone" | "plain";
interface SdhHole { a: number; z: number; u: number; v: number; k: string; s?: number }   // (s: how wide its shutters are)
export interface SdhWall { F: SbFace; o: number; a: number; z: number; u: number; v: number; H: SdhHole[]; side?: boolean }
export interface SdhKit {   // (clear: the stretches of the front that a bay or a tower covers, which no window may cross)
  b: Building; s: Batch; M: (k: number) => number; Mi: (k: number, n: number) => number;
  R: SbRect; F: SbFace; w: number; d: number; rear: number; cell: number;   // (F: the front's face, along p. rear: how far in a roof may reach at the back)
  a: number; z: number; W: number;                             // where the house's body begins and ends along p, and its width
  E: Entry | null; pd: number; q0: number; q1: number;         // the entrance, the door's middle, and the stretch of the front it takes
  near: number;                                                // as far along the front as something may stand out before the wall beside the door
  ky: number; h1: number; fh: number; top: number;             // the height nothing hangs under at the door, the ground floor's ceiling, an upper storey's height, and the walls' top
  ends: readonly [Flank, Flank]; left: boolean; room: number;  // (room: how far something may stand out before the front at the ground)
  planes: { k: string; at: number; a: number; z: number; u: number; v: number }[]; big: boolean; clear: SdhHole[]; many: boolean; era: 0 | 1 | 2;   // (era: before 1885, before 1950, and since)
  skin: SdhSkin; boards: boolean; sh: boolean;                 // the walls' cladding, whether they have corner boards and a frieze, and whether the windows have shutters
  wall: number; two: number; trim: number; shut: number; roof: number; bar: number; stone: number; brick: number;   // the wall, a second wall, the trim, shutters, the roof, window frames, granite and the chimneys
}
const SDH_SASH: SbCrop = [sbVar(FACADE.VICT_SASH, 3), 42, 24, 87, 96], SDH_TWO: SbCrop = [FACADE.VICT_SASH, 44, 24, 84, 98];   // a plain pane, a sash of small panes and one of four, all lit in warm light
export function sdhStart(b: Building, s: Batch, rnd: Rand, big = false): SdhKit {
  const { M, Mi } = sbModel(b), R = sbLot(b), F0 = sbFace(b, s, R, 0), w = F0.L, E = entryOf(b), door = b.door - b.a0, left = door > w / 2 - 0.01, k = E ? [E.keep[0] - b.a0, E.keep[1] - b.a0] : [door - 0.85, door + 0.85];
  const F = left ? F0 : { ...F0, a: R.a1, da: -1, c0: F0.c1, c1: F0.c0 }, [q0, q1] = left ? k : [w - k[1], w - k[0]], ky = E ? E.top + 0.58 : SB_G + 3.03;
  const ends: readonly [Flank, Flank] = left ? [b.flank[0], b.flank[1]] : [b.flank[1], b.flank[0]], set = (e: 0 | 1) => Math.max(0, Math.min(ends[e] === "party" ? 0 : 0.26, (e ? w - q1 : q0) - 0.1)), a = set(0), z = w - set(1), lum = kitLight(b.wall);
  // (Street trees and what the city hangs on a wall ask where the walls are, as facadeBox would tell them.)
  const r = frontRect(b.side, R.a0, R.a1, R.n0, R.n1); for (const [x, y] of [[r.x0, r.z1], [r.x1, r.z1], [r.x1, r.z0], [r.x0, r.z0]]) PLACED.foot.push(...toTile(x, y)); WALLS.at = { x0: r.x0, z0: r.z0, x1: r.x1, z1: r.z1, top: ky + 0.2 };
  const h1 = ky + 0.14, fh = 2.85, era = b.year < 1885 ? 0 : b.year < 1950 ? 1 : 2, far = (c: number) => Math.abs(kitLight(c) - lum), trim = far(b.trim) > 0.13 ? b.trim : lum > 0.7 ? shade(b.wall, 0.8) : 0xf2ecdc;
  const shut = [b.trim, b.accent].sort((p, q) => far(q) - far(p))[0], dark = lum > 0.5 ? 0x2f3f3a : 0xe8e0cc;
  return { b, s, M, Mi, R, F, w, d: b.d, rear: b.d + Math.min(0.28, Math.max(0.02, 13.95 - b.n0 - b.d)), cell: Math.floor(rnd() * 40), a, z, W: z - a, E, pd: left ? door : w - door, q0, q1, near: q0 - 0.16, ky, h1, fh, top: h1 + (b.floors - 1) * fh, ends, left, room: Math.max(0, b.n0 - 0.26), planes: [], clear: [], big, many: big || b.floors * w > 30, era,
    skin: b.mat === "stone" ? "stone" : b.mat === "metal" ? "metal" : "clap", boards: b.mat === "wood" && b.year < 1970, sh: b.year < 1885 && M(9) < 0.75, wall: b.wall, two: lum > 0.5 ? lerpColor(b.wall, 0x5a6068, 0.4) : lerpColor(b.wall, 0xe8e0cc, 0.45), trim, shut: far(shut) > 0.25 ? shut : dark, roof: b.roof,
    bar: b.year < 1950 ? 0xf2eee2 : kitLight(b.trim) < 0.4 ? b.trim : 0x34393d, stone: lerpColor(0x9c9d9a, b.wall, 0.12), brick: M(8) < 0.6 ? 0x96594a : 0xa8a7a2 };
}
// How far a party wall at q moves in, so that it stands 7.5 cm inside the lot's line: the edge of the roof over it, which stops 1.3 to 5.5 cm inside, then leaves no slit.
const sdhParty = (K: SdhKit, q: number) => (q < 0.06 && K.ends[0] === "party" ? 0.075 - q : q > K.w - 0.06 && K.ends[1] === "party" ? K.w - 0.075 - q : q < 0.03 && K.ends[0] === "gap" ? 0.03 - q : q > K.w - 0.03 && K.ends[1] === "gap" ? K.w - 0.03 - q : 0);   // (3 cm over a gap)

// ---- windows -------------------------------------------------------------------------------------------
// A window: a pane, which stays from afar, in its case, with shutters or a cap. The letters are houseHoles'.
export function sdhPane(K: SdhKit, F: SbFace, o: number, h: SdhHole, plain = false) {
  const { a, z, u, v, k } = h, m = (a + z) / 2, W = z - a, H = v - u, bar = K.bar, e = 0.075, pic = K.era === 2 ? KIT_LIGHT : K.era ? SDH_TWO : SDH_SASH; if (W < 0.2 || H < 0.2) return;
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
    if (h.s) for (const q of [-1, 1]) { const t = q < 0 ? a - e - h.s : z + e; sbQ(F, t, t + h.s, o + 0.035, u - 0.04, v + 0.04, K.shut); } if (!arch && !K.many && K.era < 2 && (k === "w" || k === "p" || k === "t")) sbQ(F, a - 0.14, z + 0.14, o + 0.052, v + e, v + 0.2, K.trim);   // (behind an entrance's frame, which stands 0.06 out)
  });
}
// The windows H of a front wall over a..z, those that meet a stretch of K.clear moved beside it, or left out where they do not fit or would stand mostly behind it.
function sdhAside(K: SdhKit, H: SdhHole[], a: number, z: number, door: boolean): SdhHole[] {
  if (!K.clear.length) return H; const out: SdhHole[] = [], keep = door ? [...K.clear, { a: K.q0 - 0.03, z: K.q1 + 0.03, u: 0, v: K.ky, k: "" }] : K.clear, r = (h: SdhHole) => (h.s ? h.s + 0.12 : 0.15), hits = (h: SdhHole, q: SdhHole, e = r(h)) => h.z + e > q.a && h.a - e < q.z && h.v > q.u && h.u < q.v, moved: SdhHole[] = [];
  for (const h of H) { const q = K.clear.find((c) => hits(h, c)); if (!q) { out.push(h); continue; } if (h.k === "g") { for (const [t0, t1] of houseLess(h.a, h.z, [{ ...q, a: q.a - 0.15, z: q.z + 0.15 }], h.u, h.v)) if (t1 - t0 > 0.6) out.push({ ...h, a: t0, z: t1 }); continue; } const d = h.a + h.z < q.a + q.z ? q.a - r(h) - h.z : q.z + r(h) - h.a; if (Math.abs(d) < h.z - h.a) moved.push({ ...h, a: h.a + d, z: h.z + d }); }
  for (const h of moved) if (h.a - r(h) > a + 0.1 && h.z + r(h) < z - 0.1 && !keep.some((q) => hits(h, q, r(h) - 0.01)) && !out.some((q) => hits(h, q, r(h) + r(q)))) out.push(h);
  return out;
}

// ---- masses ---------------------------------------------------------------------------------------------
// Cladding on a face, cropped from the tile of its kind where that has no window.
// How far down a wall over another storey starts: 10 cm inside the storey below, or at its own foot where a wall in the same plane ends there.
function sdhFoot(K: SdhKit, k: string, at: number, a: number, z: number, y: number): number {
  if (y < 1 || K.planes.some((q) => q.k === k && Math.abs(q.at - at) < 0.02 && Math.min(q.z, z) - Math.max(q.a, a) > 0.004 && q.u < y - 0.02 && q.v > y - 0.11)) return y;
  K.planes.push({ k, at, a, z, u: y - 0.1, v: y }); return y - 0.1;   // (What is drawn later keeps clear of the lowered part.)
}
export function sdhClad(K: SdhKit, F: SbFace, t0: number, t1: number, o: number, y0: number, y1: number, c: number, k: SdhSkin) {
  if (t1 - t0 < 0.01 || y1 - y0 < 0.01) return; const L = t1 - t0, H = y1 - y0;
  if (k === "clap") sbQ(F, t0, t1, o, y0, y1, c, sbVar(FACADE.SIDING, 0), 0.02, 0.26, y0 / 3, H / 3); else if (k === "shingle") sbQ(F, t0, t1, o, y0, y1, c, sbVar(FACADE.SIDING, 3), 0.02, 0.13, y0 / 1.8, H / 1.8);
  else if (k === "stone") sbQ(F, t0, t1, o, y0, y1, c, FACADE.VICT_PLAIN, t0 / 4.6 + 9, L / 4.6, y0 / 4.6, H / 4.6); else if (k === "board" || k === "metal") sbQ(F, t0, t1, o, y0, y1, c, sbVar(FACADE.INDUSTRIAL, 0), t0 / (k === "metal" ? 4 : 2.6) + 9, L / (k === "metal" ? 4 : 2.6), 0.1, 0.55); else sbQ(F, t0, t1, o, y0, y1, c);
}
export interface SdhSpec { fr?: string; sd?: string; parts?: string; top?: number; lv?: number[]; blind?: boolean; skin?: SdhSkin; boards?: boolean; foot?: boolean; frieze?: number; deco?: (W: SdhWall) => void }
// A solid with walls: its front's windows by `fr`, whose storeys "/" parts from the ground up, those of an end on a street by `sd`, and small ones on an end over a gap and on its back. A clapboard front gets corner boards, a frieze and a granite foot.
export function sdhMass(K: SdhKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c: number, o: SdhSpec = {}): SdhWall {
  n0 = houseOut(K, y0, n0); p0 = Math.max(0, p0); p1 = Math.min(K.w, p1); if (n0 < -0.01) { if (K.ends[0] !== "street") p0 = Math.max(p0, 0.055); if (K.ends[1] !== "street") p1 = Math.min(p1, K.w - 0.055); }
  const F = K.F, parts = o.parts ?? "fblr", rows = (o.fr ?? ".").split("/"), nr = rows.length, back: SdhWall = { F, o: -n0, a: p0, z: p1, u: y0, v: y1, H: [] }, skin = o.skin ?? K.skin; if (p1 - p0 < 0.2 || n1 - n0 < 0.2 || y1 - y0 < 0.05) return back; houseTop(K, y1);
  const lv = o.lv ?? (nr > 1 && y0 < 1 ? [y0, ...houseEven(K.h1, y1, nr - 1)] : houseEven(y0, y1, nr)), all = (R: readonly string[], t0: number, t1: number, door: boolean) => R.flatMap((r, i) => houseHoles(K, r, t0, t1, lv[Math.min(i, nr - 1)], lv[Math.min(i, nr - 1) + 1], door && i === 0));
  const dress = (V: SdhWall) => {
    const door = V.H.some((h) => h.k === "door"); if (o.foot !== false && y0 < 1 && skin !== "stone") houseBand(K, V, y0, y0 + 0.4, K.stone); o.deco?.(V); if (!(o.boards ?? (K.boards && skin === "clap"))) return;
    const f = o.frieze ?? 0.3; if (f) houseBand(K, V, y1 - f, y1, K.trim, f > 0.4); if (y1 - y0 > 1.5) kitFine(K, () => { for (const [t, q] of [[V.a, 0.17], [V.z - 0.17, 0.17]]) { const lo = Math.max(t, V.a + (n0 < -0.01 && !V.side ? 0.01 : 0)); const u = door && lo < K.q1 + 0.05 && lo + q > K.q0 - 0.05 ? K.ky : y0 + (y0 < 1 ? 0.4 : 0); sbQ(V.F, lo, lo + q, V.o + 0.016, u, y1 - f, K.trim); } });
  };
  if (parts.includes("f")) {
    const door = Math.abs(n0) < 0.12 && y0 < 1 && p0 < K.pd && p1 > K.pd; n0 += houseInsetPast(K, "f", n0, p0, p1, y0, y1); const C = door ? entryCut(K.b) : null, W0 = all(rows, p0, p1, door), yf = sdhFoot(K, "f", n0, p0, p1, y0), H = Math.abs(n0) < 0.1 ? sdhAside(K, W0, p0, p1, door) : W0; back.o = -n0;
    if (C) { const L = K.E!.lane - 0.01, a = K.pd - L, z = K.pd + L; sdhClad(K, F, p0, a, -n0, y0, y1, c, skin); sdhClad(K, F, z, p1, -n0, y0, y1, c, skin); sdhClad(K, F, a, z, -n0, C.y1 - 0.01, y1, c, skin); } else sdhClad(K, F, p0, p1, -n0, yf, y1, c, skin);
    back.H = door ? [...H, { a: K.q0 - 0.03, z: K.q1 + 0.03, u: 0, v: K.ky - 0.05, k: "door" }] : H; dress(back); const thin = H.length > (K.big ? 5 : 13); back.H.forEach((h, i) => { if (h.k === "door") return; const m0 = K.s.mark(); sdhPane(K, F, -n0, h); if (thin && i % 2) K.s.fineFrom(m0); });   // (a front of many windows keeps every other pane from afar)
  }
  for (const e of [0, 1] as const) if (parts.includes(e ? "r" : "l")) {
    const S = houseEnd(K, e), q0 = e ? p1 : p0, q = q0 + sdhParty(K, q0), x = q + houseInsetPast(K, e ? "r" : "l", q, n0, n1, y0, y1), at = e ? x - K.w : -x, edge = e ? p1 > K.z - 0.4 : p0 < K.a + 0.4, fl = K.ends[e], street = edge && fl === "street", len = n1 - n0, tall = y1 - y0 > 2;
    const sd = street ? (o.sd ?? (tall ? rows.map((r) => houseRow(len, `${/[^.GgD]/.exec(r)?.[0] ?? "w"}`, 3.1)).join("/") : ".")).split("/") : edge && fl === "gap" && tall && !o.blind && len > 4 ? rows.map(() => (K.many ? "..W.." : ".W.W.")) : ["."], H = all(sd, n0, n1, false);
    sdhClad(K, S, n0, n1, at, sdhFoot(K, e ? "r" : "l", x, n0, n1, y0), y1, shade(c, 0.95), skin); const V: SdhWall = { F: S, o: at, a: n0, z: n1, u: y0, v: y1, H, side: true }; if (street) dress(V); H.forEach((h, i) => { const m0 = K.s.mark(); sdhPane(K, S, at, h, !street || K.many); if (!street || (K.big && i % 2)) K.s.fineFrom(m0); });
  }
  if (parts.includes("b")) { n1 += houseInsetPast(K, "b", n1, p0, p1, y0, y1); const B = { ...F, n: F.n + n1, on: 1 }; sdhClad(K, B, p0, p1, 0, sdhFoot(K, "b", n1, p0, p1, y0), y1, shade(c, 0.93), skin); if (y1 - y0 > 2 && !o.blind) kitFine(K, () => { const m = sbRound((p1 - p0) / (K.big ? 7 : 4.4), 1, 5), q = (p1 - p0) / m; for (let r = 0; r < nr; r++) for (let i = 0; i < m; i++) { const t = p0 + q * (i + 0.5), u = lv[r] + 0.9, v = Math.min(lv[r + 1] - 0.45, u + 1.5), h = Math.min(0.44, q / 2 - 0.2); if (v - u < 0.5 || h < 0.2) continue; sbPic(B, t - h, t + h, 0.02, u, v, K.era ? SDH_TWO : SDH_SASH, 0xffffff, K.cell++); } }); }
  if (o.top !== undefined) sbFlat(F, p0, p1, -n1, -n0, y1 - 0.02, o.top);
  return back;
}

// ---- roofs ------------------------------------------------------------------------------------------------
export interface SdhLid { fo?: number; bo?: number; e0?: number; e1?: number; th?: number; c?: number; edge?: number; end?: number | null; back?: boolean; open?: boolean; fr?: SdhHole[]; base?: number; rows?: number; riser?: number; glass?: boolean; sky?: readonly (readonly [seg: number, u0: number, u1: number, l0: number, l1: number])[] }
// A roof whose profile is the points `line` ([x, the wall's top there]), drawn out from l0 to l1: along the depth ("N": x is p) or along the street ("P": x is n). A step straight up in the line is a wall, or (`glass`) a row of panes.
// Its slopes run on past the line's two ends by e0 and e1, and past l0 and l1 by `fo` and `bo`. Its two ends are walls of colour `end` (null: open) down to `base`, with windows `fr` on the front one. `open` leaves out the wall under a high eave.
// `sky` lays lights in its slopes: which, from u0 to u1 up it, and from l0 to l1.
export function sdhLid(K: SdhKit, ax: "N" | "P", line: SdhLine, l0: number, l1: number, o: SdhLid = {}) {
  if (ax === "N" && l0 < -0.01) line = line.map(([x, y]) => [Math.max(houseLo(K, 0, 0, -1), Math.min(houseHi(K, K.w, 0, -1), x)), y] as const); else if (ax === "P" && line[0][0] < -0.01) { l0 = Math.max(l0, houseLo(K, 0, 0, -1)); l1 = Math.min(l1, houseHi(K, K.w, 0, -1)); }
  const c = o.c ?? K.roof, edge = o.edge ?? K.trim, th = o.th ?? 0.17, P = (x: number, l: number, y: number): SdhPt => (ax === "N" ? [x, l, y] : [l, x, y]), m = line.length - 1, yb = o.base ?? Math.min(line[0][1], line[m][1]), L = line.map((q) => [q[0], q[1]] as [number, number]), front = ax === "N", hi = Math.max(...line.map((v) => v[1]));
  const eave = front ? Math.min(...line.map((q) => q[1])) : line[0][1], ahead = front ? 0 : line[0][0] - (o.e0 ?? 0.3); let f = front ? houseOut(K, eave - 0.2, l0 - (o.fo ?? 0.28)) : houseLo(K, l0 - (o.fo ?? 0.22), eave, ahead), g = front ? Math.min(l1 + (o.bo ?? 0.2), K.rear) : houseHi(K, l1 + (o.bo ?? 0.22), eave, ahead);
  for (const [i, j, e, k] of [[0, 1, Math.max(o.e0 ?? 0.3, front && line[0][0] < K.a + 0.02 ? 0.06 : 0), -1], [m, m - 1, Math.max(o.e1 ?? 0.3, front && line[m][0] > K.z - 0.02 ? 0.06 : 0), 1]]) { const [x, y] = line[i], s = (line[j][1] - y) / (line[j][0] - x || 1), x2 = front ? (k < 0 ? houseLo(K, x - e, y - 0.3, f) : houseHi(K, x + e, y - 0.3, f)) : k < 0 ? houseOut(K, y - 0.3, x - e) : Math.min(x + e, K.rear); if (Math.abs(line[j][0] - x) > 0.02 && Math.abs(x2 - x) > 0.001) L[i] = [x2, y + (x2 - x) * s]; }
  // (Its edges and its end walls keep out of the planes that other faces lie in.)
  { const lo = Math.min(...L.map((q) => q[1])); f += houseInsetPast(K, front ? "f" : "l", f, L[0][0], L[m][0], lo - 0.03, hi + th); g += houseInsetPast(K, front ? "b" : "r", g, L[0][0], L[m][0], lo - 0.03, hi + th);
    for (const [i, k] of [[0, front ? "l" : "f"], [m, front ? "r" : "b"]] as const) { const [x, y] = L[i], j = i ? m - 1 : 1; if (Math.abs(line[j][0] - line[i][0]) < 0.02) continue; const e = houseInsetPast(K, k, x, f, g, y - 0.03, y + th); L[i] = [x + e, y + e * (line[j][1] - line[i][1]) / (line[j][0] - line[i][0])]; } }
  houseTop(K, hi + th);
  for (let i = 0; i < m; i++) {
    const [x0, y0] = L[i], [x1, y1] = L[i + 1], dx = x1 - x0, dy = y1 - y0, h = P(-dy, 0, dx);
    if (Math.abs(dx) < 0.02) { const lo = Math.min(y0, y1) + th - 0.02, up = Math.max(y0, y1) + th; if (up - lo < 0.05) continue; const q0 = front ? l0 : l0 + sdhParty(K, l0), q1 = front ? l1 : l1 + sdhParty(K, l1); houseQuadTag(K, P(x0, q0, lo), P(x0, q1, lo), P(x0, q1, up), P(x0, q0, up), h, o.riser ?? K.wall);
      if (o.glass && up - lo > 0.5) { const e = y1 > y0 ? -0.03 : 0.03, a = l0 + 0.25, z = l1 - 0.25, u = lo + 0.18, v = up - 0.16, n = sbRound((z - a) / 1.4, 2, 7); houseQuadTag(K, P(x0 + e, a, u), P(x0 + e, z, u), P(x0 + e, z, v), P(x0 + e, a, v), h, HOUSE_GLASS, houseGlow(K)); kitFine(K, () => { for (let j = 1; j < n; j++) { const l = a + (z - a) * j / n; houseQuadTag(K, P(x0 + e * 1.6, l - 0.05, u), P(x0 + e * 1.6, l + 0.05, u), P(x0 + e * 1.6, l + 0.05, v), P(x0 + e * 1.6, l - 0.05, v), h, K.bar); } }); } continue; }
    const col = shade(c, dy > 0 ? 1.03 : 0.95), len = Math.hypot(dx, dy), n = o.rows ?? sbRound(len / 1.3, 1, 4); houseQuadTag(K, P(x0, f, y0 + th), P(x1, f, y1 + th), P(x1, g, y1 + th), P(x0, g, y0 + th), h, col);
    const m0 = K.s.mark(); houseQuadTag(K, P(x0, f, y0 - 0.03), P(x1, f, y1 - 0.03), P(x1, f, y1 + th), P(x0, f, y0 + th), P(0, -1, 0), edge); if (o.fo === 0 || m > 2 || K.big || !front) K.s.fineFrom(m0);
    kitFine(K, () => { houseQuadTag(K, P(x0, g, y0 - 0.03), P(x1, g, y1 - 0.03), P(x1, g, y1 + th), P(x0, g, y0 + th), P(0, 1, 0), shade(edge, 0.92)); houseQuadTag(K, P(x0, f, y0), P(x1, f, y1), P(x1, g, y1), P(x0, g, y0), P(dy, 0, -dx), shade(c, 0.5));
      if (len > 1.2) { const e = 0.045 / len, at = (u: number, l: number) => P(x0 + dx * u, l, y0 + dy * u + th + 0.02); for (let j = 1; j < n; j++) houseQuadTag(K, at(j / n - e, f), at(j / n + e, f), at(j / n + e, g), at(j / n - e, g), h, shade(col, 0.82)); } });
  }
  for (const [i, u0, u1, a, z] of o.sky ?? []) { const [x0, y0] = line[i], dx = line[i + 1][0] - x0, dy = line[i + 1][1] - y0, len = Math.hypot(dx, dy), k = dx < 0 ? -1 : 1, nx = -dy / len * k, ny = dx / len * k, at = (u: number, l: number, e: number) => P(x0 + dx * u + nx * e, l, y0 + dy * u + th + ny * e), h = P(nx, 0, ny), q = 0.09 / len; if (z - a < 0.3) continue; houseQuadTag(K, at(u0, a, 0.055), at(u0, z, 0.055), at(u1, z, 0.055), at(u1, a, 0.055), h, HOUSE_GLASS, houseGlow(K)); kitFine(K, () => houseQuadTag(K, at(u0 - q, a - 0.09, 0.038), at(u0 - q, z + 0.09, 0.038), at(u1 + q, z + 0.09, 0.038), at(u1 + q, a - 0.09, 0.038), h, K.bar)); }
  for (const [i, k] of [[0, -1], [m, 1]]) if (Math.abs(line[i][0] - line[i ? i - 1 : 1][0]) > 0.02) { const [x, y] = L[i], u = Math.abs(x - line[i][0]) > 0.01 ? Math.min(y, line[i][1]) - 0.03 : y, m0 = K.s.mark(); houseQuadTag(K, P(x, f, u), P(x, g, u), P(x, g, y + th), P(x, f, y + th), P(k, 0, 0), shade(edge, 0.96)); if (front || i) K.s.fineFrom(m0); }
  // (Under a low eave along such a wall, a strip just behind it closes what the slope rises by over those few centimetres.)
  if (front && !o.open) for (const [i, j, k] of [[0, 1, -1], [m, m - 1, 1]]) { const [x, y] = line[i], q0 = sdhParty(K, x), q = q0 - k * 0.005, dy = line[j][1] - y, up = Math.abs(line[j][0] - x) > 0.02 ? Math.abs(q) * dy / Math.abs(line[j][0] - x) : 0; if (Math.abs(q0) > 0.004 && up > 0.005) houseQuadTag(K, P(x + q, l0, y - 0.1), P(x + q, l1, y - 0.1), P(x + q, l1, y + up + 0.03), P(x + q, l0, y + up + 0.03), P(k, 0, 0), shade(o.end ?? K.wall, 0.95)); }
  if (o.end === null) return; const end = o.end ?? K.wall;
  if (!o.open) for (const [i, k] of [[0, front ? "l" : "f"], [m, front ? "r" : "b"]] as const) if (line[i][1] - yb > 0.3) { const x = line[i][0] + (front ? sdhParty(K, line[i][0]) : 0), e = x + houseInsetPast(K, k, x, l0, l1, yb, line[i][1]), yf = sdhFoot(K, k, e, l0, l1, yb); houseQuadTag(K, P(e, l0, yf), P(e, l1, yf), P(e, l1, line[i][1]), P(e, l0, line[i][1]), P(i ? 1 : -1, 0, 0), shade(end, 0.95)); }   // (the wall under a high end)
  for (const [l, k, q] of [[l0, front ? "f" : "l", -1], [l1, front ? "b" : "r", 1]] as const) {   // (each from inside the wall below, and up into the roof's own thickness)
    if (q > 0 && front && o.back === false) continue; const l2 = front ? l : l + sdhParty(K, l), at = l2 + houseInsetPast(K, k, l2, line[0][0], line[m][0], yb, hi), col = shade(end, (front && q < 0 ? 1 : 0.94) * (end === K.wall && K.skin !== "plain" ? 0.93 : 1));   // (the tiles' cladding is a little darker than its colour)
    const yf = sdhFoot(K, k, at, line[0][0], line[m][0], yb), V = (x: number, y: number) => P(x, at, y), tri = (A: SdhPt, B: SdhPt, C: SdhPt) => houseTriTag(K, A, B, C, P(0, q, 0), col);
    for (let i = 0; i < m; i++) { const [x0, h0] = line[i], [x1, h1] = line[i + 1], up = Math.max(0.03, th - 0.03), y0 = Math.max(yf, h0 + up), y1 = Math.max(yf, h1 + up); if (x1 - x0 < 0.02) continue; if (y0 - yf > 0.01) tri(V(x0, yf), V(x0, y0), V(x1, y1)); if (y1 - yf > 0.01) tri(V(x0, yf), V(x1, yf), V(x1, y1)); }
    if (front && q < 0) for (const h of o.fr ?? []) sdhPane(K, K.F, -at, h); else if (!front) { const e = q < 0 ? 0 : 1; if (K.ends[e] === "street" && (e ? l1 > K.z - 0.4 : l0 < K.a + 0.4) && hi - yb > 2.4) sdhPane(K, houseEnd(K, e), e ? at - K.w : -at, houseHoleW(line[line.findIndex((v) => v[1] === hi)][0], 0.9, yb + 0.5, Math.min(yb + 1.7, hi - 0.9)), K.many); }
  }
}

// ---- columns, porches and decks ---------------------------------------------------------------------------------
// The front door, with its steps and path.
export function sdhDoor(K: SdhKit) {
  const { b, s, E } = K, m = s.mark(), old = b.year < 1950; if (!E) { sbEntry(b, sbFace(b, s, K.R, 0), b.door - b.a0, "plain", SB_G + 3); s.fineFrom(m + 12); return; }
  drawEntry(s, b, { stone: K.stone, wood: K.bar, wall: shade(K.wall, 0.8), head: old && b.model % 4 ? 1 : 0, headC: K.trim }); s.fineFrom(m + 12);
}
export const SDS_PANES: SbCrop = [sbVar(FACADE.VICT_SASH, 3), 39, 19, 90, 97];
// What a wall's picture is: none, clapboard, upright boards, granite or brick.
export type SdsSkin = "plain" | "clap" | "board" | "stone" | "brick";
export interface SdsKit {
  gap?: readonly [number, number]; b: Building; s: Batch; M: (k: number) => number; Mi: (k: number, n: number) => number; k: number;
  F: SbFace; L: number; d: number; up: number; E: Entry | null; cell: number;   // (`up`: the storeys over the ground floor)
  big: boolean;    // whether it is a wide building, whose windows are drawn with fewer pieces
  t: number; k0: number; k1: number;   // the door's middle on the front, and the stretch the entrance takes
  far: 0 | 1;      // the end with more room beside the door: 0 the left, 1 the right
  c: number; skin: SdsSkin; line: number; shut: number; dark: number; accent: number; roof: number;   // the wall and its picture, its trim, its shutters, a dark tone, the door's colour and the roof's
}
// The picture of a wall on what fn draws in plain colour, laid out by its place in the world, so that it runs on from piece to piece.
export function sdsTex(s: Batch, skin: SdsSkin, fn: () => void) {
  const m = s.mark(); fn(); if (skin === "plain") return; const { pos, aux } = s.view(); if (!aux) return;
  const [tile, across, up] = skin === "clap" ? [FACADE.SIDING, 0, 3.2] : skin === "board" ? [sbVar(FACADE.INDUSTRIAL, 1), 2.6, 0] : skin === "stone" ? [FACADE.VICT_PLAIN, 5.6, 5.6] : [FACADE.VICT_PLAIN, 3.2, 3.2];
  for (let i = m; i < s.mark(); i++) if (aux[i * 3 + 2] === -1) { aux[i * 3] = across ? (pos[i * 3] + pos[i * 3 + 2]) / across : 0.1; aux[i * 3 + 1] = up ? pos[i * 3 + 1] / up : 0.4; aux[i * 3 + 2] = tile; }
}

// ---- windows -------------------------------------------------------------------------------------------
export type SdsShape = "flat" | "seg" | "round";
// `frame`, `sill`, `hood` and `shut` are the colours of a window's surround, its sill, the lintel over it and its shutters, each left out where it has none. A `glow` window is broad glass with bars [across, up].
export interface SdsWinOpt { shape?: SdsShape; frame?: number; sill?: number; hood?: number; shut?: number; crop?: SbCrop; glow?: boolean; bars?: readonly [number, number]; bar?: number; grow?: number; share?: number }
export function sdsWin(K: SdsKit, F: SbFace, m: number, w: number, y0: number, y1: number, o: SdsWinOpt = {}, room = 9) {
  const { s } = K, shape = o.shape ?? "flat", n = w > 3 ? 8 : w < 1.7 || K.big || F.which ? 4 : 6, P = shopOutline(m, w, y0, y1, shape, 0, n); if (w < 0.35 || y1 - y0 < 0.4) return;
  if (o.glow) shopGlass(K, (c) => shopPoly(F, P, SHOP_PANE, c), o.share); else if (shape === "flat") sbPic(F, m - w / 2, m + w / 2, SHOP_PANE, y0, y1, o.crop ?? SDS_PANES, 0xffffff, K.cell++); else shopPoly(F, P, SHOP_PANE, 0xffffff, KIT_LIGHT, K.cell++);
  kitFineIn(s, () => {
    const g = o.grow ?? 0.12, bars = o.bars ?? (shape !== "flat" && !o.glow ? [2, 2] as const : null);
    if (o.frame !== undefined) shopPoly(F, shopOutline(m, w, y0, y1, shape, g, n), SHOP_FRAME, o.frame);
    if (o.sill !== undefined) shopBar(F, m - w / 2 - 0.15, m + w / 2 + 0.15, y0 - 0.16, y0, K.big ? 0.058 : 0.1, o.sill, K.big ? "f" : "ft");
    if (o.hood !== undefined && shape === "flat") shopBar(F, m - w / 2 - 0.16, m + w / 2 + 0.16, y1 + g + 0.01, y1 + g + 0.24, K.big ? 0.058 : 0.11, o.hood, K.big ? "f" : "fu");
    if (o.shut !== undefined) { const e = Math.min(w * 0.46, room - w / 2 - 0.1), top = shape === "flat" ? y1 : y1 - w * 0.2; if (e > 0.16) for (const k of [-1, 1]) sbQ(F, m + k * (w / 2 + g + 0.02 + e / 2) - e / 2, m + k * (w / 2 + g + 0.02 + e / 2) + e / 2, 0.036, y0, top, o.shut); }
    if (bars) { const c = o.bar ?? (o.glow ? K.dark : K.line), e = w > 2.6 ? 0.05 : 0.032, r = w / 2, rise = shape === "round" ? Math.min(r, (y1 - y0) * 0.8) : shape === "seg" ? w * 0.18 : 0, ys = y1 - rise, [a, u] = bars;
      for (let i = 1; i < a; i++) { const x = -r + w * i / a, top = ys + (shape === "round" ? Math.sqrt(Math.max(0, 1 - (x / r) ** 2)) : 1 - (x / r) ** 2) * rise * 0.94; sbQ(F, m + x - e, m + x + e, SHOP_BARS, y0, top, c); }
      for (let i = 1; i <= u; i++) { const y = y0 + (ys - y0) * i / (rise ? u : u + 1); sbQ(F, m - r, m + r, SHOP_BARS + 0.014, y - e, y + e, c); } }
  });
}
export type SdlP = readonly [p: number, n: number, y: number];
export type SdlR = readonly [p0: number, p1: number, n0: number, n1: number];
export type SdlLine = readonly (readonly [at: number, y: number])[];
export type SdlRail = "sticks" | "boards" | "cross" | "wire";
export interface SdlKit {
  s: Batch; F: SbFace; w: number; d: number; P: number; fl: number; h: number; n1: number;   // (h: metres a storey. n1: where the back wall stands)
  a: number; b: number; m: number;         // the ends of the walls and the middle, along p
  M: (k: number) => number; seed: number; cell: number;
  dn: number; up: number; walk: boolean;   // the middles of the front's door and the back's, and whether the front has one
  out: number;                             // how far a deck may stand out over the slope
  wall: number; roof: number; trim: number; stone: number; field: number; barn: number; shutter: number; door: number; frame: number;   // (stone: granite. field: fieldstone)
  round: boolean; rail: SdlRail;           // whether its columns are round, and what its porches' rails are
}
export const SDL_WHITE = 0xf3efe4;
// Two texels of glass in the atlas, as the tile's u and v and the tile, whose lamps after dark are all warm (facade.ts): a pale pane and a deep one.
export const SDL_PANES = [[0.47, 0.61, FACADE.VICT_SHOPWIN], [0.33, 0.65, FACADE.VICT_GOTHIC]] as const;

// ---- pieces ------------------------------------------------------------------------------------------
// A box over `r`. `parts`: "f" front, "b" back, "l" and "r" its ends at p0 and p1, "t" top, "u" underside. `skin` lays clapboard or coursed stone from the atlas on its walls.
export type SdlSkin = "plain" | "laps" | "stone";
export function sdlBox(K: SdlKit, r: SdlR, y0: number, y1: number, c: number, parts = "fblr", skin: SdlSkin = "plain", top = c) {
  const F = K.F, [p0, p1, n0, n1] = r; if (p1 - p0 < 0.01 || n1 - n0 < 0.01 || y1 - y0 < 0.01) return;
  const wall = (t0: number, o0: number, t1: number, o1: number, ht: number, ho: number) => {
    const l = Math.abs(t1 - t0) + Math.abs(o1 - o0);
    if (skin === "laps") sbWall(F, t0, o0, t1, o1, ht, ho, y0, y1, c, sbVar(FACADE.SIDING, 2), 0.05, 0.14, y0 / 2.4, (y1 - y0) / 2.4);
    else if (skin === "stone") sbWall(F, t0, o0, t1, o1, ht, ho, y0, y1, c, sbVar(FACADE.VICT_PLAIN, 2), 0, Math.max(1, Math.round(l / 3)), 0, (y1 - y0) / 3);
    else sbWall(F, t0, o0, t1, o1, ht, ho, y0, y1, c);
  };
  for (const q of parts) {
    if (q === "f") wall(p0, -n0, p1, -n0, 0, 1); else if (q === "b") wall(p0, -n1, p1, -n1, 0, -1); else if (q === "l") wall(p0, -n0, p0, -n1, -1, 0); else if (q === "r") wall(p1, -n0, p1, -n1, 1, 0);
    else sbFlat(F, p0, p1, -n1, -n0, q === "t" ? y1 : y0, q === "t" ? top : shade(c, 0.6), q === "t" ? 1 : -1);
  }
}
// The same with only `far` of its parts seen from afar.
export const sdlSlim = (K: SdlKit, r: SdlR, y0: number, y1: number, c: number, far: string, near: string, top = c) => { sdlBox(K, r, y0, y1, c, far, "plain", top); kitFine(K, () => sdlBox(K, r, y0, y1, c, near, "plain", top)); };
// A wall of glass between four corners in order round it, the first two its foot, facing the way h points: `n` panes between bars, and bars across at the shares `cross` of its height.
export function sdlGlass(K: SdlKit, A: SdlP, B: SdlP, C: SdlP, D: SdlP, n: number, h: SbP3, cross: readonly number[] = [], bar = K.frame) {
  const l = Math.hypot(...h), off = (q: SdlP, k: number): SdlP => [q[0] + h[0] / l * k, q[1] - h[1] / l * k, q[2] + h[2] / l * k], m = Math.min(3, Math.ceil(n / 2));
  for (let i = 0; i < m; i++) {
    const [gu, gv, gt] = SDL_PANES[hash2(K.cell, K.seed, 3, 8) < 0.6 ? 0 : 1], a = hillMix(A, B, i / m), b = hillMix(A, B, (i + 1) / m), c = hillMix(D, C, (i + 1) / m), e = hillMix(D, C, i / m);
    K.s.aux.set(K.cell++ + gu, gv, gt);
    if (c[2] - b[2] > 0.05) hillLit(K, a, b, c, h, 0xffffff);
    if (e[2] - a[2] > 0.05) hillLit(K, a, c, e, h, 0xffffff);
  }
  K.s.aux.set(0, 0, -1);
  const k = 0.05 / Math.hypot(B[0] - A[0], B[1] - A[1]), q = (a: SdlP, b: SdlP, c: SdlP, e: SdlP, o: number) => sbSlope(K.F, hillPt(off(a, o)), hillPt(off(b, o)), hillPt(off(c, o)), hillPt(off(e, o)), h, bar);
  kitFine(K, () => {
    for (let i = 0; i <= n; i++) { const u = Math.max(0, i / n - k), v = Math.min(1, i / n + k), a = hillMix(A, B, u), e = hillMix(D, C, u); if (e[2] - a[2] > 0.3) q(a, hillMix(A, B, v), hillMix(D, C, v), e, 0.03); }
    for (const x of cross) { const u = x + 0.1 / Math.max(1, D[2] - A[2]); q(hillMix(A, D, x), hillMix(B, C, x), hillMix(B, C, u), hillMix(A, D, u), 0.05); }
  });
}
// The line of a round arch from (a, y) to (b, y).
export const sdlBow = (a: number, b: number, y: number, rise = (b - a) / 2): [number, number][] => [0, 1, 2, 3, 4].map((i) => [(a + b) / 2 - Math.cos(i * Math.PI / 4) * (b - a) / 2, y + Math.sin(i * Math.PI / 4) * rise]);
// An upright shape on a side from y0 up to such a line, `o` proud of it: a flat colour, or (null) glass.
export function sdlPanel(K: SdlKit, F: SbFace, y0: number, line: SdlLine, o: number, c: number | null) {
  const [t0, y] = line[0], t1 = line[line.length - 1][0], fan = (f: (a: SbP3, b: SbP3, d: SbP3) => void) => { for (let i = 1; i + 1 < line.length; i++) f([t0, o, y], [line[i][0], o, line[i][1]], [line[i + 1][0], o, line[i + 1][1]]); };
  if (c !== null) { if (y - y0 > 0.02) sbQ(F, t0, t1, o, y0, y, c); fan((a, b, e) => sbTri(F, a, b, e, [0, 1, 0], c)); return; }
  const [gu, gv, gt] = SDL_PANES[1], u = K.cell++ + gu, O = sbPt(F, 0, 0), H = sbPt(F, 0, 1);
  if (y - y0 > 0.02) sbQ(F, t0, t1, o, y0, y, 0xffffff, gt, u, 0, gv, 0);
  kitFine(K, () => { K.s.aux.set(u, gv, gt); fan((a, b, e) => { const [A, B, E] = [a, b, e].map((q) => sbPt(F, q[0], q[1])); K.s.tri(A[0], a[2], A[1], B[0], b[2], B[1], E[0], e[2], E[1], 0xffffff, [H[0] - O[0], 0, H[1] - O[1]], true); }); K.s.aux.set(0, 0, -1); });
}
// A sash window on a side: a sheet of glass in a frame with a cap, small panes and, on the front, dark shutters. An "arch" one has a round head. It is 2 triangles from afar.
export interface SdlSash { shut?: boolean; arch?: boolean; panes?: number; leaf?: number }   // (leaf: the most a shutter may be wide)
export function sdlWin(K: SdlKit, side: number, pos: number, t0: number, t1: number, y0: number, y1: number, o: SdlSash = {}) {
  const F = hillSide(K, side, pos), w = t1 - t0, front = side === 0; if (w < 0.3 || y1 - y0 < 0.3) return;
  const top = o.arch ? y1 - w / 2 : y1;
  if (o.arch) sdlPanel(K, F, y0, sdlBow(t0, t1, top), 0.055, null);
  else { const [gu, gv, gt] = SDL_PANES[1]; sbQ(F, t0, t1, 0.055, y0, y1, 0xffffff, gt, K.cell++ + gu, 0, gv, 0); }
  kitFine(K, () => {
    if (o.arch) sdlPanel(K, F, y0 - 0.1, sdlBow(t0 - 0.13, t1 + 0.13, top), 0.036, K.frame); else sbQ(F, t0 - 0.1, t1 + 0.1, 0.036, y0 - 0.1, y1 + (front ? 0.24 : 0.1), K.frame);
    if (!front) return;
    const n = o.panes ?? (w < 0.6 ? 1 : 2), y = y0 + (top - y0) * 0.52;
    for (let i = 1; i < n; i++) sbQ(F, t0 + w * i / n - 0.035, t0 + w * i / n + 0.035, 0.068, y0, top, K.frame);
    if (y1 - y0 > 0.9) sbQ(F, t0, t1, 0.08, y, y + 0.08, K.frame);
    const l = Math.min(w * 0.42, o.leaf ?? 9); if (o.shut && l > 0.12) for (const t of [t0 - 0.12 - l, t1 + 0.12]) sbQ(F, t, t + l, 0.05, y0 - 0.02, top + 0.02, K.shutter);
  });
}

// ---- roofs and rooms -----------------------------------------------------------------------------------
// A sloping slab over four points in order round it, which its underside lies on, `th` thick, with edges of the trim's colour. `far` and `near` name its edges, each by the point it starts from.
export function sdlSlab(K: SdlKit, q: readonly SdlP[], th: number, c: number, far = "02", near = "13", edge = K.trim) {
  const F = K.F, lo = q.map(hillPt), hi = q.map((v): SbP3 => [v[0], -v[1], v[2] + th]), mt = (lo[0][0] + lo[2][0]) / 2, mo = (lo[0][1] + lo[2][1]) / 2;
  const rim = (e: string) => { for (const k of e) { const i = Number(k), j = (i + 1) % 4; sbSlope(F, lo[i], lo[j], hi[j], hi[i], [(lo[i][0] + lo[j][0]) / 2 - mt, (lo[i][1] + lo[j][1]) / 2 - mo, 0], edge); } };
  sbSlope(F, hi[0], hi[1], hi[2], hi[3], [0, 0, 1], c); rim(far);
  kitFine(K, () => { sbSlope(F, lo[0], lo[1], lo[2], lo[3], [0, 0, -1], shade(edge, 0.62)); rim(near); });
}
// The wall under such a line on a side, from y0 up.
export function sdlEnd(K: SdlKit, side: number, pos: number, y0: number, line: SdlLine, c: number) {
  const F = hillSide(K, side, pos);
  for (let i = 0; i + 1 < line.length; i++) {
    const [a, y] = line[i], [b, z] = line[i + 1], H: SbP3 = [0, 1, 0]; if (b - a < 0.01) continue;
    if (y - y0 < 0.01) { if (z - y0 > 0.01) sbTri(F, [a, 0, y0], [b, 0, y0], [b, 0, z], H, c); } else if (z - y0 < 0.01) sbTri(F, [a, 0, y0], [b, 0, y0], [a, 0, y], H, c); else sbSlope(F, [a, 0, y0], [b, 0, y0], [b, 0, z], [a, 0, y], H, c);
  }
}
// A round or many-sided thing about (p, n), its half-width r at each height y of `prof`, with N sides, one of them square to the front. `keep` says which sides it has, by the way they face.
export function sdlTurn(K: SdlKit, p: number, n: number, prof: SdlLine, N: number, c: number, keep: (t: number, o: number) => boolean = () => true) {
  const at = (i: number, r: number, y: number): SbP3 => { const a = Math.PI / 2 + (i - 0.5) / N * Math.PI * 2, q = r / Math.cos(Math.PI / N); return [p + Math.cos(a) * q, -n + Math.sin(a) * q, y]; };
  for (let i = 0; i < N; i++) {
    const a = Math.PI / 2 + i / N * Math.PI * 2, t = Math.cos(a), o = Math.sin(a), C = shade(c, i % 2 ? 0.95 : 1.03); if (!keep(t, o)) continue;
    for (let j = 0; j + 1 < prof.length; j++) {
      const [r, y] = prof[j], [q, z] = prof[j + 1], H: SbP3 = [t * (z - y), o * (z - y), r - q];
      if (q < 0.01) sbTri(K.F, at(i, r, y), at(i + 1, r, y), [p, -n, z], H, C); else if (r < 0.01) sbTri(K.F, [p, -n, y], at(i, q, z), at(i + 1, q, z), H, C); else sbSlope(K.F, at(i, r, y), at(i + 1, r, y), at(i + 1, q, z), at(i, q, z), H, C);
    }
  }
}

// ---- porches and what a house stands on ------------------------------------------------------------------
// A column or a square post from y0 to y1, with a cap and a foot.
export function sdlPost(K: SdlKit, p: number, n: number, y0: number, y1: number, half = 0.13, round = false, c = SDL_WHITE, trim = true) {
  const r: SdlR = [p - half, p + half, n - half, n + half];
  if (round) { const l: SdlLine = [[half, y0], [half * 0.84, y1]]; sdlTurn(K, p, n, l, 6, c, (_, o) => o > 0.9); kitFine(K, () => sdlTurn(K, p, n, l, 6, c, (_, o) => o < 0.9)); } else sdlSlim(K, r, y0, y1, c, "f", "lrb");
  if (trim && half > 0.12) kitFine(K, () => { sdlBox(K, towerGrow(r, 0.07), y1 - 0.2, y1, c); if (half > 0.18) sdlBox(K, towerGrow(r, 0.07), y0, y0 + 0.24, c); });
}
