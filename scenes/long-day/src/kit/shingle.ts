// What the shingle style's buildings are drawn with, that they call too often to be drawn from a table (docs/building-tables.md).
// Their designs are in src_world/designs/shingle/.
import type { Batch } from "../geom.ts";
import type { Rand } from "../rng.ts";
import type { SbCrop, SbFace, SbRect } from "../streetblocks.ts";
import type { Building, Flank } from "../streetbuild.ts";
import type { Entry } from "../streetdoors.ts";
import type { ShopBox, ShopSkin } from "./shop.ts";
import { frontRect } from "../citykit.ts";
import { lerpColor, shade } from "../colour.ts";
import { WALLS } from "../contents.ts";
import { FACADE } from "../facadetiles.ts";
import { PLACED, toTile } from "../placed.ts";
import { SB_G, sbEntry, sbFace, sbFlat, sbLot, sbModel, sbPic, sbQ, sbRound, sbSeam, sbVar, sbWall } from "../streetblocks.ts";
import { drawEntry, entryCut, entryOf } from "../streetdoors.ts";
import { HOUSE_GLASS, houseArc, houseBand, houseEnd, houseEven, houseFlat, houseGlow, houseHi, houseHoleW, houseInsetPast, houseLess, houseLo, houseOut, houseQuadTag, houseRow, houseTop, houseTriTag } from "./house.ts";
import { KIT_LIGHT, kitFine, kitFineIn, kitLight } from "./kit.ts";
import { SHOP_BARS, SHOP_FRAME, SHOP_PANE, shopGlass, shopOut, shopOutline, shopPoly } from "./shop.ts";

export type ShhPt = readonly [p: number, n: number, y: number];
export type ShhLine = readonly (readonly [x: number, y: number])[];
export type ShhSkin = "clap" | "shingle" | "board" | "brick" | "stone" | "plain";
export interface ShhHole { a: number; z: number; u: number; v: number; k: string }
export interface ShhWall { F: SbFace; o: number; a: number; z: number; u: number; v: number; H: ShhHole[]; side?: boolean }
// A part of the house, as the heights it fills over a place on the ground.
type ShhSolid = (p: number, n: number) => readonly [u: number, v: number] | null;
export interface ShhKit {
  few?: boolean;   // plainer turrets, on a house that has several
  b: Building; s: Batch; M: (k: number) => number; Mi: (k: number, n: number) => number;
  R: SbRect; F: SbFace; w: number; d: number; rear: number; cell: number;   // (F: the front's face, along p. rear: how far in a roof may reach at the back)
  a: number; z: number; W: number;                             // where the house's body begins and ends along p, and its width
  E: Entry | null; pd: number; q0: number; q1: number;         // the entrance, the door's middle, and the stretch of the front it takes
  near: number;                                                // as far along the front as something may stand out before the wall beside the door
  ky: number; h1: number; fh: number; top: number;             // the height nothing hangs under at the door, the ground floor's ceiling, an upper storey's height, and the walls' top
  ends: readonly [Flank, Flank]; left: boolean; room: number;  // (room: how far something may stand out before the front at the ground)
  solids: ShhSolid[]; panes: { F: SbFace; o: number; h: ShhHole; own: ShhSolid | null; draw: (h: ShhHole) => void }[];   // (what the house is made of so far, and its windows, which are drawn last: shhPanes)
  planes: { k: string; at: number; a: number; z: number; u: number; v: number }[]; big: boolean; many: boolean; era: 0 | 1 | 2;   // (era: before 1890, before 1946, and since)
  skin: ShhSkin; boards: boolean;                              // the walls' cladding, and whether they have corner boards and a frieze
  wall: number; two: number; trim: number; hue: number; roof: number; scale: number; bar: number; stone: number; brick: number;   // the wall, a second wall, the trim, the door's colour, the roof and the bands of shingles in it, window frames, stone and the chimneys
}
const SHH_SASH: SbCrop = [sbVar(FACADE.VICT_SASH, 3), 42, 24, 87, 96], SHH_TWO: SbCrop = [FACADE.VICT_SASH, 44, 24, 84, 98];   // a plain pane, a sash of small panes and one of four, all lit in warm light
export function shhStart(b: Building, s: Batch, rnd: Rand, big = false): ShhKit {
  const { M, Mi } = sbModel(b), R = sbLot(b), F0 = sbFace(b, s, R, 0), w = F0.L, E = entryOf(b), door = b.door - b.a0, left = door > w / 2 - 0.01, k = E ? [E.keep[0] - b.a0, E.keep[1] - b.a0] : [door - 1.2, door + 1.2];
  const F = left ? F0 : { ...F0, a: R.a1, da: -1, c0: F0.c1, c1: F0.c0 }, [q0, q1] = left ? k : [w - k[1], w - k[0]], ky = E ? E.top + 0.58 : SB_G + 3.03;
  const ends: readonly [Flank, Flank] = left ? [b.flank[0], b.flank[1]] : [b.flank[1], b.flank[0]], set = (e: 0 | 1) => Math.max(0, Math.min(ends[e] === "party" ? 0 : 0.26, (e ? w - q1 : q0) + (E ? -0.1 : 0.25))), a = set(0), z = w - set(1), glass = b.mat === "glass", wall = glass ? lerpColor(b.wall, 0x4f3527, 0.82) : b.wall, lum = kitLight(wall);   // (a house of glass has walls of dark wood round it)
  // (Street trees and what the city hangs on a wall ask where the walls are, as facadeBox would tell them.)
  const r = frontRect(b.side, R.a0, R.a1, R.n0, R.n1); for (const [x, y] of [[r.x0, r.z1], [r.x1, r.z1], [r.x1, r.z0], [r.x0, r.z0]]) PLACED.foot.push(...toTile(x, y)); WALLS.at = { x0: r.x0, z0: r.z0, x1: r.x1, z1: r.z1, top: ky + 0.2 };
  const h1 = ky + 0.14, fh = 2.9, era = b.year < 1890 ? 0 : b.year < 1946 ? 1 : 2, far = (c: number) => Math.abs(kitLight(c) - lum), trim = far(b.trim) > 0.13 ? b.trim : lum > 0.6 ? 0x4a3630 : 0xf4ecd8;
  const hue = far(b.accent) > 0.12 ? b.accent : lum > 0.5 ? 0x2f4a4c : 0xf0d8a0;
  return { b, s, M, Mi, R, F, w, d: b.d, rear: b.d + Math.min(0.28, Math.max(0.02, 13.95 - b.n0 - b.d)), cell: Math.floor(rnd() * 40), a, z, W: z - a, E, pd: left ? door : w - door, q0, q1, near: q0 - 0.16, ky, h1, fh, top: h1 + (b.floors - 1) * fh, ends, left, room: Math.max(0, b.n0 - 0.26), solids: [], panes: [], planes: [], big, many: big || b.floors * w > 30, era,
    skin: b.mat === "stone" || b.mat === "brick" || b.mat === "shingle" ? b.mat : b.mat === "stucco" ? "plain" : b.year < 1946 ? "clap" : "board", boards: b.mat === "wood" && b.year < 1946, wall, two: lum > 0.5 ? lerpColor(wall, 0x5a4a48, 0.45) : lerpColor(wall, 0xf0e4c8, 0.42), trim, hue, roof: b.roof, scale: lerpColor(b.roof, b.wall, 0.42),
    bar: b.year < 1946 ? 0xf4eedc : kitLight(b.trim) < 0.4 ? b.trim : 0x34302e, stone: lerpColor(0x8f8a84, b.wall, 0.12), brick: M(8) < 0.6 ? 0x8a5044 : 0x9a938a };
}

// ---- faces -------------------------------------------------------------------------------------------
// Closes the slit between a wall whose top is at y and what stands on it. `k`, `at` and a..z are as houseInsetPast's.
function shhLap(K: ShhKit, k: string, at: number, a: number, z: number, y: number) {
  const h = k === "l" ? -1 : k === "r" ? 1 : 0, v = k === "f" ? 1 : k === "b" ? -1 : 0; if (h) sbSeam(K.F, at, -z, at, -a, h, 0, y, 0.03); else sbSeam(K.F, a, -at, z, -at, 0, v, y, 0.03);
}
// A box. `parts`: "f" front, "b" back, "l" and "r" its ends at p0 and p1, "t" top, "u" underside. Those in `near` go when far off.
export function shhBox(K: ShhKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c: number, parts = "fblrt", near = "", top = shade(c, 1.06)) {
  const F = K.F; n0 = houseOut(K, y0, n0); p0 = houseLo(K, p0, y0, n0); p1 = houseHi(K, p1, y0, n0); n1 = Math.min(n1, K.rear); if (p1 - p0 < 0.01 || n1 - n0 < 0.01 || y1 - y0 < 0.005) return; houseTop(K, y1);
  const all = parts + near, e = (k: string, at: number, a: number, z: number, u: number, v: number) => (all.includes(k) ? at + houseInsetPast(K, k, at, a, z, u, v) : at), [P0, P1, N0, N1, Y0, Y1] = [p0, p1, n0, n1, y0, y1]; p0 = e("l", P0, N0, N1, Y0, Y1); p1 = e("r", P1, N0, N1, Y0, Y1); n0 = e("f", N0, P0, P1, Y0, Y1); n1 = e("b", N1, P0, P1, Y0, Y1); y0 = e("u", Y0, P0, P1, N0, N1); y1 = e("t", Y1, P0, P1, N0, N1); if (p1 - p0 > 0.3 && n1 - n0 > 0.15) shhBlock(K, p0, p1, n0, n1, y0, y1);
  const draw = (q: string) => {
    if (q === "f") sbQ(F, p0, p1, -n0, y0, y1, c); else if (q === "b") sbWall(F, p0, -n1, p1, -n1, 0, -1, y0, y1, shade(c, 0.94));
    else if (q === "l") sbWall(F, p0, -n0, p0, -n1, -1, 0, y0, y1, shade(c, 0.95)); else if (q === "r") sbWall(F, p1, -n0, p1, -n1, 1, 0, y0, y1, shade(c, 0.95));
    else sbFlat(F, p0, p1, -n1, -n0, q === "t" ? y1 : y0, q === "t" ? top : shade(c, 0.7), q === "t" ? 1 : -1);
  };
  for (const q of parts) draw(q); if (near) kitFine(K, () => { for (const q of near) draw(q); });
}

// ---- windows -------------------------------------------------------------------------------------------
// A window: a pane, which stays from afar, in its case, some with a cap. The letters are shhHoles'.
export function shhPane(K: ShhKit, F: SbFace, o: number, h: ShhHole, plain = false) {
  const { a, z, u, v, k } = h, m = (a + z) / 2, W = z - a, H = v - u, bar = K.bar, e = 0.075, pic = K.era === 2 ? KIT_LIGHT : K.era ? SHH_TWO : SHH_SASH; if (W < 0.2 || H < 0.2) return;
  if (k === "D") {   // A painted door under a strip of glass, with its step.
    sbQ(F, a, z, o + 0.044, u, v - 0.4, K.hue); kitFine(K, () => { sbQ(F, a - 0.12, z + 0.12, o + 0.03, u, v + 0.16, K.bar); sbPic(F, a, z, o + 0.044, v - 0.32, v, KIT_LIGHT, 0xffffff, K.cell++); sbQ(F, a - 0.16, z + 0.16, o + 0.2, SB_G, u, K.stone); sbFlat(F, a - 0.16, z + 0.16, o, o + 0.2, u, shade(K.stone, 1.1)); }); return;
  }
  if (k === "G") {   // A great window in a grid of bars.
    sbQ(F, a, z, o + 0.044, u, v, HOUSE_GLASS, houseGlow(K)); kitFine(K, () => { sbQ(F, a - 0.09, z + 0.09, o + 0.03, u - 0.09, v + 0.09, bar); const n = sbRound(W / 1.1, 1, 5), q = sbRound(H / 1.6, 1, 4); for (let i = 1; i < n; i++) sbQ(F, a + W * i / n - 0.035, a + W * i / n + 0.035, o + 0.058, u, v, bar); for (let i = 1; i < q; i++) sbQ(F, a, z, o + 0.066, u + H * i / q - 0.035, u + H * i / q + 0.035, bar); }); return;
  }
  if (k === "L") { sbQ(F, a, z, o + 0.044, u, v, HOUSE_GLASS, -5); kitFine(K, () => sbQ(F, a - 0.07, z + 0.07, o + 0.03, u - 0.07, v + 0.07, bar)); return; }   // (a turret's lamp, which is lit every night)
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
    if (!arch && !K.many && K.era < 2 && (k === "w" || k === "p" || k === "t")) sbQ(F, a - 0.14, z + 0.14, o + 0.06, v + e, v + 0.2, K.trim);
  });
}
// The windows a row of letters makes in a wall, a letter to each equal bay: "." none, "w" a sash under a cap, "W" one without, "t" a tall one, "p" a pair, "q" a wide one, "e" a low one under the eaves, "a" one under a round head,
// "l" one under a pointed head, "o" a round one, "f" a half-round fan, "n" a slit, "D" a door, "G" a great window, "g" glass from floor to ceiling, which runs together, and "L" a lamp's pane. On the door's wall they leave the entrance clear.
export function shhHoles(K: ShhKit, fr: string, t0: number, t1: number, y0: number, y1: number, door: boolean): ShhHole[] {
  const B = (t1 - t0) / fr.length, H = y1 - y0, out: ShhHole[] = [], keep: ShhHole = { a: K.q0 - 0.16, z: K.q1 + 0.16, u: 0, v: K.ky, k: "" };
  for (let i = 0; i < fr.length;) {
    let j = i + 1; const k = fr[i]; if (k === "g") while (j < fr.length && fr[j] === k) j++; const m = t0 + B * (i + j) / 2, W = B * (j - i); i = j; if (k === ".") continue;
    let e = Math.min(0.48, W * 0.33), u = y0 + 0.85, v = Math.min(y1 - 0.42, u + 1.6);
    if (k === "t") { u = y0 + 0.4; v = y1 - 0.45; } else if (k === "p") { e = Math.min(0.92, W * 0.4); } else if (k === "q") { e = Math.min(1.3, W * 0.41); u = y0 + 0.75; v = Math.min(y1 - 0.42, u + 1.5); } else if (k === "e") { e = Math.min(0.55, W * 0.34); v = y1 - 0.42; u = Math.max(y0 + 0.12, v - 0.5); } else if (k === "a" || k === "l") { e = Math.min(0.46, W * 0.32); v = y1 - 0.4 - e * (k === "l" ? 1.6 : 1); u = Math.max(y0 + 0.5, v - 1.5); }
    else if (k === "o") { e = Math.min(0.5, W * 0.36, H * 0.3); const y = y0 + H * 0.54; u = y - e; v = y + e; } else if (k === "f") { e = Math.min(0.9, W * 0.4); u = y0 + H * 0.4; v = u + e * 0.95; } else if (k === "n") { e = 0.18; u = y0 + 0.4; v = y1 - 0.45; } else if (k === "g") { e = W / 2 - 0.14; u = y0 + 0.2; v = y1 - 0.26; } else if (k === "G") { e = Math.min(2.4, W * 0.42); u = y0 + 0.4; v = y1 - 0.36; }
    else if (k === "D") { e = Math.min(0.48, W * 0.33); u = SB_G + 0.17; v = Math.min(y1 - 0.4, u + 2.5); }
    if (k !== "g") e = Math.min(e, W / 2 - (k === "n" ? 0.1 : 0.2));
    if (door && u < K.ky) { if (k === "g") { for (const [a, z] of houseLess(m - e, m + e, [keep, ...out.map((q) => ({ ...q, a: q.a - 0.26, z: q.z + 0.26 }))], u, v)) if (z - a > 0.6) out.push({ a, z, u, v, k }); continue; } let c = m; const r = e + 0.12; if (c + r > keep.a && c - r < keep.z) c = c < K.pd ? keep.a - r : keep.z + r; if (c - r < t0 + 0.12 || c + r > t1 - 0.12 || out.some((q) => q.z + 0.12 > c - r && q.a - 0.12 < c + r)) continue; out.push({ a: c - e, z: c + e, u, v, k }); continue; }
    if (e > 0.15 && v - u > 0.3) out.push({ a: m - e, z: m + e, u, v, k });
  }
  return out;
}
// Puts a part on the list of what the house is made of. A window that lies in it, or that it cuts, is left out or trimmed.
export const shhSolid = (K: ShhKit, f: ShhSolid): ShhSolid => { K.solids.push(f); return f; };
export const shhBlock = (K: ShhKit, p0: number, p1: number, n0: number, n1: number, u: number, v: number) => shhSolid(K, (p, n) => (p > p0 + 0.004 && p < p1 - 0.004 && n > n0 + 0.004 && n < n1 - 0.004 ? [u, v] : null));
// Puts the window h of the face F down to be drawn. `own` is the part whose window it is.
export const shhSet = (K: ShhKit, F: SbFace, o: number, h: ShhHole, own: ShhSolid | null, draw: (h: ShhHole) => void) => { K.panes.push({ F, o, h, own, draw }); };
// Draws the windows, when every wall, tower, wing, roof, deck and chimney is known. One that such a part covers or parts is left out, one whose head or foot a part crosses is that much shorter, and a long strip of glass keeps the stretches that are clear.
function shhPanes(K: ShhKit) {
  for (const { F, o, h, own, draw } of K.panes) {
    const { a, z, u, v, k } = h, m = (a + z) / 2, W = z - a, n = k === "g" ? Math.max(4, Math.ceil(W / 0.2)) : 6, runs: { a: number; z: number; du: number; dv: number }[] = []; let on = false;
    for (let i = 0; i <= n; i++) {
      const t = a - 0.06 + (W + 0.12) * i / n, x = Math.min(1, Math.abs(t - m) / (W / 2)), c = Math.sqrt(1 - x * x), y0 = k === "o" ? (u + v) / 2 - c * W / 2 : u, y1 = k === "o" ? (u + v) / 2 + c * W / 2 : k === "f" ? u + c * (v - u) : k === "a" ? v + c * W / 2 : k === "l" ? v + (1 - x) * W * 0.8 : v;
      const p = (F.a + F.da * t + F.oa * (o + 0.044) - K.F.a) * K.F.da, q = F.n + F.dn * t + F.on * (o + 0.044) - K.F.n; let du = 0, dv = 0;
      if (y1 > y0) for (const f of K.solids) { const s = f === own ? null : f(p, q); if (!s || s[1] < y0 + 0.03 || s[0] > y1 - 0.03) continue; if (s[0] <= y0 + 0.1) du = Math.max(du, s[1] + 0.1 - y0); else if (s[1] >= y1 - 0.1) dv = Math.max(dv, y1 - s[0] + 0.12); else du = 99; }
      const clear = v - u - du - dv >= Math.max(0.4, (v - u) * 0.55) && (du + dv === 0 || !/[ofD]/.test(k)), r = runs[runs.length - 1];
      if (!clear) { on = false; if (k !== "g") { runs.length = 0; break; } } else if (on) { r.z = t; r.du = Math.max(r.du, du); r.dv = Math.max(r.dv, dv); } else { runs.push({ a: t, z: t, du, dv }); on = true; }
    }
    for (const r of runs) { const p = r.a < a ? a : r.a + 0.1, q = r.z > z ? z : r.z - 0.1; if (k !== "g" || q - p > 0.6) draw({ ...h, a: p, z: q, u: u + r.du, v: v - r.dv }); }
  }
}

// ---- masses ---------------------------------------------------------------------------------------------
// Cladding on a face, cropped from the tile of its kind where that has no window.
export function shhClad(K: ShhKit, F: SbFace, t0: number, t1: number, o: number, y0: number, y1: number, c: number, k: ShhSkin) {
  if (t1 - t0 < 0.01 || y1 - y0 < 0.01) return; const L = t1 - t0, H = y1 - y0;
  if (k === "clap") sbQ(F, t0, t1, o, y0, y1, c, sbVar(FACADE.SIDING, 0), 0.02, 0.26, y0 / 3, H / 3); else if (k === "shingle") sbQ(F, t0, t1, o, y0, y1, c, sbVar(FACADE.SIDING, 3), 0.02, 0.13, y0 / 1.8, H / 1.8);
  else if (k === "stone") sbQ(F, t0, t1, o, y0, y1, c, sbVar(FACADE.VICT_PLAIN, 2), t0 / 4.6 + 9, L / 4.6, y0 / 4.6, H / 4.6); else if (k === "brick") sbQ(F, t0, t1, o, y0, y1, c, FACADE.VICT_PLAIN, t0 / 3.4 + 9, L / 3.4, y0 / 3.4, H / 3.4); else if (k === "board") sbQ(F, t0, t1, o, y0, y1, c, sbVar(FACADE.INDUSTRIAL, 0), t0 / 2.6 + 9, L / 2.6, 0.1, 0.55); else sbQ(F, t0, t1, o, y0, y1, c);
}
export interface ShhSpec { fr?: string; sd?: string; parts?: string; top?: number; lv?: number[]; blind?: boolean; skin?: ShhSkin; boards?: boolean; foot?: boolean; frieze?: number; deco?: (W: ShhWall) => void }
// A solid with walls: its front's windows by `fr`, whose storeys "/" parts from the ground up, those of an end on a street by `sd`, and small ones on an end over a gap and on its back. A clapboard front gets corner boards, a frieze and a granite foot.
export function shhMass(K: ShhKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c: number, o: ShhSpec = {}): ShhWall {
  n0 = houseOut(K, y0, n0); p0 = Math.max(0, p0); p1 = Math.min(K.w, p1); const w0 = p0, w1 = p1; if (n0 < -0.01) { if (K.ends[0] !== "street") p0 = Math.max(p0, 0.055); if (K.ends[1] !== "street") p1 = Math.min(p1, K.w - 0.055); if (y0 > 1) shhShim(K, w0, w1, p0, p1, 0, n1, y0, c); }
  const F = K.F, parts = o.parts ?? "fblr", rows = (o.fr ?? ".").split("/"), nr = rows.length, back: ShhWall = { F, o: -n0, a: p0, z: p1, u: y0, v: y1, H: [] }, skin = o.skin ?? K.skin; if (p1 - p0 < 0.2 || n1 - n0 < 0.2 || y1 - y0 < 0.05) return back; houseTop(K, y1);
  const lv = o.lv ?? (nr > 1 && y0 < 1 ? [y0, ...houseEven(K.h1, y1, nr - 1)] : houseEven(y0, y1, nr)), all = (R: readonly string[], t0: number, t1: number, door: boolean) => R.flatMap((r, i) => shhHoles(K, r, t0, t1, lv[Math.min(i, lv.length - 2)], lv[Math.min(i, lv.length - 2) + 1], door && i === 0));
  const dress = (V: ShhWall) => {
    const door = V.H.some((h) => h.k === "door"); if (o.foot !== false && y0 < 1 && skin !== "stone") houseBand(K, V, y0, y0 + 0.4, K.stone); o.deco?.(V); if (!(o.boards ?? (K.boards && skin === "clap"))) return;
    const f = o.frieze ?? 0.3; if (f) houseBand(K, V, y1 - f, y1, K.trim, f > 0.4); if (y1 - y0 > 1.5) kitFine(K, () => { for (const [t, q] of [[V.a, 0.17], [V.z - 0.17, 0.17]]) { const lo = Math.max(t, V.a + (n0 < -0.01 && !V.side ? 0.01 : 0)); const u = door && lo < K.q1 + 0.05 && lo + q > K.q0 - 0.05 ? K.ky : y0 + (y0 < 1 ? 0.4 : 0); sbQ(V.F, lo, lo + q, V.o + 0.016, u, y1 - f, K.trim); } });
  };
  const door = Math.abs(n0) < 0.12 && y0 < 1 && p0 < K.pd && p1 > K.pd, X = ([0, 1] as const).map((e) => { const q = e ? p1 : p0, k = e ? "r" : "l"; return parts.includes(k) ? q + houseInsetPast(K, k, q, n0, n1, y0, y1) : q; }); p0 = X[0]; p1 = X[1]; back.a = p0; back.z = p1;
  if (parts.includes("f")) n0 += houseInsetPast(K, "f", n0, p0, p1, y0, y1); if (parts.includes("b")) n1 += houseInsetPast(K, "b", n1, p0, p1, y0, y1); const own = shhBlock(K, p0, p1, n0, n1, y0, y1);
  if (parts.includes("f")) {
    const C = door ? entryCut(K.b) : null, H = all(rows, p0, p1, door); back.o = -n0;
    if (C) { const L = K.E!.lane - 0.01, a = K.pd - L, z = K.pd + L; shhClad(K, F, p0, a, -n0, y0, y1, c, skin); shhClad(K, F, z, p1, -n0, y0, y1, c, skin); shhClad(K, F, a, z, -n0, C.y1 - 0.01, y1, c, skin); } else shhClad(K, F, p0, p1, -n0, y0, y1, c, skin);
    back.H = door ? [...H, { a: K.q0 - 0.03, z: K.q1 + 0.03, u: 0, v: K.ky - 0.05, k: "door" }] : H; dress(back); const thin = H.length > (K.big ? 5 : 13); back.H.forEach((h, i) => { if (h.k !== "door") shhSet(K, F, -n0, h, own, (q) => { const m0 = K.s.mark(); shhPane(K, F, -n0, q); if (thin && i % 2) K.s.fineFrom(m0); }); });   // (a front of many windows keeps every other pane from afar)
  }
  for (const e of [0, 1] as const) if (parts.includes(e ? "r" : "l")) {
    const S = houseEnd(K, e), at = e ? p1 - K.w : -p0, edge = e ? p1 > K.z - 0.4 : p0 < K.a + 0.4, fl = K.ends[e], street = edge && fl === "street", len = n1 - n0, tall = y1 - y0 > 2;
    const sd = street ? (o.sd ?? (tall ? rows.map((r) => houseRow(len, `${/[^.GgD]/.exec(r)?.[0] ?? "w"}`, 3.1)).join("/") : ".")).split("/") : edge && fl === "gap" && tall && !o.blind && len > 4 ? rows.map(() => (K.many ? "..W.." : ".W.W.")) : ["."], H = all(sd, n0, n1, false);
    shhClad(K, S, n0, n1, at, y0, y1, shade(c, 0.95), skin); const V: ShhWall = { F: S, o: at, a: n0, z: n1, u: y0, v: y1, H, side: true }; if (street) dress(V); H.forEach((h, i) => shhSet(K, S, at, h, own, (q) => { const m0 = K.s.mark(); shhPane(K, S, at, q, !street || K.many); if (!street || (K.big && i % 2)) K.s.fineFrom(m0); }));
  }
  if (parts.includes("b")) { const B = { ...F, n: F.n + n1, on: 1 }; shhClad(K, B, p0, p1, 0, y0, y1, shade(c, 0.93), skin); if (y1 - y0 > 2 && !o.blind) { const m = sbRound((p1 - p0) / (K.big ? 7 : 4.4), 1, 5), q = (p1 - p0) / m; for (let r = 0; r < nr; r++) for (let i = 0; i < m; i++) { const t = p0 + q * (i + 0.5), u = lv[r] + 0.9, v = Math.min(lv[r + 1] - 0.45, u + 1.5), h = Math.min(0.44, q / 2 - 0.2); if (v - u >= 0.5 && h >= 0.2) shhSet(K, B, -0.02, houseHoleW(t, 2 * h, u, v), own, (w) => kitFine(K, () => sbPic(B, w.a, w.z, 0.02, w.u, w.v, K.era ? SHH_TWO : SHH_SASH, 0xffffff, K.cell++))); } } }
  for (const [k, q, u, v] of [["l", p0, n0, n1], ["r", p1, n0, n1], ["f", n0, p0, p1], ["b", n1, p0, p1]] as const) if (parts.includes(k)) shhLap(K, k, q, u, v, y1);
  if (o.top !== undefined) sbFlat(F, p0, p1, -n1, -n0, y1 - 0.02, o.top);
  return back;
}
// Strips that close the top of the walls p0..p1 where the roof on them, over the pavement, stands a little in from the neighbours: at a and z.
export const shhShim = (K: ShhKit, p0: number, p1: number, a: number, z: number, n0: number, n1: number, y: number, c: number) => kitFine(K, () => { for (const [q, v] of [[p0, a], [z, p1]]) if (v - q > 0.01 && v - q < 0.1) sbFlat(K.F, q, v, -Math.min(n1, K.rear), -Math.max(0, n0), y - 0.004, shade(c, 0.9)); });

// ---- roofs ------------------------------------------------------------------------------------------------
export interface ShhLid { fo?: number; bo?: number; e0?: number; e1?: number; th?: number; c?: number; edge?: number; end?: number | null; back?: boolean; open?: boolean; fr?: ShhHole[]; base?: number; rows?: number; riser?: number; glass?: boolean; band?: number; sky?: readonly (readonly [seg: number, u0: number, u1: number, l0: number, l1: number])[] }
// A roof whose profile is the points `line` ([x, the wall's top there]), drawn out from l0 to l1: along the depth ("N": x is p) or along the street ("P": x is n). A step straight up in the line is a wall, or (`glass`) a row of panes.
// Its slopes run on past the line's two ends by e0 and e1, and past l0 and l1 by `fo` and `bo`. Its two ends are walls of colour `end` (null: open) down to `base`, with windows `fr` on the front one. `open` leaves out the wall under a high eave.
// `band` is the colour of two courses of other shingles up each long slope. `sky` lays lights in its slopes: which, from u0 to u1 up it, and from l0 to l1.
export function shhLid(K: ShhKit, ax: "N" | "P", line: ShhLine, l0: number, l1: number, o: ShhLid = {}) {
  const [w0, w1] = ax === "N" ? [line[0][0], line[line.length - 1][0]] : [l0, l1];
  if (ax === "N" && l0 < -0.01) line = line.map(([x, y]) => [Math.max(houseLo(K, 0, 0, -1), Math.min(houseHi(K, K.w, 0, -1), x)), y] as const); else if (ax === "P" && line[0][0] < -0.01) { l0 = Math.max(l0, houseLo(K, 0, 0, -1)); l1 = Math.min(l1, houseHi(K, K.w, 0, -1)); }
  if (ax === "P") { l0 = houseLo(K, l0, 0, line[0][0] - (o.e0 ?? 0.3)); l1 = houseHi(K, l1, 0, line[0][0] - (o.e0 ?? 0.3)); }
  // (A roof over the pavement stands a little in from its neighbours. A strip closes the top of the wall there, and a gable leans in from the wall's top to the roof.)
  const leans = [false, false]; if (o.end !== null || o.base !== undefined) kitFine(K, () => { const M = line.length - 1, y = o.base ?? Math.min(line[0][1], line[M][1]); for (const [q, p, v] of ax === "N" ? [[w0, line[0][0], line[0][1]], [w1, line[M][0], line[M][1]]] : [[w0, l0, y], [w1, l1, y]]) if (Math.abs(p - q) > 0.01 && Math.abs(p - q) < 0.1) {
    if (ax === "N") { sbFlat(K.F, Math.min(p, q), Math.max(p, q), -l1, -Math.max(0, l0), v - 0.004, shade(o.end ?? K.wall, 0.9)); continue; }
    if (o.end === null) sbFlat(K.F, Math.min(p, q), Math.max(p, q), -line[M][0], -Math.max(0, line[0][0]), v - 0.004, shade(K.wall, 0.9)); else leans[q === w0 ? 0 : 1] = true;
  } });
  const c = o.c ?? K.roof, edge = o.edge ?? K.trim, th = o.th ?? 0.17, P = (x: number, l: number, y: number): ShhPt => (ax === "N" ? [x, l, y] : [l, x, y]), m = line.length - 1, yb = o.base ?? Math.min(line[0][1], line[m][1]), L = line.map((q) => [q[0], q[1]] as [number, number]), front = ax === "N", hi = Math.max(...line.map((v) => v[1]));
  const fall = (i: number, j: number, e: number) => line[i][1] - Math.max(0, (line[j][1] - line[i][1]) / (Math.abs(line[j][0] - line[i][0]) || 9)) * e, eave = front ? Math.min(...line.map((q) => q[1]), fall(0, 1, o.e0 ?? 0.3), fall(m, m - 1, o.e1 ?? 0.3)) : line[0][1], ahead = front ? 0 : line[0][0] - (o.e0 ?? 0.3); let f = front ? houseOut(K, eave - 0.2, l0 - (o.fo ?? 0.28)) : houseLo(K, l0 - (o.fo ?? 0.22), eave, ahead), g = front ? Math.min(l1 + (o.bo ?? 0.2), K.rear) : houseHi(K, l1 + (o.bo ?? 0.22), eave, ahead);
  for (const [i, j, e, k] of [[0, 1, o.e0 ?? 0.3, -1], [m, m - 1, o.e1 ?? 0.3, 1]]) { const [x, y] = line[i], s = (line[j][1] - y) / (line[j][0] - x || 1), x2 = front ? (k < 0 ? houseLo(K, x - e, y - 0.3, f) : houseHi(K, x + e, y - 0.3, f)) : k < 0 ? houseOut(K, y - 0.3, x - e) : Math.min(x + e, K.rear); if (Math.abs(line[j][0] - x) > 0.02 && Math.abs(x2 - x) > 0.001) L[i] = [x2, y + (x2 - x) * s]; }
  // (Its edges and its end walls keep out of the planes that other faces lie in. One that so stands back from the wall under it reaches 0.15 m down behind that.)
  { const lo = Math.min(...L.map((q) => q[1])); f += houseInsetPast(K, front ? "f" : "l", f, L[0][0], L[m][0], lo, hi + th); g += houseInsetPast(K, front ? "b" : "r", g, L[0][0], L[m][0], lo, hi + th);
    for (const [i, k] of [[0, front ? "l" : "f"], [m, front ? "r" : "b"]] as const) { const [x, y] = L[i], j = i ? m - 1 : 1; if (Math.abs(line[j][0] - line[i][0]) < 0.02) continue; const e = houseInsetPast(K, k, x, f, g, y, y + th); L[i] = [x + e, y + e * (line[j][1] - line[i][1]) / (line[j][0] - line[i][0])]; } }
  houseTop(K, hi + th); shhSolid(K, (p, n) => { const [x, l] = front ? [p, n] : [n, p]; if (l < f || l > g || x <= L[0][0] || x >= L[m][0]) return null; let i = 0; while (i < m - 1 && L[i + 1][0] < x) i++; const y = L[i][1] + (L[i + 1][1] - L[i][1]) * (x - L[i][0]) / Math.max(0.01, L[i + 1][0] - L[i][0]); return [o.end !== null && l > l0 + 0.1 && l < l1 - 0.1 && x > line[0][0] && x < line[m][0] ? Math.min(yb, y) : y - 0.02, y + th]; });
  for (let i = 0; i < m; i++) {
    const [x0, y0] = L[i], [x1, y1] = L[i + 1], dx = x1 - x0, dy = y1 - y0, h = P(-dy, 0, dx);
    if (Math.abs(dx) < 0.02) { const lo = Math.min(y0, y1) + th - 0.02, up = Math.max(y0, y1) + th; if (up - lo < 0.05) continue; houseQuadTag(K, P(x0, l0, lo), P(x0, l1, lo), P(x0, l1, up), P(x0, l0, up), h, o.riser ?? K.wall); const g0 = Math.max(y0, y1), v0 = Math.min(y0, y1); kitFine(K, () => { for (const [q, w] of [[f, l0], [l1, g]]) if (w - q > 0.04) { houseQuadTag(K, P(x0, q, g0), P(x0, w, g0), P(x0, w, g0 + th), P(x0, q, g0 + th), h, edge); houseQuadTag(K, P(x0, q, v0), P(x0, w, v0), P(x0, w, v0 + th), P(x0, q, v0 + th), P(dy, 0, -dx), edge); } });
      if (o.glass && up - lo > 0.5) { const e = y1 > y0 ? -0.03 : 0.03, a = l0 + 0.25, z = l1 - 0.25, u = lo + 0.18, v = up - 0.16, n = sbRound((z - a) / 1.4, 2, 7); houseQuadTag(K, P(x0 + e, a, u), P(x0 + e, z, u), P(x0 + e, z, v), P(x0 + e, a, v), h, HOUSE_GLASS, houseGlow(K)); kitFine(K, () => { for (let j = 1; j < n; j++) { const l = a + (z - a) * j / n; houseQuadTag(K, P(x0 + e * 1.6, l - 0.05, u), P(x0 + e * 1.6, l + 0.05, u), P(x0 + e * 1.6, l + 0.05, v), P(x0 + e * 1.6, l - 0.05, v), h, K.bar); } }); } continue; }
    const col = shade(c, dy > 0 ? 1.03 : 0.95), len = Math.hypot(dx, dy), n = o.rows ?? sbRound(len / 1.3, 1, 4); houseQuadTag(K, P(x0, f, y0 + th), P(x1, f, y1 + th), P(x1, g, y1 + th), P(x0, g, y0 + th), h, col);
    const m0 = K.s.mark(); houseQuadTag(K, P(x0, f, y0), P(x1, f, y1), P(x1, f, y1 + th), P(x0, f, y0 + th), P(0, -1, 0), edge); if (o.fo === 0 || m > 2 || K.big || !front) K.s.fineFrom(m0);
    kitFine(K, () => { houseQuadTag(K, P(x0, g, y0), P(x1, g, y1), P(x1, g, y1 + th), P(x0, g, y0 + th), P(0, 1, 0), shade(edge, 0.92)); houseQuadTag(K, P(x0, f, y0), P(x1, f, y1), P(x1, g, y1), P(x0, g, y0), P(dy, 0, -dx), shade(c, 0.5));
      if (len > 1.2) { const e = 0.045 / len, at = (u: number, l: number) => P(x0 + dx * u, l, y0 + dy * u + th + 0.02); for (let j = 1; j < n; j++) houseQuadTag(K, at(j / n - e, f), at(j / n + e, f), at(j / n + e, g), at(j / n - e, g), h, shade(col, 0.82)); } });
  }
  if (o.band !== undefined) for (let i = 0; i < m; i++) { const [x0, y0] = L[i], dx = L[i + 1][0] - x0, dy = L[i + 1][1] - y0, len = Math.hypot(dx, dy); if (Math.abs(dx) < 0.02 || len < 2.2) continue; const k = 0.034 / len, at = (u: number, l: number) => P(x0 + dx * u - dy * k, l, y0 + dy * u + th + dx * k); [[0.2, 0.36], [0.56, 0.7]].forEach(([u, v], j) => { const m0 = K.s.mark(); houseQuadTag(K, at(u, f), at(v, f), at(v, g), at(u, g), P(-dy, 0, dx), o.band!); if (j || K.big) K.s.fineFrom(m0); }); }
  for (const [i, u0, u1, a, z] of o.sky ?? []) { const [x0, y0] = line[i], dx = line[i + 1][0] - x0, dy = line[i + 1][1] - y0, len = Math.hypot(dx, dy), k = dx < 0 ? -1 : 1, nx = -dy / len * k, ny = dx / len * k, at = (u: number, l: number, e: number) => P(x0 + dx * u + nx * e, l, y0 + dy * u + th + ny * e), h = P(nx, 0, ny), q = 0.09 / len; if (z - a < 0.3) continue; houseQuadTag(K, at(u0, a, 0.055), at(u0, z, 0.055), at(u1, z, 0.055), at(u1, a, 0.055), h, HOUSE_GLASS, houseGlow(K)); kitFine(K, () => houseQuadTag(K, at(u0 - q, a - 0.09, 0.038), at(u0 - q, z + 0.09, 0.038), at(u1 + q, z + 0.09, 0.038), at(u1 + q, a - 0.09, 0.038), h, K.bar)); }
  for (const [i, k] of [[0, -1], [m, 1]]) if (Math.abs(line[i][0] - line[i ? i - 1 : 1][0]) > 0.02) { const [x, y] = L[i], u = (x - line[i][0]) * k < 0 ? Math.min(y, line[i][1]) - 0.15 : y, m0 = K.s.mark(); houseQuadTag(K, P(x, f, y), P(x, g, y), P(x, g, y + th), P(x, f, y + th), P(k, 0, 0), shade(edge, 0.96)); if (front || i) K.s.fineFrom(m0); if (u < y) kitFine(K, () => houseQuadTag(K, P(x - k * 0.014, l0, u), P(x - k * 0.014, l1, u), P(x - k * 0.014, l1, y), P(x - k * 0.014, l0, y), P(k, 0, 0), shade(edge, 0.96))); }
  if (o.end === null) return; const end = o.end ?? K.wall;
  if (!o.open) for (const [i, k] of [[0, front ? "l" : "f"], [m, front ? "r" : "b"]] as const) if (line[i][1] - yb > 0.03) { const x = line[i][0], e = x + houseInsetPast(K, k, x, l0, l1, yb, line[i][1]); houseQuadTag(K, P(e, l0, yb), P(e, l1, yb), P(e, l1, line[i][1]), P(e, l0, line[i][1]), P(i ? 1 : -1, 0, 0), shade(end, 0.95)); }   // (the wall under a high end)
  for (const [l, k, q] of [[l0, front ? "f" : "l", -1], [l1, front ? "b" : "r", 1]] as const) {
    if (q > 0 && front && o.back === false) continue; const back = houseInsetPast(K, k, l, line[0][0], line[m][0], yb, hi), at = l + back - (back ? q * 0.014 : 0), ye = yb - (back ? 0.15 : 0), col = shade(end, (front && q < 0 ? 1 : 0.94) * (end === K.wall && K.skin !== "plain" ? 0.93 : 1));   // (the tiles' cladding is a little darker than its colour)
    const V = (x: number, y: number) => P(x, at, y); const e = q < 0 ? 0 : 1, w = e ? w1 : w0; if (leans[e]) {
      const N = line.flatMap(([x, h], i) => { const n = line[i + 1]; return n && x < -0.01 && n[0] > 0.01 ? [[x, h], [0, h + (n[1] - h) * x / (x - n[0])]] : [[x, h]]; });
      const lean = (h: number) => w + (at - w) * Math.min(1, Math.max(0, h - yb) / Math.max(0.3, hi - yb));   // (one plane from the wall's top to the ridge, closed over by a strip under the roof's edge)
      for (let i = 1; i < N.length; i++) { const [x0, h0] = N[i - 1], [x1, h1] = N[i], a = Math.max(yb, h0), b = Math.max(yb, h1), over = x1 <= 0, s = over ? at : w, u = over ? at : lean(a), v = over ? at : lean(b); if (x1 - x0 < 0.02) continue;
        if (b > yb + 0.01) houseTriTag(K, [s, x0, yb], [s, x1, yb], [v, x1, b], [q, 0, 0], col); if (a > yb + 0.01) houseTriTag(K, [s, x0, yb], [v, x1, b], [u, x0, a], [q, 0, 0], col);
        if (!over) { kitFine(K, () => houseQuadTag(K, [u, x0, a], [v, x1, b], [at - q * 0.1, x1, b + 0.05], [at - q * 0.1, x0, a + 0.05], [0, 0, 1], shade(edge, 0.92))); if (x0 === 0 && line[0][0] < 0) houseQuadTag(K, [at, 0.036, yb], [w, 0.036, yb], [u, 0.036, a], [at, 0.036, a], [0, -1, 0], col); }
      } continue;
    } const tri = (A: ShhPt, B: ShhPt, C: ShhPt) => houseTriTag(K, A, B, C, P(0, q, 0), col);
    for (let i = 0; i < m; i++) { const [x0, h0] = line[i], [x1, h1] = line[i + 1], y0 = Math.max(yb, h0), y1 = Math.max(yb, h1); if (x1 - x0 < 0.02) continue; if (y0 - ye > 0.01) tri(V(x0, ye), V(x0, y0), V(x1, y1)); if (y1 - ye > 0.01) tri(V(x0, ye), V(x1, ye), V(x1, y1)); }
    if (front && q < 0) for (const h of o.fr ?? []) shhSet(K, K.F, -at, h, null, (w) => shhPane(K, K.F, -at, w)); else if (!front) { const e = q < 0 ? 0 : 1; if (K.ends[e] === "street" && (e ? l1 > K.z - 0.4 : l0 < K.a + 0.4) && hi - yb > 2.4) { const S = houseEnd(K, e), t = e ? at - K.w : -at; shhSet(K, S, t, houseHoleW(Math.max(line[0][0] + 0.75, Math.min(line[m][0] - 0.75, line[line.findIndex((v) => v[1] === hi)][0])), 0.9, yb + 0.5, Math.min(yb + 1.7, hi - 0.9)), null, (w) => shhPane(K, S, t, w, K.many)); } }
  }
}

// ---- columns, porches and decks ---------------------------------------------------------------------------------
// The house's windows, and its front door with the steps and the path.
export function shhDoor(K: ShhKit) {
  shhPanes(K);
  const { b, s, E } = K, m = s.mark(), old = b.year < 1950; if (!E) { sbEntry(b, sbFace(b, s, K.R, 0), b.door - b.a0, "plain", SB_G + 3); s.fineFrom(m + 12); return; }
  drawEntry(s, b, { stone: K.stone, wood: K.bar, wall: shade(K.wall, 0.8), head: old && b.model % 4 ? 1 : 0, headC: K.trim }); s.fineFrom(m + 12);
}
export const SHS_PANES: SbCrop = [sbVar(FACADE.VICT_SASH, 3), 39, 19, 90, 97];
export interface ShsKit {
  b: Building; s: Batch; M: (k: number) => number; Mi: (k: number, n: number) => number; k: number;
  F: SbFace; L: number; d: number; up: number; E: Entry | null; cell: number;   // (`up`: the storeys over the ground floor)
  big: boolean;    // whether it is a wide building, whose windows are drawn with fewer pieces
  t: number; k0: number; k1: number;   // the door's middle on the front, and the stretch the entrance takes
  tower?: [number, number];   // the side front that a turret stands before, and how far along it
  far: 0 | 1;      // the end with more room beside the door: 0 the left, 1 the right
  c: number; skin: ShopSkin; line: number; shut: number; dark: number; accent: number; roof: number;   // the wall and its picture, its trim, its shutters, a dark tone, the door's colour and the roof's
}
// The picture of a wall on what fn draws in plain colour, laid out by its place in the world, so that it runs on from piece to piece.
export function shsTex(s: Batch, skin: ShopSkin, fn: () => void) {
  const m = s.mark(); fn(); if (skin === "plain") return; const { pos, aux } = s.view(); if (!aux) return;
  const [tile, across, up] = skin === "clap" ? [FACADE.SIDING, 0, 3.2] : skin === "shingle" ? [FACADE.SIDING, 0, 2] : skin === "board" ? [sbVar(FACADE.INDUSTRIAL, 1), 2.6, 0] : skin === "stone" ? [FACADE.VICT_PLAIN, 5.6, 5.6] : [FACADE.VICT_PLAIN, 3.2, 3.2];
  for (let i = m; i < s.mark(); i++) if (aux[i * 3 + 2] === -1) { aux[i * 3] = across ? (pos[i * 3] + pos[i * 3 + 2]) / across : 0.1; aux[i * 3 + 1] = up ? pos[i * 3 + 1] / up : 0.4; aux[i * 3 + 2] = tile; }
}

// ---- pieces -------------------------------------------------------------------------------------------
// A bar along a face from y0 to y1, `out` proud. It turns a street corner, where the side's bar meets it. `parts`: its front, ends, top and underside; all but `keep` go when far off.
export function shsBar(F: SbFace, t0: number, t1: number, y0: number, y1: number, out: number, c: number, parts = "fetu", keep = "", back = 0) {
  out = shopOut(F, y0, out); if (out - back < 0.012) return;
  const w0 = F.c0 && t0 < 0.02, w1 = F.c1 && t1 > F.L - 0.02, a = w0 ? -out : Math.max(t0, 0.015), z = w1 ? F.L + out : Math.min(t1, F.L - 0.015), a1 = w0 && F.which ? 0 : a, z1 = w1 && F.which ? F.L : z; if (z - a < 0.02) return;
  const draw = (p: string) => {
    if (p === "f") sbQ(F, a, z, out, y0, y1, c); if (p === "t") sbFlat(F, a1, z1, back, out, y1, shade(c, 1.06)); if (p === "u") sbFlat(F, a1, z1, back, out, y0, shade(c, 0.7), -1);
    if (p === "e") { if (!w0) sbWall(F, a, back, a, out, -1, 0, y0, y1, shade(c, 0.9)); if (!w1) sbWall(F, z, back, z, out, 1, 0, y0, y1, shade(c, 0.9)); }
  };
  for (const p of parts) if (keep.includes(p)) draw(p); else kitFineIn(F.s, () => draw(p)); if (parts.includes("t") && !parts.includes("e") && (F.which || out > 0.2)) kitFineIn(F.s, () => draw("e"));   // (its ends show at the back of a side street and over a lower neighbour)
}

// ---- windows -------------------------------------------------------------------------------------------
export type ShsShape = "flat" | "seg" | "round";
// `frame`, `sill`, `hood` and `shut` are the colours of a window's surround, its sill, the lintel over it and its shutters, each left out where it has none. A `glow` window is broad glass with bars [across, up].
export interface ShsWinOpt { shape?: ShsShape; frame?: number; sill?: number; hood?: number; shut?: number; crop?: SbCrop; glow?: boolean; bars?: readonly [number, number]; bar?: number; grow?: number; share?: number }
export function shsWin(K: ShsKit, F: SbFace, m: number, w: number, y0: number, y1: number, o: ShsWinOpt = {}, room = 9) {
  const { s } = K, shape = o.shape ?? "flat", n = w > 3 ? 8 : w < 1.7 || K.big || F.which ? 4 : 6, P = shopOutline(m, w, y0, y1, shape, 0, n); if (w < 0.35 || y1 - y0 < 0.4) return;
  if (o.glow) shopGlass(K, (c) => shopPoly(F, P, SHOP_PANE, c), o.share); else if (shape === "flat") sbPic(F, m - w / 2, m + w / 2, SHOP_PANE, y0, y1, o.crop ?? SHS_PANES, 0xffffff, K.cell++); else shopPoly(F, P, SHOP_PANE, 0xffffff, KIT_LIGHT, K.cell++);
  kitFineIn(s, () => {
    const g = o.grow ?? 0.12, bars = o.bars ?? (shape !== "flat" && !o.glow ? [2, 2] as const : null);
    if (o.frame !== undefined) shopPoly(F, shopOutline(m, w, y0, y1, shape, g, n), SHOP_FRAME, o.frame);
    if (o.sill !== undefined) shsBar(F, m - w / 2 - 0.15, m + w / 2 + 0.15, y0 - 0.16, y0, K.big ? 0.058 : 0.1, o.sill, K.big ? "f" : "ft");
    if (o.hood !== undefined && shape === "flat") shsBar(F, m - w / 2 - 0.16, m + w / 2 + 0.16, y1 + g + 0.01, y1 + g + 0.24, K.big ? 0.058 : 0.11, o.hood, K.big ? "f" : "fu");
    if (o.shut !== undefined) { const e = Math.min(w * 0.46, room - w / 2 - 0.1), top = shape === "flat" ? y1 : y1 - w * 0.2; if (e > 0.16) for (const k of [-1, 1]) sbQ(F, m + k * (w / 2 + g + 0.02 + e / 2) - e / 2, m + k * (w / 2 + g + 0.02 + e / 2) + e / 2, 0.036, y0, top, o.shut); }
    if (bars) { const c = o.bar ?? (o.glow ? K.dark : K.line), e = w > 2.6 ? 0.05 : 0.032, r = w / 2, rise = shape === "round" ? Math.min(r, (y1 - y0) * 0.8) : shape === "seg" ? w * 0.18 : 0, ys = y1 - rise, [a, u] = bars;
      for (let i = 1; i < a; i++) { const x = -r + w * i / a, top = ys + (shape === "round" ? Math.sqrt(Math.max(0, 1 - (x / r) ** 2)) : 1 - (x / r) ** 2) * rise * 0.94; sbQ(F, m + x - e, m + x + e, SHOP_BARS, y0, top, c); }
      for (let i = 1; i <= u; i++) { const y = y0 + (ys - y0) * i / (rise ? u : u + 1); sbQ(F, m - r, m + r, SHOP_BARS + 0.014, y - e, y + e, c); } }
  });
}
// `n` windows evenly over t0..t1. On the front, a window that would stand in the entrance starts over it.
export function shsRank(K: ShsKit, F: SbFace, t0: number, t1: number, n: number, w: number, y0: number, y1: number, o: ShsWinOpt = {}) {
  if (K.tower && F.which === K.tower[0]) t0 = Math.max(t0, K.tower[1]); const e = (t1 - t0) / n, W = Math.min(w, e - 0.36); for (let i = 0; i < n; i++) { const m = t0 + e * (i + 0.5), u = m + F.a - K.F.a, hit = !F.which && F.n < K.F.n + 0.02 && u - W / 2 < K.k1 + 0.3 && u + W / 2 > K.k0 - 0.3, f = hit ? Math.max(y0, (K.E ? K.E.top : SB_G + 2.6) + 0.85) : y0; if (y1 - f > 0.7) shsWin(K, F, m, W, f, y1, o, e / 2); }
}

// ---- roofs ---------------------------------------------------------------------------------------------
// How far a roof that runs along the front passes each end: over a street, and not over a neighbour.
// How far a roof stands in from its box's ends: a little over the lot's own edge, and not where the next part of the building goes on.
export const shsIn = (K: ShsKit, V: ShopBox): [number, number] => [V.a < 0.02 ? 0.014 : 0, V.z > K.L - 0.02 ? 0.014 : 0];

// ---- ground floors --------------------------------------------------------------------------------------
// Closes the slit between the top of the four walls of a box, w across and Q deep behind F, and what stands on them.
export function shsLap(F: SbFace, w: number, Q: number, y: number) {
  if (w < 0.2 || Q < 0.2) return; for (const [t0, o0, t1, o1, h, v] of [[0, 0, w, 0, 0, 1], [0, -Q, w, -Q, 0, -1], [0, -Q, 0, 0, -1, 0], [w, -Q, w, 0, 1, 0]]) sbSeam(F, t0, o0, t1, o1, h, v, y, 0.03);
}
