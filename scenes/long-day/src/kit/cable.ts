// What the cable style's buildings are drawn with, that they call too often to be drawn from a table (docs/building-tables.md).
// Their designs are in src_world/designs/cable/.
import type { Recipe } from "../contents.ts";
import type { Batch } from "../geom.ts";
import type { Rand } from "../rng.ts";
import type { Rect } from "../shapes.ts";
import type { SbCrop, SbFace, SbRect } from "../streetblocks.ts";
import type { Building, Flank } from "../streetbuild.ts";
import type { Entry } from "../streetdoors.ts";
import type { ShopSkin } from "./shop.ts";
import { lerpColor, shade } from "../colour.ts";
import { WALLS } from "../contents.ts";
import { BAY } from "../facade.ts";
import { FACADE } from "../facadetiles.ts";
import { PLACED, toTile } from "../placed.ts";
import { hash2 } from "../rng.ts";
import { SB_G, sbFlat, sbPic, sbPt, sbQ, sbRound, sbSeam, sbSlope, sbTri, sbVar, sbWall, sbWoodDoor } from "../streetblocks.ts";
import { entryCut } from "../streetdoors.ts";
import { hillMix, hillPt } from "./hill.ts";
import { HOUSE_GLASS, houseArc, houseBand, houseEnd, houseEven, houseFlat, houseGlow, houseHi, houseHoleW, houseInsetPast, houseLess, houseLo, houseOut, houseRow, houseTop } from "./house.ts";
import { KIT_LIGHT, kitFine, kitFineIn } from "./kit.ts";
import { SHOP_BARS, SHOP_FRAME, SHOP_PANE, shopBar, shopGlass, shopOutline, shopPoly } from "./shop.ts";

export type CbhSkin = "clap" | "rib" | "tile" | "plain";
export interface CbhHole { a: number; z: number; u: number; v: number; k: string }
export interface CbhWall { F: SbFace; o: number; a: number; z: number; u: number; v: number; H: CbhHole[]; side?: boolean }
export interface CbhKit {
  b: Building; s: Batch; M: (k: number) => number; Mi: (k: number, n: number) => number;
  R: SbRect; F: SbFace; w: number; d: number; rear: number; cell: number;   // (F: the front's face, along p. rear: how far in a roof may reach at the back)
  a: number; z: number; W: number;                             // where the house's body begins and ends along p, and its width
  E: Entry | null; pd: number; q0: number; q1: number;         // the entrance, the door's middle, and the stretch of the front it takes
  near: number;                                                // as far along the front as something may stand out before the wall beside the door
  ky: number; h1: number; fh: number; top: number;             // the height nothing hangs under at the door, the ground floor's ceiling, an upper storey's height, and the walls' top
  ends: readonly [Flank, Flank]; left: boolean; room: number;  // (room: how far something may stand out before the front at the ground)
  held: Held[]; late: (() => void)[];                          // (what stands before a front, and the windows that wait until all of it is known)
  planes: { k: string; at: number; a: number; z: number; u: number; v: number }[]; big: boolean; many: boolean; era: 0 | 1 | 2;   // (era: before 1890, before 1946, and since)
  skin: CbhSkin; boards: boolean;                              // the walls' cladding, and whether they have corner boards and a frieze
  wall: number; two: number; trim: number; hue: number; roof: number; bar: number; stone: number; brick: number;   // the wall, a second wall, the trim, the door's colour, the roof, window frames, stone and the chimneys
}
const CBH_SASH: SbCrop = [sbVar(FACADE.VICT_SASH, 3), 42, 24, 87, 96], CBH_TWO: SbCrop = [FACADE.VICT_SASH, 44, 24, 84, 98];   // a plain pane, a sash of small panes and one of four, all lit in warm light

// ---- windows behind other parts ------------------------------------------------------------------------
// A solid piece of a building: a..z along the front, n0..n1 back from the street, and u..v up.
export interface Held { a: number; z: number; n0: number; n1: number; u: number; v: number }
// What a window in a front at n shows beside the pieces `held` that stand against that front: all of it, a lower, higher or narrower one, or null where too little is left.
// `head` is how far its frame goes over its pane. A `wide` window may lose a part of its width, and a `whole` one (a round one, say) loses nothing.
export function clearOf<T extends { a: number; z: number; u: number; v: number }>(h: T, n: number, held: readonly Held[], head = 0.08, wide = false, whole = false): T | null {
  const H = h.v - h.u; let q = h;
  for (const p of held) {
    if (p.n0 > n - 0.03 || p.n1 < n - 0.05 || p.a > q.z + 0.06 || p.z < q.a - 0.06 || p.u > q.v + head - 0.01 || p.v < q.u - 0.07) continue;
    if (whole) return null;
    const v = Math.min(q.v, p.u - head - 0.06), u = Math.max(q.u, p.v + 0.12), z = Math.min(q.z, p.a - 0.16), a = Math.max(q.a, p.z + 0.16), low = v - q.u, up = q.v - u;
    if (Math.max(low, up) > Math.max(0.8, H * 0.55)) q = low > up ? { ...q, v } : { ...q, u }; else if (wide && Math.max(z - q.a, q.z - a) > 0.9) q = z - q.a > q.z - a ? { ...q, z } : { ...q, a }; else return null;
  }
  return q;
}
// Closes the hairline between a box's walls, which end at y, and the roof or the storey that stands on them (sbSeam). The box runs from t0 to t1 along F and from o1 back to o0.
export function seamRing(F: SbFace, t0: number, t1: number, o0: number, o1: number, y: number, up = 0.03) {
  const e = 0.02, a = t0 + e, z = t1 - e, b = o0 + e, f = o1 - e; if (z - a < 0.3 || f - b < 0.3) return;
  sbSeam(F, a, f, z, f, 0, 1, y, up); sbSeam(F, a, b, z, b, 0, -1, y, up); sbSeam(F, a, b, a, f, -1, 0, y, up); sbSeam(F, z, b, z, f, 1, 0, y, up);
}
// The same under the slope of a roof's end wall, whose outline `line` lies along the front ("N") or over the depth ("P"). It stands at `l` and looks toward `k`.
export function seamRake(F: SbFace, ax: "N" | "P", line: readonly (readonly [number, number])[], l: number, k: 1 | -1) {
  for (let i = 1; i < line.length; i++) { const [p, q] = [line[i - 1], line[i]]; if (Math.abs(q[0] - p[0]) > 0.3) { if (ax === "N") sbSeam(F, p[0], -l, q[0], -l, 0, -k, p[1], 0.03, q[1]); else sbSeam(F, l, -p[0], l, -q[0], k, 0, p[1], 0.03, q[1]); } }
}
export const cbhHold = (K: CbhKit, a: number, z: number, n0: number, n1: number, u: number, v: number) => { K.held.push({ a, z, n0, n1, u, v }); };
// The pieces as one of a building's four faces sees them: along that face, and back from it. The plane of a face there is `at` for "f" and "l", and its negative for "b" and "r".
export const heldOn = (held: readonly Held[], face: "f" | "b" | "l" | "r"): readonly Held[] => (face === "f" ? held : held.map((q) => (face === "b" ? { ...q, n0: -q.n1, n1: -q.n0 } : face === "l" ? { ...q, a: q.n0, z: q.n1, n0: q.a, n1: q.z } : { ...q, a: q.n0, z: q.n1, n0: -q.z, n1: -q.a })));
// A window in a face whose plane is at `at`. It is drawn with the door, when everything that may stand before it is there.
export function cbhLate(K: CbhKit, face: "f" | "b" | "l" | "r", at: number, h: CbhHole, fine: boolean, draw: (h: CbhHole) => void) {
  K.late.push(() => { const W = h.z - h.a, q = clearOf(h, face === "f" || face === "l" ? at : -at, heldOn(K.held, face), h.k === "a" ? W / 2 + 0.1 : h.k === "l" ? W * 0.8 + 0.1 : K.era < 2 && !K.many && "wpt".includes(h.k) ? 0.2 : 0.08, "gGqp".includes(h.k), "of".includes(h.k)); if (!q) return; const m = K.s.mark(); draw(q); if (fine) K.s.fineFrom(m); });
}

// ---- faces -------------------------------------------------------------------------------------------
// What stands before the front wall's line keeps clear of a neighbour's side all the way back, so from p0 to q0 and from q1 to p1 the top of the wall under it is bare. A narrow lid closes it.
export const cbhLedge = (K: CbhKit, p0: number, q0: number, q1: number, p1: number, n0: number, n1: number, y: number, c: number) => { for (const [a, z, u, v] of [[p0, q0, 0, 0.05], [q1, p1, 0.05, 0]]) if (z - a > 0.02 && n1 > 0.3) kitFine(K, () => sbFlat(K.F, a - u, z + v, -Math.min(n1, K.rear), -Math.max(0, n0), y - 0.006, c)); };
// A box. `parts`: "f" front, "b" back, "l" and "r" its ends at p0 and p1, "t" top, "u" underside. Those in `near` go when far off.
export function cbhBox(K: CbhKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c: number, parts = "fblrt", near = "", top = shade(c, 1.06)) {
  const F = K.F; n0 = houseOut(K, y0, n0); p0 = houseLo(K, p0, y0, n0); p1 = houseHi(K, p1, y0, n0); n1 = Math.min(n1, K.rear); if (p1 - p0 < 0.01 || n1 - n0 < 0.01 || y1 - y0 < 0.005) return; houseTop(K, y1);
  const all = parts + near, e = (k: string, at: number, a: number, z: number, u: number, v: number) => (all.includes(k) ? at + houseInsetPast(K, k, at, a, z, u, v) : at), [P0, P1, N0, N1, Y0, Y1] = [p0, p1, n0, n1, y0, y1]; p0 = e("l", P0, N0, N1, Y0, Y1); p1 = e("r", P1, N0, N1, Y0, Y1); n0 = e("f", N0, P0, P1, Y0, Y1); n1 = e("b", N1, P0, P1, Y0, Y1); if (n0 < -0.04) cbhHold(K, p0, p1, n0, n1, y0, y1); y0 = e("u", Y0, P0, P1, N0, N1); y1 = e("t", Y1, P0, P1, N0, N1);
  const draw = (q: string) => {
    if (q === "f") sbQ(F, p0, p1, -n0, y0, y1, c); else if (q === "b") sbWall(F, p0, -n1, p1, -n1, 0, -1, y0, y1, shade(c, 0.94));
    else if (q === "l") sbWall(F, p0, -n0, p0, -n1, -1, 0, y0, y1, shade(c, 0.95)); else if (q === "r") sbWall(F, p1, -n0, p1, -n1, 1, 0, y0, y1, shade(c, 0.95));
    else sbFlat(F, p0, p1, -n1, -n0, q === "t" ? y1 : y0, q === "t" ? top : shade(c, 0.7), q === "t" ? 1 : -1);
  };
  for (const q of parts) draw(q); if (near) kitFine(K, () => { for (const q of near) draw(q); });
}

// ---- windows -------------------------------------------------------------------------------------------
// A window: a pane, which stays from afar, in its case, some with a cap. The letters are cbhHoles'.
export function cbhPane(K: CbhKit, F: SbFace, o: number, h: CbhHole, plain = false) {
  const { a, z, u, v, k } = h, m = (a + z) / 2, W = z - a, H = v - u, bar = K.bar, e = 0.075, pic = K.era === 2 ? KIT_LIGHT : K.era ? CBH_TWO : CBH_SASH; if (W < 0.2 || H < 0.2) return;
  if (k === "D") {   // A painted door under a strip of glass, with its step.
    sbQ(F, a, z, o + 0.044, u, v - 0.4, K.hue); kitFine(K, () => { sbQ(F, a - 0.12, z + 0.12, o + 0.03, u, v + 0.16, K.bar); sbPic(F, a, z, o + 0.044, v - 0.32, v, KIT_LIGHT, 0xffffff, K.cell++); if (u < 1) { sbQ(F, a - 0.16, z + 0.16, o + 0.2, SB_G, u, K.stone); sbFlat(F, a - 0.16, z + 0.16, o, o + 0.2, u, shade(K.stone, 1.1)); } }); return;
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
export function cbhHoles(K: CbhKit, fr: string, t0: number, t1: number, y0: number, y1: number, door: boolean): CbhHole[] {
  const B = (t1 - t0) / fr.length, H = y1 - y0, out: CbhHole[] = [], keep: CbhHole = { a: K.q0 - 0.16, z: K.q1 + 0.16, u: 0, v: K.ky, k: "" };
  for (let i = 0; i < fr.length;) {
    let j = i + 1; const k = fr[i]; if (k === "g") while (j < fr.length && fr[j] === k) j++; const m = t0 + B * (i + j) / 2, W = B * (j - i); i = j; if (k === ".") continue;
    let e = Math.min(0.48, W * 0.33), u = y0 + 0.85, v = Math.min(y1 - 0.42, u + 1.6);
    if (k === "t") { u = y0 + 0.4; v = y1 - 0.45; } else if (k === "p") { e = Math.min(0.92, W * 0.4); } else if (k === "q") { e = Math.min(1.3, W * 0.41); u = y0 + 0.75; v = Math.min(y1 - 0.42, u + 1.5); } else if (k === "e") { e = Math.min(0.55, W * 0.34); v = y1 - 0.42; u = Math.max(y0 + 0.12, v - 0.5); } else if (k === "a" || k === "l") { e = Math.min(0.46, W * 0.32); v = y1 - 0.4 - e * (k === "l" ? 1.6 : 1); u = Math.max(y0 + 0.5, v - 1.5); }
    else if (k === "o") { e = Math.min(0.5, W * 0.36, H * 0.3); const y = y0 + H * 0.54; u = y - e; v = y + e; } else if (k === "f") { e = Math.min(0.9, W * 0.4); u = y0 + H * 0.4; v = u + e * 0.95; } else if (k === "n") { e = 0.18; u = y0 + 0.4; v = y1 - 0.45; } else if (k === "g") { e = W / 2 - 0.14; u = y0 + 0.2; v = y1 - 0.26; } else if (k === "G") { e = Math.min(2.4, W * 0.42); u = y0 + 0.4; v = y1 - 0.36; }
    else if (k === "D") { e = Math.min(0.48, W * 0.33); u = y0 < 1 ? SB_G + 0.17 : y0 + 0.06; v = Math.min(y1 - 0.4, u + 2.4); }
    if (k !== "g") e = Math.min(e, W / 2 - (k === "n" ? 0.1 : 0.2));
    if (door && u < K.ky) { if (k === "g") { for (const [a, z] of houseLess(m - e, m + e, [keep, ...out.map((q) => ({ ...q, a: q.a - 0.26, z: q.z + 0.26 }))], u, v)) if (z - a > 0.6) out.push({ a, z, u, v, k }); continue; } let c = m; const r = e + 0.12; if (c + r > keep.a && c - r < keep.z) c = c < K.pd ? keep.a - r : keep.z + r; if (c - r < t0 + 0.12 || c + r > t1 - 0.12 || out.some((q) => q.z + 0.12 > c - r && q.a - 0.12 < c + r)) continue; out.push({ a: c - e, z: c + e, u, v, k }); continue; }
    if (e > 0.15 && v - u > 0.3) out.push({ a: m - e, z: m + e, u, v, k });
  }
  return out;
}

// ---- masses ---------------------------------------------------------------------------------------------
// Cladding on a face, cropped from the tile of its kind where that has no window.
export function cbhClad(K: CbhKit, F: SbFace, t0: number, t1: number, o: number, y0: number, y1: number, c: number, k: CbhSkin) {
  if (t1 - t0 < 0.01 || y1 - y0 < 0.01) return; const L = t1 - t0, H = y1 - y0;
  if (k === "clap") sbQ(F, t0, t1, o, y0, y1, c, sbVar(FACADE.SIDING, 0), 0.02, 0.26, y0 / 3, H / 3); else if (k === "rib") sbQ(F, t0, t1, o, y0, y1, c, sbVar(FACADE.INDUSTRIAL, 0), t0 / 3 + 9, L / 3, 0.1, 0.55);
  else if (k === "tile") sbQ(F, t0, t1, o, y0, y1, c, sbVar(FACADE.VICT_PLAIN, 2), t0 / 2.4 + 9, L / 2.4, y0 / 2.4, H / 2.4); else sbQ(F, t0, t1, o, y0, y1, c);
}
export interface CbhSpec { fr?: string; sd?: string; parts?: string; top?: number; lv?: number[]; blind?: boolean; skin?: CbhSkin; boards?: boolean; foot?: boolean; frieze?: number; deco?: (W: CbhWall) => void }
// A solid with walls: its front's windows by `fr`, whose storeys "/" parts from the ground up, those of an end on a street by `sd`, and small ones on an end over a gap and on its back. A clapboard front gets corner boards, a frieze and a granite foot.
export function cbhMass(K: CbhKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c: number, o: CbhSpec = {}): CbhWall {
  n0 = houseOut(K, y0, n0); p0 = Math.max(0, p0); p1 = Math.min(K.w, p1); if (n0 < -0.01) { const [q0, q1] = [p0, p1]; if (K.ends[0] !== "street") p0 = Math.max(p0, 0.055); if (K.ends[1] !== "street") p1 = Math.min(p1, K.w - 0.055); if (y0 > 1) cbhLedge(K, q0, p0, p1, q1, n0, n1, y0, shade(c, 0.72)); }
  const F = K.F, parts = o.parts ?? "fblr", rows = (o.fr ?? ".").split("/"), nr = rows.length, back: CbhWall = { F, o: -n0, a: p0, z: p1, u: y0, v: y1, H: [] }, skin = o.skin ?? K.skin; if (p1 - p0 < 0.2 || n1 - n0 < 0.2 || y1 - y0 < 0.05) return back; houseTop(K, y1); const own: Held = { a: p0, z: p1, n0, n1, u: y0, v: y1 }; K.held.push(own);
  const lv = o.lv ?? (nr > 1 && y0 < 1 ? [y0, ...houseEven(K.h1, y1, nr - 1)] : houseEven(y0, y1, nr)), all = (R: readonly string[], t0: number, t1: number, door: boolean) => R.flatMap((r, i) => cbhHoles(K, r, t0, t1, lv[Math.min(i, nr - 1)], lv[Math.min(i, nr - 1) + 1], door && i === 0));
  const dress = (V: CbhWall) => {
    const door = V.H.some((h) => h.k === "door"); if (o.foot !== false && y0 < 1) houseBand(K, V, y0, y0 + 0.4, K.stone); o.deco?.(V); if (!(o.boards ?? (K.boards && skin === "clap"))) return;
    const f = o.frieze ?? 0.3; if (f) houseBand(K, V, y1 - f, y1, K.trim, f > 0.4); if (y1 - y0 > 1.5) kitFine(K, () => { for (const [t, q] of [[V.a, 0.17], [V.z - 0.17, 0.17]]) { const lo = Math.max(t, V.a + (n0 < -0.01 && !V.side ? 0.01 : 0)); const u = door && lo < K.q1 + 0.05 && lo + q > K.q0 - 0.05 ? K.ky : y0 + (y0 < 1 ? 0.4 : 0); sbQ(V.F, lo, lo + q, V.o + 0.016, u, y1 - f, K.trim); } });
  };
  if (parts.includes("f")) {
    const door = Math.abs(n0) < 0.12 && y0 < 1 && p0 < K.pd && p1 > K.pd; n0 += houseInsetPast(K, "f", n0, p0, p1, y0, y1); own.n0 = n0; const C = door ? entryCut(K.b) : null, H = all(rows, p0, p1, door); back.o = -n0;
    if (C) { const L = K.E!.lane - 0.01, a = K.pd - L, z = K.pd + L; cbhClad(K, F, p0, a, -n0, y0, y1, c, skin); cbhClad(K, F, z, p1, -n0, y0, y1, c, skin); cbhClad(K, F, a, z, -n0, C.y1 - 0.01, y1, c, skin); } else cbhClad(K, F, p0, p1, -n0, y0, y1, c, skin);
    back.H = door ? [...H, { a: K.q0 - 0.03, z: K.q1 + 0.03, u: 0, v: K.ky - 0.05, k: "door" }] : H; dress(back); const thin = H.length > (K.big ? 3 : 13); back.H.forEach((h, i) => { if (h.k !== "door") cbhLate(K, "f", n0, h, thin && i % 2 > 0, (q) => cbhPane(K, F, -n0, q)); });   // (a front of many windows keeps every other pane from afar)
  }
  for (const e of [0, 1] as const) if (parts.includes(e ? "r" : "l")) {
    const S = houseEnd(K, e), q = e ? p1 : p0, x = q + houseInsetPast(K, e ? "r" : "l", q, n0, n1, y0, y1), at = e ? x - K.w : -x, edge = e ? p1 > K.z - 0.4 : p0 < K.a + 0.4, fl = K.ends[e], street = edge && fl === "street", len = n1 - n0, tall = y1 - y0 > 2; if (e) own.z = x; else own.a = x;
    const sd = street ? (o.sd ?? (tall ? rows.map((r) => houseRow(len, `${/[^.GgD]/.exec(r)?.[0] ?? "w"}`, 3.1)).join("/") : ".")).split("/") : edge && fl === "gap" && tall && !o.blind && len > 4 ? rows.map(() => (K.many ? "..W.." : ".W.W.")) : ["."], H = all(sd, n0, n1, false);
    cbhClad(K, S, n0, n1, at, y0, y1, shade(c, 0.95), skin); const V: CbhWall = { F: S, o: at, a: n0, z: n1, u: y0, v: y1, H, side: true }; if (street) dress(V); H.forEach((h, i) => cbhLate(K, e ? "r" : "l", x, h, !street || (K.big && i % 2 > 0), (q) => cbhPane(K, S, at, q, !street || K.many)));
  }
  if (parts.includes("b")) { n1 += houseInsetPast(K, "b", n1, p0, p1, y0, y1); own.n1 = n1; const B = { ...F, n: F.n + n1, on: 1 }; cbhClad(K, B, p0, p1, 0, y0, y1, shade(c, 0.93), skin); if (y1 - y0 > 2 && !o.blind) { const m = sbRound((p1 - p0) / (K.big ? 7 : 4.4), 1, 5), q = (p1 - p0) / m; for (let r = 0; r < nr; r++) for (let i = 0; i < m; i++) { const t = p0 + q * (i + 0.5), u = lv[r] + 0.9, v = Math.min(lv[r + 1] - 0.45, u + 1.5), h = Math.min(0.44, q / 2 - 0.2); if (v - u < 0.5 || h < 0.2) continue; cbhLate(K, "b", n1, houseHoleW(t, h * 2, u, v), true, (g) => sbPic(B, g.a, g.z, 0.02, g.u, g.v, K.era ? CBH_TWO : CBH_SASH, 0xffffff, K.cell++)); } } }
  if (o.top !== undefined) sbFlat(F, p0, p1, -n1, -n0, y1 - 0.02, o.top);
  if (y1 - y0 > 0.3) seamRing(F, p0, p1, -n1, -n0, y1);
  return back;
}

// ---- what Twin Peaks Bay's houses are put together from ----------------------------------------------------------------------
export type CbhPlan = readonly (readonly [p: number, n: number])[];   // corners seen from above: along the front from the near end, then round the back
// The side of a plan from corner i to the next, as a face.
export function cbhSide(K: CbhKit, P: CbhPlan, i: number): CbhWall["F"] { const [p0, n0] = P[i], [p1, n1] = P[(i + 1) % P.length], L = Math.hypot(p1 - p0, n1 - n0) || 0.001, F = K.F; return { ...F, a: F.a + F.da * p0, n: F.n + n0, da: F.da * (p1 - p0) / L, dn: (n1 - n0) / L, oa: F.da * (n1 - n0) / L, on: -(p1 - p0) / L, L }; }
// How far a side of a plan stands in from its line, so that it does not lie in one plane with another face.
export function cbhShift(K: CbhKit, P: CbhPlan, i: number, y0: number, y1: number): number {
  const [p0, n0] = P[i], [p1, n1] = P[(i + 1) % P.length]; if (Math.abs(n1 - n0) < 0.002) { const f = p1 > p0; return (f ? -1 : 1) * houseInsetPast(K, f ? "f" : "b", n0, Math.min(p0, p1), Math.max(p0, p1), y0, y1); } if (Math.abs(p1 - p0) < 0.002) { const l = n1 < n0; return (l ? -1 : 1) * houseInsetPast(K, l ? "l" : "r", p0, Math.min(n0, n1), Math.max(n0, n1), y0, y1); } return 0;
}
export const CBS_PANES: SbCrop = [sbVar(FACADE.VICT_SASH, 3), 39, 19, 90, 97];   // a small-paned sash, and a piece of plain glass
export interface CbsKit {
  b: Building; s: Batch; M: (k: number) => number; Mi: (k: number, n: number) => number; k: number;
  F: SbFace; L: number; d: number; up: number; E: Entry | null; cell: number;   // (`up`: the storeys over the ground floor)
  big: boolean;    // whether it is a wide building, whose windows are drawn with fewer pieces
  t: number; k0: number; k1: number;   // the door's middle on the front, and the stretch the entrance takes
  far: 0 | 1;      // the end with more room beside the door: 0 the left, 1 the right
  c: number; skin: ShopSkin; line: number; shut: number; dark: number; accent: number; roof: number;   // the wall and its picture, its trim, its shutters, a dark tone, the door's colour and the roof's
}
// The picture of a wall on what fn draws in plain colour, laid out by its place in the world, so that it runs on from piece to piece.
export function cbsTex(s: Batch, skin: ShopSkin, fn: () => void) {
  const m = s.mark(); fn(); if (skin === "plain") return; const { pos, aux } = s.view(); if (!aux) return;
  const [tile, across, up] = skin === "clap" ? [FACADE.SIDING, 0, 3.2] : skin === "ribs" ? [sbVar(FACADE.INDUSTRIAL, 1), 1.7, 0] : skin === "board" ? [sbVar(FACADE.INDUSTRIAL, 1), 2.6, 0] : skin === "stone" ? [FACADE.VICT_PLAIN, 5.6, 5.6] : [FACADE.VICT_PLAIN, 3.2, 3.2];
  for (let i = m; i < s.mark(); i++) if (aux[i * 3 + 2] === -1) { aux[i * 3] = across ? (pos[i * 3] + pos[i * 3 + 2]) / across : 0.1; aux[i * 3 + 1] = up ? pos[i * 3 + 1] / up : 0.4; aux[i * 3 + 2] = tile; }
}

// ---- windows -------------------------------------------------------------------------------------------
export type CbsShape = "flat" | "seg" | "round";
// `frame`, `sill`, `hood` and `shut` are the colours of a window's surround, its sill, the lintel over it and its shutters, each left out where it has none. A `glow` window is broad glass with bars [across, up].
export interface CbsWinOpt { shape?: CbsShape; frame?: number; sill?: number; hood?: number; shut?: number; crop?: SbCrop; glow?: boolean; bars?: readonly [number, number]; bar?: number; grow?: number; share?: number }
export function cbsWin(K: CbsKit, F: SbFace, m: number, w: number, y0: number, y1: number, o: CbsWinOpt = {}, room = 9) {
  const { s } = K, shape = o.shape ?? "flat", n = w > 3 ? 8 : w < 1.7 || K.big || F.which ? 4 : 6, P = shopOutline(m, w, y0, y1, shape, 0, n); if (w < 0.35 || y1 - y0 < 0.4) return;
  if (o.glow) shopGlass(K, (c) => shopPoly(F, P, SHOP_PANE, c), o.share); else if (shape === "flat") sbPic(F, m - w / 2, m + w / 2, SHOP_PANE, y0, y1, o.crop ?? CBS_PANES, 0xffffff, K.cell++); else { const ys = P[2][1]; sbPic(F, m - w / 2, m + w / 2, SHOP_PANE, y0, ys, CBS_PANES, 0xffffff, K.cell); kitFineIn(s, () => shopPoly(F, P.slice(2), SHOP_PANE, 0xffffff, KIT_LIGHT, K.cell)); K.cell++; }   // (an arched one: panes up to its springing, and its head)
  kitFineIn(s, () => {
    const g = o.grow ?? 0.12, bars = o.bars;
    if (o.frame !== undefined) shopPoly(F, shopOutline(m, w, y0, y1, shape, g, n), SHOP_FRAME, o.frame);
    if (o.sill !== undefined) shopBar(F, m - w / 2 - 0.15, m + w / 2 + 0.15, y0 - 0.16, y0, K.big ? 0.058 : 0.1, o.sill, K.big ? "f" : "ft");
    if (o.hood !== undefined && shape === "flat") shopBar(F, m - w / 2 - 0.16, m + w / 2 + 0.16, y1 + g + 0.01, y1 + g + 0.24, K.big ? 0.058 : 0.11, o.hood, K.big ? "f" : "fu");
    if (o.shut !== undefined) { const e = Math.min(w * 0.46, room - w / 2 - 0.1), top = shape === "flat" ? y1 : y1 - w * 0.2; if (e > 0.16) for (const k of [-1, 1]) sbQ(F, m + k * (w / 2 + g + 0.02 + e / 2) - e / 2, m + k * (w / 2 + g + 0.02 + e / 2) + e / 2, 0.036, y0, top, o.shut); }
    if (bars) { const c = o.bar ?? (o.glow ? K.dark : K.line), e = w > 2.6 ? 0.05 : 0.032, r = w / 2, rise = shape === "round" ? Math.min(r, (y1 - y0) * 0.8) : shape === "seg" ? w * 0.18 : 0, ys = y1 - rise, [a, u] = bars;
      for (let i = 1; i < a; i++) { const x = -r + w * i / a, top = ys + (shape === "round" ? Math.sqrt(Math.max(0, 1 - (x / r) ** 2)) : 1 - (x / r) ** 2) * rise * 0.94; sbQ(F, m + x - e, m + x + e, SHOP_BARS, y0, top, c); }
      for (let i = 1; i <= u; i++) { const y = y0 + (ys - y0) * i / (rise ? u : u + 1); sbQ(F, m - r, m + r, SHOP_BARS + 0.014, y - e, y + e, c); } }
  });
}
export const CBL_KINDS = 8;
export type CblP = readonly [p: number, n: number, y: number];
export type CblAt = readonly [p: number, n: number];
export type CblR = readonly [p0: number, p1: number, n0: number, n1: number];
export type CblLine = readonly (readonly [at: number, y: number])[];
export type CblWinKind = "sash" | "tall" | "wide" | "arch" | "port";
export interface CblKit {
  s: Batch; F: SbFace; w: number; d: number; P: number; H: number; fl: number; E: number;   // (H: metres a storey. E: the top of its storeys)
  a: number; b: number; end: number;       // the shape's two ends along p, and where the wing beside it ends (b: it has none)
  f: number; n1: number;                   // where the front wall and the back wall stand
  over: number;                            // how far a room above the ground floor may stand out from the front wall
  row: boolean; stoop: number;             // whether it is a row's house, and the height of its steps
  dn: number; up: number; walk: boolean;   // the middles of the front's door and the back's, and whether a bank house has the front one
  out: number; eave: number;               // how far a bank house's deck stands out over the slope, and how far a roof passes the ends of the walls
  low: number;                             // the top of the wing
  M: (k: number) => number; seed: number; cell: number;
  wall: number; alt: number; roof: number; trim: number; base: number; frame: number; door: number;   // (alt: its second colour)
}
const CBL_PAINTS = [0xd8a030, 0x3f8f9a, 0xc8503a, 0x6fa070, 0xe8c8a0, 0x4a6f9a, 0xd87a8a, 0xf0ead8, 0x8a5a7a, 0x9fc4c0], CBL_DOORS = [0xc8503a, 0x2f6f7a, 0xd8a030, 0x3f4a6a, 0x4f7f5a];
export const CBL_WHITE = 0xf2ecdc, CBL_DARK = 0x2c3438, CBL_GREY = 0xa8a49a, CBL_LEAF = 0x5f8a4a;
const CBL_RUBBLE = 0x8d8578;
// Two texels of glass in the atlas, as the tile's u and v and the tile, whose lamps after dark are all warm (facade.ts): a pale pane and a deep one.
export const CBL_PANES = [[0.47, 0.61, FACADE.VICT_SHOPWIN], [0.33, 0.65, FACADE.VICT_GOTHIC]] as const;
export const CBL_FRONT: CblAt = [0, -1], CBL_BACK: CblAt = [0, 1], CBL_LEFT: CblAt = [-1, 0], CBL_RIGHT: CblAt = [1, 0];   // (the ways a wall looks)
const cblRgb = (c: number) => [c >> 16 & 255, c >> 8 & 255, c & 255];
export const cblLum = (c: number) => { const [r, g, b] = cblRgb(c); return (r * 0.3 + g * 0.59 + b * 0.11) / 255; };
const cblFar = (a: number, b: number) => { const p = cblRgb(a), q = cblRgb(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };
export function cblStart(s: Batch, R: Recipe, b: Rect, rnd: Rand, wide: boolean): CblKit {
  const m = Math.floor((R.design as number) / CBL_KINDS), M = (k: number) => hash2(m, k, 0x7b, 0xb10c), of = (l: readonly number[], k: number) => l[Math.floor(M(k) * l.length)];
  const w = b.x1 - b.x0, d = b.z1 - b.z0, P = R.plinth as number, fl = R.floors as number, wall = R.wall as number, roof = (R.gable as number | undefined) ?? 0x6a7a80, row = typeof R.stoop === "number", bays = Math.max(1, Math.round(w / BAY)), H = 2.75 + 0.25 * M(3);
  const back = w * (Math.floor(bays / 2) + 0.5) / bays, walk = !row && P >= 2.7, flip = (!walk || bays % 2 === 1) && M(1) < 0.5;   // (A bank house is mirrored only where the front's door stays in the nearer half.)
  const F: SbFace = { s, side: 0, which: 0, a: (flip ? b.x1 : b.x0) - 9, n: b.z0 - 18, da: flip ? -1 : 1, dn: 0, oa: 0, on: -1, L: w, low: 9, high: 9, c0: false, c1: false };
  for (const [x, z] of [[b.x0, b.z1], [b.x1, b.z1], [b.x1, b.z0], [b.x0, b.z0]]) PLACED.foot.push(...toTile(x, z));
  WALLS.at = { ...b, top: P + fl * H };   // (what stands near asks where the walls are, as facadeBox would tell it)
  const paints = CBL_PAINTS.filter((c) => cblFar(c, wall) > 95 && cblFar(c, roof) > 60), alt = of(paints, 2), up = flip ? w - back : back, e = 0.3;
  // (The wing takes what is left of the width, and its joint with the house keeps clear of the back door.)
  let q = row ? w - 0.07 : w - e; if (!row && !wide) { q = Math.max(5.9, w * (0.58 + 0.08 * M(5))); if (Math.abs(q - up) < 1) q = up + 1; }
  return {
    s, F, w, d, P, H, fl, E: P + fl * H, a: row ? 0.07 : e, b: q, end: row ? q : w - e, f: row ? 0.12 : 1.25, n1: d - (row ? 0.1 : 0.12), over: row ? 0.75 : 0.85, row, stoop: row ? R.stoop as number : 0,
    dn: row || walk ? (flip ? back : w - back) : w * 0.34, up, walk, out: !row && P >= 1.8 ? 0.8 : 0, eave: row ? 0 : 0.28, low: P + (M(6) < 0.4 ? 2.55 : 2.9), M, seed: m, cell: Math.floor(rnd() * 40),
    wall, alt, roof, trim: cblLum(wall) > 0.72 ? of([0x3f7f8a, 0xb8503a, 0x4a6f9a], 4) : CBL_WHITE, base: of([CBL_RUBBLE, shade(wall, 0.72), lerpColor(alt, 0x8a8a84, 0.55), 0xb8b0a0], 7), frame: M(8) < 0.7 ? CBL_WHITE : CBL_DARK, door: of(CBL_DOORS.filter((c) => cblFar(c, wall) > 80), 9),
  };
}

// ---- pieces ------------------------------------------------------------------------------------------
export const cblTri = (K: CblKit, a: CblP, b: CblP, c: CblP, h: CblP, col: number) => sbTri(K.F, hillPt(a), hillPt(b), hillPt(c), hillPt(h), col);
export const cblQuad = (K: CblKit, a: CblP, b: CblP, c: CblP, d: CblP, h: CblP, col: number) => sbSlope(K.F, hillPt(a), hillPt(b), hillPt(c), hillPt(d), hillPt(h), col);
// An upright quad over the line from A to B that looks the way h points (one long), `o` proud of that line.
export const cblUp = (K: CblKit, A: CblAt, B: CblAt, h: CblAt, o: number, y0: number, y1: number, c: number, tile = -1, u = 0, v = 0) => sbWall(K.F, A[0] + h[0] * o, -A[1] - h[1] * o, B[0] + h[0] * o, -B[1] - h[1] * o, h[0], -h[1], y0, y1, c, tile, u, 0, v, 0);
// The same on a wall that looks to the front.
export const cblBand = (K: CblKit, p0: number, p1: number, n: number, o: number, y0: number, y1: number, c: number) => cblUp(K, [p0, n], [p1, n], CBL_FRONT, o, y0, y1, c);
// A box over `r`. `parts`: "f" front, "b" back, "l" and "r" its ends at p0 and p1, "t" top, "u" underside.
export function cblBox(K: CblKit, r: CblR, y0: number, y1: number, c: number, parts = "fblr", top = c) {
  const [p0, p1, n0, n1] = r; if (p1 - p0 < 0.01 || n1 - n0 < 0.01 || y1 - y0 < 0.01) return;
  for (const q of parts) {
    if (q === "f") cblUp(K, [p0, n0], [p1, n0], CBL_FRONT, 0, y0, y1, c); else if (q === "b") cblUp(K, [p0, n1], [p1, n1], CBL_BACK, 0, y0, y1, c);
    else if (q === "l") cblUp(K, [p0, n0], [p0, n1], CBL_LEFT, 0, y0, y1, c); else if (q === "r") cblUp(K, [p1, n0], [p1, n1], CBL_RIGHT, 0, y0, y1, c);
    else sbFlat(K.F, p0, p1, -n1, -n0, q === "t" ? y1 : y0, q === "t" ? top : shade(c, 0.6), q === "t" ? 1 : -1);
  }
  if (y1 - y0 > 1.5 && p1 - p0 > 1.5 && "fblr".split("").every((q) => parts.includes(q))) seamRing(K.F, p0, p1, -n1, -n0, y1);
}
// The same with only `far` of its parts seen from afar.
export const cblSlim = (K: CblKit, r: CblR, y0: number, y1: number, c: number, far: string, near: string, top = c) => { cblBox(K, r, y0, y1, c, far, top); kitFine(K, () => cblBox(K, r, y0, y1, c, near, top)); };
// A triangle that carries the batch's aux, so that it glows after dark, and a warm ceiling of it seen from below.
export function cblLit(K: CblKit, a: CblP, b: CblP, c: CblP, h: CblP, col: number) {
  const F = K.F, [A, B, C, O, H] = [a, b, c, [0, 0, 0], h].map((q) => sbPt(F, q[0], -q[1]));
  K.s.tri(A[0], a[2], A[1], B[0], b[2], B[1], C[0], c[2], C[1], col, [H[0] - O[0], h[2], H[1] - O[1]], true);
}
// A sheet of glass on the line from A to B, `bars` panes across, and its frame when it has one. 2 triangles from afar, or 4 where it is wide.
export function cblGlass(K: CblKit, A: CblAt, B: CblAt, h: CblAt, y0: number, y1: number, bars: number, frame = 0.09, cross = 0) {
  const l = Math.hypot(B[0] - A[0], B[1] - A[1]); if (l < 0.25 || y1 - y0 < 0.25) return;
  const at = (t: number): CblAt => [A[0] + (B[0] - A[0]) * t / l, A[1] + (B[1] - A[1]) * t / l], m = l > 2.6 ? 2 : 1;
  for (let i = 0; i < m; i++) { const [gu, gv, gt] = CBL_PANES[hash2(K.cell, K.seed, 3, 8) < 0.45 ? 0 : 1]; cblUp(K, at(l * i / m), at(l * (i + 1) / m), h, 0.055, y0, y1, 0xffffff, gt, K.cell++ + gu, gv); }
  kitFine(K, () => {
    if (frame) cblUp(K, at(-frame), at(l + frame), h, 0.036, y0 - frame, y1 + frame, K.frame);
    for (let i = 1; i < bars; i++) cblUp(K, at(l * i / bars - 0.035), at(l * i / bars + 0.035), h, 0.068, y0, y1, K.frame);
    if (cross) cblUp(K, A, B, h, 0.08, y0 + (y1 - y0) * cross, y0 + (y1 - y0) * cross + 0.07, K.frame);
  });
}
// A flat shape with many corners on the front at n, `o` proud of it: a colour, or (null) glass.
export function cblShape(K: CblKit, pts: CblLine, n: number, o: number, c: number | null) {
  const at = (i: number): CblP => [pts[i][0], n - o, pts[i][1]], [gu, gv, gt] = CBL_PANES[1]; if (c === null) K.s.aux.set(K.cell++ + gu, gv, gt);
  for (let i = 1; i + 1 < pts.length; i++) if (c === null) cblLit(K, at(0), at(i), at(i + 1), [0, -1, 0], 0xffffff); else cblTri(K, at(0), at(i), at(i + 1), [0, -1, 0], c);
  K.s.aux.set(0, 0, -1);
}
export const cblDisc = (p: number, y: number, r: number, N = 8): [number, number][] => Array.from({ length: N }, (_, i) => [p + Math.cos((i + 0.5) / N * Math.PI * 2) * r, y + Math.sin((i + 0.5) / N * Math.PI * 2) * r]);
// The line of an arch from (a, y) to (b, y), `rise` tall.
export const cblBow = (a: number, b: number, y: number, rise = (b - a) / 2, N = 4): [number, number][] => Array.from({ length: N + 1 }, (_, i) => [(a + b) / 2 - Math.cos(i / N * Math.PI) * (b - a) / 2, y + Math.sin(i / N * Math.PI) * rise]);
// A round window in a ring of the trim's colour, and an opening with a round head, which is glass.
export const cblPort = (K: CblKit, p: number, y: number, n: number, r = 0.45) => kitFine(K, () => { cblShape(K, cblDisc(p, y, r + 0.16), n, 0.036, K.trim); cblShape(K, cblDisc(p, y, r), n, 0.055, null); });
function cblArched(K: CblKit, p0: number, p1: number, n: number, y0: number, y1: number, ring = K.trim) {
  const r = Math.min((p1 - p0) / 2, y1 - y0 - 0.3); cblShape(K, [[p0, y0], ...cblBow(p0, p1, y1 - r, r), [p1, y0]], n, 0.055, null);
  kitFine(K, () => { cblShape(K, [[p0 - 0.15, y0 - 0.05], ...cblBow(p0 - 0.15, p1 + 0.15, y1 - r, r + 0.15), [p1 + 0.15, y0 - 0.05]], n, 0.036, ring); if (p1 - p0 > 1.3) cblBand(K, (p0 + p1) / 2 - 0.04, (p0 + p1) / 2 + 0.04, n, 0.068, y0, y1 - 0.12, K.frame); });
}
// `count` windows evenly over p0..p1 of a wall at n that looks to the front, on the storey whose floor is at y.
export function cblWins(K: CblKit, p0: number, p1: number, n: number, y: number, kind: CblWinKind, count = Math.max(1, Math.round((p1 - p0) / 1.9))) {
  const q = (p1 - p0) / count; if (q < 0.7) return;
  for (let i = 0; i < count; i++) {
    const m = p0 + q * (i + 0.5), h = Math.min(kind === "wide" ? q * 0.42 : 0.48, q * 0.4), A: CblAt = [m - h, n], B: CblAt = [m + h, n];
    if (kind === "port") cblPort(K, m, y + 1.6, n); else if (kind === "arch") cblArched(K, m - h, m + h, n, y + 0.75, y + 2.3);
    else if (kind === "wide") cblGlass(K, A, B, CBL_FRONT, y + 0.95, y + 2.1, Math.max(2, Math.round(h * 1.7)));
    else if (kind === "sash") { cblGlass(K, A, B, CBL_FRONT, y + 0.8, y + 2.2, 1, 0.1, 0.5); kitFine(K, () => cblBand(K, m - h - 0.18, m + h + 0.18, n, 0.09, y + 2.26, y + 2.42, K.trim)); }
    else { cblGlass(K, A, B, CBL_FRONT, y + 0.12, y + 2.25, 2, 0.1); kitFine(K, () => { cblBox(K, [m - h - 0.15, m + h + 0.15, n - 0.24, n - 0.18], y + 0.85, y + 0.95, CBL_DARK, "ft"); for (let j = 0; j < 3; j++) { const t = m - h - 0.12 + (h * 2 + 0.24) * j / 2; cblBand(K, t - 0.03, t + 0.03, n - 0.19, 0, y + 0.02, y + 0.86, CBL_DARK); } cblBox(K, [m - h - 0.2, m + h + 0.2, n - 0.28, n], y - 0.1, y + 0.02, K.trim, "ftu"); }); }
  }
}
// The door of a row's house or of a path, and a glazed one from a room to its deck, which is seen from afar.
export function cblDoor(K: CblKit, p: number, n: number, h: CblAt, y: number, far = false) {
  const F: SbFace = h === CBL_BACK ? { ...K.F, n: K.F.n + n, on: 1 } : { ...K.F, n: K.F.n + n }, pic = () => sbPic(F, p - 0.52, p + 0.52, 0.06, y, y + 2.14, sbWoodDoor(Math.floor(K.M(10) * 4)), K.door);
  if (far) pic(); else kitFine(K, pic); kitFine(K, () => cblUp(K, [p - 0.68, n], [p + 0.68, n], h, 0.04, y, y + 2.32, K.frame));
}
export function cblGarden(K: CblKit, p: number, n: number, y = K.P) { cblGlass(K, [p - 0.55, n], [p + 0.55, n], CBL_FRONT, y + 0.05, y + 2.2, 2, 0.1, 0.4); }

// ---- roofs ---------------------------------------------------------------------------------------------
// A sloping slab over four points in order round it, which its underside lies on, `th` thick. `far` and `near` name its edges, each by the point it starts from. Ribs run over it from its first edge to its third (`ribs` of them).
export function cblSlab(K: CblKit, q: readonly CblP[], th: number, c: number, far = "0", near = "123", ribs = 0, edge = shade(c, 0.74)) {
  const up = (v: CblP, k = th): CblP => [v[0], v[1], v[2] + k], mp = (q[0][0] + q[2][0]) / 2, mn = (q[0][1] + q[2][1]) / 2;
  const rim = (e: string) => { for (const k of e) { const A = q[Number(k)], B = q[(Number(k) + 1) % 4]; cblQuad(K, A, B, up(B), up(A), [(A[0] + B[0]) / 2 - mp, (A[1] + B[1]) / 2 - mn, 0], edge); } };
  cblQuad(K, up(q[0]), up(q[1]), up(q[2]), up(q[3]), [0, 0, 1], c); rim(far);
  kitFine(K, () => { cblQuad(K, q[0], q[1], q[2], q[3], [0, 0, -1], shade(c, 0.5)); rim(near); for (let i = 1; i <= ribs; i++) { const u = i / (ribs + 1), k = 0.05 / Math.max(0.3, Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1])), at = (A: CblP, B: CblP, t: number) => up(hillMix(A, B, t), th + 0.03); cblQuad(K, at(q[0], q[1], u - k), at(q[0], q[1], u + k), at(q[3], q[2], u + k), at(q[3], q[2], u - k), [0, 0, 1], shade(c, 0.82)); } });
}
// A hipped roof over `r` with its eaves at y, `e` out at the ends and `g` at the front and back. Its ridge is `ridge` long along p (0: a point).
export function cblHip(K: CblKit, r: CblR, y: number, rise: number, e: number, g: number, ridge: number, c = K.roof) {
  const q: CblR = [r[0] - e, r[1] + e, r[2] - g, r[3] + g], m = (q[0] + q[1]) / 2, n = (q[2] + q[3]) / 2, z = y + 0.16, L: CblP = [m - ridge / 2, n, z + rise], T: CblP = [m + ridge / 2, n, z + rise], A = (p: number, k: number): CblP => [p, k, z];
  cblSlim(K, q, y, z, shade(c, 0.74), "f", "blru");
  for (const [k, h, u] of [[q[2], -1, 1.06], [q[3], 1, 0.92]] as const) if (ridge > 0.05) cblQuad(K, A(q[0], k), A(q[1], k), T, L, [0, h, 1], shade(c, u)); else cblTri(K, A(q[0], k), A(q[1], k), L, [0, h, 1], shade(c, u));
  cblTri(K, A(q[0], q[2]), A(q[0], q[3]), L, [-1, 0, 1], c); cblTri(K, A(q[1], q[2]), A(q[1], q[3]), T, [1, 0, 1], shade(c, 0.97));
}
// A room whose roof slopes one way: `y` holds the heights of its walls' tops at (p0, n0), (p1, n0) and (p0, n1), and `o` how far the roof passes the front, the back and the ends at p0 and p1.
export function cblShed(K: CblKit, r: CblR, y0: number, y: readonly [number, number, number], c: number, o: readonly [number, number, number, number], parts = "fblr", roof = K.roof) {
  const [p0, p1, n0, n1] = r, sp = (y[1] - y[0]) / (p1 - p0), sn = (y[2] - y[0]) / (n1 - n0), at = (p: number, n: number): CblP => [p, n, y[0] + sp * (p - p0) + sn * (n - n0)], lo = (q: CblP): CblP => [q[0], q[1], y0];
  const side = (A: CblP, B: CblP, h: CblP) => cblQuad(K, lo(A), lo(B), B, A, h, c);
  if (parts.includes("f")) side(at(p0, n0), at(p1, n0), [0, -1, 0]); if (parts.includes("b")) side(at(p0, n1), at(p1, n1), [0, 1, 0]); if (parts.includes("l")) side(at(p0, n0), at(p0, n1), [-1, 0, 0]); if (parts.includes("r")) side(at(p1, n0), at(p1, n1), [1, 0, 0]);
  const q = [at(p0 - o[2], n0 - o[0]), at(p1 + o[3], n0 - o[0]), at(p1 + o[3], n1 + o[1]), at(p0 - o[2], n1 + o[1])]; if (Math.abs(sp) > Math.abs(sn)) cblSlab(K, [q[1], q[2], q[3], q[0]], 0.16, roof, "3", "012", 4); else cblSlab(K, q, 0.16, roof, "0", "123", Math.round((p1 - p0) / 1.5));
}

// ---- rooms with many sides -------------------------------------------------------------------------------
// The sides of a convex room, each from a corner to the next with the way it looks.
export function cblSides(pts: readonly CblAt[]): { A: CblAt; B: CblAt; h: CblAt; l: number }[] {
  const mp = pts.reduce((t, q) => t + q[0], 0) / pts.length, mn = pts.reduce((t, q) => t + q[1], 0) / pts.length;
  return pts.map((A, i) => { const B = pts[(i + 1) % pts.length], l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, u: CblAt = [(B[1] - A[1]) / l, (A[0] - B[0]) / l], k = u[0] * ((A[0] + B[0]) / 2 - mp) + u[1] * ((A[1] + B[1]) / 2 - mn) < 0 ? -1 : 1; return { A, B, h: [u[0] * k, u[1] * k], l }; });
}
export const cblNgon = (p: number, n: number, r: number, N: number, turn = 0): CblAt[] => Array.from({ length: N }, (_, i) => { const t = ((i + 0.5) / N + turn) * Math.PI * 2 - Math.PI / 2; return [p + Math.cos(t) * r, n + Math.sin(t) * r]; });
export const cblGrow = (pts: readonly CblAt[], k: number): CblAt[] => { const mp = pts.reduce((t, q) => t + q[0], 0) / pts.length, mn = pts.reduce((t, q) => t + q[1], 0) / pts.length; return pts.map(([p, n]) => { const l = Math.hypot(p - mp, n - mn); return [p + (p - mp) / l * k, n + (n - mn) / l * k]; }); };
export function cblPlan(K: CblKit, pts: readonly CblAt[], y0: number, y1: number, c: number, top: number | null = null) {
  for (const q of cblSides(pts)) if (q.l > 0.02) cblUp(K, q.A, q.B, q.h, 0, y0, y1, c);
  if (top !== null) cblFan(K, pts, y1, top);
}
export function cblFan(K: CblKit, pts: readonly CblAt[], y: number, c: number, up = 1) { for (let i = 1; i + 1 < pts.length; i++) cblTri(K, [...pts[0], y], [...pts[i], y], [...pts[i + 1], y], [0, 0, up], c); }
export function cblLid(K: CblKit, pts: readonly CblAt[], y: number, e: number, rise: number, c = K.roof, th = 0.18) {
  const q = cblGrow(pts, e), S = cblSides(q), edge = shade(c, 0.76), mp = q.reduce((t, v) => t + v[0], 0) / q.length, mn = q.reduce((t, v) => t + v[1], 0) / q.length;
  for (const v of S) { if (v.h[1] < 0.2) cblUp(K, v.A, v.B, v.h, 0, y, y + th, edge); else kitFine(K, () => cblUp(K, v.A, v.B, v.h, 0, y, y + th, edge)); if (rise) cblTri(K, [...v.A, y + th], [...v.B, y + th], [mp, mn, y + th + rise], [v.h[0], v.h[1], 0.6], c); }
  if (!rise) cblFan(K, q, y + th, c); kitFine(K, () => cblFan(K, q, y, shade(c, 0.5), -1));
}

// ---- lookouts, terraces, rails and what stands on them ------------------------------------------------------
// The deck of a flat roof over `r` at y, inside a parapet whose outer walls the house has drawn up to y + h.
export function cblTerrace(K: CblKit, r: CblR, y: number, h: number, c: number, floor = lerpColor(K.roof, 0xb8b0a0, 0.45)) {
  const [p0, p1, n0, n1] = r, t = 0.16; sbFlat(K.F, p0, p1, -n1, -n0, y, floor);
  kitFine(K, () => {
    const s = shade(c, 0.88); cblUp(K, [p0 + t, n0 + t], [p1 - t, n0 + t], CBL_BACK, 0, y, y + h, s); cblUp(K, [p0 + t, n1 - t], [p1 - t, n1 - t], CBL_FRONT, 0, y, y + h, s); cblUp(K, [p0 + t, n0 + t], [p0 + t, n1 - t], CBL_RIGHT, 0, y, y + h, s); cblUp(K, [p1 - t, n0 + t], [p1 - t, n1 - t], CBL_LEFT, 0, y, y + h, s);
    for (const [a, b, m, n] of [[p0, p1, n0, n0 + t], [p0, p1, n1 - t, n1], [p0, p0 + t, n0 + t, n1 - t], [p1 - t, p1, n0 + t, n1 - t]]) sbFlat(K.F, a, b, -n, -m, y + h, K.trim);
  });
}
// A walled box with such a roof.
export const cblFlatBox = (K: CblKit, r: CblR, y0: number, y1: number, c: number, h = 0.4, parts = "fblr") => { cblBox(K, r, y0, y1 + h, c, parts); cblTerrace(K, r, y1, h, c); };
// A rail along the front at n from p0 to p1, standing on y: iron bars, or painted boards.
export function cblRail(K: CblKit, p0: number, p1: number, n: number, y: number, kind: "bars" | "boards" = "bars", c = kind === "bars" ? CBL_DARK : K.alt) {
  const z = y + 0.92, l = p1 - p0; if (l < 0.3) return;
  if (kind === "boards") { cblSlim(K, [p0, p1, n, n + 0.1], y, z, c, "f", "blrt", K.trim); return; }
  cblBox(K, [p0, p1, n, n + 0.08], z - 0.1, z, c, "f"); kitFine(K, () => { cblBox(K, [p0, p1, n, n + 0.08], z - 0.1, z, c, "bt"); cblBand(K, p0, p1, n, -0.02, y + 0.42, y + 0.48, c); const m = Math.max(1, Math.round(l / 1.7)); for (let i = 0; i <= m; i++) { const p = p0 + 0.04 + (l - 0.08) * i / m; cblBand(K, p - 0.035, p + 0.035, n, 0.01, y, z - 0.1, c); } });
}
// The same rail at an end p, from n0 back to n1.
export const cblReturn = (K: CblKit, p: number, h: CblAt, n0: number, n1: number, y: number, c = CBL_DARK) => kitFine(K, () => { cblUp(K, [p, n0], [p, n1], h, 0, y + 0.82, y + 0.92, c); cblUp(K, [p, n0], [p, n1], h, 0, y + 0.42, y + 0.48, c); });
export const cblPost = (K: CblKit, p: number, n: number, y0: number, y1: number, c = CBL_DARK, k = 0.07) => kitFine(K, () => cblBox(K, [p - k, p + k, n - k, n + k], y0, y1, c, "flr"));
// Struts from a wall at n up to the edge of what hangs out over it by `out` at y.
export const cblStruts = (K: CblKit, ps: readonly number[], n: number, y: number, out: number, c = K.trim) => kitFine(K, () => { for (const p of ps) { const q = 0.07, g = out - 0.08; cblQuad(K, [p - q, n, y - out - 0.16], [p + q, n, y - out - 0.16], [p + q, n - g, y - 0.01], [p - q, n - g, y - 0.01], [0, -1, -1], c); for (const k of [-1, 1]) cblQuad(K, [p + k * q, n, y - out - 0.16], [p + k * q, n, y - out + 0.08], [p + k * q, n - g + 0.18, y - 0.01], [p + k * q, n - g, y - 0.01], [k, 0, 0], shade(c, 0.85)); } });
// What stands on a terrace about (p, n) at y: a parasol, a tub of green, a washing line, a water tank, a skylight or the head of a stair.
type CblThing = "parasol" | "tub" | "wash" | "tank" | "light" | "stair";
const CBL_THINGS: readonly CblThing[] = ["parasol", "tub", "wash", "tank", "light", "stair"];
export function cblThing(K: CblKit, kind: CblThing, p: number, n: number, y: number) {
  if (kind === "stair") { cblShed(K, [p - 0.85, p + 0.85, n - 1.1, n + 1.1], y, [y + 1.3, y + 1.3, y + 2.25], K.alt, [0.12, 0.12, 0.1, 0.1]); return; }
  if (kind === "light") { cblSlim(K, [p - 0.8, p + 0.8, n - 0.9, n + 0.9], y, y + 0.35, K.trim, "", "fblr"); K.s.aux.set(K.cell++ + CBL_PANES[0][0], CBL_PANES[0][1], CBL_PANES[0][2]); for (const k of [-1, 1]) { const A: CblP = [p + k * 0.8, n - 0.9, y + 0.35], B: CblP = [p + k * 0.8, n + 0.9, y + 0.35], C: CblP = [p, n + 0.9, y + 0.85], D: CblP = [p, n - 0.9, y + 0.85]; cblLit(K, A, B, C, [k, 0, 1], 0xffffff); cblLit(K, A, C, D, [k, 0, 1], 0xffffff); } K.s.aux.set(0, 0, -1); kitFine(K, () => { for (const h of [-1, 1]) cblTri(K, [p - 0.8, n + h * 0.9, y + 0.35], [p + 0.8, n + h * 0.9, y + 0.35], [p, n + h * 0.9, y + 0.85], [0, h, 0], K.trim); }); return; }
  kitFine(K, () => {
    if (kind === "parasol") { cblPost(K, p, n, y, y + 2.1, K.trim, 0.04); const q = cblNgon(p, n, 1.15, 6); cblSides(q).forEach((v, i) => { const T: CblP = [p, n, y + 2.45]; cblTri(K, [...v.A, y + 1.95], [...v.B, y + 1.95], T, [v.h[0], v.h[1], 1], i % 2 ? CBL_WHITE : K.alt); }); cblFan(K, q, y + 1.95, shade(K.alt, 0.55), -1); }
    else if (kind === "tub") { cblBox(K, [p - 1, p + 1, n - 0.3, n + 0.3], y, y + 0.45, K.trim, "fblr"); cblHip(K, [p - 0.95, p + 0.95, n - 0.25, n + 0.25], y + 0.45, 0.5, 0.1, 0.1, 1.1, CBL_LEAF); }
    else if (kind === "tank") { const q = cblNgon(p, n, 0.72, 6); cblPlan(K, q, y + 0.4, y + 1.7, 0x9a8a72); cblLid(K, q, y + 1.7, 0.08, 0.35, shade(K.roof, 0.9), 0.05); cblBox(K, [p - 0.5, p + 0.5, n - 0.5, n + 0.5], y, y + 0.4, CBL_DARK, "fblr"); }
    else for (const [i, c] of [CBL_WHITE, K.alt, 0xd8a030, CBL_WHITE].entries()) { const t = p - 1.3 + i * 0.68; if (i === 0) for (const k of [-1.4, 1.4]) cblPost(K, p + k, n, y, y + 1.9, CBL_DARK, 0.04); for (const h of [CBL_FRONT, CBL_BACK]) cblUp(K, [t, n], [t + 0.56, n], h, 0.01, y + (i % 2 ? 0.95 : 0.7), y + 1.75, c); }
  });
}
export const cblPick = (K: CblKit, k: number, of: readonly CblThing[] = CBL_THINGS) => of[Math.floor(K.M(k) * of.length)];

// ---- walls -------------------------------------------------------------------------------------------------
// The ribs of a sheet of iron on a wall that looks to the front, one every `k` m, up to a height or a line of heights. Drawn only near by, as all patterns are.
export function cblRibs(K: CblKit, p0: number, p1: number, n: number, y0: number, y1: number | ((p: number) => number), c: number, k = p1 - p0 > 6 ? 0.95 : 0.62) {
  const m = Math.max(2, Math.round((p1 - p0) / k)), up = typeof y1 === "number" ? () => y1 : y1; kitFine(K, () => { for (let i = 0; i < m; i++) { const p = p0 + (p1 - p0) * (i + 0.5) / m, y = up(p) - 0.04; if (y - y0 > 0.3) cblBand(K, p - 0.06, p + 0.06, n, 0.014, y0, y, shade(c, 0.86)); } });
}
// The windows of a house's ends and back up to y1. From p = `step[0]` on, the back wall stands at `step[1]`, and its windows keep to `back`. An end's windows are drawn only near by, and in a row only over the ground floor, since a neighbour hides them. The wing hides the lower ones at b.
export function cblRest(K: CblKit, y1: number, ends: readonly [number | null, number | null] = [K.a, K.b], n0 = K.f, n1 = K.n1, step?: CblAt, back: CblAt = [K.a, K.b]) {
  const L = n1 - n0; kitFine(K, () => {
    for (let i = K.row ? 1 : 0; K.P + (i + 1) * K.H < y1 + 0.35; i++) { const y = K.P + i * K.H, t = n0 + L * (0.2 + 0.12 * K.M(20 + i)); ends.forEach((p, e) => { if (p === null || (e && K.end > K.b && y < K.low + 0.3)) return; for (const u of K.row || i ? [t] : [t, t + L * 0.42]) cblGlass(K, [p, u], [p, u + 0.9], e ? CBL_RIGHT : CBL_LEFT, y + 0.85, y + 2.15, 1, 0.08); }); }
    if (n1 > K.n1 - 0.1) for (let i = 0; K.P + (i + 1) * K.H < y1 + 0.35; i++) { const y = K.P + i * K.H, c = Math.max(2, Math.round((back[1] - back[0]) / 3)); for (let j = 0; j < c; j++) { const u = back[0] + (back[1] - back[0]) * (j + 0.5) / c, on = step && u + 0.45 > step[0], m = on ? Math.max(u, step[0] + 0.5) : u, n = on ? step[1] : n1; if (K.row || i || Math.abs(u - K.up) > 1.25) cblGlass(K, [m - 0.45, n], [m + 0.45, n], CBL_BACK, y + 0.85, y + 2.15, 1, 0.08); } }
  });
}
// The ground floor's openings in its front: the door of a row's house or the glazed door to the deck, and windows beside it, which keep clear of the `joints` where the wall changes its colour and of what stands before the wall from `held[0]` to `held[1]`.
export function cblGround(K: CblKit, kind: CblWinKind, n = K.f, joints: readonly number[] = [], held: CblAt = [0, 0]) {
  const { a, b, P } = K, g = a + (b - a) * (K.M(11) < 0.5 ? 0.25 : 0.72), p = K.row ? K.dn : g + 0.75 > held[0] && g - 0.75 < held[1] ? a + b - g : g; if (K.row) { cblDoor(K, p, n, CBL_FRONT, P, true); if (K.M(12) < 0.5) kitFine(K, () => cblSlab(K, [[p - 0.8, n - 0.6, P + 2.42], [p + 0.8, n - 0.6, P + 2.42], [p + 0.8, n + 0.01, P + 2.62], [p - 0.8, n + 0.01, P + 2.62]], 0.08, K.roof)); } else cblGarden(K, p, n);
  const at = [a, ...joints, b]; for (let i = 0; i + 1 < at.length; i++) if (at[i] !== held[0] || !held[1]) for (const [q, t] of [[at[i] + 0.15, Math.min(at[i + 1] - 0.15, p - 0.85)], [Math.max(at[i] + 0.15, p + 0.85), at[i + 1] - 0.15]]) if (t - q > 0.9) cblWins(K, q, t, n, P, kind === "tall" ? "sash" : kind);
}

// ---- what a house stands on, and its wing ---------------------------------------------------------------------
// Its foundation from the ground to the floor: painted with a stripe, rubble, or blind arches where it is tall enough. A row's house has steps to its door, and a bank house a deck over the slope.
export function cblBase(K: CblKit) {
  const { P, w, d, dn, row } = K, r: CblR = row ? [0.02, w - 0.02, 0.02, d - 0.02] : [0.08, w - 0.08, 0.16, d - 0.08], c = K.base, y = P - 0.02, n = r[2], kind = P < 1.5 ? 0 : Math.floor(K.M(13) * 3), pale = lerpColor(c, CBL_WHITE, 0.4);
  cblBox(K, r, 0, y, c, "fblrt", lerpColor(c, CBL_WHITE, 0.3));
  const runs = row || K.walk ? [[r[0] + 0.1, dn - 0.95], [dn + 0.95, r[1] - 0.1]] : [[r[0] + 0.1, r[1] - 0.1]];
  for (const [p0, p1] of runs) {
    const l = p1 - p0; if (l < 1.2) continue;
    if (kind === 2) { const m = Math.max(1, Math.round(l / 2.6)), q = l / m, h = Math.min(0.9, q * 0.36), t = y - 0.4; kitFine(K, () => { for (let i = 0; i < m; i++) { const p = p0 + q * (i + 0.5), v = Math.max(0.2, t - 2.1), k = Math.min(h, (t - v) * 0.7); cblShape(K, [[p - h, v], ...cblBow(p - h, p + h, t - k, k), [p + h, v]], n, 0.03, hash2(i, K.seed, 5, 7) < 0.4 ? null : CBL_DARK); cblBand(K, p - h - 0.12, p + h + 0.12, n, 0.05, v - 0.12, v, pale); } }); }
    else if (kind === 1) kitFine(K, () => { for (let j = 0; j < 4 && j * 0.7 + 0.5 < y; j++) for (let i = 0; i < l / 2.1; i++) { const p = p0 + 0.2 + i * 2.1 + (j % 2) * 0.7; if (p + 0.8 < p1) cblBand(K, p, p + 0.55 + 0.25 * hash2(i, j, K.seed, 3), n, 0.014, y - 0.62 - j * 0.7, y - 0.24 - j * 0.7, shade(c, i % 2 ? 0.86 : 1.12)); } });
    else kitFine(K, () => cblBand(K, p0 - 0.1, p1 + 0.1, n, 0.014, y - 0.42, y - 0.16, pale));
  }
  if (row) { const N = Math.max(1, Math.ceil(K.stoop / 0.3)); kitFine(K, () => { for (let i = 0; i < N; i++) cblBox(K, [dn - 0.6, dn + 0.6, -1.4 * (i + 1) / N, -1.4 * i / N], P - K.stoop - 0.4, P + 0.02 - K.stoop * i / N, CBL_GREY, "flrt"); }); return; }
  if (K.walk) cblDoor(K, dn, n, CBL_FRONT, 0);
  const g = 0.04 - K.out; cblSlim(K, [0.1, w - 0.1, g, K.f - 0.02], y - 0.22, P + 0.02, lerpColor(K.trim, 0xb8a890, 0.5), "ft", "lru");
  if (K.out) cblStruts(K, [0.5, w * 0.33, w * 0.66, w - 0.5].filter((p) => !K.walk || Math.abs(p - dn) > 1.1), n, y - 0.22, K.out + 0.1);
  cblRail(K, 0.1, w - 0.1, g, P + 0.02, K.M(14) < 0.6 ? "bars" : "boards"); cblReturn(K, 0.1, CBL_LEFT, g + 0.1, K.f, P + 0.02); cblReturn(K, w - 0.1, CBL_RIGHT, g + 0.1, K.f, P + 0.02);
  cblDoor(K, K.up, K.n1, CBL_BACK, P);
}
// The low wing beside a bank house: a terrace over a room, a lean-to, a glazed room or a box in the second colour.
export function cblWing(K: CblKit) {
  const { b, end, P, low } = K, l = end - b; if (l < 0.5) return;
  const n = K.f + 0.45 + 0.9 * K.M(15), kind = Math.floor(K.M(16) * 4), r: CblR = [b, end, n, K.n1 - 0.05], m = (b + end) / 2, c = kind === 0 ? K.wall : K.alt, deep = K.n1 - n;
  if (kind === 1) { cblShed(K, r, P, [low + 0.5, low - 0.55, low + 0.5], c, [0.35, 0.25, 0, 0.28], "fbr"); cblRibs(K, b + 0.1, end, n, P, low - 0.6, c); cblWins(K, b + 0.2, end - 0.15, n, P - 0.25, "wide", 1); }
  else if (kind === 2) { cblBox(K, r, P, low, K.frame, "f"); cblBox(K, r, P, low, lerpColor(K.alt, CBL_WHITE, 0.4), "br"); cblGlass(K, [b + 0.12, n], [end - 0.12, n], CBL_FRONT, P + 0.15, low - 0.12, Math.max(3, Math.round(l / 0.9)), 0, 0.7); cblGlass(K, [end, n + 0.12], [end, n + deep * 0.55], CBL_RIGHT, P + 0.15, low - 0.12, 4, 0, 0.7); cblSlab(K, [[b + 0.01, n - 0.4, low], [end + 0.28, n - 0.4, low], [end + 0.28, K.n1 + 0.2, low], [b + 0.01, K.n1 + 0.2, low]], 0.2, K.roof, "01", "2"); }
  else { cblFlatBox(K, r, P, low, c, kind ? 0.3 : 0.75, "fbr"); if (kind) cblRibs(K, b + 0.1, end, n, P, low, c); cblWins(K, b + 0.2, end - 0.2, n, P, kind ? "wide" : "arch"); if (l > 2.6) cblThing(K, cblPick(K, 17, kind ? ["light", "tank"] : ["parasol", "tub", "wash"]), m, n + deep * 0.45, low); }
  kitFine(K, () => cblUp(K, [b, n], [b, K.n1 - 0.05], CBL_LEFT, 0, P, low + [0.75, 0.5, 0, 0.3][kind], c));   // (A house whose front steps back shows this end.)
  if (kind !== 2) kitFine(K, () => cblGlass(K, [end, n + deep * 0.3], [end, n + deep * 0.3 + 1], CBL_RIGHT, P + 0.85, P + 1.95, 1, 0.08));
}
