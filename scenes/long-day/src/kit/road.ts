// What the road style's buildings are drawn with, that they call too often to be drawn from a table (docs/building-tables.md).
// Their designs are in src_world/designs/road/.
import type { KerbDoor } from "../doors.ts";
import type { Batch } from "../geom.ts";
import type { Rand } from "../rng.ts";
import type { SbCrop, SbFace, SbP3, SbRect } from "../streetblocks.ts";
import type { Building } from "../streetbuild.ts";
import type { Entry } from "../streetdoors.ts";
import { frontRect } from "../citykit.ts";
import { lerpColor, shade } from "../colour.ts";
import { WALLS } from "../contents.ts";
import { DOOR_BACK, lookDoor } from "../doors.ts";
import { PLACED, toTile } from "../placed.ts";
import { SB_CASE, SB_G, SB_GLASS, SB_LOW, SB_TWO, sbEntry, sbFace, sbFlat, sbLot, sbModel, sbOldShop, sbPic, sbPt, sbQ, sbRound, sbSeam, sbShopGlass, sbSlope, sbTri, sbWall, sbWalled } from "../streetblocks.ts";
import { drawEntry, ENTRY, entryCut, entryOf } from "../streetdoors.ts";
import { houseTop } from "./house.ts";
import { KIT_SHINE, kitFine, kitFineIn, kitLight, kitLitTri } from "./kit.ts";
import { shopLit, shopOutSome } from "./shop.ts";

export const rdcDisc = (t: number, y: number, r: number, n = 10, squash = 1): [number, number][] => Array.from({ length: n }, (_, i) => { const w = (i + 0.5) / n * Math.PI * 2; return [t + Math.cos(w) * r, y + Math.sin(w) * r * squash]; });
export interface RdhKit {
  b: Building; s: Batch; M: (k: number) => number; Mi: (k: number, n: number) => number;
  R: SbRect; F: SbFace; w: number; d: number; up: number; cell: number;   // (F: the front's face, along p. up: the storeys over the ground floor)
  E: Entry | null; D: number; open: boolean;   // the entrance, how far back its door stands, and whether the whole wall stands there
  pd: number; q0: number; q1: number;          // the door's middle, and the stretch of the front the entrance takes
  ky: number; y1: number;                      // the height nothing hangs under on the wall at the door, and the ground floor's top
  left: boolean; st: readonly [boolean, boolean];   // whether p runs with the frontage, and whether p = 0 and p = w are on a street
  white: number; hot: readonly number[];       // the trim's pale tone, and the building's strong colours
  skip: (readonly [number, number])[];         // stretches of the front a part stands before, where no window goes (rdhWins)
}
export const RDH_LAMP = -2, RDH_CREAM = 0xffe2b0, RDH_GLASS = 0x2b3d4c;
export function rdhStart(b: Building, s: Batch, rnd: Rand): RdhKit {
  const { M, Mi } = sbModel(b), R = sbLot(b), F0 = sbFace(b, s, R, 0), w = F0.L, E = entryOf(b), door = b.door - b.a0, left = door > w / 2, k = E ? [E.keep[0] - b.a0, E.keep[1] - b.a0] : [door - 0.85, door + 0.85];
  const F = left ? F0 : { ...F0, a: R.a1, da: -1, c0: F0.c1, c1: F0.c0 }, [q0, q1] = left ? k : [w - k[1], w - k[0]], ky = E ? E.top + 0.57 : SB_G + 3.03, st = [b.flank[0] === "street", b.flank[1] === "street"];
  // (Street trees and what the city hangs on a wall ask where the walls are, as facadeBox would tell them.)
  const r = frontRect(b.side, R.a0, R.a1, R.n0, R.n1); for (const [x, z] of [[r.x0, r.z1], [r.x1, r.z1], [r.x1, r.z0], [r.x0, r.z0]]) PLACED.foot.push(...toTile(x, z)); WALLS.at = { x0: r.x0, z0: r.z0, x1: r.x1, z1: r.z1, top: ky + 0.2 };
  const pale = kitLight(b.trim) > 0.6 ? b.trim : lerpColor(b.trim, 0xf6f0e2, 0.85), hot = [b.accent, kitLight(b.trim) > 0.75 ? shade(b.wall, 0.92) : b.trim, b.wall];
  return { b, s, M, Mi, R, F, w, d: b.d, up: b.floors - 1, cell: Math.floor(rnd() * 40), E, D: E && E.kind === ENTRY.recess ? E.n - b.n0 : 0, open: false, pd: left ? door : w - door, q0, q1, ky, y1: ky + 0.2, left, st: left ? [st[0], st[1]] : [st[1], st[0]], white: pale, hot, skip: [] };
}
// How far out over the pavement a piece at height y may come: n no less than this.
export const rdhOut = (K: RdhKit, y: number, n: number) => Math.max(n, -(y >= SB_LOW ? K.F.high : Math.max(0.03, K.F.low - 0.03)));

// ---- solids ------------------------------------------------------------------------------------------
// A stretch of wall `n` in, with the opening of a recessed entrance left out of it on the front line.
export function rdhFront(K: RdhKit, p0: number, p1: number, n: number, y0: number, y1: number, c: number) {
  const C = n < 0.01 && !K.open ? entryCut(K.b) : null, h = C ? (C.a1 - C.a0) / 2 - 0.01 : 0; if (!C || K.pd + h < p0 || K.pd - h > p1 || y0 > C.y1) { sbQ(K.F, p0, p1, -n, y0, y1, c); return; }
  if (K.pd - h - p0 > 0.01) sbQ(K.F, p0, K.pd - h, -n, y0, y1, c); if (p1 - K.pd - h > 0.01) sbQ(K.F, K.pd + h, p1, -n, y0, y1, c); sbQ(K.F, Math.max(p0, K.pd - h), Math.min(p1, K.pd + h), -n, C.y1 - 0.01, y1, c);
}
// A box from p0 to p1, n0 to n1 and y0 to y1. `parts`: "f" front, "b" back, "l" and "r" its ends at p0 and p1, "t" top, "u" underside. `top` is its top's colour.
export function rdhBox(K: RdhKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c: number, parts = "fblrt", top = c) {
  const F = K.F; n0 = rdhOut(K, y0, n0); if (n0 < -0.005) { p0 = Math.max(0.013, p0); p1 = Math.min(K.w - 0.013, p1); } if (p1 - p0 < 0.01 || n1 - n0 < 0.01 || y1 - y0 < 0.005) return; houseTop(K, y1);
  // (Four walls without a top stand under a roof that starts a hair inside them: they go on a little past its foot.)
  if (!parts.includes("t") && sbWalled(parts)) {
    for (const [n, k] of [[n0, 1], [n1, -1]] as const) sbSeam(F, p0, -n, p1, -n, 0, k, y1, 0.03);
    for (const [p, k] of [[p0, -1], [p1, 1]] as const) sbSeam(F, p, -n0, p, -n1, k, 0, y1, 0.03);
  }
  for (const q of parts) {
    if (q === "f") rdhFront(K, p0, p1, n0, y0, y1, c); else if (q === "b") sbWall(F, p0, -n1, p1, -n1, 0, -1, y0, y1, shade(c, 0.94));
    else if (q === "l") sbWall(F, p0, -n0, p0, -n1, -1, 0, y0, y1, c); else if (q === "r") sbWall(F, p1, -n0, p1, -n1, 1, 0, y0, y1, c);
    else sbFlat(F, p0, p1, -n1, -n0, q === "t" ? y1 : y0, q === "t" ? top : shade(c, 0.78), q === "t" ? 1 : -1);
  }
}
// A box of which only its front is seen from afar.
export const rdhSlim = (K: RdhKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c: number, parts = "lr", top = c, far = "f") => { rdhBox(K, p0, p1, n0, n1, y0, y1, c, far, top); kitFine(K, () => rdhBox(K, p0, p1, n0, n1, y0, y1, c, parts, top)); };

// ---- openings ----------------------------------------------------------------------------------------
export interface RdhLook { w: number; h: number; sill: number; pitch: number; crop?: SbCrop; fr?: number; eye?: boolean; least?: number }
// A round window with a proud rim, at the point c of a face, facing `h`. A third of them are lit after dark.
export function rdhEye(F: SbFace, c: SbP3, h: SbP3, r: number, rim: number, cell: number, out = 0.08, n = 8) {
  const l = Math.hypot(...h), k = [h[0] / l, h[1] / l, h[2] / l], g = Math.hypot(k[0], k[1]) || 1, u = [-k[1] / g, k[0] / g, 0], v = [k[1] * u[2] - k[2] * u[1], k[2] * u[0] - k[0] * u[2], k[0] * u[1] - k[1] * u[0]];
  const P = (i: number, q: number, e: number): SbP3 => { const w = (i + 0.5) / n * Math.PI * 2, x = Math.cos(w) * q, y = Math.sin(w) * q; return [c[0] + u[0] * x + v[0] * y + k[0] * e, c[1] + u[1] * x + v[1] * y + k[1] * e, c[2] + u[2] * x + v[2] * y + k[2] * e]; }, o: SbP3 = [c[0] + k[0] * out, c[1] + k[1] * out, c[2] + k[2] * out], tag = cell % 3 ? -1 : RDH_LAMP;
  for (let i = 0; i < n; i++) kitLitTri(F, o, P(i, r, out), P(i + 1, r, out), h, RDH_GLASS, tag);
  const m = F.s.mark(); for (let i = 0; i < n; i++) { sbSlope(F, P(i, r, out + 0.02), P(i + 1, r, out + 0.02), P(i + 1, r * 1.24, out + 0.02), P(i, r * 1.24, out + 0.02), h, rim); if (out > 0.1) { const a = (i + 1) / n * Math.PI * 2, x = Math.cos(a), y = Math.sin(a); sbSlope(F, P(i, r * 1.24, out + 0.02), P(i + 1, r * 1.24, out + 0.02), P(i + 1, r * 1.24, -0.3), P(i, r * 1.24, -0.3), [u[0] * x + v[0] * y, u[1] * x + v[1] * y, u[2] * x + v[2] * y], shade(rim, 0.85)); } } F.s.fineFrom(m);
}
// A window whose foot's middle is at (t, y) of a wall standing at `o`, in its painted frame.
export function rdhWin(K: RdhKit, F: SbFace, t: number, y: number, w: number, h: number, o: number, L: { crop?: SbCrop; fr?: number }) {
  sbPic(F, t - w / 2, t + w / 2, o + 0.04, y, y + h, L.crop ?? (w > 1.7 ? SB_TWO : SB_CASE), 0xffffff, K.cell++, Math.floor(y / 2.7)); kitFine(K, () => sbQ(F, t - w / 2 - 0.1, t + w / 2 + 0.1, o + 0.026, y - 0.1, y + h + 0.1, L.fr ?? K.white));
}
export function rdhLights(K: RdhKit, F: SbFace, o: number, t0: number, t1: number, y: number, L: RdhLook) {
  const W = t1 - t0; if (W < (L.least ?? 0.95)) return; const n = sbRound(W / L.pitch, 1, 9), p = W / n;
  for (let i = 0; i < n; i++) { const m = t0 + p * (i + 0.5); if (L.eye) rdhEye(F, [m, o, y + L.sill + L.h / 2], [0, 1, 0], Math.min(L.h / 2, p * 0.36), L.fr ?? K.white, K.cell++, 0.06); else rdhWin(K, F, m, y + L.sill, Math.min(L.w, p - 0.4), L.h, o, L); }
}

// ---- the entrance and what stands before a house -------------------------------------------------------
// The front door with its steps, path and a lamp beside it. `wall` lines a recess.
export function rdhDoor(K: RdhKit, wall: number, frame = K.white, lamp = true) {
  const { b, s, E, F } = K, m = s.mark(), stone = 0xd8cebc, F0 = sbFace(b, s, K.R, 0);
  if (!E) sbEntry(b, F0, b.door - b.a0, "plain", SB_G + 3);
  else if (!K.open) { drawEntry(s, b, { stone, wood: frame, wall }); s.fineFrom(m + 30); }
  else {
    lookDoor(s, { side: b.side, a: b.door, n: E.n, half: E.half, h: E.h, look: E.look, frame, panel: b.accent } as KerbDoor, E.sill, DOOR_BACK); s.fineFrom(m + 30);
    kitFine(K, () => { if (b.n0 > 0.1) sbFlat(F, K.pd - E.lane, K.pd + E.lane, 0.002, b.n0 - 0.05, SB_G + 0.022, stone); });
  }
  if (lamp) kitFine(K, () => { const t = K.q0 - 0.16, o = -(K.open ? K.D : 0) + 0.04; if (t > 0.2) { sbQ(F, t - 0.11, t + 0.11, o, SB_G + 1.8, SB_G + 2.2, RDH_CREAM, RDH_LAMP); sbQ(F, t - 0.15, t + 0.15, o, SB_G + 2.2, SB_G + 2.28, 0x3a3e42); } });
}
// A square bar between two points [p, o, y] of one plane across the front.
export function rdhBar(K: RdhKit, a: SbP3, z: SbP3, th: number, c: number) {
  const l = Math.hypot(z[0] - a[0], z[2] - a[2]) || 1, u = -(z[2] - a[2]) / l * th / 2, v = (z[0] - a[0]) / l * th / 2, P = (q: SbP3, k: number, o: number): SbP3 => [q[0] + u * k, q[1] - o, q[2] + v * k];
  sbSlope(K.F, P(a, 1, 0), P(z, 1, 0), P(z, -1, 0), P(a, -1, 0), [0, 1, 0], c); const m = K.s.mark(); sbSlope(K.F, P(a, 1, th), P(z, 1, th), P(z, -1, th), P(a, -1, th), [0, -1, 0], shade(c, 0.9)); for (const k of [1, -1]) sbSlope(K.F, P(a, k, 0), P(z, k, 0), P(z, k, th), P(a, k, th), [u * k, 0, v * k], shade(c, 0.94)); K.s.fineFrom(m);
}

// ---- 1934-1953: streamlined houses -------------------------------------------------------------------------
// A band round a corner of radius r whose middle is (p + r, n + r) and on along the front to p1, standing `o` proud of it. `to` is how far it goes down the side.
export function rdhWrap(K: RdhKit, p: number, n: number, r: number, p1: number, y0: number, y1: number, o: number, c: number, to = 0, tile = -1, seg = 5) {
  const F = K.F, P = (i: number): [number, number] => { const w = i / seg * Math.PI / 2; return [Math.max(K.st[0] ? -1 : 0.01, p + r - Math.cos(w) * (r + o)), -(n + r) + Math.sin(w) * (r + o)]; }, u = tile >= 0 ? 1 : 0, cell = K.cell++;
  for (let i = 0; i < seg; i++) { const [a, e] = P(i), [z, g] = P(i + 1), w = (i + 0.5) / seg * Math.PI / 2; sbWall(F, a, e, z, g, -Math.cos(w), Math.sin(w), y0, y1, c, tile, (cell + i * 0.5) * u, 0.5 * u, 24 / 128 * u, 104 / 128 * u); }
  if (p1 - p - r > 0.02) sbQ(F, p + r, p1, -n + o, y0, y1, c, tile, cell * u, Math.max(1, Math.round((p1 - p - r) / 2.6)) * u, 24 / 128 * u, 104 / 128 * u); if (to > r) sbWall(F, p - o, -(n + r), p - o, -(n + to), -1, 0, y0, y1, c, tile, cell * u, Math.max(1, Math.round((to - r) / 2.6)) * u, 24 / 128 * u, 104 / 128 * u);
}
export const RDS_LAMP = -2, RDS_WARM = 0xffe2b0;
export interface RdsKit {
  b: Building; s: Batch; rnd: Rand; M: (k: number) => number; Mi: (k: number, n: number) => number;
  R: SbRect; F: SbFace; L: number; d: number; fr: number[]; E: Entry | null; cell: number;
  t: number; k0: number; k1: number;   // the door's middle on the front, and the stretch the entrance takes
  D: number;        // how deep the covered way before the door is, or 0
  right: boolean;   // whether the longer stretch of front lies to the right of the door
  hi: number; pop: number; two: number; line: number;   // its pale trim, its two enamels, and the colour its edges shine in after dark
}
export const rdsFar = (a: number, b: number) => Math.abs((a >> 16) - (b >> 16)) + Math.abs((a >> 8 & 255) - (b >> 8 & 255)) + Math.abs((a & 255) - (b & 255));

// ---- pieces --------------------------------------------------------------------------------------------
// A bar `out` proud of `back`, whose front and deep top stay afar. It turns a street corner, and its ends stay inside the lot elsewhere. One that reaches back over the roof has a back. `line` is the colour it shines in after dark.
export function rdsBar(F: SbFace, t0: number, t1: number, y0: number, y1: number, out: number, c: number, back = 0, line: number | null = null, glow = false) {
  const { s } = F; out = shopOutSome(F, y0, out); if (out - back < 0.01) return out;
  // (Round a corner the front's bar stops a hair short of the side's front, which covers its end, and the side's has no end there.)
  const m = s.mark(), turn = out - 0.014, e0 = !(F.which && F.c0 && t0 < 0.02), e1 = !(F.which && F.c1 && t1 > F.L - 0.02);
  if (t0 < 0.02) t0 = F.c0 ? (F.which ? -out : -turn) : 0.015; if (t1 > F.L - 0.02) t1 = F.c1 ? F.L + (F.which ? out : turn) : F.L - 0.015;
  sbQ(F, t0, t1, out, y0, y1, line ?? c, line === null ? -1 : KIT_SHINE); if (out - back > 0.5) sbFlat(F, t0, t1, back, out, y1, shade(c, 0.98)); if (glow) shopLit(s, RDS_LAMP, () => sbFlat(F, t0, t1, back, out, y0, RDS_WARM, -1));
  const ends = () => { if (e0) sbWall(F, t0, back, t0, out, -1, 0, y0, y1, shade(c, 0.95)); if (e1) sbWall(F, t1, back, t1, out, 1, 0, y0, y1, shade(c, 0.95)); if (back < -0.21) sbWall(F, t0, back + 0.01, t1, back + 0.01, 0, -1, y0, y1, shade(c, 0.9)); }, box = back < -0.5 && y1 - y0 > 0.5; if (box) ends(); const n = y1 - y0 < 0.16 ? m : s.mark();   // (A box on the roof keeps its ends and its back afar.)
  if (out - back <= 0.5) sbFlat(F, t0, t1, back, out, y1, shade(c, 1.02)); if (!glow) sbFlat(F, t0, t1, back, out, y0, shade(c, 0.74), -1);
  if (!box) ends(); s.fineFrom(n); return out;
}
// One sheet of glass, its lights about `every` m wide.
export const rdsGlass = (F: SbFace, t0: number, t1: number, y0: number, y1: number, o: number, cell: number, every = 2.2) => sbQ(F, t0, t1, o, y0, y1, 0xffffff, SB_GLASS[0], cell, Math.max(1, Math.round((t1 - t0) / every)), 1 - 104 / 128, 104 / 128);
// A convex shape of flat paint, cut to `box` ([t0, t1, y0, y1]).
export type RdsBox = readonly [number, number, number, number];
export function rdsPoly(F: SbFace, pts: readonly (readonly [number, number])[], o: number, c: number, box?: RdsBox) {
  let P = pts; if (box) for (let e = 0; e < 4 && P.length; e++) {
    const ax = e >> 1, up = e % 2 ? -1 : 1, at = box[e], q: (readonly [number, number])[] = [];
    for (let i = 0; i < P.length; i++) { const a = P[i], z = P[(i + 1) % P.length], da = (a[ax] - at) * up, dz = (z[ax] - at) * up; if (da >= 0) q.push(a); if (da * dz < 0) { const k = da / (da - dz); q.push([a[0] + (z[0] - a[0]) * k, a[1] + (z[1] - a[1]) * k]); } }
    P = q;
  }
  for (let i = 2; i < P.length; i++) { const [a, p, q] = [P[0], P[i - 1], P[i]]; if (Math.abs((p[0] - a[0]) * (q[1] - a[1]) - (q[0] - a[0]) * (p[1] - a[1])) > 0.004) sbTri(F, [a[0], o, a[1]], [p[0], o, p[1]], [q[0], o, q[1]], [0, 1, 0], c); }
}

// ---- storeys -----------------------------------------------------------------------------------------------
export type RdsFill = "shop" | "old" | "glass" | "window" | "block" | "eye" | "roll" | "slide" | "wall";
export function rdsFill(K: RdsKit, F: SbFace, fill: RdsFill, t0: number, t1: number, y0: number, yh: number, o: number, c: number, i: number, col = K.pop) {
  const { b, s, cell, hi } = K, m = (t0 + t1) / 2, w = t1 - t0;
  if (fill === "shop") sbPic(F, t0, t1, o, y0, yh, sbShopGlass(b.shop + (i >> 1)), 0xffffff, cell + i);
  else if (fill === "old") sbPic(F, t0, t1, o, y0, yh, sbOldShop(b.shop + i), lerpColor(hi, b.accent, 0.25), cell + i);
  else if (fill === "glass") rdsGlass(F, t0, t1, y0, yh, o, cell + i);
  else if (fill === "block") { sbQ(F, t0, t1, o, y0, yh, 0xbfe0dc); kitFineIn(s, () => { const n = sbRound(w / 0.8, 2, 4); for (let j = 1; j < n; j++) sbQ(F, t0 + w * j / n - 0.03, t0 + w * j / n + 0.03, o + 0.012, y0, yh, 0x8fbcbc); for (let y = y0 + 0.8; y < yh - 0.3; y += 0.8) sbQ(F, t0, t1, o + 0.024, y - 0.03, y + 0.03, 0x8fbcbc); }); }
  else if (fill === "slide" || fill === "roll") {   // a big door in two coloured leaves, or one that rolls up
    if (fill === "slide") { sbQ(F, t0, m, o, y0, yh, col); sbQ(F, m, t1, o, y0, yh, shade(col, 0.86)); } else sbQ(F, t0, t1, o, y0, yh, lerpColor(col, hi, i % 2 ? 0.6 : 0.15));
    kitFineIn(s, () => { const C = shade(col, 0.72); if (fill === "roll") for (let y = y0 + 0.55; y < yh - 0.2; y += 0.6) sbQ(F, t0, t1, o + 0.012, y, y + 0.07, lerpColor(C, hi, 0.2)); else for (const [a, z] of [[t0, m], [m, t1]]) rdsGlass(F, a + 0.25, z - 0.25, yh - 1.3, yh - 0.35, o + 0.012, cell + i, 0.9); });
  } else {
    sbQ(F, t0, t1, o, y0, yh, c); if (fill === "wall" || w < 0.9) return;
    if (fill === "eye") { const r = Math.min(0.75, w / 2 - 0.12); rdsEye(F, m, y0 + 1.75, r, o, hi); return; }
    const h = Math.min(w / 2 - 0.15, 1.3), a = y0 + 0.85, z = Math.min(yh - 0.2, y0 + 2.6); sbQ(F, m - h - 0.12, m + h + 0.12, o + 0.012, a - 0.12, z + 0.12, hi); sbPic(F, m - h, m + h, o + 0.024, a, z, SB_TWO, 0xffffff, cell + i);
  }
}
// A round window in its ring, a warm lamp after dark.
export function rdsEye(F: SbFace, t: number, y: number, r: number, o: number, ring: number, n = 8) { kitFineIn(F.s, () => rdsPoly(F, rdcDisc(t, y, r + 0.12, n), o + 0.012, ring)); shopLit(F.s, RDS_LAMP, () => rdsPoly(F, rdcDisc(t, y, r, n), o + 0.024, 0x4d6a78)); }

// ---- figures ------------------------------------------------------------------------------------------------
export interface RdsO { K: RdsKit; F: SbFace; t: number; o: number; y: number; k: number; f: number; hide?: readonly [o: number, y: number] }   // a figure's origin on a face, its scale, whether it is turned about (-1), and the front and the top of the hall that hides what is in it
export const rdsP = (O: RdsO, p: SbP3): SbP3 => [O.t + O.f * O.k * p[0], O.o + O.k * p[1], O.y + O.k * p[2]];
export const rdsTri = (O: RdsO, p: SbP3, q: SbP3, r: SbP3, h: SbP3, c: number) => { const T = [rdsP(O, p), rdsP(O, q), rdsP(O, r)], H = O.hide; if (!H || T.some((v) => v[1] > H[0] || v[2] > H[1])) sbTri(O.F, T[0], T[1], T[2], [h[0] * O.f, h[1], h[2]], c); };
export type RdsInk = number | readonly number[] | ((band: number, i: number) => number);
export const rdsInk = (c: RdsInk, k: number, i: number) => (typeof c === "number" ? c : typeof c === "function" ? c(k, i) : c[k % c.length]);
export const rdsTagged = (O: RdsO, on: boolean, tag: number, f: () => void) => { if (on) shopLit(O.F.s, tag, f); else f(); };

// ---- pieces -----------------------------------------------------------------------------------------------
export function rdtTri(F: SbFace, p: SbP3, q: SbP3, r: SbP3, h: SbP3, c: number, tag = -1) {
  const P = sbPt(F, p[0], p[1]), Q = sbPt(F, q[0], q[1]), S = sbPt(F, r[0], r[1]), O = sbPt(F, 0, 0), H = sbPt(F, h[0], h[1]);
  F.s.aux.set(0, 0, tag); F.s.tri(P[0], p[2], P[1], Q[0], q[2], Q[1], S[0], r[2], S[1], c, [H[0] - O[0], h[2], H[1] - O[1]], true); F.s.aux.set(0, 0, -1);
}
export const rdtQuad = (F: SbFace, p: SbP3, q: SbP3, r: SbP3, v: SbP3, h: SbP3, c: number, tag = -1) => { rdtTri(F, p, q, r, h, c, tag); rdtTri(F, p, r, v, h, c, tag); };
