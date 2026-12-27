// What the forge style's buildings are drawn with, that they call too often to be drawn from a table (docs/building-tables.md).
// Their designs are in src_world/designs/forge/.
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
import { SB_G, SB_LOW, SB_SASH, SB_STEEL, sbBar, sbBody, sbCutWall, sbEntry, sbFace, sbFlat, sbFronts, sbGround, sbLot, sbModel, sbOldShop, sbPic, sbPt, sbQ, sbRound, sbSlope, sbTri, sbVar, sbWall } from "../streetblocks.ts";
import { drawEntry, ENTRY, entryCut, entryOf } from "../streetdoors.ts";
import { HOUSE_GLASS, houseArc, houseEnd, houseEven, houseFlat, houseGable, houseGlow, houseHi, houseHole, houseInsetPast, houseLess, houseLo, houseOut, houseQuadTag, houseTop, houseTriTag } from "./house.ts";
import { KIT_LAMP, KIT_LIGHT, kitFine, kitFineIn, kitGrey, kitLight } from "./kit.ts";
import { SHOP_BARS, SHOP_DAY, SHOP_FRAME, SHOP_PANE, shopLit, shopOut, shopSub } from "./shop.ts";

export const FGH_SKY = 0x9ab4bf;
const FGH_BLOCK = 0xb9ccc6;
export const FGH_STEEL = 0x363c40;   // glass in a roof, in a great window, and in blocks, and steel frames
export type FghPt = readonly [p: number, n: number, y: number];
export type FghLine = readonly (readonly [x: number, y: number])[];
export type FghQuadR = readonly [p0: number, p1: number, n0: number, n1: number];
export interface FghHole { a: number; z: number; u: number; v: number; k: string }
// A wall patterns are laid on: its face and plane, its stretch, and its openings. `top` is its height at t, where that varies.
export interface FghWall { F: SbFace; o: number; a: number; z: number; u: number; v: number; H: FghHole[]; top?: (t: number) => number; side?: boolean }
export interface FghKit {
  b: Building; s: Batch; M: (k: number) => number; Mi: (k: number, n: number) => number;
  R: SbRect; F: SbFace; w: number; d: number; rear: number; cell: number;   // (F: the front's face, along p. rear: how far in a roof may reach at the back)
  a: number; z: number; W: number;                             // where the house's body begins and ends along p, and its width
  E: Entry | null; pd: number; q0: number; q1: number;         // the entrance, the door's middle, and the stretch of the front it takes
  near: number;                                                // as far along the front as something may stand out before the wall beside the door
  ky: number; h1: number; fh: number; top: number;             // the height nothing hangs under at the door, the ground floor's ceiling, an upper storey's height, and the walls' top
  ends: readonly [Flank, Flank]; left: boolean; room: number;
  lean: boolean; planes: { k: string; at: number; a: number; z: number; u: number; v: number }[]; big: boolean; many: boolean; era: 0 | 1 | 2;   // (era: small panes and lintels, the twenties' leaded lights, or plain glass)
  wall: number; two: number; trim: number; hue: number; roof: number; bar: number; stone: number; pale: number; deep: number;   // the brick, a second brick, the trim, glazed tile, the roof, window frames, sills and steps, and the wall lighter and darker
}
const FGH_IRON = 0x2c2f33;   // (a plain piece of a sash, which is lit in warm light alone)
export function fghStart(b0: Building, s: Batch, rnd: Rand, big = false): FghKit {
  const r0 = b0.wall >> 16 & 255, red = r0 > (b0.wall & 255) * 1.45 && kitLight(b0.wall) < 0.6, b = red ? { ...b0, wall: lerpColor(b0.wall, 0xe8dac2, 0.45) } : b0;   // (red brick is limewashed here)
  const { M, Mi } = sbModel(b), R = sbLot(b), F0 = sbFace(b, s, R, 0), w = F0.L, E = entryOf(b), door = b.door - b.a0, left = door > w / 2 - 0.01, k = E ? [E.keep[0] - b.a0, E.keep[1] - b.a0] : [door - 0.85, door + 0.85];
  const F = left ? F0 : { ...F0, a: R.a1, da: -1, c0: F0.c1, c1: F0.c0 }, [q0, q1] = left ? k : [w - k[1], w - k[0]], ky = E ? E.top + 0.58 : SB_G + 3.03;
  const ends: readonly [Flank, Flank] = left ? [b.flank[0], b.flank[1]] : [b.flank[1], b.flank[0]], set = (e: 0 | 1) => Math.max(0, Math.min(ends[e] === "party" ? 0 : 0.26, (e ? w - q1 : q0) - 0.1)), a = set(0), z = w - set(1), dark = kitLight(b.wall) < 0.5;
  // (Street trees and what the city hangs on a wall ask where the walls are, as facadeBox would tell them.)
  const r = frontRect(b.side, R.a0, R.a1, R.n0, R.n1); for (const [x, y] of [[r.x0, r.z1], [r.x1, r.z1], [r.x1, r.z0], [r.x0, r.z0]]) PLACED.foot.push(...toTile(x, y)); WALLS.at = { x0: r.x0, z0: r.z0, x1: r.x1, z1: r.z1, top: ky + 0.2 };
  const h1 = ky + 0.14, fh = 2.95, trim = Math.abs(kitLight(b.trim) - kitLight(b.wall)) < 0.13 ? lerpColor(b.trim, dark ? 0xf4ead2 : 0x4a2a28, 0.6) : b.trim, hue = Math.abs(kitLight(b.accent) - kitLight(b.wall)) < 0.07 ? lerpColor(b.accent, dark ? 0xf4ead2 : 0x23303a, 0.45) : b.accent;
  return { b, s, M, Mi, R, F, w, d: b.d, rear: b.d + Math.min(0.28, Math.max(0.02, 13.95 - b.n0 - b.d)), cell: Math.floor(rnd() * 40), a, z, W: z - a, E, pd: left ? door : w - door, q0, q1, near: q0 - 0.16, ky, h1, fh, top: h1 + (b.floors - 1) * fh, ends, left, room: Math.max(0, b.n0 - 0.26), lean: false, planes: [], big, many: big || b.floors * w > 22,
    era: b.year < 1920 ? 0 : b.year < 1945 ? 1 : 2, wall: b.wall, two: dark ? lerpColor(b.wall, 0xe8dcc0, 0.55) : lerpColor(b.wall, 0x56616a, 0.62), trim, hue, roof: b.roof, bar: dark ? 0xeee6d4 : kitLight(b.trim) < 0.4 ? b.trim : FGH_STEEL, stone: lerpColor(0xc8bca0, b.wall, 0.15), pale: lerpColor(b.wall, 0xf4e8cc, 0.35), deep: shade(b.wall, 0.74) };
}

// ---- faces -------------------------------------------------------------------------------------------
// A box. `parts`: "f" front, "b" back, "l" and "r" its ends at p0 and p1, "t" top, "u" underside.
export function fghBox(K: FghKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c: number, parts = "fblrt", top = shade(c, 1.06)) {
  const F = K.F; n0 = houseOut(K, y0, n0); p0 = houseLo(K, p0, y0, n0); p1 = houseHi(K, p1, y0, n0); n1 = Math.min(n1, K.rear); if (p1 - p0 < 0.01 || n1 - n0 < 0.01 || y1 - y0 < 0.005) return; houseTop(K, y1);
  const e = (k: string, at: number, a: number, z: number, u: number, v: number) => (parts.includes(k) ? at + houseInsetPast(K, k, at, a, z, u, v) : at), [P0, P1, N0, N1, Y0, Y1] = [p0, p1, n0, n1, y0, y1]; p0 = e("l", P0, N0, N1, Y0, Y1); p1 = e("r", P1, N0, N1, Y0, Y1); n0 = e("f", N0, P0, P1, Y0, Y1); n1 = e("b", N1, P0, P1, Y0, Y1); y0 = e("u", Y0, P0, P1, N0, N1); y1 = e("t", Y1, P0, P1, N0, N1);
  for (const q of parts) {
    if (q === "f") sbQ(F, p0, p1, -n0, y0, y1, c); else if (q === "b") sbWall(F, p0, -n1, p1, -n1, 0, -1, y0, y1, shade(c, 0.94));
    else if (q === "l") sbWall(F, p0, -n0, p0, -n1, -1, 0, y0, y1, shade(c, 0.95)); else if (q === "r") sbWall(F, p1, -n0, p1, -n1, 1, 0, y0, y1, shade(c, 0.95));
    else sbFlat(F, p0, p1, -n1, -n0, q === "t" ? y1 : y0, q === "t" ? top : shade(c, 0.7), q === "t" ? 1 : -1);
  }
}

// ---- brick patterns, laid on a wall -------------------------------------------------------------------
// A course of another brick or of tile. `far` keeps it from afar. It stops either side of the door.
export function fghBand(K: FghKit, W: FghWall, y0: number, y1: number, c: number, far = false, a = W.a, z = W.z, e = 0.016) {
  y0 = Math.max(y0, W.u); y1 = Math.min(y1, W.v); if (y1 - y0 < 0.05) return; if (!W.side && W.F.a === K.F.a && W.F.n === K.F.n) { a = Math.max(a, houseLo(K, 0, 0, -1)); z = Math.min(z, houseHi(K, K.w, 0, -1)); } if (W.top) { const lo = (t: number) => W.top!(t) > y1 + 0.02; while (a < z && !lo(a)) a += 0.1; while (z > a && !lo(z)) z -= 0.1; if (z - a < 0.3) return; }
  const m = K.s.mark(); for (const [p, q] of houseLess(a, z, W.H.filter((h) => h.k === "door"), y0, y1)) sbQ(W.F, p, q, W.o + e, y0, y1, c); if (!far) K.s.fineFrom(m);
}

// ---- glass that catches the light ----------------------------------------------------------------------
// Panes on a face, from a to z and u to v, `n` across, with a rail over 1.7 m of height.
export function fghGlaze(K: FghKit, F: SbFace, o: number, a: number, z: number, u: number, v: number, n: number, c = HOUSE_GLASS, far = true) {
  if (z - a < 0.15 || v - u < 0.15) return; const m = K.s.mark(); sbQ(F, a, z, o + 0.03, u, v, c, houseGlow(K)); if (!far) K.s.fineFrom(m);
  kitFine(K, () => { for (let i = 1; i < n; i++) { const t = a + (z - a) * i / n; sbQ(F, t - 0.035, t + 0.035, o + 0.044, u, v, K.bar); } if (v - u > 1.7) sbQ(F, a, z, o + 0.056, u + (v - u) * 0.62, u + (v - u) * 0.62 + 0.07, K.bar); });
}
// A great window: a workshop's grid of panes, square or round-headed, or a wall of glass block.
function fghGreat(K: FghKit, F: SbFace, o: number, h: FghHole, plain: boolean) {
  const { a, z, u, v, k } = h, W = z - a, H = v - u, m = (a + z) / 2, r = W / 2, block = k === "B", arch = k === "A", c = block ? FGH_BLOCK : HOUSE_GLASS, bar = block ? 0xe4ece6 : K.bar, seg = K.big ? 4 : 6; if (W < 0.25 || H < 0.2) return; const tag = houseGlow(K);
  sbQ(F, a, z, o + 0.044, u, v, c, tag); if (arch) houseFlat(K, F, o + 0.044, houseArc(m, r, v, r, seg), c, false, tag);
  kitFine(K, () => {
    sbQ(F, a - 0.1, z + 0.1, o + 0.028, u - 0.06, v + (arch ? 0 : 0.1), block ? K.trim : K.bar); if (arch) houseFlat(K, F, o + 0.028, houseArc(m, r, v, r, seg, 0.16), K.trim); if (!block && u - SB_G > 0.3) sbQ(F, a - 0.16, z + 0.16, o + 0.09, u - 0.2, u - 0.05, K.stone); if (plain && !block) return;
    const n = sbRound(W / (block ? 0.62 : 0.85), 1, K.big ? 4 : 6), q = sbRound(H / (block ? 0.62 : 1.05), 1, K.big ? 3 : 7), t = block ? 0.02 : 0.03; for (let i = 1; i < n; i++) sbQ(F, a + W * i / n - t, a + W * i / n + t, o + 0.058, u, v, bar); for (let i = 1; i < q + (arch && H > 0.4 ? 1 : 0); i++) sbQ(F, a, z, o + 0.066, u + H * i / q - t, u + H * i / q + t, bar); if (arch) for (const e of r > 0.8 ? [-0.5, 0, 0.5] : [0]) sbQ(F, m + e * r - t, m + e * r + t, o + 0.074, v + t, v + r * (e ? 0.8 : 0.97), bar);
  });
}
// A light in a slope from A to B (as [x, y]; x is p for a slope along the depth, "N", and n for one along the street, "P"), over the parts u0..u1 of it and from l0 to l1 along it, n panes long.
export function fghLight(K: FghKit, ax: "N" | "P", A: readonly [number, number], B: readonly [number, number], u0: number, u1: number, l0: number, l1: number, n: number, th = 0.17) {
  const dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy), k = dx < 0 ? -1 : 1, nx = -dy / L * k, ny = dx / L * k, at = (u: number, l: number, e: number): FghPt => { const x = A[0] + dx * u + nx * e, y = A[1] + dy * u + th + ny * e; return ax === "N" ? [x, l, y] : [l, x, y]; }, h: FghPt = ax === "N" ? [nx, 0, ny] : [0, nx, ny]; if (l1 - l0 < 0.4) return;
  const quad = (a: number, z: number, p: number, q: number, e: number, c: number, tag = 0) => houseQuadTag(K, at(a, p, e), at(z, p, e), at(z, q, e), at(a, q, e), h, c, tag), g = 0.1 / L; quad(u0, u1, l0, l1, 0.05, FGH_SKY, houseGlow(K));
  kitFine(K, () => { quad(u0 - g, u1 + g, l0 - 0.1, l1 + 0.1, 0.034, K.bar); for (let i = 1; i < n; i++) { const l = l0 + (l1 - l0) * i / n; quad(u0, u1, l - 0.04, l + 0.04, 0.066, K.bar); } });
}

// ---- windows -------------------------------------------------------------------------------------------
// A window: a pane, which stays from afar, in its case, with a sill, a head and bars. The letters are fghHoles'.
export function fghPane(K: FghKit, F: SbFace, o: number, h: FghHole, plain = false, trim = K.trim) {
  const { a, z, u, v, k } = h; if (k === "G" || k === "A" || k === "B") { fghGreat(K, F, o, h, plain); return; } const glass = k === "g" || k === "h", m = (a + z) / 2, W = z - a, H = v - u, old = K.era === 0, bar = K.bar, e = 0.075; if (W < 0.2 || H < 0.2) return;
  if (k === "o") { const r = W / 2, y = (u + v) / 2, at = (q: number, n: number): [number, number][] => Array.from({ length: n }, (_, i) => [m + Math.cos((i + 0.5) / n * Math.PI * 2) * (r + q), y + Math.sin((i + 0.5) / n * Math.PI * 2) * (r + q)]); kitFine(K, () => houseFlat(K, F, o + 0.03, at(0.17, 8), trim)); houseFlat(K, F, o + 0.044, at(0, 8), 0xffffff, true); kitFine(K, () => { sbQ(F, m - 0.03, m + 0.03, o + 0.058, u + 0.02, v - 0.02, bar); sbQ(F, a + 0.02, z - 0.02, o + 0.064, y - 0.03, y + 0.03, bar); }); return; }
  const arch = k === "a" || k === "b", rise = k === "b" ? W * 0.42 : W * 0.5;
  const rooms = glass ? sbRound(W / (K.big ? 6 : 4), 1) : 1; for (let i = 0; i < rooms; i++) sbPic(F, a + W * i / rooms, a + W * (i + 1) / rooms, o + 0.044, u, v, KIT_LIGHT, 0xffffff, K.cell++);
  if (arch) { const m0 = K.s.mark(); houseFlat(K, F, o + 0.044, houseArc(m, W / 2, v, rise, K.lean ? 3 : 4), 0xffffff, true); K.s.fineFrom(m0); }
  kitFine(K, () => {
    const c = glass || K.era ? bar : lerpColor(bar, trim, 0.15); sbQ(F, a - e, z + e, o + 0.03, u - e * 0.6, v + (arch ? 0 : e), c);
    if (arch) houseFlat(K, F, o + 0.03, houseArc(m, W / 2, v, rise, K.lean ? 3 : 4, 0.2), trim); else if (old && !glass && k !== "s" && !plain && W > 0.4) houseFlat(K, F, o + 0.024, [[a - 0.1, v], [z + 0.1, v], [z + 0.22, v + 0.34], [a - 0.22, v + 0.34]], trim);
    if (plain) return; const sill = u - SB_G > 0.3 && !glass; if (sill) { const x = W < 0.4 ? 0.04 : 0.14; sbQ(F, a - x, z + x, o + 0.1, u - 0.16, u - 0.045, K.stone); if (!K.many) sbFlat(F, a - x, z + x, o, o + 0.1, u - 0.045, shade(K.stone, 1.05)); }
    if (glass) { const n = sbRound(W / (K.big ? 2.4 : 1.5), 1, 9); for (let i = 1; i < n; i++) sbQ(F, a + W * i / n - 0.04, a + W * i / n + 0.04, o + 0.064, u, v, c); if (H > 1.9) sbQ(F, a, z, o + 0.058, v - 0.68, v - 0.6, c); return; }
    if (K.era === 1) { const n = K.big ? 2 : sbRound(H / 0.55, 2, 5); for (let i = 1; i < n; i++) sbQ(F, a, z, o + 0.058, u + H * i / n - 0.025, u + H * i / n + 0.025, c); if (W > 0.6 && !K.big) sbQ(F, m - 0.025, m + 0.025, o + 0.064, u, v, c); return; }
    if (H > 1) sbQ(F, a, z, o + 0.058, u + H * (old ? 0.5 : 0.72) - 0.03, u + H * (old ? 0.5 : 0.72) + 0.03, c); if (W > (K.lean ? 1.6 : K.many ? 1.2 : 0.7)) sbQ(F, m - (W > 1.4 ? 0.07 : 0.025), m + (W > 1.4 ? 0.07 : 0.025), o + 0.064, u, v, c);
  });
}
// The windows a row of letters makes in a wall, a letter to each equal bay: "." none, "w" a sash, "t" a tall one, "a" one under a round head, "b" a wide one under an arch, "p" a pair, "q" a wide one, "s" a small high one, "o" a round one, "n" a slit,
// "h" a band under the ceiling, "g" glass from floor to ceiling and "B" glass block, which run together, "G" a great workshop window and "A" one under a round head. On the door's wall they leave the entrance clear.
export function fghHoles(K: FghKit, fr: string, t0: number, t1: number, y0: number, y1: number, door: boolean): FghHole[] {
  const B = (t1 - t0) / fr.length, H = y1 - y0, out: FghHole[] = [], keep: FghHole = { a: K.q0 - 0.16, z: K.q1 + 0.16, u: 0, v: K.ky, k: "" }, pad = 0.2;
  for (let i = 0; i < fr.length;) {
    let j = i + 1; const k = fr[i]; if (k === "g" || k === "h" || k === "B") while (j < fr.length && fr[j] === k) j++; const m = t0 + B * (i + j) / 2, W = B * (j - i); i = j; if (k === ".") continue;
    let e = Math.min(0.5, W * 0.34), u = y0 + 0.92, v = Math.min(y1 - 0.5, u + 1.65);
    if (k === "t") { u = y0 + 0.5; v = y1 - 0.5; } else if (k === "a") { e = Math.min(0.52, W * 0.34); u = y0 + 0.6; v = y1 - 0.45 - e - 0.12; } else if (k === "b") { e = Math.min(1.15, W * 0.4); u = y0 + 0.7; v = y1 - 0.4 - e * 0.84 - 0.12; } else if (k === "p") { e = Math.min(0.95, W * 0.4); } else if (k === "q") { e = Math.min(1.35, W * 0.41); u = y0 + 0.85; v = Math.min(y1 - 0.45, u + 1.5); }
    else if (k === "s") { e = Math.min(0.42, W * 0.3); v = y1 - 0.5; u = v - 0.8; } else if (k === "o") { e = Math.min(0.55, W * 0.36); const y = y0 + H * 0.56; u = y - e; v = y + e; } else if (k === "n") { e = 0.17; u = y0 + 0.4; v = y1 - 0.4; } else if (k === "h") { e = W / 2 - 0.16; v = y1 - 0.26; u = Math.max(y0 + 0.25, v - 0.85); } else if (k === "g") { e = W / 2 - 0.14; u = y0 + 0.22; v = y1 - 0.26; } else if (k === "G") { e = Math.min(1.9, W * 0.42); u = y0 + 0.6; v = y1 - 0.36; } else if (k === "A") { e = Math.min(1.15, W * 0.38, Math.max(0.35, H - 1.45)); u = y0 + 0.5; v = y1 - 0.4 - e; } else if (k === "B") { e = W / 2 - 0.2; u = y0 + 0.4; v = y1 - 0.36; }
    if (k !== "g" && k !== "h" && k !== "B") e = Math.min(e, W / 2 - (k === "n" ? 0.1 : 0.24));
    if (door && u < K.ky) { if (k === "g" || k === "h" || k === "B") { for (const [a, z] of houseLess(m - e, m + e, [keep, ...out.map((q) => ({ ...q, a: q.a - 0.26, z: q.z + 0.26 }))], u, v)) if (z - a > 0.6) out.push({ a, z, u, v, k }); continue; } let c = m; const r = e + pad; if (c + r > keep.a && c - r < keep.z) c = c < K.pd ? keep.a - r : keep.z + r; if (c - r < t0 + 0.03 || c + r > t1 - 0.03 || out.some((q) => q.z + 0.3 > c - r && q.a - 0.3 < c + r)) continue; out.push({ a: c - e, z: c + e, u, v, k }); continue; }
    if (e > 0.15 && v - u > 0.3) out.push({ a: m - e, z: m + e, u, v, k });
  }
  return out;
}
// A row of letters for a wall `len` long: `pat` over and over, one letter to about `step` m.
export const fghRow = (len: number, pat: string, step = 2.3) => Array.from({ length: sbRound(len / step, 1, 16) }, (_, i) => pat[i % pat.length]).join("");

// ---- masses ---------------------------------------------------------------------------------------------
export interface FghSpec { fr?: string; sd?: string; parts?: string; top?: number; bare?: boolean; deco?: (W: FghWall) => void; trim?: number; lv?: number[]; blind?: boolean; thin?: boolean }
export const fghBrick = (F: SbFace, t0: number, t1: number, o: number, y0: number, y1: number, c: number) => { if (t1 - t0 > 0.01 && y1 - y0 > 0.01) sbQ(F, t0, t1, o, y0, y1, c, FACADE.VICT_PLAIN, t0 / 3.4 + 9, (t1 - t0) / 3.4, y0 / 3.4, (y1 - y0) / 3.4); };
// A solid with walls: its front's windows by `fr`, whose storeys "/" parts from the ground up, those of an end on a street by `sd`, and small ones on an end over a gap and on its back. `deco` lays patterns on the front and on an end on a street.
export function fghMass(K: FghKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c: number, o: FghSpec = {}): FghWall {
  n0 = houseOut(K, y0, n0); p0 = Math.max(0, p0); p1 = Math.min(K.w, p1); if (n0 < -0.01) { if (K.ends[0] !== "street") p0 = Math.max(p0, 0.055); if (K.ends[1] !== "street") p1 = Math.min(p1, K.w - 0.055); }
  const F = K.F, parts = o.parts ?? "fblr", rows = (o.fr ?? ".").split("/"), nr = rows.length, back: FghWall = { F, o: -n0, a: p0, z: p1, u: y0, v: y1, H: [] }; if (p1 - p0 < 0.2 || n1 - n0 < 0.2 || y1 - y0 < 0.05) return back; houseTop(K, y1);
  const lv = o.lv ?? (nr > 1 && y0 < 1 ? [y0, ...houseEven(K.h1, y1, nr - 1)] : houseEven(y0, y1, nr)), all = (R: readonly string[], t0: number, t1: number, door: boolean) => R.flatMap((r, i) => fghHoles(K, r, t0, t1, lv[Math.min(i, nr - 1)], lv[Math.min(i, nr - 1) + 1], door && i === 0));
  if (parts.includes("f")) {
    const door = Math.abs(n0) < 0.12 && y0 < 1 && p0 < K.pd && p1 > K.pd; n0 += houseInsetPast(K, "f", n0, p0, p1, y0, y1); const C = door ? entryCut(K.b) : null, H = all(rows, p0, p1, door); back.o = -n0;
    if (C) { const L = K.E!.lane - 0.01, a = K.pd - L, z = K.pd + L; fghBrick(F, p0, a, -n0, y0, y1, c); fghBrick(F, z, p1, -n0, y0, y1, c); fghBrick(F, a, z, -n0, C.y1 - 0.01, y1, c); } else fghBrick(F, p0, p1, -n0, y0, y1, c);
    back.H = door ? [...H, { a: K.q0 - 0.03, z: K.q1 + 0.03, u: 0, v: K.ky - 0.05, k: "door" }] : H; o.deco?.(back); const many = o.thin || back.H.length > 11; K.lean = K.big && many; back.H.forEach((h, i) => { if (h.k === "door") return; const m0 = K.s.mark(); fghPane(K, F, -n0, h, false, o.trim); if (many && i % 2) K.s.fineFrom(m0); }); K.lean = false;   // (a wide front, or one said to be `thin`, keeps every other pane from afar, and a wide block of flats has fewer bars)
  }
  for (const e of [0, 1] as const) if (parts.includes(e ? "r" : "l")) {
    const S = houseEnd(K, e), q = e ? p1 : p0, x = q + houseInsetPast(K, e ? "r" : "l", q, n0, n1, y0, y1), at = e ? x - K.w : -x, edge = e ? p1 > K.z - 0.4 : p0 < K.a + 0.4, fl = K.ends[e], street = edge && fl === "street", len = n1 - n0, tall = y1 - y0 > 2;
    const sd = street ? (o.sd ?? (tall ? rows.map((r) => fghRow(len, `${/[^.GB]/.exec(r)?.[0] ?? "w"}`, 2.9)).join("/") : ".")).split("/") : edge && fl === "gap" && tall && !o.blind && len > 4 ? rows.map(() => (K.many ? "..w.." : ".w.w.")) : ["."], H = all(sd, n0, n1, false), side = shade(c, 0.95);
    fghBrick(S, n0, n1, at, y0, y1, side); const W: FghWall = { F: S, o: at, a: n0, z: n1, u: y0, v: y1, H, side: true }; if (street) o.deco?.(W); H.forEach((h, i) => { const m0 = K.s.mark(); fghPane(K, S, at, h, !street || K.many, o.trim); if (!street || (K.big && i % 2)) K.s.fineFrom(m0); });
  }
  if (parts.includes("b")) { n1 += houseInsetPast(K, "b", n1, p0, p1, y0, y1); const B = { ...F, n: F.n + n1, on: 1 }; fghBrick(B, p0, p1, 0, y0, y1, shade(c, 0.93)); if (y1 - y0 > 2 && !o.blind) kitFine(K, () => { const m = sbRound((p1 - p0) / (K.big ? 7 : 3.6), 1, 5), q = (p1 - p0) / m; for (let r = 0; r < nr; r++) for (let i = 0; i < m; i++) { const t = p0 + q * (i + 0.5), u = lv[r] + 0.95, v = Math.min(lv[r + 1] - 0.5, u + 1.5), h = Math.min(0.44, q / 2 - 0.2); if (v - u < 0.5 || h < 0.2) continue; sbQ(B, t - h - 0.11, t + h + 0.11, 0.014, u - 0.1, v + 0.12, K.trim); sbPic(B, t - h, t + h, 0.03, u, v, KIT_LIGHT, 0xffffff, K.cell++); } }); }
  if (o.top !== undefined) sbFlat(F, p0, p1, -n1, -n0, y1 - 0.005, o.top);
  return back;
}

// ---- roofs ------------------------------------------------------------------------------------------------
export interface FghLid { fo?: number; bo?: number; e0?: number; e1?: number; th?: number; c?: number; edge?: number; end?: number | null; back?: boolean; fr?: FghHole[]; deco?: (W: FghWall) => void; riser?: number; base?: number; rows?: boolean; lite?: 1 | 2; glass?: boolean; sky?: readonly (readonly [seg: number, u0: number, u1: number, m0?: number, m1?: number, n?: number])[] }
// A roof whose profile is the points `line` ([x, the wall's top there]), drawn out from l0 to l1: along the depth ("N": x is p) or along the street ("P": x is n). A step straight up in the line is a wall.
// (`lite`: it stands behind a gable, and shows only its slopes, with 1 its back wall too.)
// Its slopes run on past the line's two ends by e0 and e1, and past l0 and l1 by `fo` and `bo`. Its two ends are walls of colour `end` (null: open) down to `base`, with windows `fr` and patterns `deco` on the front one.
export function fghLid(K: FghKit, ax: "N" | "P", line: FghLine, l0: number, l1: number, o: FghLid = {}) {
  if (ax === "N" && l0 < -0.01) line = line.map(([x, y]) => [Math.max(houseLo(K, 0, 0, -1), Math.min(houseHi(K, K.w, 0, -1), x)), y] as const); else if (ax === "P" && line[0][0] < -0.01) { l0 = Math.max(l0, houseLo(K, 0, 0, -1)); l1 = Math.min(l1, houseHi(K, K.w, 0, -1)); }
  const c = o.c ?? K.roof, edge = o.edge ?? shade(K.trim, 0.96), th = o.th ?? 0.17, P = (x: number, l: number, y: number): FghPt => (ax === "N" ? [x, l, y] : [l, x, y]), m = line.length - 1, yb = o.base ?? Math.min(line[0][1], line[m][1]), L = line.map((q) => [q[0], q[1]] as [number, number]), front = ax === "N";
  const eave = front ? Math.min(...line.map((q) => q[1])) : line[0][1]; const ahead = front ? 0 : line[0][0] - (o.e0 ?? 0.32); let f = front ? houseOut(K, eave - 0.2, l0 - (o.fo ?? 0.3)) : houseLo(K, l0 - (o.fo ?? 0.25), eave, ahead), g = front ? Math.min(l1 + (o.bo ?? 0.2), K.rear) : houseHi(K, l1 + (o.bo ?? 0.25), eave, ahead);
  for (const [i, j, e, k] of [[0, 1, o.e0 ?? 0.32, -1], [m, m - 1, o.e1 ?? 0.32, 1]]) { const [x, y] = line[i], s = (line[j][1] - y) / (line[j][0] - x || 1), x2 = front ? (k < 0 ? houseLo(K, x - e, y - 0.3, f) : houseHi(K, x + e, y - 0.3, f)) : k < 0 ? houseOut(K, y - 0.3, x - e) : Math.min(x + e, K.rear); if (Math.abs(line[j][0] - x) > 0.02 && Math.abs(x2 - x) > 0.001) L[i] = [x2, y + (x2 - x) * s]; }
  // (Its edges and its end walls keep out of the planes that other faces lie in.)
  { const lo = Math.min(...L.map((q) => q[1])), hi = Math.max(...L.map((q) => q[1])) + th; f += houseInsetPast(K, front ? "f" : "l", f, L[0][0], L[m][0], lo, hi); g += houseInsetPast(K, front ? "b" : "r", g, L[0][0], L[m][0], lo, hi);
    for (const [i, k] of [[0, front ? "l" : "f"], [m, front ? "r" : "b"]] as const) { const [x, y] = L[i], j = i ? m - 1 : 1; if (Math.abs(line[j][0] - line[i][0]) < 0.02) continue; const e = houseInsetPast(K, k, x, f, g, y, y + th); L[i] = [x + e, y + e * (line[j][1] - line[i][1]) / (line[j][0] - line[i][0])]; } }
  houseTop(K, Math.max(...line.map((q) => q[1])) + th);
  for (let i = 0; i < m; i++) {
    const [x0, y0] = L[i], [x1, y1] = L[i + 1], dx = x1 - x0, dy = y1 - y0, h = P(-dy, 0, dx); if (Math.abs(dx) < 0.02) { const lo = Math.min(y0, y1) + th - 0.02, hi = Math.max(y0, y1) + th; if (hi - lo > 0.05) houseQuadTag(K, P(x0, l0, lo), P(x0, l1, lo), P(x0, l1, hi), P(x0, l0, hi), h, o.riser ?? K.wall); if (o.glass && hi - lo > 0.6) { const e = y1 > y0 ? -0.03 : 0.03, e2 = e * 1.7, a = l0 + 0.25, z = l1 - 0.25, u = lo + 0.2, v = hi - 0.16, n = sbRound((z - a) / 1.3, 2, 7); houseQuadTag(K, P(x0 + e, a, u), P(x0 + e, z, u), P(x0 + e, z, v), P(x0 + e, a, v), h, FGH_SKY, houseGlow(K)); kitFine(K, () => { for (let j = 1; j < n; j++) { const l = a + (z - a) * j / n; houseQuadTag(K, P(x0 + e2, l - 0.04, u), P(x0 + e2, l + 0.04, u), P(x0 + e2, l + 0.04, v), P(x0 + e2, l - 0.04, v), h, K.bar); } }); } if (!o.lite) kitFine(K, () => { for (const [p, q] of [[f, l0], [l1, g]]) if (q - p > 0.01) { const u = lo + 0.02 - th; houseQuadTag(K, P(x0, p, hi - th), P(x0, q, hi - th), P(x0, q, hi), P(x0, p, hi), h, edge); houseQuadTag(K, P(x0, p, u), P(x0, q, u), P(x0, q, u + th), P(x0, p, u + th), P(dy, 0, 0), edge); } }); continue; }
    const col = shade(c, dy > 0 ? 1.03 : 0.95); houseQuadTag(K, P(x0, f, y0 + th), P(x1, f, y1 + th), P(x1, g, y1 + th), P(x0, g, y0 + th), h, col, c === FGH_SKY ? -5 : 0);
    const u = f > l0 + 0.002 ? 0.25 : 0, v = g < l1 - 0.002 ? 0.25 : 0, i0 = +(i > 0), i1 = +(i < m - 1);   // (an edge inside its end wall goes down behind the wall's top, but not at the eaves)
    const m0 = K.s.mark(); if (!o.lite) houseQuadTag(K, P(x0, f, y0 - u * i0), P(x1, f, y1 - u * i1), P(x1, f, y1 + th), P(x0, f, y0 + th), P(0, -1, 0), edge); if (o.fo === 0 || m > 3 || K.big) K.s.fineFrom(m0);
    if (o.lite !== 2) kitFine(K, () => { houseQuadTag(K, P(x0, g, y0 - v * i0), P(x1, g, y1 - v * i1), P(x1, g, y1 + th), P(x0, g, y0 + th), P(0, 1, 0), shade(edge, 0.92)); houseQuadTag(K, P(x0, f, y0), P(x1, f, y1), P(x1, g, y1), P(x0, g, y0), P(dy, 0, -dx), shade(c, 0.5)); });
    const len = Math.hypot(dx, dy); if (o.rows !== false && len > 1.2) kitFine(K, () => { const n = sbRound(len / 0.95, 2, K.big ? 4 : 6), e = 0.05 / len, at = (u: number, l: number) => P(x0 + dx * u, l, y0 + dy * u + th + 0.02); for (let j = 1; j < n; j++) houseQuadTag(K, at(j / n - e, f), at(j / n + e, f), at(j / n + e, g), at(j / n - e, g), h, shade(col, 0.82)); });
  }
  for (const [i, u0, u1, m0 = 0.7, m1 = m0, n] of o.sky ?? []) fghLight(K, ax, line[i], line[i + 1], u0, u1, l0 + m0, l1 - m1, n ?? sbRound((l1 - l0 - m0 - m1) / 1.1, 1, 8), th);
  if (o.lite !== 2) for (const [i, k] of [[0, -1], [m, 1]]) if (Math.abs(line[i][0] - line[i ? i - 1 : 1][0]) > 0.02) { const [x, y] = L[i], u = line[i][1] - 0.1; houseQuadTag(K, P(x, f, y), P(x, g, y), P(x, g, y + th), P(x, f, y + th), P(k, 0, 0), shade(edge, 0.96)); if ((x - line[i][0]) * k < -0.005) kitFine(K, () => houseQuadTag(K, P(x, l0, u), P(x, l1, u), P(x, l1, y), P(x, l0, y), P(k, 0, 0), shade(edge, 0.96))); }   // (an edge inside its wall goes down behind the wall's top)
  if (o.end === null || o.lite === 2) return; const end = o.end ?? K.wall, hi = Math.max(...line.map((v) => v[1]));
  kitFine(K, () => houseQuadTag(K, P(line[0][0], l0, yb), P(line[m][0], l0, yb), P(line[m][0], l1, yb), P(line[0][0], l1, yb), P(0, 0, 1), shade(end, 0.8)));   // (a floor, which closes the walls' tops where the roof stands inside them)
  for (const [i, k] of [[0, front ? "l" : ""], [m, front ? "r" : "b"]] as const) if (k && line[i][1] - yb > 0.01) { const x = line[i][0], e = x + houseInsetPast(K, k, x, l0, l1, yb, line[i][1]); houseQuadTag(K, P(e, l0, yb), P(e, l1, yb), P(e, l1, line[i][1]), P(e, l0, line[i][1]), P(i ? 1 : -1, 0, 0), shade(end, 0.95)); }   // (the wall under a high end)
  for (const [l, k, q] of [[l0, front ? "f" : "l", -1], [l1, front ? "b" : "r", 1]] as const) {
    if ((q > 0 && front && o.back === false) || (q < 0 && o.lite)) continue; const l2 = l + houseInsetPast(K, k, l, line[0][0], line[m][0], yb, hi), at = q < 0 ? Math.max(l2, Math.min(f, l1) - 0.055) : Math.min(l2, Math.max(g, l0) + 0.055), col = shade(end, front && q < 0 ? 1 : 0.95), lift = Math.min(th * 0.6, Math.max(0, q < 0 ? f - at : at - g) * 1.5);   // (a wall whose roof ends inside it stands up over the roof's lower edge)
    for (let i = 0; i < m; i++) { const [x0, h0] = line[i], [x1, h1] = line[i + 1], y0 = Math.max(yb, h0 + lift), y1 = Math.max(yb, h1 + lift); if (x1 - x0 < 0.02) continue; if (y0 - yb > 0.01) houseTriTag(K, P(x0, at, yb), P(x0, at, y0), P(x1, at, y1), P(0, q, 0), col, end === FGH_SKY ? -5 : 0); if (y1 - yb > 0.01) houseTriTag(K, P(x0, at, yb), P(x1, at, yb), P(x1, at, y1), P(0, q, 0), col, end === FGH_SKY ? -5 : 0); }
    const e = front ? null : q < 0 ? 0 : 1; if (front ? q < 0 : K.ends[e!] === "street") {
      const top = (t: number) => { for (let i = 0; i < m; i++) if (t <= line[i + 1][0] && line[i + 1][0] - line[i][0] > 0.02) return line[i][1] + (line[i + 1][1] - line[i][1]) * Math.max(0, t - line[i][0]) / (line[i + 1][0] - line[i][0]); return line[m][1]; };
      const W: FghWall = { F: front ? K.F : houseEnd(K, e as 0 | 1), o: front ? -at : e ? at - K.w : -at, a: line[0][0], z: line[m][0], u: yb, v: hi, H: front ? o.fr ?? [] : [], top, side: !front }; if (!front && hi - yb > 2.2) W.H = [houseHole((line[0][0] + line[m][0]) / 2, 0.9, yb + 0.5, yb + 1.5)].filter((h) => top(h.a) > h.v + 0.2 && top(h.z) > h.v + 0.2); o.deco?.(W); for (const h of W.H) fghPane(K, W.F, W.o, h);
    }
  }
}
// A solid whose walls lean: over `lo` at y0 and `hi` at y1. It is a hipped roof, a spire or the splayed neck of a kiln.
export function fghTaper(K: FghKit, lo: FghQuadR, y0: number, hi: FghQuadR, y1: number, c: number, o: { parts?: string; top?: number; rows?: boolean; glass?: boolean } = {}) {
  if (o.glass) c = FGH_SKY; const tag = o.glass ? houseGlow(K) : 0;
  const V = (R: FghQuadR, y: number): FghPt[] => [[R[0], R[2], y], [R[1], R[2], y], [R[1], R[3], y], [R[0], R[3], y]], A = V([houseLo(K, lo[0], y0, lo[2]), houseHi(K, lo[1], y0, lo[2]), lo[2], lo[3]], y0), B = V(hi, y1), H: FghPt[] = [[0, -1, 0.3], [1, 0, 0.3], [0, 1, 0.3], [-1, 0, 0.3]], parts = o.parts ?? "frbl"; houseTop(K, y1);
  for (let i = 0; i < 4; i++) if (parts.includes("frbl"[i])) {
    const j = (i + 1) % 4, col = shade(c, [1.02, 0.95, 0.92, 0.97][i]), wide = Math.hypot(B[j][0] - B[i][0], B[j][1] - B[i][1]) > 0.03; houseTriTag(K, A[i], A[j], B[j], H[i], col, tag); if (wide) houseTriTag(K, A[i], B[j], B[i], H[i], col, tag);
    if (o.rows && i !== 2) kitFine(K, () => { const run = i % 2 ? Math.abs(B[i][0] - A[i][0]) : Math.abs(B[i][1] - A[i][1]), l = Math.hypot(run, y1 - y0), n = sbRound(l / 1, 2, 5), nx = H[i][0] * (y1 - y0) / l * 0.02, nn = H[i][1] * (y1 - y0) / l * 0.02, ny = run / l * 0.02, mix = (P: FghPt, Q: FghPt, u: number): FghPt => [P[0] + (Q[0] - P[0]) * u + nx, P[1] + (Q[1] - P[1]) * u + nn, P[2] + (Q[2] - P[2]) * u + ny]; for (let q = 1; q < n; q++) { const u = q / n, w = 0.05 / l; houseQuadTag(K, mix(A[i], B[i], u - w), mix(A[j], B[j], u - w), mix(A[j], B[j], u + w), mix(A[i], B[i], u + w), H[i], shade(col, 0.82)); } });
  }
  if (o.top !== undefined) houseQuadTag(K, B[0], B[1], B[2], B[3], [0, 0, 1], o.top);
}
// A hipped roof over R, whose eaves pass it by e and whose ridge is `rise` over them. `cut` under 1 stops it short with a flat top.
export function fghHip(K: FghKit, R: FghQuadR, y: number, rise: number, e: number, c = K.roof, cut = 1): FghQuadR {
  const t = 0.18, raw: FghQuadR = [houseLo(K, R[0] - e, y, R[2] - e), houseHi(K, R[1] + e, y, R[2] - e), houseOut(K, y, R[2] - e), Math.min(R[3] + e, K.rear)], lo: FghQuadR = [raw[0] + houseInsetPast(K, "l", raw[0], raw[2], raw[3], y, y + t), raw[1] + houseInsetPast(K, "r", raw[1], raw[2], raw[3], y, y + t), raw[2] + houseInsetPast(K, "f", raw[2], raw[0], raw[1], y, y + t), raw[3] + houseInsetPast(K, "b", raw[3], raw[0], raw[1], y, y + t)], r = Math.min(lo[1] - lo[0], lo[3] - lo[2]) / 2 * cut, hi: FghQuadR = [lo[0] + r, lo[1] - r, lo[2] + r, lo[3] - r], edge = shade(K.trim, 0.96), F = K.F;
  fghTaper(K, lo, y + t, hi, y + t + rise, c, { rows: true, top: cut < 1 ? shade(c, 0.9) : undefined }); sbQ(F, lo[0], lo[1], -lo[2], y, y + t, edge); sbWall(F, lo[0], -lo[2], lo[0], -lo[3], -1, 0, y, y + t, edge); sbWall(F, lo[1], -lo[2], lo[1], -lo[3], 1, 0, y, y + t, edge); kitFine(K, () => { sbWall(F, lo[0], -lo[3], lo[1], -lo[3], 0, -1, y, y + t, edge); sbFlat(F, lo[0], lo[1], -lo[3], -lo[2], y, shade(c, 0.5), -1); sbFlat(F, R[0], R[1], -R[3], -R[2], y, K.deep); }); return hi;
}

// ---- round parts, chimneys, dormers, bays --------------------------------------------------------------------
type FghProf = readonly (readonly [r: number, y: number, c?: number])[];
// A many-sided shape turned round (p, n): `prof` gives its radius to its corners by height, and the colour of the ring that ends there. `wins` are [foot, head, letter] of windows on the faces of a ring that stands upright. `half` leaves out the sides toward the house.
export function fghDrum(K: FghKit, p: number, n: number, prof: FghProf, c: number, o: { sides?: number; wins?: readonly (readonly [number, number, string?])[]; half?: number; low?: number; cap?: number; every?: boolean; w?: number } = {}) {
  const glow = houseGlow(K), m = o.sides ?? 10, at = (i: number, r: number, y: number): FghPt => { const f = (i + 0.5) / m * Math.PI * 2; return [p + Math.sin(f) * r, n - Math.cos(f) * r, y]; }; if (prof[0][1] < SB_LOW) n = Math.max(n, prof[0][0] - K.b.n0 + 0.08); houseTop(K, prof[prof.length - 1][1]);
  for (let i = 0; i < m; i++) { const f = i / m * Math.PI * 2, h: FghPt = [Math.sin(f), -Math.cos(f), 0.15], face = Math.cos(f);
    for (let j = 1; j < prof.length; j++) { const [r0, y0] = prof[j - 1], [r1, y1, q] = prof[j]; if (o.half !== undefined && face < o.half && y1 <= (o.low ?? 99)) continue; const glass = q === -1, tag = glass ? glow : 0, col = shade(glass ? FGH_SKY : q ?? c, 0.92 + 0.1 * Math.max(0, face)), g: FghPt = [h[0], h[1], (r0 - r1) / Math.max(0.05, Math.abs(y1 - y0))]; if (r0 > 0.02) houseTriTag(K, at(i - 1, r0, y0), at(i, r0, y0), at(i, r1, y1), g, col, tag); if (r1 > 0.02) houseTriTag(K, at(i - 1, r0, y0), at(i, r1, y1), at(i - 1, r1, y1), g, col, tag); }
    const [r0] = prof[0], A = at(i - 1, r0, 0), B = at(i, r0, 0), L = Math.hypot(B[0] - A[0], B[1] - A[1]), G: SbFace = { ...K.F, a: K.F.a + K.F.da * A[0], n: K.F.n + A[1], da: K.F.da * (B[0] - A[0]) / L, dn: (B[1] - A[1]) / L, oa: K.F.da * h[0], on: h[1], L };
    if (face > (o.every ? -0.2 : 0.4)) for (const [sill, v, k] of o.wins ?? []) { const w = Math.min(o.w ?? 0.46, L * 0.34), u = n - r0 < -K.room - 0.1 ? Math.max(sill, SB_LOW + 0.2) : sill; const m0 = K.s.mark(); fghPane(K, G, 0, { a: L / 2 - w, z: L / 2 + w, u, v, k: k ?? "w" }, face < 0.9); if (face < 0.9 && !o.every) K.s.fineFrom(m0); } }
  // (An eave drawn after it keeps out of the plane of its front side.)
  for (let j = 1; j < prof.length; j++) { const [r, y0] = prof[j - 1], [r1, y1] = prof[j], h = r * Math.sin(Math.PI / m); if (r === r1) K.planes.push({ k: "f", at: n - r * Math.cos(Math.PI / m), a: p - h, z: p + h, u: y0, v: y1 }); }
  if (o.cap !== undefined) { const [r, y] = prof[prof.length - 1]; for (let i = 1; i < m - 1; i++) houseTriTag(K, at(0, r, y), at(i, r, y), at(i + 1, r, y), [0, 0, 1], o.cap); }
}
// The front door, with its steps and path, and a lamp beside it.
export function fghDoor(K: FghKit) {
  const { b, s, E, F } = K, m = s.mark(), old = b.year < 1945; if (!E) { sbEntry(b, sbFace(b, s, K.R, 0), b.door - b.a0, "plain", SB_G + 3); return; }
  drawEntry(s, b, { stone: K.stone, wood: K.bar, wall: K.deep, hood: b.model % 3 === 0 && old, head: old && b.model % 3 ? (b.model % 3 === 2 ? 2 : 1) : 0, headC: K.trim }); s.fineFrom(m + 30);
  if (E.kind !== ENTRY.porch) kitFine(K, () => { const t = K.q0 - 0.12, y = E.sill + 1.75; if (t < K.a + 0.2) return; K.s.aux.set(0, 0, -5); sbQ(F, t - 0.08, t + 0.08, 0.13, y, y + 0.3, 0xffd9a0, -5); K.s.aux.set(0, 0, -1); sbQ(F, t - 0.11, t + 0.11, 0.14, y + 0.3, y + 0.37, FGH_IRON); });
}

// ---- parapets, folded and rounded walls, loggias and screens ---------------------------------------------------
// A chimney: a shaft with a band, a head that steps out, and its pots. Below the entrance's top it keeps clear of the door.
export function fghStack(K: FghKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, o: { c?: number; pots?: number } = {}) {
  const c = o.c ?? K.wall, F = K.F, w = p1 - p0; if (y0 < K.ky && n0 < 0.25 && p1 > K.near && p0 < K.q1 + 0.16) { p1 = K.near; p0 = p1 - w; } p0 = Math.max(0.18, p0); p1 = Math.min(K.w - 0.18, p1); if (p1 - p0 < 0.3) return; n0 = houseOut(K, y0, n0); fghBox(K, p0, p1, n0, n1, y0, y1, c, "fblr"); const N = [...K.planes].reverse().find((q) => q.k === "f")!.at;
  fghBox(K, p0 - 0.1, p1 + 0.1, N - 0.1, n1 + 0.1, y1, y1 + 0.3, K.two, "ftlr", 0x2f2a28); kitFine(K, () => { fghBox(K, p0 - 0.1, p1 + 0.1, N - 0.1, n1 + 0.1, y1, y1 + 0.3, K.two, "bu"); fghBox(K, p0 - 0.05, p1 + 0.05, N - 0.05, n1 + 0.05, y1 - 0.42, y1 - 0.24, K.two, "flrtbu"); const q = o.pots ?? sbRound(w / 0.6, 1, 3); for (let i = 0; i < q; i++) { const [x, z] = sbPt(F, p0 + w * (i + 0.5) / q, -(N + n1) / 2); K.s.tubeSeg(x, y1 + 0.5, z, 0.14, 0.46, 0xc0663a, 4); const t = p0 + w * (i + 0.5) / q, o = -(N + n1) / 2; houseQuadTag(K, [t - 0.135, -o, y1 + 0.725], [t, -o - 0.135, y1 + 0.725], [t + 0.135, -o, y1 + 0.725], [t, -o + 0.135, y1 + 0.725], [0, 0, 1], 0x2f2a28); } });
}
// A lantern: a glazed box on a roof over R. Its glass begins at `foot` and ends under the eaves at y1. `top` is its roof: "hip", "ridge" (along its longer way), "flat", or "glass" (a pyramid of panes).
export function fghLantern(K: FghKit, R: FghQuadR, y0: number, foot: number, y1: number, o: { top?: "hip" | "ridge" | "flat" | "glass"; rise?: number; c?: number; roof?: number; over?: number; nb?: number } = {}) {
  const [p0, p1, n0, n1] = R, w = p1 - p0, l = n1 - n0, c = o.c ?? K.bar, top = o.top ?? "hip", e = o.over ?? 0.22, rise = o.rise ?? Math.min(w, l) * 0.35; if (w < 0.6 || l < 0.6) return; fghBox(K, p0, p1, n0, n1, y0, y1, c, "fblr"); const at = (k: string) => [...K.planes].reverse().find((q) => q.k === k)!.at, g = 0.13;
  fghGlaze(K, K.F, -at("f"), p0 + g, p1 - g, foot, y1 - 0.1, o.nb ?? sbRound(w / 0.9, 2, 8), FGH_SKY); fghGlaze(K, houseEnd(K, 0), -at("l"), n0 + g, n1 - g, foot, y1 - 0.1, sbRound(l / 0.9, 2, 7), FGH_SKY); fghGlaze(K, houseEnd(K, 1), at("r") - K.w, n0 + g, n1 - g, foot, y1 - 0.1, sbRound(l / 0.9, 2, 7), FGH_SKY); kitFine(K, () => sbWall(K.F, p0 + g, -at("b") - 0.03, p1 - g, -at("b") - 0.03, 0, -1, foot, y1 - 0.1, FGH_SKY, -5));
  const rc = o.roof ?? K.roof; if (top === "flat") { fghBox(K, p0 - e, p1 + e, n0 - e, n1 + e, y1, y1 + 0.18, K.trim, "fblrt", shade(rc, 1.05)); kitFine(K, () => fghBox(K, p0 - e, p1 + e, n0 - e, n1 + e, y1, y1 + 0.18, K.trim, "u")); return; }
  if (top === "ridge") { fghLid(K, w > l ? "P" : "N", w > l ? houseGable(n0, n1, y1, rise) : houseGable(p0, p1, y1, rise), w > l ? p0 : n0, w > l ? p1 : n1, { fo: 0.15, bo: 0.15, e0: e, e1: e, th: 0.1, c: rc, end: c, rows: false }); return; }
  if (top === "hip") { fghHip(K, R, y1, rise, e, rc); return; } const q = Math.min(w, l) / 2, X: FghQuadR = [p0 + 0.04, p1 - 0.04, n0 + 0.04, n1 - 0.04], H: FghQuadR = [p0 + q, p1 - q, n0 + q, n1 - q]; fghBox(K, p0 - 0.07, p1 + 0.07, n0 - 0.07, n1 + 0.07, y1 - 0.02, y1 + 0.1, K.trim, "fblrt"); fghTaper(K, X, y1 + 0.1, H, y1 + 0.1 + rise, FGH_SKY, { glass: true });
}
export const fghFoot = (K: FghKit) => (V: FghWall) => fghBand(K, V, SB_G, SB_G + 0.5, K.two);
export type FgsP = readonly [x: number, y: number];
export const FGS_FH = 3.2, FGS_Y1 = SB_G + 4.25;   // a storey, and the top of a shop's ground floor
export const FGS_STEEL = 0x3a4248, FGS_BLOCK = 0xa9d0da;
export const FGS_PLATE: SbCrop = [sbVar(FACADE.VICT_SHOPWIN, 3), 6, 26, 122, 70];   // the plain part of a shop window
export interface FgsKit {
  b: Building; s: Batch; rnd: Rand; win: number; M: (k: number) => number; Mi: (k: number, n: number) => number; k: number;
  F: SbFace; L: number; d: number; up: number; E: Entry | null; cell: number;   // (`win`: the tile of a side with windows on a gap; `up`: the storeys over the ground floor)
  big: boolean;    // whether it is a wide building, whose windows are drawn with fewer pieces
  t: number; k0: number; k1: number;   // the door's middle on the front, and the stretch the entrance takes
  far: 0 | 1;      // the end with more room beside the door: 0 the left, 1 the right
  c: number; trim: number; line: number; dark: number; accent: number; roof: number;   // the wall, its trim, a trim that stands out from the wall, a dark one, the door's colour and the roof's
}
export function fgsStart(b: Building, s: Batch, rnd: Rand, kinds: number): FgsKit {
  const { M, Mi } = sbModel(b), F = sbFace(b, s, sbLot(b), 0), E = entryOf(b), t = b.door - b.a0, L = F.L, c = lerpColor(b.wall, 0xf2eada, kitGrey(b.wall) < 130 ? 0.2 : 0.08), light = kitGrey(c) > 135, dark = kitGrey(b.trim) < 110 ? b.trim : FGS_STEEL;
  return { b, s, rnd, win: FACADE.VICT_SASH, M, Mi, k: Mi(1, kinds), F, L, d: b.d, up: b.floors - 1, big: L > 13, E, cell: Math.floor(rnd() * 40), t, k0: E ? E.keep[0] - b.a0 : t - 1.32, k1: E ? E.keep[1] - b.a0 : t + 1.32, far: t < L / 2 ? 1 : 0,
    c, trim: b.trim, line: light ? dark : kitGrey(b.trim) > 150 ? b.trim : 0xece4d2, dark, accent: b.accent, roof: b.roof };
}
// Glass drawn by fn, given its colour: most of it is lit after dark, and which is a matter of the window's number.
export function fgsGlass(K: FgsKit, fn: (c: number) => void, c = -1, share = 0.86) { const n = K.cell++, h = (i: number) => hash2(K.b.model, n, i, 0xf6); shopLit(K.s, h(1) < share ? -5 : -1, () => fn(c < 0 ? SHOP_DAY[Math.floor(h(2) * 4)] : c)); }

// ---- pieces -------------------------------------------------------------------------------------------
// A convex outline [t, y] on a face, in a plain colour or (`k`) filled with a crop of a tile.
export function fgsPoly(F: SbFace, P: readonly FgsP[], o: number, c: number, k?: SbCrop, cell = 0) {
  const { s } = F, xs = P.map((p) => p[0]), ys = P.map((p) => p[1]), t0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - t0 || 1, h = Math.max(...ys) - y0 || 1;
  for (let i = 1; i + 1 < P.length; i++) {
    const T = [P[0], P[i], P[i + 1]], m = s.mark(); if (Math.abs((T[1][0] - T[0][0]) * (T[2][1] - T[0][1]) - (T[2][0] - T[0][0]) * (T[1][1] - T[0][1])) < 1e-4) continue;
    sbTri(F, [T[0][0], o, T[0][1]], [T[1][0], o, T[1][1]], [T[2][0], o, T[2][1]], [0, 1, 0], c); const A = k && s.view().aux; if (!A) continue;
    // (sbTri may turn the triangle over, so its second corner is looked up where it was written.)
    const [x, z] = sbPt(F, T[1][0], o), pos = s.view().pos, order = Math.abs(pos[m * 3 + 3] - x) + Math.abs(pos[m * 3 + 4] - T[1][1]) + Math.abs(pos[m * 3 + 5] - z) < 1e-3 ? [0, 1, 2] : [0, 2, 1];
    order.forEach((q, j) => { A[(m + j) * 3] = cell + (k![1] + (k![3] - k![1]) * (T[q][0] - t0) / w) / 128; A[(m + j) * 3 + 1] = 1 - (k![4] - (k![4] - k![2]) * (T[q][1] - y0) / h) / 128; A[(m + j) * 3 + 2] = k![0]; });
  }
}
// A bar along a face from y0 to y1, `out` proud. It turns a street corner, where the side's bar meets it. `parts`: its front, ends, top and underside; all but `keep` go when far off.
export function fgsBar(F: SbFace, t0: number, t1: number, y0: number, y1: number, out: number, c: number, parts = "fetu", keep = "", back = 0) {
  out = shopOut(F, y0, out); if (out - back < 0.012) return; const w0 = F.c0 && t0 < 0.02, w1 = F.c1 && t1 > F.L - 0.02, a = w0 ? -out : Math.max(t0, 0.026), z = w1 ? F.L + out : Math.min(t1, F.L - 0.026), a1 = w0 && F.which ? 0 : a, z1 = w1 && F.which ? F.L : z;
  if (z - a < 0.02) return;
  const draw = (p: string) => {
    if (p === "f") sbQ(F, a, z, out, y0, y1, c); if (p === "t") sbFlat(F, a1, z1, back, out, y1, shade(c, 1.06)); if (p === "u") sbFlat(F, a1, z1, back, out, y0, shade(c, 0.7), -1);
    if (p === "e") { if (!w0) sbWall(F, a, back, a, out, -1, 0, y0, y1, shade(c, 0.9)); if (!w1) sbWall(F, z, back, z, out, 1, 0, y0, y1, shade(c, 0.9)); }
  };
  for (const p of parts) if (keep.includes(p)) draw(p); else kitFineIn(F.s, () => draw(p));
}
// The same course on every front.
export const fgsCourse = (fs: SbFace[], y: number, c: number, h = 0.2, out = 0.14, keep = "") => { for (const F of fs) fgsBar(F, 0, F.L, y - h, y, out, c, "fetu", keep); };
// A free-standing block: its front, sides, back and top.
export function fgsBlock(F: SbFace, t0: number, t1: number, o0: number, o1: number, y0: number, y1: number, c: number, top = c) {
  sbQ(F, t0, t1, o1, y0, y1, c); sbWall(F, t0, o0, t0, o1, -1, 0, y0, y1, c); sbWall(F, t1, o0, t1, o1, 1, 0, y0, y1, c); sbWall(F, t0, o0, t1, o0, 0, -1, y0, y1, c); sbFlat(F, t0, t1, o0, o1, y1, top);
}
// A shape turned round an upright axis at (t, o) in `n` flat sides, through rings [radius, height] from the bottom up.
export function fgsTurn(F: SbFace, t: number, o: number, n: number, rings: readonly FgsP[], c: number | ((ring: number, i: number) => number), rot = Math.PI / n, only?: (i: number) => boolean) {
  const at = (r: number, y: number, i: number): SbP3 => { const g = rot + 2 * Math.PI * i / n; return [t + Math.cos(g) * r, o + Math.sin(g) * r, y]; };
  for (let j = 1; j < rings.length; j++) for (let i = 0; i < n; i++) {
    if (only && !only(i)) continue; const [r0, y0] = rings[j - 1], [r1, y1] = rings[j], g = rot + 2 * Math.PI * (i + 0.5) / n, h: SbP3 = [Math.cos(g) * (y1 - y0 || 1e-3), Math.sin(g) * (y1 - y0 || 1e-3), r0 - r1], q = typeof c === "number" ? c : c(j - 1, i);
    if (Math.abs(r1 - r0) < 1e-6 && Math.abs(y1 - y0) < 1e-6) continue; if (r1 < 0.01) sbTri(F, at(r0, y0, i), at(r0, y0, i + 1), [t, o, y1], h, q); else if (r0 < 0.01) sbTri(F, at(r1, y1, i), at(r1, y1, i + 1), [t, o, y0], h, q); else sbSlope(F, at(r0, y0, i), at(r0, y0, i + 1), at(r1, y1, i + 1), at(r1, y1, i), h, q);
  }
}

// ---- windows -------------------------------------------------------------------------------------------
type FgsShape = "flat" | "seg" | "round";
// The outline of an opening w wide from y0 to y1, `grow` m larger all round but at its foot.
export function fgsOutline(m: number, w: number, y0: number, y1: number, shape: FgsShape, grow = 0, n = 6): FgsP[] {
  const h = w / 2 + grow, rise = shape === "flat" ? 0 : shape === "seg" ? w * 0.2 : Math.min(w / 2, (y1 - y0) * 0.8), ys = y1 - rise, r = rise + grow, foot: FgsP[] = [[m - h, y0], [m + h, y0]]; if (shape === "flat") return [...foot, [m + h, y1 + grow], [m - h, y1 + grow]];
  const g = shape === "seg" ? 4 : n; return [...foot, ...Array.from({ length: g + 1 }, (_, i): FgsP => shape === "seg" ? [m + h - 2 * h * i / g, ys + r * (1 - (2 * i / g - 1) ** 2)] : [m + Math.cos(Math.PI * i / g) * h, ys + Math.sin(Math.PI * i / g) * r])];
}
export interface FgsWinOpt { shape?: FgsShape; frame?: number; sill?: number; crop?: SbCrop; glow?: boolean; tone?: number; bars?: readonly [number, number]; bar?: number; grow?: number; o?: number; share?: number }
// A window w wide from y0 to y1 on a wall: a crop of the atlas, or (`glow`) a great light that turns gold after dark, with bars [across, up].
export function fgsWin(K: FgsKit, F: SbFace, m: number, w: number, y0: number, y1: number, o: FgsWinOpt = {}) {
  const { s } = K, shape = o.shape ?? "flat", n = w > 3 ? 8 : w < 1.7 || K.big || F.which ? 4 : 6, P = fgsOutline(m, w, y0, y1, shape, 0, n), at = o.o ?? 0; if (w < 0.35 || y1 - y0 < 0.4) return;
  if (o.glow) fgsGlass(K, (c) => fgsPoly(F, P, at + SHOP_PANE, c), o.tone, o.share); else if (shape === "flat") sbPic(F, m - w / 2, m + w / 2, at + SHOP_PANE, y0, y1, o.crop ?? SB_SASH, 0xffffff, K.cell++); else fgsPoly(F, P, at + SHOP_PANE, 0xffffff, o.crop ?? SB_SASH, K.cell++);
  kitFineIn(s, () => {
    if (o.frame !== undefined) fgsPoly(F, fgsOutline(m, w, y0, y1, shape, o.grow ?? 0.16, n), at + SHOP_FRAME, o.frame);
    if (o.sill !== undefined) { sbQ(F, m - w / 2 - 0.16, m + w / 2 + 0.16, at + 0.1, y0 - 0.17, y0, o.sill); if (!K.big) sbFlat(F, m - w / 2 - 0.16, m + w / 2 + 0.16, 0, at + 0.1, y0, shade(o.sill, 1.1)); }
    if (o.bars) { const c = o.bar ?? K.dark, e = w > 2.6 ? 0.055 : 0.035, r = w / 2, ys = shape === "round" ? Math.max(y0, y1 - r) : y1, [a, u] = o.bars; for (let i = 1; i < a; i++) { const x = -r + w * i / a, top = shape === "round" ? ys + Math.sqrt(Math.max(0, r * r - x * x)) * 0.94 : shape === "seg" ? y1 - w * 0.2 * (x / r) ** 2 - 0.03 : y1; sbQ(F, m + x - e, m + x + e, at + SHOP_BARS, y0, top, c); } for (let i = 1; i <= u; i++) { const y = y0 + (ys - y0) * i / (shape === "round" ? u : u + 1); if (y < ys + 0.01) sbQ(F, m - r, m + r, at + SHOP_BARS + 0.014, y - e, y + e, c); } }
  });
}
// `n` windows evenly over t0..t1. On the front, a window that would stand in the entrance starts over it.
export function fgsRank(K: FgsKit, F: SbFace, t0: number, t1: number, n: number, w: number, y0: number, y1: number, o: FgsWinOpt | ((i: number) => FgsWinOpt) = {}) {
  const e = (t1 - t0) / n, W = Math.min(w, e - 0.36); if (n < 1) return; for (let i = 0; i < n; i++) { const m = t0 + e * (i + 0.5), hit = !F.which && F.n < K.F.n + 0.02 && m + F.a - K.F.a - W / 2 < K.k1 + 0.3 && m + F.a - K.F.a + W / 2 > K.k0 - 0.3, f = hit ? Math.max(y0, (K.E ? K.E.top : SB_G + 2.6) + 0.85) : y0; if (y1 - f > 0.7) fgsWin(K, F, m, W, f, y1, typeof o === "function" ? o(i) : o); }
}
// The same on each of `floors` storeys, their sills at y0 and FGS_FH apart.
export function fgsRows(K: FgsKit, F: SbFace, t0: number, t1: number, n: number, w: number, y0: number, h: number, floors: number, o: FgsWinOpt = {}) { for (let f = 0; f < floors; f++) fgsRank(K, F, t0, t1, n, w, y0 + FGS_FH * f, y0 + FGS_FH * f + h, K.big && f < floors - 1 ? { ...o, shape: "flat" } : o); }
// An upright pier on a face. In the entrance's stretch it starts over the door.
export function fgsPier(K: FgsKit, F: SbFace, m: number, w: number, y0: number, y1: number, out: number, c: number, keep = "", cap = 0) {
  const u = m + F.a - K.F.a, hit = !F.which && F.n < K.F.n + 0.02 && u - w / 2 < K.k1 + 0.16 && u + w / 2 > K.k0 - 0.16, f = hit ? Math.max(y0, (K.E ? K.E.top : SB_G + 2.6) + 0.7) : y0, a = Math.max(m - w / 2, 0.045), z = Math.min(m + w / 2, F.L - 0.045); if (z - a < 0.1 || y1 - f < 0.2) return; fgsBar({ ...F, c0: false, c1: false }, a, z, f, y1, out, c, "fet", keep);
  if (cap) kitFineIn(K.s, () => fgsBlock(F, Math.max(0.015, a - 0.06), Math.min(F.L - 0.015, z + 0.06), -0.3, shopOut(F, y1, out) + 0.06, y1, y1 + cap, K.line));
}

// ---- roofs ---------------------------------------------------------------------------------------------
// A glazed quad p q r v (p-q its foot) over a frame already drawn, `n` panes along it and `m` up.
export function fgsPanes(K: FgsKit, F: SbFace, p: SbP3, q: SbP3, r: SbP3, v: SbP3, h: SbP3, n: number, m = 1, o: { edge?: number; tone?: number; bar?: number; share?: number } = {}) {
  const sub = (a: SbP3, b: SbP3): SbP3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], len = (a: SbP3) => Math.hypot(...a), u = sub(q, p), w = sub(v, p), N0: SbP3 = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l0 = len(N0) || 1, k = N0[0] * h[0] + N0[1] * h[1] + N0[2] * h[2] < 0 ? -1 / l0 : 1 / l0;
  const at = (x: number, y: number, up: number): SbP3 => [0, 1, 2].map((i) => (p[i] * (1 - x) + q[i] * x) * (1 - y) + (v[i] * (1 - x) + r[i] * x) * y + N0[i] * k * up) as unknown as SbP3, W = len(u), H = len(w), e = o.edge ?? 0.16; if (W < 2.4 * e || H < 2.4 * e) return; const a = e / W, c = e / H, quad = (x0: number, x1: number, y0: number, y1: number, up: number, col: number) => sbSlope(F, at(x0, y0, up), at(x1, y0, up), at(x1, y1, up), at(x0, y1, up), h, col);
  fgsGlass(K, (col) => quad(a, 1 - a, c, 1 - c, 0.03, col), o.tone, o.share); kitFineIn(K.s, () => { const b = o.bar ?? FGS_STEEL; for (let i = 1; i < n; i++) { const x = a + (1 - 2 * a) * i / n, z = 0.04 / W; quad(x - z, x + z, c, 1 - c, 0.05, b); } for (let i = 1; i < m; i++) { const y = c + (1 - 2 * c) * i / m, z = 0.04 / H; quad(a, 1 - a, y - z, y + z, 0.066, b); } });
}
// What a length of a roof's outline is: roofing, glass, or wall.
export type FgsLen = 0 | 1 | 2;
interface FgsProfOpt { along?: boolean; roof?: number; wall?: number; base?: number; ends?: string; over?: readonly [number, number]; verge?: number; pane?: number; rows?: number; edge?: number; share?: number }
// A roof whose outline P runs from the left end to the right, drawn back from e0 (the front) to e1; or (`along`) from the front to the back, x being metres behind the face, drawn from t = e0 to t = e1.
// Its ends are walled from `base` up to the outline (`ends`: "0", "1" or both), and its roofing passes them by `over`. An outline may start before the wall, at x < 0, as an eave.
export function fgsProf(K: FgsKit, F: SbFace, P: readonly FgsP[], e0: number, e1: number, len: (i: number) => FgsLen, o: FgsProfOpt = {}) {
  const { s } = K, al = !!o.along, at = (p: FgsP, e: number): SbP3 => (al ? [e, -p[0], p[1]] : [p[0], e, p[1]]), roof = o.roof ?? K.roof, wall = o.wall ?? K.c, base = o.base ?? Math.min(...P.map((p) => p[1])), dir = e1 > e0 ? 1 : -1, ends = o.ends ?? "01", v0 = o.over?.[0] ?? 0, v1 = o.over?.[1] ?? 0, a = e0 - dir * v0, z = e1 + dir * v1, verge = o.verge ?? K.line;
  for (let i = 1; i < P.length; i++) {
    const p = P[i - 1], q = P[i], dx = q[0] - p[0], dy = q[1] - p[1], kind = len(i - 1), n: SbP3 = al ? [0, dy, dx] : [-dy, 0, dx], c = kind === 2 ? wall : kind === 1 ? FGS_STEEL : i % 2 ? roof : shade(roof, 1.07); if (Math.hypot(dx, dy) < 0.02) continue;
    const A = kind && Math.abs(dx) < 0.01 ? e0 : a, Z = kind && Math.abs(dx) < 0.01 ? e1 : z; sbSlope(F, at(p, A), at(p, Z), at(q, Z), at(q, A), n, c);
    if (kind === 1) { const W = Math.abs(e1 - e0); fgsPanes(K, F, at(p, e0), at(p, e1), at(q, e1), at(q, e0), n, sbRound(W / (o.pane ?? (K.big ? 2 : 1.3)), 2, 16), o.rows ?? 1, { edge: Math.min(o.edge ?? 0.16, Math.hypot(dx, dy) * 0.16), share: o.share }); }
    if (al && q[0] < 0.01) { kitFineIn(s, () => { sbSlope(F, [a, -p[0], p[1] - 0.14], [z, -p[0], p[1] - 0.14], [z, -0.012, q[1] - 0.14], [a, -0.012, q[1] - 0.14], [0, 0, -1], shade(roof, 0.55)); }); sbQ(F, a, z, -p[0] + 0.003, p[1] - 0.16, p[1] + 0.01, verge); kitFineIn(s, () => { for (const [x, k] of [[a, -dir], [z, dir]]) sbSlope(F, [x, -p[0], p[1] - 0.16], [x, 0, q[1] - 0.16], [x, 0, q[1]], [x, -p[0], p[1]], [k, 0, 0], verge); }); continue; }   // (the eave)
    if (dx > 0.01) for (const [e, k, id] of [[e0, -dir, "0"], [e1, dir, "1"]] as const) if (ends.includes(id)) { const f = Math.abs(e) > 0.005 ? base - 0.06 : base, T = ([[p[0], f], [q[0], f], [q[0], q[1]], [p[0], p[1]]] as FgsP[]).filter((x, j) => j < 2 || x[1] > f + 0.004); for (let j = 1; j + 1 < T.length; j++) sbTri(F, at(T[0], e), at(T[j], e), at(T[j + 1], e), al ? [k, 0, 0] : [0, k, 0], wall); }
    for (const [v, e, k] of [[v0, a, -dir], [v1, z, dir]] as const) if (v > 0.03 && dx > 0.01) kitFineIn(s, () => { const f = 0.16, x = e + k * 0.004, w = e - k * v; sbSlope(F, at([p[0], p[1] - f], x), at([q[0], q[1] - f], x), at(q, x), at(p, x), al ? [k, 0, 0] : [0, k, 0], verge); if (v > 0.12 || Math.abs(dy) > dx) sbSlope(F, at([p[0], p[1] - f], x), at([q[0], q[1] - f], x), at([q[0], q[1] - f], w), at([p[0], p[1] - f], w), al ? [0, -dy, -dx] : [dy, 0, -dx], shade(roof, 0.55)); });
  }
  // (Where the outline starts or ends just inside a wall it goes on down behind it, and so do its end walls. No slit is left over the wall's top.)
  for (const [p, k] of [[P[0], -1], [P[P.length - 1], 1]] as const) if (p[0] >= 0 && Math.abs(p[1] - base) < 0.06) sbSlope(F, at([p[0], base - 0.06], e0), at([p[0], base - 0.06], e1), at(p, e1), at(p, e0), al ? [0, -k, 0] : [k, 0, 0], wall);
  // (What stands past the ends of a roof is closed where its slope begins and where it ends.)
  kitFineIn(s, () => { for (let i = 1; i < P.length; i++) if (Math.abs(P[i][0] - P[i - 1][0]) > 0.01) for (const [p, r, k] of [[P[i - 1], P[i - 2], -1], [P[i], P[i + 1], 1]] as const) if (!r || Math.abs(r[0] - p[0]) < 0.01) for (const [v, e, x] of [[v0, e0, a], [v1, e1, z]] as const) if (v > 0.03 && !(al && !r)) sbSlope(F, at([p[0], p[1] - 0.16], e), at([p[0], p[1] - 0.16], x), at(p, x), at(p, e), al ? [0, -k, 0] : [k, 0, 0], verge); });
}
export interface FgsBox { F: SbFace; S: SbFace[]; Q: number; w: number; a: number; z: number; y: number }   // (its front, its other fronts, its depth, its stretch of the front and its top)
// A box over a..z of the front, `set` m behind it and `back` m deep at most, from y0 to y1.
export function fgsBox(K: FgsKit, a: number, z: number, y0: number, y1: number, o: { c?: number; set?: number; back?: number } = {}): FgsBox {
  const { b, s } = K, R = sbLot(b), set = o.set ?? 0, c = o.c ?? K.c, ends = [a < 0.02, z > K.L - 0.02], P = { a0: R.a0 + a, a1: R.a0 + z, n0: R.n0 + set, n1: Math.min(R.n1, R.n0 + (o.back ?? 99)) }, B: Building = { ...b, flank: [ends[0] ? b.flank[0] : "party", ends[1] ? b.flank[1] : "party"] }, Q = P.n1 - P.n0;
  sbBody(B, s, P, y0, y1, c, [], 0, y1 - y0 > 2.4 && Q > 5 ? K.win : -1, Math.max(1, Math.round((y1 - y0) / 3.3)));
  const F = shopSub(K.F, a, z, set); kitFineIn(s, () => sbFlat(F, 0, z - a, -Q, 0, y1 - 0.05, shade(c, 0.85)));   // (its top is closed: a roof on it stands a little inside its walls, and reaches down past this)
  return { F, S: sbFronts(B).slice(1).map((k) => sbFace(B, s, P, k)), Q, w: z - a, a, z, y: y1 };
}
// A low wall with a thickness along the front of a box, its top running through `line` [t, y] from its foot at y.
export function fgsHead(K: FgsKit, F: SbFace, line: readonly FgsP[], y: number, c: number, cope: number, th = 0.3, lip = 0.16) {
  const { s } = K, o = 0.05; for (let i = 1; i < line.length; i++) {
    const [t0, h0] = line[i - 1], [t1, h1] = line[i]; if (Math.abs(t1 - t0) < 0.012) { sbWall(F, t0, -th, t0, 0, h1 > h0 ? -1 : 1, 0, Math.min(h0, h1), Math.max(h0, h1), shade(c, 0.92)); continue; }
    fgsPoly(F, ([[t0, y], [t1, y], [t1, h1], [t0, h0]] as FgsP[]).filter((p, j) => j < 2 || p[1] > y + 0.004), 0, c); sbSlope(F, [t0, -th, h0], [t1, -th, h1], [t1, o, h1], [t0, o, h0], [0, 0, 1], cope);
    kitFineIn(s, () => { fgsPolyBack(F, [[t0, y], [t1, y], [t1, h1], [t0, h0]], -th, shade(c, 0.84)); if (lip) sbSlope(F, [t0, o, h0 - lip], [t1, o, h1 - lip], [t1, o, h1], [t0, o, h0], [0, 1, 0], cope); });
  }
  for (const [[t, h], k] of [[line[0], -1], [line[line.length - 1], 1]] as const) if (h > y + 0.05) { sbWall(F, t, -th, t, 0, k, 0, y, h, shade(c, 0.94)); if (lip) kitFineIn(s, () => sbWall(F, t, 0, t, o, k, 0, h - lip, h, cope)); }
}
const fgsPolyBack = (F: SbFace, P: readonly FgsP[], o: number, c: number) => sbSlope(F, [P[0][0], o, P[0][1]], [P[1][0], o, P[1][1]], [P[2][0], o, P[2][1]], [P[3][0], o, P[3][1]], [0, -1, 0], c);
// A flat roof on a box with a parapet h tall on its fronts, the main one's top running through `line` if there is one, and a kerb round the rest.
export function fgsDeck(K: FgsKit, V: FgsBox, h: number, o: { line?: readonly FgsP[]; c?: number; cope?: number } = {}) {
  const { F, S, Q, w, y } = V, c = o.c ?? K.c, cope = o.cope ?? K.line, e = 0.014, on = (k: number) => S.some((G) => G.which === k), q = 0.3, r = Math.min(0.34, h - 0.022); sbFlat(F, e, w - e, e - Q, -e, y + 0.02, shade(K.roof, 0.94)); fgsHead(K, F, o.line ?? [[0, y + h], [w, y + h]], y, c, cope);
  for (const G of S) fgsHead(K, shopSub(G, 0.31, G.L), [[0, y + h - 0.012], [G.L - 0.31, y + h - 0.012]], y, c, cope);
  for (const k of [1, 2]) if (!on(k)) { const t = k === 1 ? e : w - e, u = k === 1 ? q : w - q, n = k === 1 ? -1 : 1; sbWall(F, t, e - Q, t, -0.3, n, 0, y - 0.06, y + r, shade(c, 0.92)); kitFineIn(K.s, () => { sbWall(F, u, q - Q, u, -0.3, -n, 0, y, y + r, shade(c, 0.8)); sbFlat(F, Math.min(t, u), Math.max(t, u), q - Q, -0.3, y + r, cope); }); }
  sbWall(F, e, e - Q, w - e, e - Q, 0, -1, y - 0.06, y + r, shade(c, 0.9)); kitFineIn(K.s, () => { sbWall(F, q, q - Q, w - q, q - Q, 0, 1, y, y + r, shade(c, 0.8)); sbFlat(F, e, w - e, e - Q, q - Q, y + r + 0.01, cope); });
}

// ---- ground floors --------------------------------------------------------------------------------------
type FgsFill = "shop" | "plate" | "gate" | "steel" | "block";
interface FgsBaseOpt { y1?: number; head?: number; pitch?: number; pier?: number; shape?: FgsShape; c?: number; riser?: number; riserC?: number; rec?: number; fill?: (i: number, n: number) => FgsFill; most?: number; side?: number; frame?: number; gate?: number }
// A shop's ground floor: its body, and on each front its piers, the openings between them laid out from each end to the door's bay, the wall over them, and the entrance.
export function fgsBase(K: FgsKit, o: FgsBaseOpt = {}): SbFace[] {
  const { b, s, E } = K, y1 = o.y1 ?? FGS_Y1, head = o.head ?? 3.05, pitch = o.pitch ?? 3.2, fr = sbFronts(b), rec = o.rec ?? 0.34, c = o.c ?? K.c, yh = SB_G + head, R = sbLot(b), S = fr.slice(1).map((k) => sbFace(b, s, R, k)), old = b.year < 1932; sbGround(b, s, R, SB_G, y1, c, fr, rec + 0.06, K.win);
  kitFineIn(s, () => { for (const [k, t] of [[1, 0], [2, K.L]] as const) if (!fr.includes(k)) sbWall(K.F, t, -rec - 0.06, t, 0, k === 1 ? -1 : 1, 0, SB_G, y1, c); });
  for (const F of [K.F, ...S]) {
    const L = F.L, front = !F.which, segs: [number, number][] = [], shape = o.shape ?? "flat"; if (front) { let d0 = Math.max(0, K.k0 - 0.12), d1 = Math.min(L, K.k1 + 0.12); if (d0 < 1.3) d0 = 0; if (L - d1 < 1.3) d1 = L; if (d0 > 0) segs.push([0, d0]); if (d1 < L) segs.push([d1, L]); sbCutWall(b, F, d0, d1, SB_G, y1, c); } else { const cut = E && E.n > b.n0 + 0.1 && Math.abs(K.t - (F.which === 1 ? 0 : K.L)) < 3.4 ? E.n - b.n0 + 0.4 : 0; if (cut) sbQ(F, 0, cut, 0, SB_G, y1, c); segs.push([cut, L]); }
    segs.forEach(([s0, s1], si) => {
      const by0 = s0 > 0, by1 = s1 < L, len = s1 - s0, n = sbRound(len / (front ? pitch : o.side ?? Math.max(4.4, pitch * 1.3)), 1, front ? o.most ?? 6 : 3), p = len / n, pw = Math.min(o.pier ?? 0.45, p * 0.4); let at = s0; sbQ(F, s0, s1, 0, yh, y1, c);
      for (let i = 0; i < n; i++) {
        const a = s0 + p * i + (i ? pw / 2 : by0 ? 0.1 : pw), z = s0 + p * (i + 1) - (i < n - 1 ? pw / 2 : by1 ? 0.1 : pw), m = (a + z) / 2, w = z - a, x0 = at; if (w < 0.3) continue; kitFineIn(s, () => { if (a - x0 > 0.012) sbQ(F, x0, a, 0, SB_G, yh, c); }); at = z;
        const fill = o.fill?.(i + si, n) ?? (old ? "shop" : "plate"), rise = fill === "gate" ? 0 : o.riser ?? 0, foot = SB_G + rise, q = w > 5.2 ? 2 : 1;
        if (fill === "gate") fgsDoors(K, F, a, z, SB_G, yh, o.gate ?? K.accent, -rec); else if (fill === "block") { fgsGlass(K, (g) => sbQ(F, a, z, -rec, foot, yh, g, -5), FGS_BLOCK, 1); kitFineIn(s, () => { const e = sbRound(w / 0.7, 2, 6); for (let j = 1; j < e; j++) sbQ(F, a + w * j / e - 0.025, a + w * j / e + 0.025, -rec + 0.015, foot, yh, 0xe8ecea); for (let j = 1; j < 4; j++) sbQ(F, a, z, -rec + 0.03, foot + (yh - foot) * j / 4 - 0.025, foot + (yh - foot) * j / 4 + 0.025, 0xe8ecea); }); }
        else for (let j = 0; j < q; j++) sbPic(F, a + w * j / q, a + w * (j + 1) / q, -rec, foot, yh, fill === "shop" ? sbOldShop(b.shop + i + si) : fill === "steel" ? SB_STEEL : (b.shop + i + si) % 3 ? FGS_PLATE : sbOldShop(b.shop + i), 0xffffff, K.cell + i + si * 5 + j);
        if (fill === "plate") kitFineIn(s, () => { const e = sbRound(w / 1.5, 1, 4); for (let j = 1; j < e; j++) sbQ(F, a + w * j / e - 0.03, a + w * j / e + 0.03, -rec + 0.02, foot, yh, K.dark); });
        if (rise) { sbQ(F, a, z, -rec + 0.12, SB_G, foot, o.riserC ?? shade(c, 0.8)); kitFineIn(s, () => sbFlat(F, a, z, -rec, -rec + 0.12, foot, shade(o.riserC ?? c, 1.15))); }
        kitFineIn(s, () => {
          for (const [t, k] of [[a, 1], [z, -1]] as const) sbWall(F, t, -rec, t, 0, k, 0, SB_G, yh, shade(c, 0.72)); if (shape === "flat") sbFlat(F, a, z, -rec, 0, yh, shade(c, 0.55), -1);
          else { const P = fgsOutline(m, w, SB_G, yh - 0.02, shape === "round" && w > head ? "seg" : shape, 0, K.big ? 4 : 6).slice(2); for (let j = 1; j < P.length; j++) fgsPoly(F, [[P[j][0], P[j][1]], [P[j - 1][0], P[j - 1][1]], [P[j - 1][0], yh], [P[j][0], yh]], 0, c); }
          if (o.frame !== undefined && front) sbQ(F, a - 0.08, z + 0.08, 0.05, yh, yh + 0.2, o.frame);
        });
        if (b.done.includes("awning")) { const y = Math.max(SB_LOW, yh), u = shopOut(F, y, 1.1); if (u > 0.4) for (const [h, k] of [[0.7, 1], [0.67, -1]]) sbSlope(F, [a - 0.05, u, y], [z + 0.05, u, y], [z + 0.05, 0.1, y + h], [a - 0.05, 0.1, y + h], [0, k, k], k > 0 ? K.accent : shade(K.accent, 0.55)); }
      }
      const x1 = at; kitFineIn(s, () => { if (s1 - x1 > 0.012) sbQ(F, x1, s1, 0, SB_G, yh, c); });
    });
    if (front) fgsEnter(K, y1, c);
  }
  return [K.F, ...S];
}
export const fgsEnter = (K: FgsKit, y1: number, c: number) => kitFineIn(K.s, () => { if (K.E) drawEntry(K.s, K.b, { wood: K.line, wall: shade(c, 0.76), stone: 0xc4bcac }); else sbEntry(K.b, K.F, K.t, "plain", y1); });
// A pair of boarded doors.
export function fgsDoors(K: FgsKit, F: SbFace, a: number, z: number, y0: number, y1: number, c: number, o: number) { const w = z - a; sbQ(F, a, z, o, y0, y1, c); kitFineIn(K.s, () => { const e = K.big ? 2 : sbRound(w / 0.8, 2, 6); for (let j = 1; j < e; j++) sbQ(F, a + w * j / e - 0.03, a + w * j / e + 0.03, o + 0.014, y0, y1, shade(c, 0.62)); for (const y of [y0 + 0.5, y1 - 0.7]) sbQ(F, a + 0.05, z - 0.05, o + 0.03, y, y + 0.16, shade(c, 0.56)); }); }
export interface FgtKit {
  b: Building; s: Batch; M: (k: number) => number; Mi: (k: number, n: number) => number;
  R: SbRect; G: SbFace; F: SbFace;   // the lot, its front from a0, and the same front from the design's own end
  w: number; d: number; fr: number[]; cell: number; flip: boolean;
  fl: Flank[]; e: number[];          // what stands at t = 0 and at t = w, and how far a piece high up may pass each
  wall: number; trim: number; accent: number; roof: number; two: number; pale: number; warm: number; steel: number; glass: number; stone: number;   // (`two`: a second brick. `steel`: bars. `glass`: lit glass by day)
}

// ---- brickwork ----------------------------------------------------------------------------------------------------
// sbTri, keeping the batch's tag, so that it may shine after dark.
export function fgtTri(F: SbFace, p: SbP3, q: SbP3, r: SbP3, h: SbP3, c: number) { const [P, Q, R, O, H] = [p, q, r, [0, 0], h].map((v) => sbPt(F, v[0], v[1])); F.s.tri(P[0], p[2], P[1], Q[0], q[2], Q[1], R[0], r[2], R[1], c, [H[0] - O[0], h[2], H[1] - O[1]], true); }

// ---- glass that catches the light ---------------------------------------------------------------------------------
export interface FgtPanes { n?: number; m?: number; bar?: number; w?: number; edge?: boolean }   // (`n` panes across and `m` up, between bars of colour `bar`, `w` wide. `edge`: bars down its two ends too)
export const fgtLit = (F: SbFace, p: SbP3, q: SbP3, r: SbP3, h: SbP3, c: number) => { if (Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < 0.02 || Math.hypot(q[0] - r[0], q[1] - r[1], q[2] - r[2]) < 0.02 || Math.hypot(p[0] - r[0], p[1] - r[1], p[2] - r[2]) < 0.02) return; F.s.aux.set(0, 0, KIT_LAMP); fgtTri(F, p, q, r, h, c); F.s.aux.set(0, 0, -1); };
// A sheet of glass with its foot from a to b and its head from d to c, which may meet in a point, facing h. Two triangles from afar.
export function fgtGlass(K: FgtKit, F: SbFace, a: SbP3, b: SbP3, c: SbP3, d: SbP3, h: SbP3, q: FgtPanes = {}, tone = 1) {
  const col = shade(K.glass, tone); fgtLit(F, a, b, c, h, col); fgtLit(F, a, c, d, h, col);
  const at = (u: number, v: number, e: number): SbP3 => [0, 1, 2].map((i) => (a[i] + (b[i] - a[i]) * u) * (1 - v) + (d[i] + (c[i] - d[i]) * u) * v + N[i] * e) as unknown as SbP3, U = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], V = [(c[0] + d[0] - a[0] - b[0]) / 2, (c[1] + d[1] - a[1] - b[1]) / 2, (c[2] + d[2] - a[2] - b[2]) / 2];
  let N = [U[1] * V[2] - U[2] * V[1], U[2] * V[0] - U[0] * V[2], U[0] * V[1] - U[1] * V[0]]; const l = Math.hypot(...N) || 1, k = N[0] * h[0] + N[1] * h[1] + N[2] * h[2] < 0 ? -1 / l : 1 / l; N = N.map((v) => v * k); const L = Math.hypot(...U), H = Math.hypot(...V); if (L < 0.2 || H < 0.2) return;
  const n = q.n ?? 1, m = q.m ?? 1, bar = q.bar ?? K.steel, w = (q.w ?? 0.09) / 2;
  kitFineIn(F.s, () => { for (let i = q.edge ? 0 : 1; i < (q.edge ? n + 1 : n); i++) { const u = Math.max(w / L, Math.min(1 - w / L, i / n)); sbSlope(F, at(u - w / L, 0, 0.03), at(u + w / L, 0, 0.03), at(u + w / L, 1, 0.03), at(u - w / L, 1, 0.03), h, bar); } for (let j = 1; j < m; j++) sbSlope(F, at(0, j / m - w / H, 0.045), at(1, j / m - w / H, 0.045), at(1, j / m + w / H, 0.045), at(0, j / m + w / H, 0.045), h, bar); });
}
export const fgtPanes = (l: number, p = 1.5, most = 8) => sbRound(l / p, 1, most);
// A window on a wall under a head that curves up by `rise` from ys: glass, bars, a ring round it and a sill. 7 triangles from afar, and 5 more with `keep`.
export function fgtArch(K: FgtKit, F: SbFace, t0: number, t1: number, y0: number, ys: number, rise: number, ring: number, q: { o?: number; k?: number; keep?: boolean; n?: number; m?: number; bar?: number; sill?: boolean } = {}) {
  const m = (t0 + t1) / 2, r = (t1 - t0) / 2, o = (q.o ?? 0) + 0.03, S = 6, k = q.k ?? 0.3, bar = q.bar ?? K.steel, E = (i: number, e: number, z: number): SbP3 => { const a = Math.PI * i / S; return [m - Math.cos(a) * (r + e), z, ys + Math.sin(a) * (rise + e)]; };
  if (ys - y0 > 0.02) sbQ(F, t0, t1, o, y0, ys, K.glass, KIT_LAMP); for (let i = 0; i < S; i++) fgtLit(F, [m, o, ys], E(i, 0, o), E(i + 1, 0, o), [0, 1, 0], K.glass);
  const curve = () => { for (let i = 0; i < S; i++) sbSlope(F, E(i, 0, o + 0.055), E(i + 1, 0, o + 0.055), E(i + 1, k, o + 0.055), E(i, k, o + 0.055), [0, 1, 0], shade(ring, i % 2 ? 0.94 : 1.06)); }; if (q.keep) curve(); else kitFineIn(F.s, curve);
  kitFineIn(F.s, () => {
    if (ys - y0 > 0.02) for (const [a, z] of [[t0 - k, t0], [t1, t1 + k]]) sbQ(F, a, z, o + 0.055, y0, ys, ring); if (q.sill !== false) sbBar(F, t0 - k - 0.08, t1 + k + 0.08, y0 - 0.24, y0, o + 0.16, ring, 0, "fet");
    const n = q.n ?? sbRound(r * 2 / 1.35, 1, 6); for (let i = 1; i < n; i++) { const t = t0 + 2 * r * i / n, u = Math.abs(t - m) / r; sbQ(F, t - 0.05, t + 0.05, o + 0.02, y0, ys + rise * Math.sqrt(1 - u * u) - 0.04, bar); }
    const M = q.m ?? sbRound((ys - y0) / 2.3, 1, 4); for (let j = 1; j <= M; j++) { const y = y0 + (ys - y0) * j / M; sbQ(F, t0, t1, o + 0.034, y - (j === M ? 0.09 : 0.05), y + (j === M ? 0.09 : 0.05), bar); }
  });
}
