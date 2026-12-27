// What the white style's buildings are drawn with, that they call too often to be drawn from a table (docs/building-tables.md).
// Their designs are in src_world/designs/white/.
import type { Recipe } from "../contents.ts";
import type { Batch } from "../geom.ts";
import type { Rand } from "../rng.ts";
import type { Rect } from "../shapes.ts";
import type { SbCrop, SbFace, SbP3, SbRect } from "../streetblocks.ts";
import type { Building, Flank } from "../streetbuild.ts";
import type { Entry } from "../streetdoors.ts";
import type { Held } from "./cable.ts";
import type { ShopBox, ShopSkin } from "./shop.ts";
import { frontRect } from "../citykit.ts";
import { lerpColor, shade } from "../colour.ts";
import { WALLS } from "../contents.ts";
import { BAY } from "../facade.ts";
import { FACADE } from "../facadetiles.ts";
import { PLACED, toTile } from "../placed.ts";
import { hash2 } from "../rng.ts";
import { SB_G, SB_LOW, sbBody, sbEntry, sbFace, sbFlat, sbFronts, sbLot, sbModel, sbPic, sbPt, sbQ, sbRound, sbSlope, sbToBack, sbTri, sbVar, sbWall } from "../streetblocks.ts";
import { drawEntry, entryCut, entryOf } from "../streetdoors.ts";
import { clearOf, heldOn, seamRing } from "./cable.ts";
import { hillBox, hillSide, hillSlim } from "./hill.ts";
import { houseArc, houseEnd, houseEven, houseFlat, houseHi, houseInsetPast, houseLo, houseOut, houseQuadTag, houseTop, houseTriTag } from "./house.ts";
import { KIT_LIGHT, kitFine, kitFineIn, kitLight } from "./kit.ts";
import { SHOP_BARS, SHOP_FRAME, SHOP_PANE, shopBar, shopLit, shopPoly, shopSub } from "./shop.ts";

export type WhhPt = readonly [p: number, n: number, y: number];
export type WhhPair = readonly [number, number];
interface WhhHole { a: number; z: number; u: number; v: number; k: string }
export interface WhhKit {
  b: Building; s: Batch; M: (k: number) => number; Mi: (k: number, n: number) => number;
  R: SbRect; F: SbFace; w: number; d: number; rear: number; cell: number;   // (F: the front's face, along p. rear: how far in a piece may reach at the back)
  a: number; z: number; W: number; f: number;                  // where the house begins and ends along p, its width, and its storeys
  E: Entry | null; pd: number; q0: number; q1: number;         // the entrance, the door's middle, and the stretch of the front it takes
  near: number; far: number;                                   // where the free stretch of the front on the near side of the door ends, and where the one on its far side begins
  ky: number; h1: number; fh: number;                          // the height nothing hangs under at the door, the first floor's height, and an upper storey's
  ends: readonly [Flank, Flank]; left: boolean; room: number;  // (room: how far something may stand out before the front at the ground)
  planes: { k: string; at: number; a: number; z: number; u: number; v: number }[]; big: boolean;
  held: Held[]; round: Held[]; late: (() => void)[];           // (the solid pieces, those of them that are drums, and the windows that wait until all of these are known)
  wall: number; two: number; white: number; hue: number; dome: number; roof: number; glass: number; stone: number; bloom: number; deck: number;   // the wall, a second wash, white, the shutters and doors, the domes, tiles, sea glass, bare stone, blossom, and a terrace's floor
}
const WHH_WHITE = 0xfffaee;
const whhBlue = (c: number) => (c & 255) - (c >> 16 & 255);
export function whhStart(b: Building, s: Batch, rnd: Rand, big = false, bold = false): WhhKit {
  const { M, Mi } = sbModel(b), R = sbLot(b), F0 = sbFace(b, s, R, 0), w = F0.L, E = entryOf(b), door = b.door - b.a0, left = door > w / 2 - 0.01, k = E ? [E.keep[0] - b.a0, E.keep[1] - b.a0] : [door - 1.2, door + 1.2];
  const F = left ? F0 : { ...F0, a: R.a1, da: -1, c0: F0.c1, c1: F0.c0 }, [q0, q1] = left ? k : [w - k[1], w - k[0]], ky = E ? E.top + 0.58 : SB_G + 3.03;
  const ends: readonly [Flank, Flank] = left ? [b.flank[0], b.flank[1]] : [b.flank[1], b.flank[0]], set = (e: 0 | 1) => Math.max(0, Math.min(ends[e] === "party" ? 0 : 0.16, (e ? w - q1 : q0) + (E ? -0.1 : 0.25))), a = set(0), z = w - set(1);
  // (Street trees and what the city hangs on a wall ask where the walls are, as facadeBox would tell them.)
  const r = frontRect(b.side, R.a0, R.a1, R.n0, R.n1); for (const [x, y] of [[r.x0, r.z1], [r.x1, r.z1], [r.x1, r.z0], [r.x0, r.z0]]) PLACED.foot.push(...toTile(x, y)); WALLS.at = { x0: r.x0, z0: r.z0, x1: r.x1, z1: r.z1, top: ky + 0.2 };
  const stony = b.mat === "stone", pale = kitLight(b.wall) > 0.955, coats = [0xeeb8a4, 0xf0cf86, 0xa9cbe0, 0xe8a58c, 0xf3d9ac, 0xbcd8c8], wall = stony ? b.wall : bold ? (pale ? coats[Mi(61, 6)] : b.wall) : b.mat === "glass" ? WHH_WHITE : lerpColor(b.wall, WHH_WHITE, 0.72);
  const hue = kitLight(b.trim) < 0.72 ? b.trim : kitLight(b.accent) < 0.72 ? b.accent : 0x1f5fae, dome = whhBlue(b.trim) > 40 ? b.trim : whhBlue(b.accent) > 40 ? b.accent : 0x2f78bc;
  return { b, s, M, Mi, R, F, w, d: b.d, rear: b.d + Math.min(0.28, Math.max(0.02, 13.95 - b.n0 - b.d)), cell: Math.floor(rnd() * 40), a, z, W: z - a, f: b.floors, E, pd: left ? door : w - door, q0, q1, near: q0 - 0.16, far: q1 + 0.16, ky, h1: Math.max(ky + 0.3, SB_LOW + 0.16), fh: 2.95, ends, left, room: Math.max(0, b.n0 - 0.26), planes: [], big, held: [], round: [], late: [],
    wall, two: stony || bold ? lerpColor(wall, WHH_WHITE, 0.6) : [0xf3e6cf, 0xe9eef0, 0xf6ddc8, 0xefe6da][Mi(62, 4)], white: WHH_WHITE, hue, dome, roof: whhBlue(b.roof) < -70 ? b.roof : 0xc8744a, glass: b.mat === "glass" ? lerpColor(b.wall, 0x4f9fae, 0.5) : 0x6fb0bc, stone: stony ? b.wall : 0xc2a686, bloom: [0xd6317e, 0xc8407a, 0xe0703a, 0x8a4aa0][Mi(63, 4)], deck: [0xd8c4a4, 0xc9a98c, 0xdcd2c0][Mi(64, 3)] };
}
export const whhY = (K: WhhKit, i: number) => (i < 1 ? SB_G + (K.h1 - SB_G) * i : K.h1 + (i - 1) * K.fh);   // the height of a storey's floor

// ---- faces -------------------------------------------------------------------------------------------
// A window in a face whose plane is at `at`. It is drawn with the door, when every piece that may stand before it is known, and only as far as it shows.
function whhLate(K: WhhKit, face: "f" | "b" | "l" | "r", at: number, h: WhhHole, fine: boolean, draw: (h: WhhHole) => void) {
  K.late.push(() => { const q = clearOf(h, face === "f" || face === "l" ? at : -at, heldOn(K.held, face), h.k === "a" ? (h.z - h.a) / 2 + 0.1 : "wt".includes(h.k) ? 0.25 : 0.1, "grG".includes(h.k), "of".includes(h.k)); if (!q) return; const m = K.s.mark(); draw(q); if (fine) K.s.fineFrom(m); });
}
// A box. `parts`: "f" front, "b" back, "l" and "r" its ends at p0 and p1, "t" top, "u" underside. Those in `near` go when far off.
export function whhBox(K: WhhKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c: number, parts = "fblrt", near = "", top = shade(c, 1.04)) {
  const F = K.F; n0 = houseOut(K, y0, n0); p0 = houseLo(K, p0, y0, n0); p1 = houseHi(K, p1, y0, n0); n1 = Math.min(n1, K.rear); if (p1 - p0 < 0.01 || n1 - n0 < 0.01 || y1 - y0 < 0.005) return; houseTop(K, y1);
  const all = parts + near, e = (k: string, at: number, a: number, z: number, u: number, v: number) => (all.includes(k) ? at + houseInsetPast(K, k, at, a, z, u, v) : at), [P0, P1, N0, N1, Y0, Y1] = [p0, p1, n0, n1, y0, y1]; p0 = e("l", P0, N0, N1, Y0, Y1); p1 = e("r", P1, N0, N1, Y0, Y1); n0 = e("f", N0, P0, P1, Y0, Y1); n1 = e("b", N1, P0, P1, Y0, Y1); y0 = e("u", Y0, P0, P1, N0, N1); y1 = e("t", Y1, P0, P1, N0, N1); if (y1 - y0 > 0.1) K.held.push({ a: p0, z: p1, n0, n1, u: y0, v: y1 - 0.05 });
  const draw = (q: string) => {
    if (q === "f") sbQ(F, p0, p1, -n0, y0, y1, c); else if (q === "b") sbWall(F, p0, -n1, p1, -n1, 0, -1, y0, y1, shade(c, 0.93));
    else if (q === "l") sbWall(F, p0, -n0, p0, -n1, -1, 0, y0, y1, shade(c, 0.94)); else if (q === "r") sbWall(F, p1, -n0, p1, -n1, 1, 0, y0, y1, shade(c, 0.94));
    else sbFlat(F, p0, p1, -n1, -n0, q === "t" ? y1 : y0, q === "t" ? top : shade(c, 0.92), q === "t" ? 1 : -1);
  };
  for (const q of parts) draw(q); if (near) kitFine(K, () => { for (const q of near) draw(q); });
}
export const whhGlow = (K: WhhKit) => (hash2(K.cell++, K.b.model, 0x91, 7) < 0.78 ? -5 : -1);   // after dark most great panes glow a lantern's gold (facade.ts, aux.z -5)
// A stretch of wall in colour `col`. Bare stone (a wall of the colour K.stone in a stone house) shows its courses.
function whhWall(K: WhhKit, F: SbFace, t0: number, t1: number, o: number, u: number, v: number, col: number, c: number) { if (K.b.mat === "stone" && c === K.stone) sbQ(F, t0, t1, o, u, v, shade(col, 1.12), sbVar(FACADE.VICT_PLAIN, 2), t0 / 3 + 9, (t1 - t0) / 3, u / 3, (v - u) / 3); else sbQ(F, t0, t1, o, u, v, col); }

// ---- windows -------------------------------------------------------------------------------------------
// A window: a pane, which stays from afar, in its case. The letters are whhHoles'.
export function whhPane(K: WhhKit, F: SbFace, o: number, h: WhhHole, plain = false) {
  const { a, z, u, v, k } = h, m = (a + z) / 2, W = z - a, H = v - u, hue = K.hue; if (W < 0.15 || H < 0.2) return;
  if (k === "A" && K.big && plain) { sbQ(F, a, z, o + 0.044, u, v, 0xffffff, KIT_LIGHT[0], K.cell++ + 51 / 128, 12 / 128, 1 - 56 / 128, 19 / 128); kitFine(K, () => sbQ(F, a - 0.1, z + 0.1, o + 0.03, u, v + 0.1, hue)); return; }
  if (k === "D" || k === "A") {   // A boarded door, or (A) one of glass, under a round head.
    const y = k === "A" ? v - W / 2 : v; if (k === "A") { sbPic(F, a, z, o + 0.044, u, y, KIT_LIGHT, 0xffffff, K.cell); houseFlat(K, F, o + 0.044, houseArc(m, W / 2, y, W / 2, 4), 0xffffff, true); } else sbQ(F, a, z, o + 0.044, u, v, hue);
    kitFine(K, () => { if (k === "A") { sbQ(F, a - 0.09, z + 0.09, o + 0.03, u, y, hue); houseFlat(K, F, o + 0.03, houseArc(m, W / 2, y, W / 2, 4, 0.1), hue); sbQ(F, m - 0.04, m + 0.04, o + 0.058, u, v - 0.02, hue); sbQ(F, a, z, o + 0.066, y - 0.04, y + 0.04, hue); } else { sbQ(F, a - 0.1, z + 0.1, o + 0.03, u, v + 0.1, shade(hue, 0.75)); sbQ(F, m - 0.02, m + 0.02, o + 0.058, u, v, shade(hue, 0.7)); } }); return;
  }
  if (k === "g" || k === "G" || k === "r") {   // Sea glass, a room's width to each pane.
    const r = sbRound(W / (K.big ? 6 : 4.2), 1); for (let i = 0; i < r; i++) sbQ(F, a + W * i / r, a + W * (i + 1) / r, o + 0.044, u, v, shade(K.glass, i % 2 ? 0.94 : 1), whhGlow(K));
    kitFine(K, () => { const n = sbRound(W / (K.big ? 2.4 : 1.4), 1, 8), bar = K.b.year < 1946 ? hue : 0xf4f2ea; for (let i = 1; i < n; i++) sbQ(F, a + W * i / n - 0.035, a + W * i / n + 0.035, o + 0.058, u, v, bar); if (k === "G") sbQ(F, a, z, o + 0.066, u + H * 0.62, u + H * 0.62 + 0.07, bar); sbQ(F, a, z, o + 0.07, v - 0.12, v, shade(K.glass, 0.5)); }); return;
  }
  if (k === "o") { const r = W / 2, y = (u + v) / 2, at = (q: number, n: number): WhhPair[] => Array.from({ length: n }, (_, i) => [m + Math.cos((i + 0.5) / n * Math.PI * 2) * (r + q), y + Math.sin((i + 0.5) / n * Math.PI * 2) * (r + q)] as const); kitFine(K, () => houseFlat(K, F, o + 0.03, at(0.13, 8), hue)); houseFlat(K, F, o + 0.044, at(0, 7), 0xffffff, true); return; }
  if (k === "f") { houseFlat(K, F, o + 0.044, houseArc(m, W / 2, u, H, 5), 0xffffff, true); kitFine(K, () => { houseFlat(K, F, o + 0.03, houseArc(m, W / 2, u - 0.05, H, 6, 0.14), hue); for (const q of W > 1 ? [-0.36, 0.36] : [0]) sbQ(F, m + q * W / 2 - 0.035, m + q * W / 2 + 0.035, o + 0.058, u, u + H * (q ? 0.9 : 0.97), hue); }); return; }
  sbPic(F, a, z, o + 0.044, u, v, KIT_LIGHT, 0xffffff, k === "a" ? K.cell : K.cell++); if (k === "a") houseFlat(K, F, o + 0.044, houseArc(m, W / 2, v, W / 2, 3), 0xffffff, true); if (k === "n") return;
  kitFine(K, () => {
    sbQ(F, a - 0.07, z + 0.07, o + 0.03, u - 0.07, v + (k === "a" ? 0 : 0.07), hue); if (k === "a") houseFlat(K, F, o + 0.03, houseArc(m, W / 2, v, W / 2, 4, 0.09), hue); if (plain) return;
    if (k === "x") for (const [p, q] of [[a - 0.12 - W * 0.46, a - 0.12], [z + 0.12, z + 0.12 + W * 0.46]]) sbQ(F, p, q, o + 0.036, u - 0.05, v + 0.05, hue);
    if (k !== "s") sbQ(F, m - 0.03, m + 0.03, o + 0.058, u, v, hue); if (k === "w" || k === "t") sbQ(F, a - 0.16, z + 0.16, o + 0.062, v + 0.09, v + 0.25, K.white);
  });
}
// The windows a row of letters makes in a wall, a letter to each equal bay: "." none, "s" a small square one set deep, "w" a tall sash under a white cap, "x" one between shutters, "t" a taller one, "a" one under a round head, "A" a round-headed glass door, "D" a
// boarded door, "o" a round one, "f" a half-round fan, "n" a slit, "r" a long low band of glass, "G" a great pane, and "g" glass from floor to ceiling. "g" and "r" run together. On the door's wall they leave the entrance clear.
export function whhHoles(K: WhhKit, fr: string, t0: number, t1: number, y0: number, y1: number, door: boolean): WhhHole[] {
  const B = (t1 - t0) / fr.length, H = y1 - y0, out: WhhHole[] = [], ground = y0 < 1;
  for (let i = 0; i < fr.length;) {
    let j = i + 1; const k = fr[i]; if (k === "g" || k === "r") while (j < fr.length && fr[j] === k) j++; const m = t0 + B * (i + j) / 2, W = B * (j - i); i = j; if (k === ".") continue;
    let e = Math.min(0.46, W * 0.32), u = y0 + 0.9, v = Math.min(y1 - 0.5, u + 1.45);
    if (k === "s") { e = Math.min(0.36, W * 0.3); u = y0 + H * 0.42; v = u + 0.85; } else if (k === "x") { e = Math.min(0.42, W * 0.22); } else if (k === "t") { u = y0 + 0.35; v = y1 - 0.55; } else if (k === "a") { e = Math.min(0.46, W * 0.32); v = y1 - 0.45 - e; u = Math.max(y0 + 0.6, v - 1.4); }
    else if (k === "A") { e = Math.min(0.62, W * 0.36); u = y0 + 0.05; v = Math.min(y1 - 0.4, u + 2.75); } else if (k === "D") { e = Math.min(0.48, W * 0.36); u = y0 + (ground ? 0.12 : 0.05); v = Math.min(y1 - 0.35, u + 2.2); } else if (k === "o") { e = Math.min(0.5, W * 0.36, H * 0.3); const y = y0 + H * 0.56; u = y - e; v = y + e; }
    else if (k === "f") { e = Math.min(0.95, W * 0.4, H * 0.7); u = y0 + (H > 2 ? H * 0.4 : 0.15); v = u + e * 0.96; } else if (k === "n") { e = 0.17; u = y0 + 0.5; v = y1 - 0.5; } else if (k === "r") { e = W / 2 - 0.3; u = y0 + 0.95; v = y1 - 0.5; } else if (k === "G") { e = Math.min(2.2, W * 0.42); u = y0 + 0.35; v = y1 - 0.4; } else if (k === "g") { e = W / 2 - 0.12; u = y0 + 0.12; v = y1 - 0.24; }
    if (door && u < K.ky) {
      if (k === "g" || k === "r") { for (const [a0, z] of [[m - e, Math.min(m + e, K.q0 - 0.2)], [Math.max(m - e, K.q1 + 0.2), m + e]]) { const a = Math.max(a0, ...out.filter((q) => q.a < z).map((q) => q.z + 0.25)); if (z - a > 0.6) out.push({ a, z, u, v, k }); } continue; }
      const r = e + (k === "x" ? e + 0.2 : 0.16); let c = m; if (c + r > K.q0 - 0.1 && c - r < K.q1 + 0.1) c = c < K.pd ? K.q0 - 0.1 - r : K.q1 + 0.1 + r; if (c - r < t0 + 0.1 || c + r > t1 - 0.1 || out.some((q) => q.z + 0.15 > c - r && q.a - 0.15 < c + r)) continue; out.push({ a: c - e, z: c + e, u, v, k }); continue;
    }
    if (e > 0.13 && v - u > 0.25) out.push({ a: m - e, z: m + e, u, v, k });
  }
  return out;
}
const whhRow = (len: number, pat: string, step = 2.3) => (pat === "s" && step < 3 ? whhRowOf(len, pat, 3.1) : whhRowOf(len, pat, step));
const whhRowOf = (len: number, pat: string, step: number) => (pat[0] === "=" ? pat.slice(1) : Array.from({ length: sbRound(len / step, 1, 14) }, (_, i) => pat[i % pat.length]).join(""));   // a row of letters for a wall `len` long: `pat` over and over, one letter to about `step` m, or after "=" as it stands

// ---- arcades ---------------------------------------------------------------------------------------------
interface WhhArcade { k?: number; dep?: number; kind?: "o" | "v" | "-" | "s"; back?: string; pier?: number; head?: number; rail?: number; c?: number; in?: number }
// A wall cut by k openings, round ("o"), pointed ("v"), low-arched ("s") or square ("-"), with a back wall `dep` behind it in the shade, whose doors and windows are `back`. `rail` is the height of a solid balustrade in the openings.
export function whhArcs(K: WhhKit, p0: number, p1: number, n0: number, y0: number, y1: number, c: number, o: WhhArcade = {}) {
  const F = K.F, k = o.k ?? sbRound((p1 - p0) / 3.1, 1, 9), B = (p1 - p0) / k, pier = Math.min(o.pier ?? 0.5, B * 0.34), dep = o.dep ?? 1.3, r = (B - pier) / 2, kind = o.kind ?? "o", crown = y1 - (o.head ?? 0.5), H = crown - y0, rise = kind === "-" ? 0 : Math.min(H * 0.6, r * (kind === "v" ? 1.3 : kind === "s" ? 0.4 : 1)), ys = crown - rise, inn = o.in ?? lerpColor(shade(c, 0.8), 0xb08a68, 0.18), n1 = n0 + dep; if (r < 0.25 || H < 0.8) return;
  sbQ(F, p0, p1, -n0, crown, y1, c); const ms = houseEven(p0, p1, k, true); let t = p0; for (const m of [...ms, p1 + r]) { sbQ(F, t, m - r, -n0, y0, crown, c); t = m + r; }
  const half = (m: number, e: number): WhhPair[] => Array.from({ length: 4 }, (_, i) => { const u = i / 3; return kind === "v" ? [m - e * r * (1 - u), ys + rise * u ** 0.62] as const : [m - e * r * Math.cos(u * Math.PI / 2), ys + rise * Math.sin(u * Math.PI / 2)] as const; }), many = k > 3 || K.big;
  if (rise) { const m0 = K.s.mark(); for (const m of ms) for (const e of [1, -1]) houseFlat(K, F, -n0, [[m - e * r, crown], ...half(m, e).slice(0, 4)], c); if (k > 5 || K.big) K.s.fineFrom(m0); }
  sbQ(F, p0, p1, -n1, y0, y1, inn); for (const [p, e] of [[p0 + 0.01, 1], [p1 - 0.01, -1]]) sbWall(F, p, -n0, p, -n1, e, 0, y0, y1, shade(inn, 0.92)); if (y0 > 1) { sbFlat(F, p0, p1, -n1, -n0, y0 + 0.012, K.deck); sbQ(F, p0, p1, -n0 - 0.03, y0 - 0.1, y0 + 0.012, c); } if (o.rail) { sbQ(F, p0 + 0.05, p1 - 0.05, -n0 - 0.12, y0, y0 + o.rail, shade(c, 0.97)); kitFine(K, () => { sbWall(F, p0 + 0.05, -n0 - 0.24, p1 - 0.05, -n0 - 0.24, 0, -1, y0, y0 + o.rail!, shade(c, 0.8)); sbFlat(F, p0 + 0.05, p1 - 0.05, -n0 - 0.24, -n0 - 0.12, y0 + o.rail!, c); }); }
  // (After dark a lamp lights the back of some bays, which shine in their own colour.)
  { let lit = 0; ms.forEach((m) => { if (lit > 2 || hash2(K.cell++, K.b.model, 0x92, 7) > 0.5) return; lit++; sbQ(F, m - r, m + r, -n1 + 0.014, y0 + (y0 > 1 ? 0.03 : 0), crown, lerpColor(inn, 0xc8925a, 0.3), -6); }); }
  kitFine(K, () => {
    houseQuadTag(K, [p0, n0 + 0.02, crown + 0.02], [p1, n0 + 0.02, crown + 0.02], [p1, n1, crown + 0.02], [p0, n1, crown + 0.02], [0, 0, -1], 0xf0d4a0, -6);   // (the ceiling holds the lamps' light after dark)
    const g = Math.min(0.34, dep * 0.4); for (const m of ms) for (const e of [1, -1]) { sbWall(F, m - e * r, -n0, m - e * r, -n0 - g, e, 0, y0, ys, shade(c, 0.86)); if (rise && !many) { const P = half(m, e); for (let i = 0; i < 3; i++) houseQuadTag(K, [P[i][0], n0, P[i][1]], [P[i + 1][0], n0, P[i + 1][1]], [P[i + 1][0], n0 + g, P[i + 1][1]], [P[i][0], n0 + g, P[i][1]], [e, 0, -0.6], shade(c, 0.78)); } }
  });
  const back = whhRow(p1 - p0, o.back ?? "A", B); whhHoles(K, back.length < k && k < 9 ? Array.from({ length: k }, (_, i) => back[i % back.length]).join("") : back, p0, p1, y0, Math.min(y1, y0 + 3.6), false).forEach((h, i) => { const m0 = K.s.mark(); whhPane(K, F, -n1, h, true); if (K.big && i % 2) K.s.fineFrom(m0); });
}

// ---- cubes ------------------------------------------------------------------------------------------------
export interface WhhSpec { sd?: string; parts?: string; rim?: number; c?: number; arc?: WhhArcade & { rows?: number[]; span?: WhhPair }; foot?: number; on?: WhhPair; step?: number; deck?: number; cap?: number; lv?: number[]; under?: boolean }
// A white cube from storey line i0 to i1, whose front's windows are `fr` ("/" parts the storeys, from the lowest, and the last row does for those above it), those of an end on a street `sd`, and small ones on an end over a gap and on its back.
// Its walls go on up by `rim` round a terrace (0: a plain lid, for one that carries something). `arc` cuts arcades in its front, on the storeys `rows`. `on` is the stretch of the front that has windows, and `foot` the colour of a painted base.
export function whhCube(K: WhhKit, p0: number, p1: number, n0: number, n1: number, i0: number, i1: number, fr = "s", o: WhhSpec = {}) {
  const F = K.F, y0 = whhY(K, i0), rim = o.rim ?? 0.34, yt = whhY(K, i1), y1 = yt + rim, c = o.c ?? K.wall, parts = o.parts ?? "fblr"; n0 = houseOut(K, y0, n0); n1 = Math.min(n1, K.rear); p0 = Math.max(0, p0); p1 = Math.min(K.w, p1); if (n0 < -0.01) { if (K.ends[0] !== "street") p0 = Math.max(p0, 0.055); if (K.ends[1] !== "street") p1 = Math.min(p1, K.w - 0.055); }
  if (p1 - p0 < 0.4 || n1 - n0 < 0.3 || y1 - y0 < 0.1) return; houseTop(K, y1); const own: Held = { a: p0, z: p1, n0, n1, u: y0, v: y1 }; K.held.push(own);
  const lv = o.lv?.map((i) => whhY(K, i)) ?? [y0, ...Array.from({ length: 6 }, (_, i) => Math.floor(i0) + 1 + i).filter((i) => i > i0 + 0.45 && i < i1 - 0.45).map((i) => whhY(K, i)), yt], nr = lv.length - 1, pats = fr.split("/"), pat = (r: number) => pats[Math.min(r, pats.length - 1)], step = o.step ?? (K.big ? 3 : 2.3);
  const wallOn = (G: SbFace, t0: number, t1: number, at: number, u: number, v: number, col: number) => { if (t1 - t0 > 0.01 && v - u > 0.01) whhWall(K, G, t0, t1, at, u, v, col, c); };
  if (parts.includes("f")) {
    const door = Math.abs(n0) < 0.12 && y0 < 1 && p0 < K.pd && p1 > K.pd; n0 += houseInsetPast(K, "f", n0, p0, p1, y0, y1); own.n0 = n0; const C = door ? entryCut(K.b) : null, A = o.arc, arcs = (r: number) => !!A && (A.rows ?? [0, 1, 2, 3, 4]).includes(r), solid = (a: number, z: number, u: number, v: number) => { if (C && u < 1 && a < K.pd && z > K.pd) { const L = K.E!.lane - 0.01; wallOn(F, a, K.pd - L, -n0, u, v, c); wallOn(F, K.pd + L, z, -n0, u, v, c); wallOn(F, K.pd - L, K.pd + L, -n0, C.y1 - 0.01, v, c); } else wallOn(F, a, z, -n0, u, v, c); };
    if (!A) solid(p0, p1, y0, y1); let n = 0;
    for (let r = 0; r < nr; r++) {
      const u = lv[r], v = r === nr - 1 ? y1 : lv[r + 1], v0 = lv[r + 1], dr = door && r === 0, [a, z] = o.on ?? [p0, p1];
      if (arcs(r)) { let [s0, s1] = A!.span ?? [p0, p1]; s0 = Math.max(p0, s0); s1 = Math.min(p1, s1); const spans: [number, number][] = dr ? [[s0, Math.min(s1, K.near)], [Math.max(s0, K.far), s1]] : [[s0, s1]]; let t = p0; for (const [q0, q1] of spans) { if (q1 - q0 < 1.5) continue; solid(t, q0, u, v); whhArcs(K, q0, q1, n0, u, v0, c, { ...A, k: A!.k && dr ? Math.max(1, Math.round(A!.k * (q1 - q0) / (s1 - s0))) : A!.k }); wallOn(F, q0, q1, -n0, v0, v, c); t = q1; } solid(t, p1, u, v); if (!A!.span) continue; }
      else if (A) solid(p0, p1, u, v);
      const out = whhHoles(K, whhRow(z - a, pat(r), step), a, z, u, v0, dr).filter((h) => !arcs(r) || h.z < A!.span![0] - 0.1 || h.a > A!.span![1] + 0.1); for (const h of out) whhLate(K, "f", n0, h, K.big && n++ % 2 > 0, (q) => whhPane(K, F, -n0, q, K.big));
    }
    if (o.foot !== undefined && y0 < 1) kitFine(K, () => { for (const [a, z] of door ? [[p0, K.q0], [K.q1, p1]] : [[p0, p1]]) if (z - a > 0.05) sbQ(F, a, z, -n0 + 0.016, y0, y0 + 0.5, o.foot!); });
  }
  for (const e of [0, 1] as const) if (parts.includes(e ? "r" : "l")) {
    const S = houseEnd(K, e), q = e ? p1 : p0, x = q + houseInsetPast(K, e ? "r" : "l", q, n0, n1, y0, y1), at = e ? x - K.w : -x, wall = e ? "r" : "l", edge = e ? p1 > K.z - 0.4 : p0 < K.a + 0.4, fl = K.ends[e], street = edge && fl === "street", len = n1 - n0; if (e) own.z = x; else own.a = x; whhWall(K, S, n0, n1, at, y0, y1, shade(c, 0.94), c); if (!edge || fl === "party") continue;
    for (let r = 0; r < nr; r++) { if (lv[r + 1] - lv[r] < 1.9) continue; const sd = street ? whhRow(len, o.sd !== undefined ? o.sd.split("/")[Math.min(r, o.sd.split("/").length - 1)] : pat(r).replace(/=/, "").replace(/[DA]/g, y0 > 1 && !r ? "a" : "A").replace(/^\.+$/, "s"), 3) : len > 4 ? ".s.s" : "."; whhHoles(K, sd, n0, n1, lv[r], lv[r + 1], false).forEach((h, i) => whhLate(K, wall, x, h, !street || (K.big && i % 2 > 0), (q) => whhPane(K, S, at, q, !street))); }
  }
  if (parts.includes("b")) { n1 += houseInsetPast(K, "b", n1, p0, p1, y0, y1); own.n1 = n1; const B = { ...F, n: F.n + n1, on: 1 }; whhWall(K, B, p0, p1, 0, y0, y1, shade(c, 0.93), c); { const m = sbRound((p1 - p0) / (K.big ? 7 : 4), 1, 5); for (let r = 0; r < nr; r++) if (lv[r + 1] - lv[r] > 2) for (const t of houseEven(p0, p1, m, true)) { const h = Math.min(0.42, (p1 - p0) / m / 2 - 0.2); if (h > 0.2) whhLate(K, "b", n1, { a: t - h, z: t + h, u: lv[r] + 0.95, v: lv[r] + 2.1, k: "b" }, true, (q) => sbPic(B, q.a, q.z, 0.02, q.u, q.v, KIT_LIGHT, 0xffffff, K.cell++)); } } }
  if (y0 > 1 && (n0 < -0.05 || o.under)) kitFine(K, () => sbFlat(F, p0, p1, -n1, -n0, y0 + 0.01, shade(c, 0.66), -1));   // (the underside of one that stands out over the street, or over a gap)
  seamRing(F, p0, p1, -n1, -n0, y1); if (rim > 0) whhTerrace(K, p0, p1, n0, n1, yt, rim, c, o.deck, o.cap); else kitFine(K, () => sbFlat(F, Math.max(p0, 0.013), Math.min(p1, K.w - 0.013), -n1, -n0, y1 - 0.02, shade(c, 0.9)));   // (a lid, which shows in the narrow ledge round whatever stands on it)
}
// A terrace's floor at y and the inner side and coping of the wall round it, `rim` tall.
export function whhTerrace(K: WhhKit, p0: number, p1: number, n0: number, n1: number, y: number, rim: number, c: number, deck = K.deck, cap = K.white) {
  const F = K.F, t = 0.24, e = houseInsetPast(K, "t", y, p0, p1, n0, n1); p0 = Math.max(p0, 0.013); p1 = Math.min(p1, K.w - 0.013); sbFlat(F, p0 + t, p1 - t, -n1 + t, -n0 - t, y + e, deck); const top = y + rim + houseInsetPast(K, "t", y + rim, p0, p1, n0, n1), inn = shade(c, 0.84);
  sbWall(F, p0 + t, -n1 + t, p1 - t, -n1 + t, 0, 1, y + e, top, shade(c, 0.9)); const m = K.s.mark(); sbWall(F, p0 + t, -n0 - t, p1 - t, -n0 - t, 0, -1, y + e, top, inn); sbWall(F, p0 + t, -n0 - t, p0 + t, -n1 + t, 1, 0, y + e, top, inn); sbWall(F, p1 - t, -n0 - t, p1 - t, -n1 + t, -1, 0, y + e, top, inn); if (K.big || rim < 0.4) K.s.fineFrom(m);
  kitFine(K, () => { sbFlat(F, p0, p1, -n0 - t, -n0, top, cap); sbFlat(F, p0, p1, -n1, -n1 + t, top, cap); sbFlat(F, p0, p0 + t, -n1 + t, -n0 - t, top, cap); sbFlat(F, p1 - t, p1, -n1 + t, -n0 - t, top, cap); });
}

// ---- shapes drawn out along a line ----------------------------------------------------------------------------------
// A four-sided spike, as stands on a dovecote's corners.
export function whhSpike(K: WhhKit, p: number, n: number, y: number, r: number, h: number, c = K.white) { p = Math.max(houseLo(K, 0, y, n) + r, Math.min(houseHi(K, K.w, y, n) - r, p)); const C: WhhPt[] = [[p - r, n - r, y], [p + r, n - r, y], [p + r, n + r, y], [p - r, n + r, y]], T: WhhPt = [p, n, y + h]; C.forEach((q, i) => houseTriTag(K, q, C[(i + 1) % 4], T, [[0, -1, 0.3], [1, 0, 0.3], [0, 1, 0.3], [-1, 0, 0.3]][i] as unknown as WhhPt, shade(c, [1, 0.94, 0.9, 0.96][i]))); houseTop(K, y + h); }

// ---- solids over a plan ---------------------------------------------------------------------------------------------------
// A white frame drawn out along the depth, open to the street, with sea glass set `deep` in it: from y0 to y1, `t` thick.
export function whhFrame(K: WhhKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, o: { t?: number; deep?: number; c?: number; fr?: string; under?: boolean; rail?: boolean; floors?: number } = {}) {
  const c = o.c ?? K.white, t = o.t ?? 0.34, F = K.F; n0 = houseOut(K, y0, n0); p0 = houseLo(K, p0, y0, n0); p1 = houseHi(K, p1, y0, n0); n1 = Math.min(n1, K.rear); if (p1 - p0 < 1.4 || y1 - y0 < 1.2) return; houseTop(K, y1); n0 += houseInsetPast(K, "f", n0, p0, p1, y0, y1); const g = n0 + (o.deep ?? 1), a = p0 + t, z = p1 - t, u = y0 + t, v = y1 - t;
  sbQ(F, p0, p1, -n0, v, y1, c); sbQ(F, p0, p1, -n0, y0, u, c); sbQ(F, p0, a, -n0, u, v, c); sbQ(F, z, p1, -n0, u, v, c); whhBox(K, p0, p1, n0 + 0.001, n1, y0, y1, c, "lrbt", o.under === false ? "" : "u"); sbFlat(F, a, z, -g, -n0, u, K.deck); sbWall(F, a, -n0, a, -g, 1, 0, u, v, shade(c, 0.86)); sbWall(F, z, -n0, z, -g, -1, 0, u, v, shade(c, 0.9)); kitFine(K, () => houseQuadTag(K, [a, n0, v], [z, n0, v], [z, g, v], [a, g, v], [0, 0, -1], 0xf0dcb4, -6));
  const m = o.floors ?? 1; for (let i = 0; i < m; i++) { const q0 = u + (v - u) * i / m + (i ? 0.14 : 0), q1 = u + (v - u) * (i + 1) / m; whhHoles(K, whhRow(z - a, o.fr ?? "g", 2.3), a - 0.12, z + 0.12, q0 - 0.12, q1 + 0.24, false).forEach((h) => whhPane(K, F, -g - 0.044, h)); if (i) sbQ(F, a, z, -g + 0.01, q0 - 0.28, q0, c); } if (o.fr && !/^g+$/.test(o.fr)) sbQ(F, a, z, -g - 0.02, u, v, shade(c, 0.9));
  if (o.rail !== false) kitFine(K, () => { for (const e of [1, -1]) sbWall(F, a, -n0 - 0.14, z, -n0 - 0.14, 0, e, u + 0.86, u + 0.93, 0xe8ecec); sbQ(F, a, z, -n0 - 0.145, u + 0.02, u + 0.1, 0xe8ecec); });
}
// The front door, with its steps and path.
export function whhDoor(K: WhhKit) {
  for (const f of K.late) f(); const { b, s, E } = K, m = s.mark(), old = b.year < 1946 && b.type !== "whitemodern", stone = lerpColor(K.stone, K.white, 0.55); if (!E) { sbEntry(b, sbFace(b, s, K.R, 0), b.door - b.a0, "plain", SB_G + 3); s.fineFrom(m + 12); return; }
  drawEntry(s, b, { stone, wood: old ? K.hue : K.white, wall: shade(K.wall, 0.84), head: old ? (b.model % 3 ? 2 : 1) : 0, headC: K.b.type === "captaincasa" || b.mat === "stone" ? K.white : stone }); s.fineFrom(m + 12);
}
// A stair's place before the front beside the door: from p0 up to p1, its outer and inner planes, the inner of which is where the wall behind it stands.
export function whhFlightAt(K: WhhKit, wide = 1.05, run = 4.4) { const o = Math.min(K.room, wide); return { n0: -o, n1: Math.max(0.03, wide - o), p1: K.near - 0.02, p0: Math.max(K.a + 0.12, K.near - run) }; }
export type WhsP = readonly [x: number, y: number];
export const WHS_DAY = [0x8fbccb, 0x7aafc2, 0xa8cad2, 0x6da3b8];
export const WHS_PANES: SbCrop = [sbVar(FACADE.VICT_SASH, 3), 39, 19, 90, 97];
export interface WhsKit {
  b: Building; s: Batch; M: (k: number) => number; Mi: (k: number, n: number) => number; k: number;
  F: SbFace; L: number; d: number; up: number; E: Entry | null; cell: number;   // (`up`: the storeys over the ground floor)
  big: boolean;    // whether it is a wide building, whose windows are drawn with fewer pieces
  t: number; k0: number; k1: number;   // the door's middle on the front, and the stretch the entrance takes
  far: 0 | 1;      // the end with more room beside the door: 0 the left, 1 the right
  c: number; skin: ShopSkin; white: number; line: number; blue: number; tile: number; shut: number; dark: number; accent: number; roof: number;   // the wall and its picture, the whitewash, the trim, the blue of doors, shutters and domes, the clay of tiled roofs, the shutters, a dark tone, the door's colour and the roof's
}
// Glass drawn by fn, given its colour: most of it is lit after dark, and which is a matter of the window's number.
export function whsGlass(K: WhsKit, fn: (c: number) => void, share = 0.8) { const n = K.cell++, h = (i: number) => hash2(K.b.model, n, i, 0x5d5); shopLit(K.s, h(1) < share ? -5 : -1, () => fn(WHS_DAY[Math.floor(h(2) * 4)])); }
// The picture of a wall on what fn draws in plain colour, laid out by its place in the world, so that it runs on from piece to piece.
export function whsTex(s: Batch, skin: ShopSkin, fn: () => void) {
  const m = s.mark(); fn(); if (skin === "plain") return; const { pos, aux } = s.view(); if (!aux) return;
  const [tile, across, up] = skin === "clap" ? [FACADE.SIDING, 0, 3.2] : skin === "ribs" ? [sbVar(FACADE.INDUSTRIAL, 1), 1.7, 0] : skin === "board" ? [sbVar(FACADE.INDUSTRIAL, 1), 2.6, 0] : skin === "stone" ? [FACADE.VICT_PLAIN, 5.6, 5.6] : [FACADE.VICT_PLAIN, 3.2, 3.2];
  for (let i = m; i < s.mark(); i++) if (aux[i * 3 + 2] === -1) { aux[i * 3] = across ? (pos[i * 3] + pos[i * 3 + 2]) / across : 0.1; aux[i * 3 + 1] = up ? pos[i * 3 + 1] / up : 0.4; aux[i * 3 + 2] = tile; }
}

// ---- windows -------------------------------------------------------------------------------------------
export type WhsShape = "flat" | "seg" | "round" | "point";
const whsLancet = (m: number, h: number, y: number, r: number, f: number): WhsP => { const x = 1 - 2 * f, q = 0.4 + 0.6 * Math.abs(x); return [m + x * h, y + r * Math.sqrt(Math.max(0, 1 - q * q)) / 0.9165]; };   // a point on a pointed arch, f from its right foot to its left
// The outline of an opening w wide from y0 to y1, `grow` m larger all round but at its foot.
export function whsOutline(m: number, w: number, y0: number, y1: number, shape: WhsShape, grow = 0, n = 6): WhsP[] {
  const h = w / 2 + grow, rise = shape === "flat" ? 0 : shape === "seg" ? w * 0.18 : Math.min(w * (shape === "point" ? 0.74 : 0.5), (y1 - y0) * 0.8), ys = y1 - rise, r = rise + grow, foot: WhsP[] = [[m - h, y0], [m + h, y0]]; if (shape === "flat") return [...foot, [m + h, y1 + grow], [m - h, y1 + grow]];
  const g = shape === "seg" ? 4 : n; return [...foot, ...Array.from({ length: g + 1 }, (_, i): WhsP => shape === "seg" ? [m + h - 2 * h * i / g, ys + r * (1 - (2 * i / g - 1) ** 2)] : shape === "point" ? whsLancet(m, h, ys, r, i / g) : [m + Math.cos(Math.PI * i / g) * h, ys + Math.sin(Math.PI * i / g) * r])];
}
// `frame`, `sill`, `hood` and `shut` are the colours of a window's surround, its sill, the lintel over it and its shutters, each left out where it has none. A `glow` window is broad glass with bars [across, up].
export interface WhsWinOpt { shape?: WhsShape; frame?: number; sill?: number; hood?: number; shut?: number; crop?: SbCrop; glow?: boolean; bars?: readonly [number, number]; bar?: number; grow?: number; share?: number }
export function whsWin(K: WhsKit, F: SbFace, m: number, w: number, y0: number, y1: number, o: WhsWinOpt = {}, room = 9) {
  const { s } = K, shape = o.shape ?? "flat", n = w > 3 ? 8 : w < 1.7 || K.big || F.which ? 4 : 6, P = whsOutline(m, w, y0, y1, shape, 0, n); if (w < 0.35 || y1 - y0 < 0.4) return;
  if (o.glow) whsGlass(K, (c) => shopPoly(F, P, SHOP_PANE, c), o.share); else if (shape === "flat") sbPic(F, m - w / 2, m + w / 2, SHOP_PANE, y0, y1, o.crop ?? WHS_PANES, 0xffffff, K.cell++); else { const ys = P[2][1]; sbPic(F, m - w / 2, m + w / 2, SHOP_PANE, y0, ys, WHS_PANES, 0xffffff, K.cell); kitFineIn(s, () => shopPoly(F, P.slice(2), SHOP_PANE, 0xffffff, KIT_LIGHT, K.cell)); K.cell++; }   // (an arched one: panes up to its springing, and its head)
  kitFineIn(s, () => {
    const g = o.grow ?? 0.12, bars = o.bars;
    if (o.frame !== undefined) shopPoly(F, whsOutline(m, w, y0, y1, shape, g, n), SHOP_FRAME, o.frame);
    if (o.sill !== undefined) shopBar(F, m - w / 2 - 0.15, m + w / 2 + 0.15, y0 - 0.16, y0, K.big ? 0.058 : 0.1, o.sill, K.big ? "f" : "ft");
    if (o.hood !== undefined && shape === "flat") shopBar(F, m - w / 2 - 0.16, m + w / 2 + 0.16, y1 + g + 0.01, y1 + g + 0.24, K.big ? 0.058 : 0.11, o.hood, K.big ? "f" : "fu");
    if (o.shut !== undefined) { const e = Math.min(w * 0.46, room - w / 2 - 0.1), top = shape === "flat" ? y1 : y1 - w * 0.2; if (e > 0.16) for (const k of [-1, 1]) sbQ(F, m + k * (w / 2 + g + 0.02 + e / 2) - e / 2, m + k * (w / 2 + g + 0.02 + e / 2) + e / 2, 0.036, y0, top, o.shut); }
    if (bars) { const c = o.bar ?? (o.glow ? K.dark : K.line), e = w > 2.6 ? 0.05 : 0.032, r = w / 2, rise = shape === "round" || shape === "point" ? Math.min(shape === "point" ? w * 0.74 : r, (y1 - y0) * 0.8) : shape === "seg" ? w * 0.18 : 0, ys = y1 - rise, [a, u] = bars;
      for (let i = 1; i < a; i++) { const x = -r + w * i / a, top = ys + (shape === "round" || shape === "point" ? Math.sqrt(Math.max(0, 1 - (x / r) ** 2)) * (shape === "point" ? 0.86 : 1) : 1 - (x / r) ** 2) * rise * 0.94; sbQ(F, m + x - e, m + x + e, SHOP_BARS, y0, top, c); }
      for (let i = 1; i <= u; i++) { const y = y0 + (ys - y0) * i / (rise ? u : u + 1); sbQ(F, m - r, m + r, SHOP_BARS + 0.014, y - e, y + e, c); } }
  });
}

// ---- roofs ---------------------------------------------------------------------------------------------
// A box over a..z of the front, `set` m behind it and `back` m deep at most, from y0 to y1, its fronts skinned.
export function whsBox(K: WhsKit, a: number, z: number, y0: number, y1: number, o: { c?: number; skin?: ShopSkin; set?: number; back?: number; bare?: boolean } = {}): ShopBox {
  const { b, s } = K, R = sbLot(b), set = o.set ?? 0, c = o.c ?? K.c, skin = o.skin ?? K.skin, ends = [a < 0.02, z > K.L - 0.02], P: SbRect = { a0: R.a0 + a, a1: R.a0 + z, n0: R.n0 + set, n1: Math.min(R.n1, R.n0 + (o.back ?? 99)) }, B: Building = { ...b, flank: [ends[0] ? b.flank[0] : "party", ends[1] ? b.flank[1] : "party"] }, Q = P.n1 - P.n0, fr = sbFronts(B), tall = y1 - y0;
  sbBody(B, s, P, y0, y1, c, fr, 0.06, tall > 2.4 && Q > 5 && !o.bare ? (skin === "clap" || skin === "board" || skin === "ribs" ? FACADE.SIDING : skin === "brick" ? FACADE.VICT_SASH : sbVar(FACADE.VICT_SASH, 2)) : -1, Math.max(1, Math.round(tall / 3.2)));
  const F = shopSub(K.F, a, z, set), S = fr.slice(1).map((k) => sbFace(B, s, P, k)); whsTex(s, skin, () => { for (const G of [F, ...S]) sbQ(G, 0, G.L, 0, y0, y1, c); });
  kitFineIn(s, () => { for (const [k, t] of [[1, 0], [2, z - a]] as const) if (!fr.includes(k)) sbWall(F, t, -0.06, t, 0, k === 1 ? -1 : 1, 0, y0, y1, c); }); if (!sbToBack(b, P)) kitFineIn(s, () => { for (const G of S) sbWall(G, G.L, -0.06, G.L, 0, 1, 0, y0, y1, c); });
  if (tall > 0.15) seamRing(F, 0, z - a, -Q, 0, y1);
  return { F, S, Q, w: z - a, a, z, y0, y: y1, c, skin };
}

// ---- this town's pieces ------------------------------------------------------------------------------------
// The outline of an arch or a shell from a to z, r tall over y.
export const whsArc = (a: number, z: number, y: number, r: number, n = 8, pw = 1): WhsP[] => Array.from({ length: n + 1 }, (_, i): WhsP => { const g = Math.PI * i / n; return [(a + z) / 2 - Math.cos(g) * (z - a) / 2, y + Math.pow(Math.max(0, Math.sin(g)), pw) * r]; });

// ---- this town's pieces: domes, arcades, stairs, reed shades -------------------------------------------------
// Whitewash for the second and third of several cubes, each a little off the first.
export const whsTint = (c: number, i: number) => [c, lerpColor(c, 0xf2dfc0, 0.42), lerpColor(c, 0xd6e4ec, 0.5)][i % 3];
export const WHL_KINDS = 8;
const WHL_SHAPES = 6;
export type WhlLine = readonly (readonly [at: number, y: number])[];
export interface WhlKit {
  s: Batch; F: SbFace; w: number; d: number; P: number;
  a: number; b: number; m: number; n1: number;   // where the end walls stand, the middle, and where the back wall stands
  L: number; E: number;                          // the tops of the first storey and of the last
  M: (k: number) => number; v: number; seed: number; cell: number;
  dn: number; up: number; walk: boolean;         // the middles of the front's door and the back's, and whether the front has one
  out: number;                                   // how far a terrace may stand out over the slope
  piers?: number[];                              // the middles of the piers between a foundation's arches, where a terrace's corbels stand
  wall: number; blue: number; hue: number; roof: number; stone: number; bloom: number;   // (hue: a captain's colour. roof: a flat roof's)
}
export const WHL_H = 2.9;   // m a storey
export const WHL_WHITE = 0xfffaec, WHL_CREAM = 0xe6dcc6, WHL_DARK = 0x3a4048;
const WHL_BLUES = [0x1f5fae, 0x2f86c8, 0x1c8a8a], WHL_BLOOMS = [0xd6317e, 0xe85a9a, 0xd6317e, 0xb04ac8], WHL_STONES = [0xb09a78, 0xa08a6c, 0xbfa682], WHL_HUES = [0xdd9384, 0xe2b25c, 0x7fb0cc, 0xd98a68];
// Two texels of glass in the atlas, as the tile's u and v and the tile, whose lamps after dark are all warm (facade.ts): a pale pane and a deep one.
export const WHL_PANES = [[0.47, 0.61, FACADE.VICT_SHOPWIN], [0.33, 0.65, FACADE.VICT_GOTHIC]] as const;
export function whlStart(s: Batch, R: Recipe, b: Rect, rnd: Rand): WhlKit {
  const seed = Math.floor((R.design as number) / WHL_KINDS), M = (k: number) => hash2(seed, k, 0x6d, 0xb10c), of = (l: readonly number[], k: number) => l[Math.floor(M(k) * l.length)];
  const w = b.x1 - b.x0, d = b.z1 - b.z0, P = R.plinth as number, fl = Math.max(2, Math.min(3, R.floors as number)), bays = Math.max(1, Math.round(w / BAY)), wall = R.wall as number, gable = (R.gable as number | undefined) ?? 0;
  const back = w * (Math.floor(bays / 2) + 0.5) / bays, walk = P >= 2.7, flip = (!walk || bays % 2 === 1) && M(1) < 0.5;   // (Mirrored only where the front's door stays in the nearer half.)
  const F: SbFace = { s, side: 0, which: 0, a: (flip ? b.x1 : b.x0) - 9, n: b.z0 - 18, da: flip ? -1 : 1, dn: 0, oa: 0, on: -1, L: w, low: 9, high: 9, c0: false, c1: false }, r = wall >> 16 & 255, u = wall & 255;
  for (const [x, z] of [[b.x0, b.z1], [b.x1, b.z1], [b.x1, b.z0], [b.x0, b.z0]]) PLACED.foot.push(...toTile(x, z)); WALLS.at = { ...b, top: P + fl * WHL_H };   // (what stands near asks where the walls are, as facadeBox would tell it)
  return {
    s, F, w, d, P, a: 0.3, b: w - 0.3, m: w / 2, n1: d - 0.12, L: P + WHL_H, E: P + fl * WHL_H, M, v: seed % WHL_SHAPES, seed, cell: Math.floor(rnd() * 40),
    dn: walk ? (flip ? back : w - back) : w * 0.34, up: flip ? w - back : back, walk, out: P >= 1.8 ? 0.8 : 0, wall,
    blue: (gable & 255) > (gable >> 16 & 255) + 50 ? gable : of(WHL_BLUES, 2),   // (a roof's tile colour is no colour for a door)
    hue: r - u > 40 ? lerpColor(wall, r - (wall >> 8 & 255) > 26 ? WHL_HUES[0] : WHL_HUES[1], 0.75) : u > r + 12 ? WHL_HUES[2] : of(WHL_HUES, 3), roof: of([WHL_CREAM, 0xdccdb0, 0xe9dfca], 4), stone: of(WHL_STONES, 5), bloom: of(WHL_BLOOMS, 6),
  };
}

// ---- pieces ------------------------------------------------------------------------------------------
// A whitewashed cube with a flat roof: a pale rim round a floor of clay plaster.
export function whlCube(K: WhlKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c = K.wall, parts = "fblr") {
  hillBox(K, p0, p1, n0, n1, y0, y1, c, parts + "t", lerpColor(c, WHL_WHITE, 0.6)); kitFine(K, () => sbFlat(K.F, p0 + 0.3, p1 - 0.3, -n1 + 0.3, -n0 - 0.3, y1 + 0.02, K.roof));
}
// The line of an arch from (a, y) to (b, y) in N stretches.
export const whlBow = (a: number, b: number, y: number, rise = (b - a) / 2, N = 4): [number, number][] => Array.from({ length: N + 1 }, (_, i) => [(a + b) / 2 - Math.cos(i / N * Math.PI) * (b - a) / 2, y + Math.sin(i / N * Math.PI) * rise]);
// An upright shape on a side under such a line, `o` proud of it: a flat colour, or glass.
export function whlPanel(K: WhlKit, F: SbFace, t0: number, t1: number, y0: number, line: WhlLine, o: number, c: number | null) {
  const y = line[0][1], fan = (f: (a: SbP3, b: SbP3, d: SbP3) => void) => { for (let i = 1; i + 1 < line.length; i++) f([line[0][0], o, y], [line[i][0], o, line[i][1]], [line[i + 1][0], o, line[i + 1][1]]); };
  if (c !== null) { if (y - y0 > 0.02) sbQ(F, t0, t1, o, y0, y, c); fan((a, b, e) => sbTri(F, a, b, e, [0, 1, 0], c)); return; }
  const [gu, gv, gt] = WHL_PANES[1], u = K.cell++ + gu, O = sbPt(F, 0, 0), H = sbPt(F, 0, 1); if (y - y0 > 0.02) sbQ(F, t0, t1, o, y0, y, 0xffffff, gt, u, 0, gv, 0);
  K.s.aux.set(u, gv, gt); fan((a, b, e) => { const [A, B, E] = [a, b, e].map((q) => sbPt(F, q[0], q[1])); K.s.tri(A[0], a[2], A[1], B[0], b[2], B[1], E[0], e[2], E[1], 0xffffff, [H[0] - O[0], 0, H[1] - O[1]], true); }); K.s.aux.set(0, 0, -1);
}
// A window about t on a side, `h` m to either side: "shut" has blue shutters, "arch" a round head, and "slot" is bare. 2 triangles from afar.
type WhlHead = "shut" | "arch" | "slot";
export function whlWin(K: WhlKit, side: number, pos: number, t: number, h: number, y0: number, y1: number, head: WhlHead = "shut", wall = K.wall) {
  const F = hillSide(K, side, pos), rim = shade(wall, 0.74); if (h < 0.15 || y1 - y0 < 0.3) return;
  if (head === "arch") { const r = Math.min(h, (y1 - y0) * 0.6), y = y1 - r; kitFine(K, () => whlPanel(K, F, t - h - 0.13, t + h + 0.13, y0 - 0.08, whlBow(t - h - 0.13, t + h + 0.13, y, r + 0.13), 0.02, rim)); whlPanel(K, F, t - h, t + h, y0, whlBow(t - h, t + h, y, r, 3), 0.04, null); }
  else { const [gu, gv, gt] = WHL_PANES[1]; sbQ(F, t - h, t + h, 0.04, y0, y1, 0xffffff, gt, K.cell++ + gu, 0, gv, 0); kitFine(K, () => { sbQ(F, t - h - 0.09, t + h + 0.09, 0.02, y0 - 0.09, y1 + 0.09, rim); if (head === "shut") for (const k of [-1, 1]) sbQ(F, t + k * h * 1.5 + k * 0.05 - h * 0.5, t + k * h * 1.5 + k * 0.05 + h * 0.5, 0.06, y0 - 0.04, y1 + 0.04, K.blue); }); }
  if (h > 0.4) kitFine(K, () => sbQ(F, t - 0.035, t + 0.035, 0.055, y0, y1 - 0.06, side === 0 ? K.blue : WHL_WHITE));
}
// `count` of them evenly over p0..p1 of a front.
export function whlWins(K: WhlKit, p0: number, p1: number, n: number, count: number, y0: number, y1: number, head: WhlHead = "shut", h = 0.42, wall = K.wall) { const q = (p1 - p0) / count; for (let i = 0; i < count; i++) whlWin(K, 0, n, p0 + q * (i + 0.5), Math.min(h, q * (head === "shut" ? 0.2 : 0.36)), y0, y1, head, wall); }
// The pathway's door, and one from a room to its terrace, which is blue, may have a round head and is seen from afar.
function whlDoor(K: WhlKit, side: number, pos: number, t: number, y: number) { const F = hillSide(K, side, pos); kitFine(K, () => { sbQ(F, t - 0.72, t + 0.72, 0.03, y, y + 2.36, WHL_WHITE); sbQ(F, t - 0.52, t + 0.52, 0.05, y, y + 2.14, K.blue); for (const [p, q] of [[0.2, 0.95], [1.15, 1.94]]) sbQ(F, t - 0.34, t + 0.34, 0.065, y + p, y + q, shade(K.blue, 0.72)); }); }
export function whlGarden(K: WhlKit, n: number, t: number, y = K.P, round = false, side = 0) {
  const F = hillSide(K, side, n), [gu, gv, gt] = WHL_PANES[0]; if (round) whlPanel(K, F, t - 0.5, t + 0.5, y + 0.03, whlBow(t - 0.5, t + 0.5, y + 1.75, 0.5), 0.04, K.blue); else sbQ(F, t - 0.5, t + 0.5, 0.04, y + 0.03, y + 2.1, K.blue);
  kitFine(K, () => sbQ(F, t - 0.3, t + 0.3, 0.06, y + 0.9, y + 1.8, 0xffffff, gt, K.cell++ + gu, 0, gv, 0));
}
// What every house has at its back and its ends: the door, a window on either side of it, and a window in each end wall (`e0`, `e1`: how far in it stands, below 0: none) between n0 and the back.
export function whlRest(K: WhlKit, e0: number, e1: number, n0: number, c = K.wall, back0 = 0.3, back1 = back0) {
  const { P, up, n1, w } = K, y = P + 0.95, q = n0 + (n1 - n0) * (0.35 + 0.2 * K.M(20)); whlDoor(K, 3, K.d - n1, up, P);
  if (e0 >= 0) whlWin(K, 1, e0, q, 0.4, y, y + 1.15, "slot", c); if (e1 >= 0) whlWin(K, 2, e1, n1 + n0 - q, 0.4, y, y + 1.15, "slot", c);
  kitFine(K, () => { for (const t of [up - 2.3, up + 2.3]) if (t - 0.7 > back0 && t + 0.7 < w - back1) whlWin(K, 3, K.d - n1, t, 0.36, y, y + 1.1, "slot", c); });
}
// A window in the back or in an end of an upper room, drawn only near by.
export const whlEye = (K: WhlKit, side: number, pos: number, t: number, y: number, h = 0.36, tall = 1.1, c = K.wall) => kitFine(K, () => whlWin(K, side, pos, t, h, y, y + tall, "slot", c));

// ---- vaults, domes, mills and roofs ----------------------------------------------------------------------
// A round or square thing about (p, n), its half-width r at each height y of `prof`, with N sides, one of them square to the front. Each stretch has its own colour. `half` leaves out the sides that look into the hill.
export function whlTurn(K: WhlKit, p: number, n: number, prof: WhlLine, N: number, c: number | readonly number[], half = false) {
  const at = (i: number, r: number, y: number): SbP3 => { const a = Math.PI / 2 + (i - 0.5) / N * Math.PI * 2, q = r / Math.cos(Math.PI / N); return [p + Math.cos(a) * q, -n + Math.sin(a) * q, y]; };
  for (let i = 0; i < N; i++) { const a = Math.PI / 2 + i / N * Math.PI * 2, h: SbP3 = [Math.cos(a), Math.sin(a), 0]; if (half && h[1] < -0.35) continue; for (let j = 0; j + 1 < prof.length; j++) { const [r, y] = prof[j], [q, z] = prof[j + 1], C = typeof c === "number" ? c : c[j % c.length], H: SbP3 = [h[0] * (z - y), h[1] * (z - y), r - q]; if (q < 0.01) sbTri(K.F, at(i, r, y), at(i + 1, r, y), [p, -n, z], H, C); else if (r < 0.01) sbTri(K.F, [p, -n, y], at(i, q, z), at(i + 1, q, z), H, C); else sbSlope(K.F, at(i, r, y), at(i + 1, r, y), at(i + 1, q, z), at(i, q, z), H, C); } }
}
// A window on its side `i` (0 looks to the front, 1 and -1 to either side of it) over the middle `k` of that side, where it is r wide.
export function whlTurnWin(K: WhlKit, p: number, n: number, r: number, N: number, i: number, y0: number, y1: number, k = 0.5, c: number | null = null) {
  const a = Math.PI / 2 + i / N * Math.PI * 2, u = Math.cos(a), v = Math.sin(a), t = k * r * Math.tan(Math.PI / N), R = r + 0.04, [gu, gv, gt] = WHL_PANES[1];
  const wall = (R: number, t: number, y0: number, y1: number, c: number, glass = false) => sbWall(K.F, p + u * R - v * t, -n + v * R + u * t, p + u * R + v * t, -n + v * R - u * t, u, v, y0, y1, c, ...(glass ? [gt, K.cell++ + gu, 0, gv, 0] as const : []));
  if (c !== null) wall(R, t, y0, y1, c); else { wall(R, t, y0, y1, 0xffffff, true); kitFine(K, () => wall(R - 0.02, t + 0.1, y0 - 0.1, y1 + 0.1, K.blue)); }
}

// ---- arches, stairs, terraces and foundations --------------------------------------------------------------
// A terrace over p0..p1 from the wall at n1 out over the slope, on corbels, with a parapet: "wall" is white with a row of openings, "iron" a blue railing, "balls" low piers with a bar between, "glass" a sheet of sea glass.
type WhlRail = "wall" | "iron" | "piers" | "glass" | "none";
function whlDeck(K: WhlKit, p0: number, p1: number, n1: number, rail: WhlRail, c = K.wall, y = K.P, out = K.out) {
  const F = K.F, f = 0.04 - out, th = 0.24, g = f + 0.2, v = y + 0.02, z = y + 0.88; hillSlim(K, p0, p1, f, n1, y - th, v, WHL_WHITE, "ft", "lru", K.roof);
  if (out > 0.3) kitFine(K, () => { const m = Math.max(3, Math.round((p1 - p0) / 3)), o = 0.1 - f - 0.2; for (const p of K.piers ?? Array.from({ length: m }, (_, i) => p0 + 0.15 + (p1 - p0 - 0.6) * i / (m - 1))) { if (K.walk && Math.abs(p + 0.15 - K.dn) < 1.1) continue; sbSlope(F, [p, -0.17, y - 1], [p + 0.3, -0.17, y - 1], [p + 0.3, o, y - th], [p, o, y - th], [0, 1, -1], shade(WHL_WHITE, 0.92)); for (const [q, k] of [[p, -1], [p + 0.3, 1]] as const) sbTri(F, [q, -0.17, y - 1], [q, -0.17, y - th], [q, o, y - th], [k, 0, 0], shade(WHL_WHITE, 0.86)); } });
  if (rail === "none") return;
  if (rail === "wall") {
    hillBox(K, p0, p1, f, g, v, z, c, "f"); kitFine(K, () => { hillBox(K, p0, p1, f, g, v, z, c, "bt", WHL_WHITE); for (const [p, e] of [[p0, "l"], [p1 - 0.2, "r"]] as const) hillBox(K, p, p + 0.2, g, n1, v, z, c, "lrt", WHL_WHITE); sbWall(F, p0, -f, p0, -g, -1, 0, v, z, c); sbWall(F, p1, -f, p1, -g, 1, 0, v, z, c);
      const m = Math.round((p1 - p0) / 1.25), q = (p1 - p0) / m, tri = K.M(13) < 0.5; for (let i = 0; i < m; i++) { const t = p0 + q * (i + 0.5); if (tri) sbTri(F, [t - 0.24, 0.02 - f, y + 0.28], [t + 0.24, 0.02 - f, y + 0.28], [t, 0.02 - f, y + 0.66], [0, 1, 0], shade(c, 0.5)); else sbQ(F, t - 0.16, t + 0.16, 0.02 - f, y + 0.3, y + 0.64, shade(c, 0.5)); } });
  } else if (rail === "glass") { hillBox(K, p0 + 0.05, p1 - 0.05, f + 0.05, f + 0.07, v, z - 0.05, 0x9fd0d4, "f"); kitFine(K, () => { hillBox(K, p0 + 0.05, p1 - 0.05, f + 0.05, f + 0.07, v, z - 0.05, 0x9fd0d4, "b"); hillBox(K, p0, p1, f + 0.02, f + 0.1, z - 0.05, z + 0.02, WHL_WHITE, "fbt"); for (const [p, e] of [[p0, "l"], [p1 - 0.08, "r"]] as const) hillBox(K, p, p + 0.08, f + 0.1, n1, z - 0.05, z + 0.02, WHL_WHITE, e + "t"); }); }
  else if (rail === "piers") { const m = Math.max(3, Math.round((p1 - p0) / 2)), q = (p1 - p0 - 0.34) / m; for (let i = 0; i <= m; i++) hillSlim(K, p0 + q * i, p0 + q * i + 0.34, f, f + 0.3, v, z, c, "f", "blrt", WHL_WHITE); kitFine(K, () => { for (const h of [0.42, 0.7]) hillBox(K, p0 + 0.1, p1 - 0.1, f + 0.12, f + 0.18, y + h, y + h + 0.07, K.blue, "fbt"); for (const [p, e] of [[p0 + 0.1, "l"], [p1 - 0.17, "r"]] as const) hillBox(K, p, p + 0.07, f + 0.3, n1, y + 0.7, y + 0.77, K.blue, e + "t"); }); }
  else { const n = Math.max(4, Math.round((p1 - p0) / 0.8)), q = (p1 - p0 - 0.07) / n; hillBox(K, p0, p1, f, f + 0.08, z - 0.09, z, K.blue, "f"); kitFine(K, () => { hillBox(K, p0, p1, f, f + 0.08, z - 0.09, z, K.blue, "bt"); for (let i = 0; i <= n; i++) sbQ(F, p0 + q * i, p0 + q * i + 0.07, -f - 0.03, y + 0.02, z - 0.09, K.blue); for (const [p, e] of [[p0, "l"], [p1 - 0.08, "r"]] as const) hillBox(K, p, p + 0.08, f + 0.08, n1, z - 0.09, z, K.blue, e + "t"); }); }
}
// The foundation from the ground to the floor: "arches" has a row of deep arches with cellar lights in some, "stone" courses of rubble, "piers" leaning buttresses, and "foot" a painted foot and a band of dovecote holes.
type WhlFoot = "arches" | "stone" | "piers" | "foot";
function whlBase(K: WhlKit, kind = (["arches", "stone", "piers", "foot"] as const)[Math.floor(K.M(7) * 4)], c = kind === "stone" ? K.stone : lerpColor(K.wall, 0xe2d3b4, kind === "foot" ? 0.1 : 0.45)) {
  const { P, w, d, dn, F } = K, y = P - 0.02, a = 0.08, b = w - 0.08, f = kind === "piers" ? 0.5 : 0.16, runs = K.walk ? [[a, dn - 0.95], [dn + 0.95, b]] : [[a, b]], lo = Math.min(0.45, P * 0.3); hillBox(K, a, b, f, d - 0.08, 0, y, c, "flrbt", K.roof);
  for (const [t0, t1] of runs) {
    const l = t1 - t0, S = hillSide(K, 0, f); if (l < 1) continue;
    if (kind === "arches") { const m = Math.max(1, Math.round(l / 2.8)), q = l / m, h = Math.min(q * 0.34, 1), r = Math.min(h, (y - 0.3 - lo) * 0.62), ys = y - 0.42 - r; K.piers ??= []; if (q > 1.8) for (let i = 0; i <= m; i++) K.piers.push(Math.max(a + 0.02, Math.min(b - 0.32, t0 + q * i - 0.15))); for (let i = 0; i < m; i++) { const p = t0 + q * (i + 0.5), light = hash2(i, K.seed, t0 > 1 ? 7 : 6, 41) < 0.35; kitFine(K, () => { whlPanel(K, S, p - h - 0.16, p + h + 0.16, lo - 0.1, whlBow(p - h - 0.16, p + h + 0.16, ys, r + 0.16), 0.02, WHL_WHITE); whlPanel(K, S, p - h, p + h, lo, whlBow(p - h, p + h, ys, r), 0.035, light ? null : i % 2 ? K.blue : WHL_DARK); }); } }
    else if (kind === "piers") { const m = Math.max(2, Math.round(l / 2.6) + 1), u = 0.6, z = y - 0.28; for (let i = 0; i < m; i++) { const p = t0 + (l - u) * i / (m - 1); kitFine(K, () => { sbSlope(F, [p, -0.03, 0], [p + u, -0.03, 0], [p + u, -0.42, z], [p, -0.42, z], [0, 1, 0.1], WHL_WHITE); for (const [q, k] of [[p, -1], [p + u, 1]] as const) sbSlope(F, [q, -0.03, 0], [q, -0.5, 0], [q, -0.5, z], [q, -0.42, z], [k, 0, 0], shade(WHL_WHITE, 0.84)); sbFlat(F, p, p + u, -0.5, -0.42, z, WHL_WHITE); }); } }
    else if (kind === "foot") kitFine(K, () => { sbQ(S, t0, t1, 0.02, 0, lo + 0.25, K.blue); if (y > 1.9) { const m = Math.max(2, Math.round(l / 0.9)), q = l / m; for (let i = 0; i < m; i++) sbTri(S, [t0 + q * (i + 0.24), 0.02, y - 0.95], [t0 + q * (i + 0.76), 0.02, y - 0.95], [t0 + q * (i + 0.5), 0.02, y - 0.5], [0, 1, 0], shade(c, 0.5)); } });
    else whlRubble(K, S, t0, t1, 0.15, y - 0.3, c);
  }
  if (K.walk) whlDoor(K, 0, f, dn, 0);
}
// Stones of two shades scattered in the courses of a wall.
export function whlRubble(K: WhlKit, S: SbFace, t0: number, t1: number, y0: number, y1: number, c: number) { kitFine(K, () => { const m = Math.max(1, Math.round((y1 - y0) / 0.62)), h = (y1 - y0) / m; for (let j = 0; j < m; j++) { const n = Math.max(1, Math.round((t1 - t0) / 2.4)), q = (t1 - t0) / n; for (let i = 0; i < n; i++) { const u = hash2(i, j, K.seed, 31), t = t0 + q * (i + 0.05 + 0.45 * u); sbQ(S, t, t + 0.45 + 0.4 * u, 0.018, y0 + h * (j + 0.12), y0 + h * (j + 0.8), shade(c, u < 0.5 ? 0.8 : 1.16)); } } }); }
// The foundation and a terrace over the whole front.
export const whlHull = (K: WhlKit, D: number, rail: WhlRail, foot?: WhlFoot, c?: number) => { whlBase(K, foot); whlDeck(K, 0.1, K.w - 0.1, D, rail, c); };
