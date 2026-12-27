// What the rock style's buildings are drawn with, that they call too often to be drawn from a table (docs/building-tables.md).
// Their designs are in src_world/designs/rock/.
import type { KerbDoor } from "../doors.ts";
import type { Batch } from "../geom.ts";
import type { Rand } from "../rng.ts";
import type { SbFace, SbP3, SbRect } from "../streetblocks.ts";
import type { Building, Flank } from "../streetbuild.ts";
import type { Entry } from "../streetdoors.ts";
import { frontRect } from "../citykit.ts";
import { lerpColor, shade } from "../colour.ts";
import { WALLS } from "../contents.ts";
import { DOOR_BACK, lookDoor } from "../doors.ts";
import { FACADE } from "../facadetiles.ts";
import { PLACED, toTile } from "../placed.ts";
import { hash2 } from "../rng.ts";
import { frontPt } from "../shapes.ts";
import { SB_G, SB_LOW, SB_OVER, SB_STEEL, sbArch, sbBody, sbEntry, sbFace, sbFlat, sbGround, sbLot, sbModel, sbOldShop, sbPic, sbPt, sbQ, sbRound, sbSlope, sbTri, sbVar, sbWall } from "../streetblocks.ts";
import { drawEntry, ENTRY, entryCut, entryOf } from "../streetdoors.ts";
import { hillLit, hillPt, hillSide } from "./hill.ts";
import { houseEnd, houseTop } from "./house.ts";
import { KIT_LAMP, KIT_LIGHT, KIT_SHINE, kitFine, kitFineIn, kitGrey, kitLight } from "./kit.ts";
import { shopLit, shopPanes } from "./shop.ts";

// A gabled roof whose ridge runs back from a face: over t0..t1, its eaves at y and its ridge `rise` over them at `at` (a share of the width), from `out` in front to `-back` behind. It is `th` thick, with
// a dark soffit. Its gable end is filled at o = 0 with `end` (null: left open), and `truss` puts timbers on it at the roof's edge. 14 triangles, 40 for the timbers, which go from afar.
export function rckGable(F: SbFace, t0: number, t1: number, y: number, rise: number, out: number, back: number, roof: number, end: number | null, truss: number | null = null, at = 0.5, th = 0.22) {
  const m = t0 + (t1 - t0) * at, e = 0.3, sl = (t: number) => (t === m ? rise : t < m ? -e * rise / (m - t0) : -e * rise / (t1 - m)), P = (t: number, o: number, d = 0): SbP3 => [t, o, y + sl(t) + d];
  for (const t of [t0 - e, t1 + e]) {
    const k = t < m ? -1 : 1, h: SbP3 = [k * rise, 0, Math.abs(t - m)], g: SbP3 = [-k * rise, 0, -Math.abs(t - m)];
    sbSlope(F, P(t, out, th), P(m, out, th), P(m, -back, th), P(t, -back, th), h, shade(roof, k < 0 ? 1.06 : 0.94)); sbSlope(F, P(t, out), P(m, out), P(m, -back), P(t, -back), g, shade(roof, 0.55));
    for (const [o, q] of [[out, 1], [-back, -1]] as const) sbSlope(F, P(t, o), P(m, o), P(m, o, th), P(t, o, th), [0, q, 0], shade(truss ?? roof, 0.9)); sbSlope(F, P(t, out), P(t, -back), P(t, -back, th), P(t, out, th), [k, 0, 0], shade(roof, 0.8));
  }
  if (end !== null) for (const [o, q] of [[0, 1], [-back + 0.02, -1]] as const) sbTri(F, [t0, o, y], [t1, o, y], [m, o, y + rise], [0, q, 0], end);
  if (end !== null) kitFineIn(F.s, () => sbWall(F, t0, -back + 0.02, t1, -back + 0.02, 0, -1, y - 0.09, y, end));   // (its back end comes lower, inside the wall under it, whose open top would show behind it)
  if (truss !== null) kitFineIn(F.s, () => {
    const o = out - 0.1, w = 0.13, bar = (p: readonly [number, number], q: readonly [number, number]) => { const dt = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dt, dy), a = -dy / l * w, u = dt / l * w; for (const [f, k] of [[o, 1], [o - 0.2, -1]] as const) sbSlope(F, [p[0] + a, f, p[1] + u], [q[0] + a, f, q[1] + u], [q[0] - a, f, q[1] - u], [p[0] - a, f, p[1] - u], [0, k, 0], truss); sbSlope(F, [p[0] - a, o, p[1] - u], [q[0] - a, o, q[1] - u], [q[0] - a, o - 0.2, q[1] - u], [p[0] - a, o - 0.2, p[1] - u], [0, 0, -1], shade(truss, 0.7)); };
    bar([t0, y + 0.1], [t1, y + 0.1]); bar([m, y + 0.1], [m, y + rise - 0.1]); for (const t of [t0, t1]) bar([t + (m - t) * 0.42, y + 0.1], [m, y + rise * 0.62]);
  });
}
export type RkdSkin = "stone" | "boards" | "planks" | "logs" | "gabion" | "copper" | "plain";
interface RkdBed { y0: number; y1: number; tone: number; red: boolean }
interface RkdFace { k: string; at: number; a: number; z: number; u: number; v: number }
interface RkdHole { a: number; z: number; u: number; v: number; k: string }
export interface RkdKit {
  b: Building; s: Batch; M: (k: number) => number; Mi: (k: number, n: number) => number;
  R: SbRect; F: SbFace; w: number; d: number; rear: number; cell: number;   // (F: the front's face, along p. rear: how far in a roof may reach at the back)
  E: Entry | null; N: number; open: boolean;    // the entrance, the plane of the ground floor's front, and whether that is the door's
  pd: number; q0: number; q1: number; lane: number;   // the door's middle, the stretch of the front the entrance takes, and its way's half width
  ky: number; y1: number;                       // the height nothing hangs under at the door, and the underside of what is over the ground floor
  left: boolean; ends: readonly [Flank, Flank];   // whether p runs with the frontage, and what is at p = 0 and p = w
  big: boolean;                                 // whether it is a large building, whose walls and plants are drawn in less detail
  room: number;                                 // how far a piece at the ground may stand out before the front line
  faces: RkdFace[];                             // the flat faces its solids have so far (rkdInset)
  beds: RkdBed[]; stone: number; red: number; wood: number; ledge: number; bar: number; dark: number; copper: number;
}
const RKD_SOFFIT = 0xd89c5c;
// (The glass: a plain piece of a sash's upper light, a room every RKD_ROOM m, or twice that in a large building. The Victorian tiles are the only ones that facade.ts lights in warm lamplight alone.)
const RKD_ROOM = 4.2;
export function rkdStart(b: Building, s: Batch, rnd: Rand): RkdKit {
  const { M, Mi } = sbModel(b), R = sbLot(b), F0 = sbFace(b, s, R, 0), w = F0.L, E = entryOf(b), door = b.door - b.a0, left = door > w / 2 - 0.01, k = E ? [E.keep[0] - b.a0, E.keep[1] - b.a0] : [door - 0.85, door + 0.85];
  const F = left ? F0 : { ...F0, a: R.a1, da: -1, c0: F0.c1, c1: F0.c0 }, [q0, q1] = left ? k : [w - k[1], w - k[0]], ky = E ? E.top + 0.57 : SB_G + 3.03, open = !!E && E.kind === ENTRY.recess && E.n - b.n0 > 0.85;
  // (Street trees and what the city hangs on a wall ask where the walls are, as facadeBox would tell them.)
  const r = frontRect(b.side, R.a0, R.a1, R.n0, R.n1); for (const [x, z] of [[r.x0, r.z1], [r.x1, r.z1], [r.x1, r.z0], [r.x0, r.z0]]) PLACED.foot.push(...toTile(x, z)); WALLS.at = { x0: r.x0, z0: r.z0, x1: r.x1, z1: r.z1, top: ky + 0.2 };
  const rock = b.mat === "stone" || b.mat === "concrete", stone = rock ? b.wall : lerpColor([0xcfae88, 0xdcc49c, 0xc49a78][Mi(60, 3)], b.wall, 0.12), warm = (stone >> 16 & 255) - (stone & 255) > 84 && kitLight(stone) < 0.62, L = kitLight(b.trim);
  const beds: RkdBed[] = []; for (let y = SB_G, i = 0; y < 17; i++) { const h = 0.26 + 0.34 * hash2(b.model, i, 0x6b, 5), red = i > 1 && (i + Mi(61, 6)) % 6 === 0; beds.push({ y0: y, y1: y + h, tone: 0.84 + 0.3 * hash2(b.model, i, 0x6b, 6), red }); y += h; }
  const wood = b.mat === "wood" ? b.wall : lerpColor([0x9c683c, 0xb07c48, 0x7c5436][Mi(62, 3)], b.trim, 0.12), hued = L >= 0.3 && L <= 0.66;
  return { b, s, M, Mi, R, F, w, d: b.d, rear: b.d + Math.min(0.28, Math.max(0.02, 13.95 - b.n0 - b.d)), cell: Math.floor(rnd() * 40), E, N: open ? E!.n - b.n0 : 0, open, pd: left ? door : w - door, q0, q1, lane: E?.lane ?? 0.7, ky, y1: ky + 0.3, left, ends: left ? [b.flank[0], b.flank[1]] : [b.flank[1], b.flank[0]], big: /flats$/.test(b.type) || b.floors > 2 || b.floors * w > 28, room: Math.max(0, b.n0 - 0.12),
    faces: [], beds, stone, red: lerpColor(stone, warm ? 0xead4a8 : 0x9c4a30, 0.58), wood, ledge: hued ? lerpColor(stone, 0xf2e0bc, 0.5) : L > 0.66 ? lerpColor(b.trim, stone, 0.3) : lerpColor(b.trim, stone, 0.34), bar: hued ? b.trim : 0x3c332c, dark: L < 0.3 ? b.trim : 0x4a4038, copper: b.roof };
}
// How far a piece at height y may go: over the pavement (the least n), and along the front past the lot's two ends.
export const rkdOut = (K: RkdKit, y: number, n: number) => Math.max(n, y >= SB_LOW ? -(K.b.n0 + SB_OVER - 0.02) : -K.room);
export const rkdLo = (K: RkdKit, p: number, y = 9) => Math.max(p, K.ends[0] === "street" && y >= SB_LOW ? -SB_OVER : 0.013), rkdHi = (K: RkdKit, p: number, y = 9) => Math.min(p, K.w + (K.ends[1] === "street" && y >= SB_LOW ? SB_OVER : -0.013));
// A level rectangle that shines after dark, seen from below.
export function rkdGlow(K: RkdKit, p0: number, p1: number, n0: number, n1: number, y: number, tag = KIT_SHINE, c = RKD_SOFFIT) {
  if (p1 - p0 < 0.3 || n1 - n0 < 0.1) return; const P = (p: number, n: number) => sbPt(K.F, p, -n), [a, q, r, v] = [P(p0, n0), P(p1, n0), P(p1, n1), P(p0, n1)];
  kitFine(K, () => { K.s.aux.set(0, 0, tag); K.s.tri(a[0], y, a[1], q[0], y, q[1], r[0], y, r[1], c, [0, -1, 0], true); K.s.tri(a[0], y, a[1], r[0], y, r[1], v[0], y, v[1], c, [0, -1, 0], true); K.s.aux.set(0, 0, -1); });
}
// How far a solid's face steps in so that it does not lie in one plane with a face drawn before it that looks the same way: 0, or some steps of 5.5 cm, which is more than any trim stands out. `k` is a letter of rkdBox's `parts`, `at` the face's plane, and a..z and u..v its stretch along p or n and y or n.
export function rkdInset(K: RkdKit, k: string, at: number, a: number, z: number, u: number, v: number): number {
  const s = k === "f" || k === "l" || k === "u" ? 0.055 : -0.055; let e = 0;
  for (let i = 0; i < 6 && K.faces.some((q) => q.k === k && Math.abs(q.at - at - e) < 0.012 && Math.min(q.z, z) - Math.max(q.a, a) > 0.004 && Math.min(q.v, v) - Math.max(q.u, u) > 0.004); i++) e += s;
  K.faces.push({ k, at: at + e, a, z, u, v }); return e;
}

// ---- walls -------------------------------------------------------------------------------------------
// How much lower the end face of a piece at p comes than the piece itself. Beside a neighbour a piece keeps 13 mm inside the wall under it, and without this the wall's open top would show there as a bright line. The foot of such a face leans 6 mm in, out of the plane of the wall under it.
// (`step`: how far its face steps in besides, as rkdInset has it.)
const rkdLap = (K: RkdKit, p: number, step = 0) => { const e = Math.min(p, K.w - p) + Math.abs(step); return e > 0.005 && e < 0.2 ? Math.max(0.1, 0.01 + e * 1.3) : step ? Math.max(0.1, 0.01 + Math.abs(step) * 1.3) : 0; };
// A box from p0 to p1, n0 to n1 and y0 to y1. `parts`: "f" front, "b" back, "l" and "r" its ends at p0 and p1, "t" top, "u" underside.
export function rkdBox(K: RkdKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c: number, parts = "fblrt", top = c) {
  const F = K.F; n0 = rkdOut(K, y0, n0); p0 = rkdLo(K, p0, y0); p1 = rkdHi(K, p1, y0); if (p1 - p0 < 0.01 || n1 - n0 < 0.01 || y1 - y0 < 0.005) return; houseTop(K, y1);
  const e = (k: string, at: number, a: number, z: number, u: number, v: number) => (parts.includes(k) ? at + rkdInset(K, k, at, a, z, u, v) : at), [P0, P1, N0, N1, Y0, Y1] = [p0, p1, n0, n1, y0, y1]; p0 = e("l", P0, N0, N1, Y0, Y1); p1 = e("r", P1, N0, N1, Y0, Y1); n0 = e("f", N0, P0, P1, Y0, Y1); n1 = e("b", N1, P0, P1, Y0, Y1); y0 = e("u", Y0, P0, P1, N0, N1); y1 = e("t", Y1, P0, P1, N0, N1);
  for (const q of parts) {
    if (q === "f") sbQ(F, p0, p1, -n0, y0, y1, c); else if (q === "b") sbWall(F, p0, -n1, p1, -n1, 0, -1, y0 - (n1 !== N1 ? 0.01 + 1.3 * (N1 - n1) : 0), y1, shade(c, 0.94));
    else if (q === "l" || q === "r") { const [p, P, k] = q === "l" ? [p0, P0, -1] : [p1, P1, 1], l = rkdLap(K, P, p - P), x = l ? p - k * 0.006 : p; sbSlope(F, [x, -n0, y0 - l], [x, -n1, y0 - l], [p, -n1, y1], [p, -n0, y1], [k, 0, 0], shade(c, 0.96)); }
    else sbFlat(F, p0, p1, -n1, -n0, q === "t" ? y1 : y0, q === "t" ? top : lerpColor(c, RKD_SOFFIT, 0.5), q === "t" ? 1 : -1);
  }
}
// What is left of t0..t1 without the holes that cross u..v.
export function rkdLess(t0: number, t1: number, H: readonly RkdHole[], u: number, v: number): [number, number][] {
  let out: [number, number][] = [[t0, t1]]; for (const h of H) if (h.u < v - 0.004 && h.v > u + 0.004) out = out.flatMap(([a, z]): [number, number][] => (h.z <= a || h.a >= z ? [[a, z]] : [[a, h.a], [h.z, z]]));
  return out.filter(([a, z]) => z - a > 0.03);
}
// A wall over t0..t1 and y0..y1 of a face at `o`, with holes in it. Its surface is drawn round them: beds of stone, boards, logs, wire baskets or seams, which go from afar (but the beds of the second stone).
export function rkdWall(K: RkdKit, F: SbFace, t0: number, t1: number, y0: number, y1: number, o: number, c: number, H: readonly RkdHole[], k: RkdSkin, plain = false) {
  if (t1 - t0 < 0.02 || y1 - y0 < 0.02) return;
  const door = F === K.F && Math.abs(o + K.N) < 0.01 && y0 < K.ky, C = door && !K.open ? entryCut(K.b) : null, h = C ? (C.a1 - C.a0) / 2 - 0.01 : 0, cut = C ? [...H, { a: K.pd - h, z: K.pd + h, u: SB_G - 1, v: C.y1 - 0.01, k: "" }] : H, bedded = k === "stone" || k === "gabion";
  const reds = k === "stone" ? K.beds.filter((q) => q.red && q.y0 > y0 + 0.05 && q.y1 < y1 - 0.05) : [], cols = cut.filter((q) => q.v > y0 + 0.004 && q.u < y1 - 0.004 && q.z > t0 && q.a < t1).sort((p, q) => p.a - q.a); let from = t0;
  for (const q of [...cols, { a: t1, z: t1, u: y0, v: y1, k: "" }]) { if (q.a - from > 0.005) sbQ(F, from, q.a, o, y0, y1, c); if (q.u - y0 > 0.005) sbQ(F, q.a, q.z, o, y0, q.u, c); if (y1 - q.v > 0.005) sbQ(F, q.a, q.z, o, q.v, y1, c); from = q.z; }
  const soft = door ? [...H, { a: K.q0, z: K.q1, u: SB_G - 1, v: K.ky, k: "" }] : H, side = F.which === 1 || F.which === 2, bands = () => { for (const q of reds) for (const [a, z] of rkdLess(t0, t1, soft, q.y0, q.y1)) sbQ(F, a, z, o + 0.024, q.y0, q.y1, K.red); }; if (side && t1 - t0 < 5) kitFine(K, bands); else bands();
  if (plain || k === "plain") return;
  kitFine(K, () => {
    const row = (u: number, v: number, col: number, e: number) => { for (const [a, z] of rkdLess(t0, t1, soft, u, v)) sbQ(F, a, z, o + e, u, v, col); };
    if (bedded) K.beds.forEach((q, i) => { if (side ? K.big || i % 4 !== 1 : K.big && i % 4 !== 1) return; const u = Math.max(y0, q.y0), v = Math.min(y1, q.y1); if (i % 2 && !(q.red && reds.includes(q)) && v - u > 0.1) row(u, v, shade(c, q.tone), 0.03); });
    if (k === "logs") { const n = Math.max(2, Math.round((y1 - y0) / (side ? 1 : K.big ? 0.9 : 0.62))); for (let i = 0; i < n; i++) { const u = y0 + (y1 - y0) * i / n; row(u, u + 0.1, shade(c, i % 2 ? 0.74 : 0.66), 0.014); } }
    if (k === "planks") { const n = Math.max(2, Math.round((y1 - y0) / (side ? 0.9 : 0.5))); for (let i = 1; i < n; i++) { const u = y0 + (y1 - y0) * i / n; row(u - 0.03, u + 0.03, shade(c, 0.78), 0.014); } }
    if (k === "boards" || k === "copper" || k === "gabion") { const n = Math.max(1, Math.round((t1 - t0) / (k === "gabion" ? side ? 2.4 : 1.1 : side ? 1.4 : 0.72))); for (let i = 1; i < n; i++) { const t = t0 + (t1 - t0) * i / n; let y = y0; for (const q of [...soft].filter((g) => g.a < t + 0.03 && g.z > t - 0.03).sort((p, g) => p.u - g.u)) { if (q.u - y > 0.1) sbQ(F, t - 0.025, t + 0.025, o + 0.045, y, Math.min(y1, q.u), shade(c, 0.72)); y = Math.max(y, q.v); } if (y1 - y > 0.1) sbQ(F, t - 0.025, t + 0.025, o + 0.045, y, y1, shade(c, 0.72)); } }
    if (k === "gabion" && !side) for (let y = y0 + 1; y < y1 - 0.3; y += 1) row(y - 0.03, y + 0.03, shade(c, 0.62), 0.046);
  });
}
// A pane of the glass tile, `every` m a light, with bars in front.
export function rkdGlass(K: RkdKit, F: SbFace, t0: number, t1: number, o: number, y0: number, y1: number, c = K.bar, every = 1.25) {
  if (t1 - t0 < 0.15 || y1 - y0 < 0.1) return; const n = sbRound((t1 - t0) / every, 1, 12); for (let m = sbRound((t1 - t0) / (K.big ? 2 * RKD_ROOM : RKD_ROOM), 1), i = 0; i < m; i++) sbPic(F, t0 + (t1 - t0) * i / m, t0 + (t1 - t0) * (i + 1) / m, o, y0, y1, KIT_LIGHT, 0xffffff, K.cell++);
  kitFine(K, () => { for (let i = 1; i < n; i++) { const t = t0 + (t1 - t0) * i / n; sbQ(F, t - 0.05, t + 0.05, o + 0.02, y0, y1, c); } });
}
// What fills the holes: glass set back in its reveal, slats before a glow, or dark.
function rkdFill(K: RkdKit, F: SbFace, o: number, H: readonly RkdHole[], c: number, frame: number | null = null, skin: RkdSkin = "stone") {
  for (const { a, z, u, v, k } of H) {
    const r = k === "x" ? 0.5 : 0.22;
    if (F === K.F) for (const e of [0, 0.024]) K.faces.push({ k: "r", at: a - e, a: -o, z: r - o, u, v }, { k: "l", at: z + e, a: -o, z: r - o, u, v });   // (so that neither a pier's side nor its beds lie in the plane of a window's reveal)
    if (k === "x") sbQ(F, a, z, o - r, u, v, 0x2a211c); else rkdGlass(K, F, a, z, o - r, u, v, k === "l" ? K.dark : K.bar, k === "l" ? 9 : 1.25);
    kitFine(K, () => {
      sbFlat(F, a, z, o - r, o, u, shade(c, 1.12)); if (v > SB_LOW) sbFlat(F, a, z, o - r, o, v, shade(c, 0.6), -1); sbWall(F, a, o - r, a, o, 1, 0, u, v, shade(c, 0.8)); sbWall(F, z, o - r, z, o, -1, 0, u, v, shade(c, 0.8));
      if (k === "l") { const n = sbRound((z - a) / 0.36, 2, 14), p = (z - a) / n; for (let i = 0; i < n; i++) sbQ(F, a + p * (i + 0.2), a + p * (i + 0.78), o - 0.05, u, v, shade(K.wood, 0.9 + 0.2 * hash2(i, n, 3, 76))); }
      else if (frame !== null && z - a < 3.2) { const e = 0.12, q = o + 0.035, lo = F === K.F ? 0.03 : -9, hi = F === K.F ? K.w - 0.03 : 99, x0 = Math.max(lo, a - e), x1 = Math.min(hi, z + e); if (skin !== "stone") { sbQ(F, x0, a, q, u - e, v + e, frame); sbQ(F, z, x1, q, u - e, v + e, frame); } sbQ(F, skin === "stone" ? x0 : a, skin === "stone" ? x1 : z, q, v, v + e * 1.6, frame); sbQ(F, Math.max(lo, a - 0.06), Math.min(hi, z + 0.06), q + 0.01, u - e, u, shade(frame, 0.92)); }
    });
  }
}
// The holes a row of letters makes in a wall: "s" none, "g" glass from floor to ceiling, "p" a wide window over a low sill, "w" a window, "h" a band under the ceiling, "i" an upright slot,
// "l" slats, "x" a dark opening. Letters alike beside one another make one hole. On the door's own wall they leave the entrance clear.
function rkdHoles(K: RkdKit, fr: string, t0: number, t1: number, y0: number, y1: number, door: boolean): RkdHole[] {
  const p = (t1 - t0) / fr.length, H = y1 - y0, out: RkdHole[] = [];
  for (let i = 0; i < fr.length;) {
    let j = i; const k = fr[i]; while (j < fr.length && fr[j] === k) j++;
    if (k !== "s") {
      let a = t0 + p * i + 0.07, z = t0 + p * j - 0.07, u = y0 + 0.06, v = y1 - 0.06;
      if (k === "w") { u = y0 + Math.min(0.95, H * 0.34); v = y1 - Math.min(0.55, H * 0.2); const m = (a + z) / 2, e = Math.min((z - a) / 2, 0.95 * (j - i)); a = m - e; z = m + e; } else if (k === "p") { u = y0 + 0.6; v = y1 - 0.3; } else if (k === "h") { v = y1 - 0.04; u = Math.max(y0 + 0.2, y1 - 1); } else if (k === "i") { const m = (a + z) / 2; a = m - 0.26; z = m + 0.26; u = y0 + 0.35; v = y1 - 0.25; }
      const bits = door && u < K.ky ? rkdLess(a, z, [{ a: K.q0 - 0.06, z: K.q1 + 0.06, u: 0, v: K.ky, k: "" }], u, v) : [[a, z]];
      for (const [e, g] of bits) if (g - e > (k === "i" ? 0.4 : 0.6)) out.push({ a: e, z: g, u, v, k });
    }
    i = j;
  }
  return out;
}
interface RkdSpec { k?: RkdSkin; fr?: string; sd?: string; parts?: string; top?: number | null; frame?: number | null; plain?: boolean; band?: boolean; clear?: number }   // (clear: how far in a pier stands behind the end walls, which have no window there)
// The front of a storey of flats: one long run of glass, set back, with panels of wall standing before it where `fr` has none ("w": a low one under a window). It costs far less than a wall with holes.
function rkdBand(K: RkdKit, p0: number, p1: number, n: number, y0: number, y1: number, c: number, k: RkdSkin, fr: string) {
  const F = K.F, u = (p1 - p0) / fr.length, r = 0.24, door = Math.abs(n - K.N) < 0.01 && y0 < K.ky, d0 = Math.max(p0, K.q0 - 0.135), d1 = Math.min(p1, K.q1 + 0.135), P: [number, number, number][] = []; for (const [a, z] of door ? [[p0, d0], [d1, p1]] : [[p0, p1]]) rkdGlass(K, F, a, z, -n - r, y0, y1, K.bar, 3);
  for (let i = 0; i < fr.length;) { let j = i; while (j < fr.length && fr[j] === fr[i]) j++; if (fr[i] !== "g") for (const [a, z] of door ? rkdLess(p0 + u * i, p0 + u * j, [{ a: d0, z: d1, u: 0, v: 99, k: "" }], y0, y1) : [[p0 + u * i, p0 + u * j]]) P.push([a, z, fr[i] === "w" ? y0 + 0.95 : y1]); i = j; }
  if (door) rkdWall(K, F, d0, d1, y0, y1, -n, c, [], k, true); else P.sort((a, z) => a[0] - z[0]);
  for (const [a, z, v] of P) { sbQ(F, a, z, -n, y0, v, c); kitFine(K, () => { for (const [x, q] of [[a, -1], [z, 1]] as const) if (x > p0 + 0.02 && x < p1 - 0.02) sbWall(F, x, -n - r, x, -n, q, 0, y0, v, shade(c, 0.82)); if (v < y1) sbFlat(F, a, z, -n - r, -n, v, shade(c, 1.12)); if (k === "logs" && y0 > K.y1 + 1) return; if (k === "logs") for (let y = y0 + 0.5; y < v - 0.2; y += 1.4) sbQ(F, a, z, -n + 0.014, y, y + 0.1, shade(c, 0.68)); else for (const [i, q] of K.beds.entries()) if ((q.red || (!K.big && i % 7 === 1)) && q.y0 > y0 && q.y1 < v) sbQ(F, a, z, -n + 0.026, q.y0, q.y1, q.red ? K.red : shade(c, q.tone)); }); }
  if (door) kitFine(K, () => { for (const [x, q] of [[d0, -1], [d1, 1]] as const) sbWall(F, x, -n - r, x, -n, q, 0, y0, y1, shade(c, 0.82)); });
}
// Small windows in a back wall at n1, in `rows` storeys.
export function rkdBackWindows(K: RkdKit, p0: number, p1: number, n1: number, y0: number, y1: number, rows = 1) {
  const B = { ...K.F, n: K.F.n + n1, on: 1 }, m = sbRound((p1 - p0) / (K.big ? 7.5 : 4), 1, 5), q = (p1 - p0) / m, h = (y1 - y0) / rows, x = Math.min(0.8, q * 0.36); kitFine(K, () => { for (let j = 0; j < rows; j++) for (let i = 0; i < m; i++) sbPic(B, p0 + q * (i + 0.5) - x, p0 + q * (i + 0.5) + x, 0.02, y0 + h * j + 0.9, y0 + h * (j + 1) - 0.6, KIT_LIGHT, 0xffffff, K.cell++, 1); });
}
// Where a side wall at q ends towards the back: at n1, or where walls already drawn in its plane cover the rest of it over its full height.
function rkdUntil(K: RkdKit, k: "l" | "r", q: number, n0: number, n1: number, y0: number, y1: number) {
  let y = y0, cut = n0; while (y < y1 - 0.02) {
    const g = K.faces.filter((f) => f.k === k && Math.abs(f.at - q) < 0.02 && f.a > n0 + 0.2 && f.a < n1 && f.z > n1 - 0.02 && f.u < y + 0.02 && f.v > y + 0.02).sort((a, b) => b.v - a.v)[0];
    if (!g) return n1; cut = Math.max(cut, g.a); y = g.v;
  } return cut;
}
// A solid with walls: its front's openings by `fr`, those of an end on a street by `sd`, and small windows on an end over a gap and on its back.
export function rkdMass(K: RkdKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c: number, o: RkdSpec = {}) {
  n0 = rkdOut(K, y0, n0); { const e = n0 < -0.01 ? 0.05 : 0; p0 = Math.max(e && K.ends[0] !== "street" ? e : 0, p0); p1 = Math.min(e && K.ends[1] !== "street" ? K.w - e : K.w, p1); } if (p1 - p0 < 0.2 || n1 - n0 < 0.2 || y1 - y0 < 0.05) return; houseTop(K, y1);
  const k = o.k ?? "stone", parts = o.parts ?? "fblr", F = K.F, tall = y1 - y0 > 2;
  if (parts.includes("f") && o.band) rkdBand(K, p0, p1, n0, y0, y1, c, k, o.fr ?? "s"); else if (parts.includes("f")) { const H = rkdHoles(K, o.fr ?? "s", p0, p1, y0, y1, Math.abs(n0 - K.N) < 0.01); rkdWall(K, F, p0, p1, y0, y1, -n0, c, H, k, o.plain); rkdFill(K, F, -n0, H, c, o.frame ?? null, k); }
  for (const e of [0, 1] as const) if (parts.includes(e ? "r" : "l")) {
    const S = houseEnd(K, e), q = e ? p1 : p0, nz = rkdUntil(K, e ? "r" : "l", q, n0, n1, y0, y1), x = q + rkdInset(K, e ? "r" : "l", q, n0, nz, y0, y1), at = e ? x - K.w : -x, edge = e ? K.w - p1 < 0.3 : p0 < 0.3, fl = K.ends[e], street = edge && fl === "street", party = edge && fl === "party", len = n1 - n0;
    const fr = street ? o.sd ?? (tall ? (k === "stone" || k === "gabion" ? "swsggsws" : "swswsws") : (o.fr ?? "s").includes("h") ? "shhhs" : "s") : !party && tall && len > 4 && (edge || y0 > K.y1) ? "sswss" : "s", H = !edge && y0 < K.y1 && y1 > K.y1 + 2.3 && len > 5 ? [{ a: n0 + len * 0.42, z: n0 + len * 0.72, u: K.y1 + 1, v: y1 - 0.5, k: "w" }] : rkdHoles(K, fr, n0, n1, y0, y1, false);
    if (o.clear && !(H.length === 1 && H[0].z - H[0].a < n1 - o.clear - 0.8)) for (let i = H.length - 1; i >= 0; i--) { if (H[i].a < o.clear + 0.1) H.splice(i, 1); } else if (o.clear && H[0].a < o.clear + 0.2) { H[0].z += o.clear + 0.2 - H[0].a; H[0].a = o.clear + 0.2; }
    // (No window crosses the end of a shortened wall, or lies where a wall drawn before it covers this one.)
    for (let i = H.length - 1; i >= 0; i--) if ((nz < n1 && H[i].z > nz - 0.1) || (x !== q && K.faces.some((g) => g.k === (e ? "r" : "l") && Math.abs(g.at - q) < 0.02 && g.z > H[i].a - 0.2 && g.a < H[i].z + 0.2 && g.v > H[i].u && g.u < H[i].v))) H.splice(i, 1);
    const l = y0 > K.ky ? rkdLap(K, q, x - q) : 0; if (l) sbQ(S, n0, nz, at - 0.012, y0 - l, y0 + 0.01, shade(c, 0.96)); rkdWall(K, S, n0, nz, y0, y1, at, shade(c, 0.96), H, k, party || o.plain); rkdFill(K, S, at, H, c, o.frame ?? null, k);
  }
  if (parts.includes("f")) K.faces.push({ k: "f", at: n0, a: p0, z: p1, u: y0, v: y1 });
  if (parts.includes("b")) { const e = rkdInset(K, "b", n1, p0, p1, y0, y1); n1 += e; sbWall(F, p0, -n1, p1, -n1, 0, -1, y0 > K.ky ? y0 + 1.5 * e : y0, y1, shade(c, 0.94)); if (tall) rkdBackWindows(K, p0, p1, n1, y0, y1); }
  if (o.top !== undefined && o.top !== null) sbFlat(F, p0, p1, -n1, -n0, y1, o.top);
}

// ---- slabs, plates and piers ---------------------------------------------------------------------------
// Low clumps in a row: sage, grasses and now and then one in flower. 8 triangles each, and 10 on a roof, where they have a back.
export function rkdPlants(K: RkdKit, p0: number, p1: number, n: number, y: number, every = 1.5) {
  kitFine(K, () => { const m = sbRound((p1 - p0) / every / (K.big ? 1.7 : 1), 1, K.big ? 5 : 6); for (let i = 0; i < m; i++) {
    const h = (q: number) => hash2(K.b.model, i, q, 0x91), p = p0 + (p1 - p0) * (i + 0.2 + 0.6 * h(1)) / m, r = 0.28 + 0.3 * h(2), t = 0.22 + 0.3 * h(3), c = [0x6f8450, 0x8f9a66, 0x5f7a58, 0x7d8c62, 0xa89a54, 0xb0704c][Math.floor(h(4) * 6)], B = [[-r, 0], [-r * 0.4, 0.3], [r * 0.5, 0.3], [r, 0]], T = B.map(([a, q]): SbP3 => [p + a * 0.62, -n + q * 0.5 - 0.06, y + t]);
    for (let k = 0; k < 3; k++) sbSlope(K.F, [p + B[k][0], -n + B[k][1], y], [p + B[k + 1][0], -n + B[k + 1][1], y], T[k + 1], T[k], [k - 1, 0.8, 0.3], shade(c, 0.88 + 0.06 * k)); if (y > 2) sbSlope(K.F, [p - r, -n, y], [p + r, -n, y], T[3], T[0], [0, -1, 0], shade(c, 0.86)); sbSlope(K.F, T[0], T[1], T[2], T[3], [0, 0, 1], shade(c, 1.12)); } });
}
type RkdPt = readonly [p: number, n: number, y: number];
// A flat plate `th` thick over four corners in order round it, whose underside they are. The edges in `skip` (i: from corner i to the next) are not drawn. `seams` raises lines from edge 0-1 to edge 3-2, or ("rows") draws the courses of its shingles.
export function rkdPlate(K: RkdKit, q: readonly [RkdPt, RkdPt, RkdPt, RkdPt], th: number, c: number, edge: number, skip = "", seams: boolean | "rows" = false, under = lerpColor(edge, RKD_SOFFIT, 0.7)) {
  const F = K.F, P = (i: number, d: number): SbP3 => [q[i][0], -q[i][1], q[i][2] + d], m = [0, 1].map((k) => (q[0][k] + q[1][k] + q[2][k] + q[3][k]) / 4); houseTop(K, Math.max(...q.map((v) => v[2])) + th);
  sbSlope(F, P(0, th), P(1, th), P(2, th), P(3, th), [0, 0, 1], c); sbSlope(F, P(0, 0), P(1, 0), P(2, 0), P(3, 0), [0, 0, -1], under);
  for (let i = 0; i < 4; i++) if (!skip.includes(String(i))) { const j = (i + 1) % 4, dp = q[j][0] - q[i][0], dn = q[j][1] - q[i][1], h: [number, number] = [dn, -dp], g = ((q[i][0] + q[j][0]) / 2 - m[0]) * h[0] + ((q[i][1] + q[j][1]) / 2 - m[1]) * h[1] < 0 ? -1 : 1; const e = dp ? 0 : -rkdLap(K, q[i][0]), x = e ? (q[i][0] < m[0] ? 0.006 : -0.006) : 0, L = (v: SbP3): SbP3 => [v[0] + x, v[1], v[2]]; sbSlope(F, L(P(i, e)), L(P(j, e)), P(j, th), P(i, th), [h[0] * g, -h[1] * g, 0], shade(edge, Math.abs(dn) > Math.abs(dp) ? 0.92 : 1)); const u = Math.min(q[i][2], q[j][2]), v = Math.max(q[i][2], q[j][2]) + th; if (!dn) K.faces.push({ k: q[i][1] < m[1] ? "f" : "b", at: q[i][1], a: Math.min(q[i][0], q[j][0]), z: Math.max(q[i][0], q[j][0]), u, v }); else if (!dp) K.faces.push({ k: q[i][0] < m[0] ? "l" : "r", at: q[i][0], a: Math.min(q[i][1], q[j][1]), z: Math.max(q[i][1], q[j][1]), u, v }); }
  if (seams === "rows") kitFine(K, () => { const L = Math.hypot(q[3][0] - q[0][0], q[3][1] - q[0][1], q[3][2] - q[0][2]), n = sbRound(L / 1.3, 2, 6), w = 0.035 / L, mix = (i: number, j: number, u: number): SbP3 => { const a = P(i, th + 0.02), z = P(j, th + 0.02); return [a[0] + (z[0] - a[0]) * u, a[1] + (z[1] - a[1]) * u, a[2] + (z[2] - a[2]) * u]; }; for (let i = 1; i < n; i++) sbSlope(F, mix(0, 3, i / n - w), mix(1, 2, i / n - w), mix(1, 2, i / n + w), mix(0, 3, i / n + w), [0, 0, 1], shade(c, 0.84)); });
  else if (seams) kitFine(K, () => { const L = Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1], q[1][2] - q[0][2]), n = sbRound(L / 0.85, 2, 14), w = 0.04 / L, mix = (i: number, j: number, u: number): SbP3 => { const a = P(i, th + 0.02), z = P(j, th + 0.02); return [a[0] + (z[0] - a[0]) * u, a[1] + (z[1] - a[1]) * u, a[2] + (z[2] - a[2]) * u]; }; for (let i = 1; i < n; i++) sbSlope(F, mix(0, 1, i / n - w), mix(0, 1, i / n + w), mix(3, 2, i / n + w), mix(3, 2, i / n - w), [0, 0, 1], shade(c, 0.8)); });
}
// The nearest place for p0..p1 that is clear of the entrance.
function rkdClear(K: RkdKit, p0: number, p1: number): [number, number] {
  const a = K.q0 - 0.08, z = K.q1 + 0.08; if (p1 <= a || p0 >= z) return [p0, p1]; const w = p1 - p0, before = p1 - a < z - p0 || z + w > K.w; return before ? [Math.max(0.02, a - w), a] : [z, Math.min(K.w - 0.02, z + w)];
}
// A pier or a chimney of bedded stone. With `taper` it draws in by that much a side in three steps. `from` is the height it comes into sight at, and nothing of it is drawn under that. `cap` lays a slab over it, and `pots` stands flues on that.
export function rkdPier(K: RkdKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, o: { taper?: number; cap?: number; c?: number; pots?: boolean; k?: RkdSkin; from?: number } = {}) {
  if (y0 < K.ky && n0 < K.N + 0.3) [p0, p1] = rkdClear(K, p0, p1); if (p1 - p0 < 0.3) return; const c = o.c ?? K.stone, T = o.taper ?? 0, m = T ? K.big ? 2 : 3 : 1, cap = o.cap ?? 0.2; p0 = Math.max(p0, 0.09); p1 = Math.min(p1, K.w - 0.09); houseTop(K, y1);
  for (let i = 0; i < m; i++) {
    const e = m > 1 ? T * i / (m - 1) : 0, J = m > 2 ? [0, 0.36, 0.7, 1] : m > 1 ? [0, 0.5, 1] : [0, 1], v = y0 + (y1 - y0) * J[i + 1], u = Math.max(o.from ?? 0, y0 + (y1 - y0) * J[i]), g0 = rkdOut(K, u, n0) + e, g1 = n1 - (n1 - n0 > 1.6 ? e : 0), h0 = p0 + e, h1 = p1 - e, N0 = g0 + rkdInset(K, "f", g0, h0, h1, u, v), N1 = g1 + rkdInset(K, "b", g1, h0, h1, u, v), a = h0 + rkdInset(K, "l", h0, g0, g1, u, v), z = h1 + rkdInset(K, "r", h1, g0, g1, u, v); if (v - u < 0.02) continue;
    rkdWall(K, K.F, a, z, u, v, -N0, c, [], o.k ?? "stone", K.big); kitFine(K, () => sbWall(K.F, a, -N1, z, -N1, 0, -1, u, v, shade(c, 0.92)));
    for (const q of [0, 1] as const) { const x = q ? z : a; rkdWall(K, houseEnd(K, q), N0, N1, u, v, q ? x - K.w : -x, shade(c, 0.95), [], K.big && N1 - N0 > 1.4 ? "plain" : o.k ?? "stone", K.big || (q ? K.w - x < 0.05 : x < 0.05)); }
    if (T && i < m - 1) sbFlat(K.F, a, z, -N1, -N0, v, shade(c, 1.1));
  }
  const e = T, g = 0.137; if (cap) rkdBox(K, p0 + e - g, p1 - e + g, rkdOut(K, y1, n0) + e - g, n1 - (n1 - n0 > 1.6 ? e : 0) + g, y1, y1 + cap, K.ledge, "fblrtu"); else sbFlat(K.F, p0 + e, p1 - e, -n1, -(n0 + e), y1, shade(c, 1.1));
  if (o.pots) kitFine(K, () => { const m = (p0 + p1) / 2, r = (n0 + n1) / 2; for (const x of p1 - p0 > 1.5 ? [-0.4, 0.4] : [0]) rkdBox(K, m + x - 0.16, m + x + 0.16, r - 0.16, r + 0.16, y1 + cap, y1 + cap + 0.4, 0x8a4a34, "fblrt", 0x2a211c); });
}

// ---- pitched roofs -------------------------------------------------------------------------------------
// The front door with its steps, path and a shaded lamp beside it.
export function rkdDoor(K: RkdKit, wall: number, frame = K.b.year < 1950 ? K.b.trim : K.dark) {
  const { b, s, E, F } = K, m = s.mark(), stone = lerpColor(K.stone, 0xd8cebc, 0.4);
  if (!E) sbEntry(b, sbFace(b, s, K.R, 0), b.door - b.a0, "plain", SB_G + 3);
  else if (!K.open) { drawEntry(s, b, { stone, wood: frame, wall: shade(wall, 0.8), headC: K.ledge }); s.fineFrom(m + 30); }
  else {
    lookDoor(s, { side: b.side, a: b.door, n: E.n, half: E.half, h: E.h, look: E.look, frame, panel: b.accent } as KerbDoor, E.sill, DOOR_BACK); s.fineFrom(m + 30);
    if (b.n0 > 0.1) kitFine(K, () => sbFlat(F, K.pd - E.lane, K.pd + E.lane, -K.N, b.n0 - 0.05, SB_G + 0.022, stone));
  }
  kitFine(K, () => { const t = K.q0 - 0.2, o = -K.N; if (t < 0.25) return; sbQ(F, t - 0.09, t + 0.09, o + 0.05, SB_G + 1.75, SB_G + 2.08, 0xffd9a0, KIT_LAMP); rkdBox(K, t - 0.14, t + 0.14, -o - 0.2, -o, SB_G + 2.08, SB_G + 2.15, K.dark, "fltru"); });
}
export const RKS_GLASS = 0x2c4450;   // (facade.ts, aux.z: a face that shines in its own colour after dark)
export type RksSkin = "stone" | "boards" | "battens" | "seams" | "slats" | "gabion" | "plain";
export interface RksKit {
  b: Building; s: Batch; rnd: Rand; M: (k: number) => number; Mi: (k: number, n: number) => number; k: number;
  R: SbRect; F: SbFace; L: number; d: number; fr: number[]; E: Entry | null; cell: number; up: number;   // (`up`: the storeys over the ground floor)
  t: number; k0: number; k1: number;   // the door's middle on the front, and the stretch the entrance takes
  D: number;       // how deep the porch before the door is, or 0
  far: 0 | 1;      // the end with more room beside the door: 0 the left, 1 the right
  room: number;    // how much it has
  v: number;       // the volumes drawn so far: each one's back wall stands 4 cm inside the last one's, so that no two lie flush
  skin: RksSkin; c: number; stone: number; red: number; pale: number; wood: number; dark: number; copper: number; rust: number;
  beds: [number, number, number][]; redAt: [number, number];   // the proud beds of its stone walls [foot, head, tone], and its bed of red stone
}
export const rksGreen = (c: number) => (c >> 8 & 255) > (c >> 16 & 255) + 14;

// ---- pieces --------------------------------------------------------------------------------------------
// A pane that is no crop of the atlas, drawn by fn in its colour: plain glass, or a room with its lamps on, which is amber by day and glows softly after dark.
export function rksPane(s: Batch, lit: boolean, c: number, fn: (c: number) => void) { if (lit) shopLit(s, KIT_SHINE, () => fn(lerpColor(c, 0xa87038, 0.8))); else fn(c); }
// How far a piece whose foot is at y may stand out of a face, at most `want`.
export const rksOut = (F: SbFace, y: number, want: number) => Math.min(want, y >= SB_LOW ? F.high - 0.02 : Math.max(0.03, F.low - 0.05));
// The ends of a piece along a face: it turns a street corner by `out`, and stays `off` inside the lot elsewhere, which differs by the kind of piece.
export const rksEnds = (F: SbFace, t0: number, t1: number, out: number, off = 0.015): [number, number] => [t0 < 0.02 ? (F.c0 ? -Math.max(0, Math.min(out, 0.8)) : off) : t0, t1 > F.L - 0.02 ? (F.c1 ? F.L + Math.max(0, Math.min(out, 0.8)) : F.L - off) : t1];
// A thick plate over t0..t1, from o0 out to o1, its top at `y` (or at [y at t0, y at t1]) and `th` thick. A `ledge` has a lip along its top (1), and a second, set-back course under it too (2),
// as rock breaks. `lit` is its soffit's colour when lamps warm it after dark. 12 triangles, 10 of them afar, and 4 or 18 for the courses.
interface RksSlab { ledge?: 1 | 2; lit?: number; top?: number; under?: number; small?: boolean }
export function rksSlab(F: SbFace, t0: number, t1: number, o0: number, o1: number, y: number | readonly [number, number], th: number, c: number, o: RksSlab = {}) {
  const [ya, yb] = typeof y === "number" ? [y, y] : y, { s } = F, lo = Math.min(ya, yb) - th; o1 = rksOut(F, lo, o1); if (o1 - o0 < 0.02) return o1;
  const w0 = t0, w1 = t1; [t0, t1] = rksEnds(F, t0, t1, o1); const at = (t: number) => ya + (yb - ya) * (t - t0) / (t1 - t0), P = (t: number, q: number, d: number): SbP3 => [t, q, at(t) - d], m0 = s.mark(), e = o.ledge ? 0.07 : 0, f = o1 - e, k = (yb - ya) / (t1 - t0), lap = (on: boolean) => (on ? 0.1 : 0);
  const strip = (x0: number, x1: number, q: number, d0: number, d1: number, h: number, col: number) => sbSlope(F, P(x0, q, d1), P(x1, q, d1), P(x1, q, d0), P(x0, q, d0), [0, h, 0], col), end = (x: number, q0: number, q1: number, d0: number, d1: number, h: number, col: number) => { const u = d1 > th + 0.01 ? x - h * 0.006 : x, A = (q: number): SbP3 => [u, q, at(x) - d1]; sbSlope(F, A(q0), A(q1), P(x, q1, d0), P(x, q0, d0), [h, 0, 0], col); };
  const level = (x0: number, x1: number, q0: number, q1: number, d: number, h: number, col: number) => sbSlope(F, P(x0, q0, d), P(x1, q0, d), P(x1, q1, d), P(x0, q1, d), [-k * h, 0, h], col);
  strip(t0, t1, f, 0, th, 1, c); level(t0, t1, o0, f, 0, 1, o.top ?? shade(c, 1.08)); end(t0, o0, f, 0, th + lap(w0 < 0.02 && !F.c0), -1, shade(c, 0.92)); end(t1, o0, f, 0, th + lap(w1 > F.L - 0.02 && !F.c1), 1, shade(c, 0.92));   // (beside a neighbour its end comes lower, inside the wall under it, whose open top would show there as a bright line)
  const soffit = () => level(t0, t1, o0, f, th, -1, o.lit ?? o.under ?? shade(c, 0.62)); if (o.lit !== undefined) shopLit(s, KIT_SHINE, soffit); else soffit();
  kitFineIn(s, () => strip(t0, t1, o0, 0, th, -1, shade(c, 0.86)));
  if (o.ledge) kitFineIn(s, () => {
    const h = th * 0.42, lip = shade(c, 1.1), g = shade(c, 0.8), q = Math.max(o0 + 0.05, f - 0.3), [x0, x1] = [w0 < 0.02 && !F.c0 ? t0 + 0.012 : t0 + 0.3, w1 > F.L - 0.02 && !F.c1 ? t1 - 0.012 : t1 - 0.3], z = Math.min(0.3, th * 0.6);
    strip(t0, t1, o1, 0, h, 1, lip); level(t0, t1, f, o1, 0, 1, lip); if (o.ledge === 1) return;
    level(t0, t1, f, o1, h, -1, shade(c, 0.55)); end(t0, f, o1, 0, h, -1, lip); end(t1, f, o1, 0, h, 1, lip);
    if (lo - z >= SB_LOW || q < F.low - 0.05) { strip(x0, x1, q, th, th + z, 1, g); end(x0, o0, q, th, th + z, -1, g); end(x1, o0, q, th, th + z, 1, g); if (o.lit !== undefined) shopLit(s, KIT_SHINE, () => level(x0, x1, o0, q, th + z, -1, o.lit!)); else level(x0, x1, o0, q, th + z, -1, shade(c, 0.55)); }
  });
  if (o.small) s.fineFrom(m0); return o1;
}
// A box standing free on a face, from o0 out to o1.
export const rksBlock = (F: SbFace, t0: number, t1: number, y0: number, y1: number, o0: number, o1: number, c: number, small = false) => rksSlab(F, t0, t1, o0, o1, y1, y1 - y0, c, { small, top: shade(c, 1.1) });

// ---- walls ---------------------------------------------------------------------------------------------
// The stretches of t0..t1 on a front that are clear of the entrance, at height y.
function rksClear(K: RksKit, F: SbFace, t0: number, t1: number, y: number): [number, number][] {
  const x = F.a - K.R.a0; if (F.which || Math.abs(F.n - K.R.n0 - K.D) > 0.05 || y > (K.E?.top ?? 2.6) + 0.6) return [[t0, t1]];
  const g = K.E ? 0.02 : 0.52;   // (a door with no entrance of its own has a surround 2.6 m wide)
  return ([[t0, Math.min(t1, K.k0 - x - g)], [Math.max(t0, K.k1 - x + g), t1]] as [number, number][]).filter(([a, z]) => z - a > 0.05);
}
// A stretch of wall with no opening, at o. Its plain face stays afar with its red bed, and the beds, boards, seams or slats that lie on it go.
function rksClad(K: RksKit, F: SbFace, t0: number, t1: number, y0: number, y1: number, c: number, skin: RksSkin, o = 0) {
  if (t1 - t0 < 0.012 || y1 - y0 < 0.012) return; const { s } = F, w = t1 - t0, x = F.which ? 0 : F.a - K.R.a0, over = (K.E?.top ?? 2.6) + 0.62;
  const slim = 0.7 + Math.max(0, F.L - 11) * 0.11;   // (a wide front leaves the short stretches between its openings plain)
  // (An upright strip that would cross the entrance starts over it.)
  const foot = (q: number, p: number) => (y0 < over && rksClear(K, F, q, q + p, y0).every(([u, v]) => v - u < p - 0.001) ? over : y0), strip = (q: number, p: number, d: number, col: number) => { const u = foot(q, p); if (y1 - u > 0.05) sbQ(F, q, q + p, o + d, u, y1, col); };
  if (skin === "slats") { sbQ(F, t0, t1, o, y0, y1, shade(c, 0.62)); kitFineIn(s, () => { const n = sbRound(w / Math.max(0.36, F.L / 34), 1, 40), p = w / n; for (let i = 0; i < n; i++) strip(t0 + p * (i + 0.18), p * 0.6, 0.05, shade(c, 0.94 + 0.16 * hash2(i, K.b.model, 3, 903))); }); return; }
  if (skin === "stone" || skin === "gabion") sbQ(F, t0, t1, o, y0, y1, skin === "gabion" ? shade(c, 0.96) : c, sbVar(FACADE.VICT_PLAIN, 0), t0 / 3.4, w / 3.4, y0 / 3.4, (y1 - y0) / 3.4); else sbQ(F, t0, t1, o, y0, y1, c);
  if (skin === "stone") {
    const [r0, r1] = [Math.max(y0, K.redAt[0]), Math.min(y1, K.redAt[1])]; if (r1 - r0 > 0.15 && w > 0.9 && rksClear(K, F, t0, t1, r0).some(([a, z]) => z - a > w - 0.01)) sbQ(F, t0, t1, o + 0.03, r0, r1, K.red);
    if (w > slim) kitFineIn(s, () => { for (const [u, v, k] of K.beds) { const p = Math.max(y0, u), q = Math.min(y1 - 0.02, v); if (q - p < 0.14 || (q > K.redAt[0] - 0.05 && p < K.redAt[1] + 0.05)) continue; for (const [a, z] of rksClear(K, F, t0, t1, p)) { if (z - a < 0.45) continue; sbQ(F, a, z, o + 0.06, p, q, shade(c, k)); if (w > 2) sbFlat(F, a, z, o, o + 0.06, q, shade(c, k * 1.1)); } } });
  } else if (skin === "gabion") kitFineIn(s, () => { const n = sbRound(w / 1.5, 1, 12), m = sbRound((y1 - y0) / 0.95, 1, 6), g = shade(K.rust, 0.7); for (let i = 0; i <= n; i++) { const q = Math.min(t1 - 0.06, Math.max(t0, t0 + w * i / n - 0.03)); strip(q, 0.06, 0.03, g); } for (let i = 1; i <= m; i++) { const y = y0 + (y1 - y0) * i / m; for (const [u, v] of rksClear(K, F, t0, t1, y - 0.07)) sbQ(F, u, v, o + 0.018, y - 0.07, y, g); } });
  else if (skin === "boards" && w > slim - 0.25) kitFineIn(s, () => { for (let y = Math.ceil(y0 / 0.6) * 0.6; y < y1 - 0.1; y += 0.6) if (y > y0 + 0.08) for (const [u, v] of rksClear(K, F, t0, t1, y)) sbQ(F, u, v, o + 0.012, y, y + 0.07, shade(c, 0.74)); });
  else if (skin === "battens" || skin === "seams") kitFineIn(s, () => { const p = Math.max(skin === "seams" ? 0.62 : 0.5, F.L / 26); for (let q = Math.ceil((t0 + x) / p) * p - x; q < t1 - 0.06; q += p) if (q > t0 + 0.04) strip(q, 0.07, 0.018, shade(c, skin === "seams" ? 1.2 : 0.78)); });
}
// An opening in a wall: from a to z along it and p to q up, and what fills it. `rise` rounds its head, by so much, and `ring` lays wedge stones round it.
export type RksFill = "glass" | "shop" | "old" | "panes" | "roll" | "gate" | "dark" | "none";
export interface RksHole { a: number; z: number; p: number; q: number; fill: RksFill; rise?: number; ring?: number; i?: number }
export function rksFill(K: RksKit, F: SbFace, H: RksHole, o: number) {
  const { b, s, cell } = K, { a, z, p, q, fill } = H, w = z - a, i = H.i ?? 0;
  if (fill === "none") return; if (fill === "dark") { sbQ(F, a, z, o, p, q, 0x2c241f); return; }
  if (fill === "shop") { const n = Math.ceil(w / 4.6); for (let j = 0; j < n; j++) sbPic(F, a + w * j / n, a + w * (j + 1) / n, o, p, q, [sbOldShop(b.shop + i)[0], 6, 26, 122, 106], 0xffffff, cell + i + j); return; }
  if (fill === "old") { sbPic(F, a, z, o, p, q, sbOldShop(b.shop + i), lerpColor(0xffffff, b.accent, 0.12), cell + i); return; }
  if (fill === "panes") { const n = Math.ceil(w / 3), m = q - p > 2.6 ? 2 : 1; for (let j = 0; j < n; j++) for (let v = 0; v < m; v++) sbPic(F, a + w * j / n, a + w * (j + 1) / n, o, p + (q - p) * v / m, p + (q - p) * (v + 1) / m, SB_STEEL, 0xffffff, cell + i + j, v); return; }
  if (fill === "glass") { const n = Math.ceil(w / 4.4), e = w / n; for (let j = 0; j < n; j++) sbPic(F, a + e * j, a + e * (j + 1), o, p, q, shopPanes(Math.min(3, Math.max(1, Math.round(e / 1.4)))), 0xffffff, cell + i + j); return; }
  const c = i % 2 ? shade(b.accent, 0.88) : fill === "roll" ? lerpColor(b.accent, K.stone, 0.45) : lerpColor(b.accent, K.wood, 0.35); sbQ(F, a, z, o, p, q, c);
  kitFineIn(s, () => { if (fill === "roll") for (let y = p + 0.45; y < q - 0.2; y += 0.55) sbQ(F, a, z, o + 0.013, y, y + 0.08, shade(c, 0.74)); else { for (const t of [a + w / 4, a + w / 2, a + 3 * w / 4]) sbQ(F, t - 0.035, t + 0.035, o + 0.013, p, q, shade(c, 0.68)); for (const y of [p + 0.4, q - 0.6]) sbQ(F, a + 0.05, z - 0.05, o + 0.026, y, y + 0.14, shade(c, 0.6)); } });
}
interface RksWallOpt { skin?: RksSkin; rec?: number; frame?: number; lintel?: number; trim?: number }
// A wall over t0..t1 and y0..y1 of a face with its openings, which lie side by side: each is as deep as `rec` in a frame of its own colour. It wants a body `rec` + 0.06 back.
function rksWall(K: RksKit, F: SbFace, t0: number, t1: number, y0: number, y1: number, c: number, holes: RksHole[], o: RksWallOpt = {}) {
  const { s } = K, skin = o.skin ?? K.skin, e = -(o.rec ?? 0.4), fr = lerpColor(o.frame ?? K.dark, shade(c, 0.62), 0.62), open = holes.filter((H) => H.z <= t1 + 0.001 && H.z - H.a >= 0.15); let at = t0;
  // (Over the tallest opening and under the lowest the wall is one piece.)
  const top = y1, foot = y0; if (open.length) { y1 = Math.min(top, Math.max(...open.map((H) => H.q))); y0 = Math.max(foot, Math.min(...open.map((H) => H.p))); rksClad(K, F, t0, t1, y1, top, c, skin); rksClad(K, F, t0, t1, foot, y0, c, skin); }
  for (const H of open.sort((p, q) => p.a - q.a)) {
    if (H.a < at - 0.001) continue; const { a, z, p, q } = H; rksClad(K, F, at, a, y0, y1, c, skin); rksClad(K, F, a, z, y0, p, c, skin); rksClad(K, F, a, z, q, y1, c, skin); at = z; if (H.fill === "none") continue;
    rksFill(K, F, H, e); if (H.rise) { const n = 6; for (const [t, d] of [[a, 1], [z, -1]] as const) sbTri(F, [t, -0.03, q - H.rise * 0.62], [t, -0.03, q], [t + d * (z - a) * 0.27, -0.03, q], [0, 1, 0], c); kitFineIn(s, () => sbArch(F, a, z, q - H.rise!, H.rise!, q, 0, c, z - a > 1.8 ? n : 4)); }
    kitFineIn(s, () => { sbWall(F, a, e, a, 0, 1, 0, p, q, fr); sbWall(F, z, e, z, 0, -1, 0, p, q, fr); sbFlat(F, a, z, e, 0, q, shade(fr, 0.7), -1); if (p > foot + 0.01) sbFlat(F, a, z, e, 0, p, shade(c, 1.1)); });
    if (o.lintel !== undefined && !H.rise) kitFineIn(s, () => { const x0 = Math.max(0.015, a - 0.22), x1 = Math.min(F.L - 0.015, z + 0.22); for (const [u, v] of rksClear(K, F, x0, x1, q)) { sbQ(F, u, v, 0.1, q, q + 0.3, o.lintel!); sbFlat(F, u, v, 0, 0.1, q + 0.3, shade(o.lintel!, 1.15)); sbFlat(F, u, v, 0, 0.1, q, shade(o.lintel!, 0.6), -1); } });
    if (o.trim !== undefined) kitFineIn(s, () => { const w = 0.13, x0 = Math.max(0.015, a - w), x1 = Math.min(F.L - 0.015, z + w), g = o.trim!; for (const [u, v] of rksClear(K, F, x0, x1, p)) if (v - u > x1 - x0 - 0.01) { sbQ(F, x0, a, 0.035, p, q, g); sbQ(F, z, x1, 0.035, p, q, g); sbQ(F, x0, x1, 0.05, q, q + 0.18, shade(g, 1.04)); if (p > foot + 0.2) sbQ(F, x0, x1, 0.07, p - 0.14, p, g); } });
  }
  rksClad(K, F, at, t1, y0, y1, c, skin);
}
// Wedge stones round an arched opening, w m broad, that follow its curve however flat it is.
function rksRing(F: SbFace, H: RksHole, w: number, c: number) {
  const n = 7, m = (H.a + H.z) / 2, rx = (H.z - H.a) / 2, ry = H.rise!, P = (i: number, k: number): SbP3 => { const a = Math.PI * i / n; return [Math.max(0.015, Math.min(F.L - 0.015, m - Math.cos(a) * (rx + k))), 0.12, H.q - ry + Math.sin(a) * (ry + k)]; };
  for (let i = 0; i < n; i++) sbSlope(F, P(i, 0), P(i + 1, 0), P(i + 1, w), P(i, w), [0, 1, 0], shade(c, i % 2 ? 0.9 : 1.12));
}
// A shop's ground floor on a face, up to y1: its openings, `head` m tall, are laid out from each end to the door's bay. It draws the entrance too.
export interface RksBase { y1: number; head: number; pitch: number; pier: number; fill: RksFill | ((i: number, n: number, seg: number) => RksFill); sill?: number; arch?: boolean; ring?: number; most?: number; skin?: RksSkin; c?: number; rec?: number; frame?: number; lintel?: number; trim?: number; side?: number }
function rksBase(K: RksKit, F: SbFace, o: RksBase): RksHole[] {
  const { b, s, E, D } = K, L = F.L, x = F.a - K.R.a0, c = o.c ?? K.c, yh = SB_G + o.head, holes: RksHole[] = [], segs: [number, number][] = [], here = F.which === 0 && K.t > x && K.t < x + L && Math.abs(F.n - b.n0 - D) < 0.05;
  if (here) { let d0 = Math.max(0, K.k0 - x - 0.12), d1 = Math.min(L, K.k1 - x + 0.12); if (d0 < 1.3) d0 = 0; if (L - d1 < 1.3) d1 = L; if (d0 > 0) segs.push([0, d0]); if (d1 < L) segs.push([d1, L]); } else { const q = F.which && E && E.n > b.n0 + 0.1 && Math.abs(K.t - (F.which === 1 ? 0 : K.L)) < 3.4 ? E.n - b.n0 + 0.3 : 0; segs.push(F.dn > 0 ? [q, L] : [0, L - q]); }
  segs.forEach(([s0, s1], si) => {
    const by0 = s0 > 0, by1 = s1 < L, len = s1 - s0, n = sbRound(len / (F.which ? o.side ?? Math.min(5, o.pitch * 1.3) : o.pitch), 1, o.most ?? 6), p = len / n, pw = Math.min(o.pier, p * 0.4);
    for (let i = 0; i < n; i++) { const f = typeof o.fill === "function" ? o.fill(i, n, si) : o.fill, by = o.ring ? 0.44 : 0.1, a = s0 + p * i + (i ? pw / 2 : by0 ? by : pw), z = s0 + p * (i + 1) - (i < n - 1 ? pw / 2 : by1 ? by : pw), big = f === "roll" || f === "gate" || f === "dark"; if (f !== "none") holes.push({ a, z, p: big ? SB_G : SB_G + (o.sill ?? 0), q: yh, fill: f, i: i + si * 3, ...(o.arch ? { rise: Math.min((z - a) / 2, o.head * 0.55) } : {}) }); }
  });
  const C = here && !D ? entryCut(b) : null; rksWall(K, F, 0, L, SB_G, o.y1, c, C ? [...holes, { a: C.a0 + 0.01 - F.a, z: C.a1 - 0.01 - F.a, p: SB_G, q: C.y1 - 0.01, fill: "none" }] : holes, o);
  if (o.arch && o.ring) for (const H of holes) if (H.rise) { const far = s.mark(); rksRing(F, H, Math.min(o.ring, 0.5), K.pale); if (holes.length > 3 || F.which) s.fineFrom(far); }
  if (here) kitFineIn(s, () => { const wood = kitGrey(c) > 120 ? K.dark : K.pale; if (D) lookDoor(s, { side: b.side, a: b.door, n: E!.n, half: E!.half, h: E!.h, look: E!.look, frame: wood, panel: b.accent } as KerbDoor, E!.sill, DOOR_BACK); else if (E) drawEntry(s, b, { wood, wall: shade(c, 0.76), stone: lerpColor(K.stone, 0xd8c8a8, 0.4) }); else sbEntry(b, F, b.door - F.a, "plain", o.y1); });
  if (b.done.includes("awning") && !o.arch && (F.which || !D)) for (const H of holes) if (H.fill !== "roll" && H.fill !== "gate" && H.fill !== "dark") { const y = Math.max(SB_LOW, yh), w = rksOut(F, y, 1.1); if (w < 0.4) continue; for (const [h, k] of [[0.7, 1], [0.67, -1]]) sbSlope(F, [H.a + 0.05, w, y], [H.z - 0.05, w, y], [H.z - 0.05, 0.07, y + h], [H.a + 0.05, 0.07, y + h], [0, k, k], k > 0 ? ((H.i ?? 0) % 2 ? shade(b.accent, 1.15) : b.accent) : shade(b.accent, 0.55)); }
  return holes;
}

// ---- volumes ---------------------------------------------------------------------------------------------
// A roof's finish over a face's rectangle, t0..t1 and o0..o1 at y: gravel, or a bed of desert grasses with shrubs.
export function rksRoof(K: RksKit, F: SbFace, t0: number, t1: number, o0: number, o1: number, y: number, plant: boolean) {
  if (t1 - t0 < 0.8 || o1 - o0 < 0.8) return; const { s, b } = K; if (!plant) { sbFlat(F, t0, t1, o0, o1, y, lerpColor(b.roof, K.stone, rksGreen(b.roof) ? 0.5 : 0.25)); return; }
  sbFlat(F, t0, t1, o0, o1, y, 0x8a8c56); kitFineIn(s, () => { const n = sbRound((t1 - t0) / 2.6, 2, 6); for (let i = 0; i < n; i++) { const t = t0 + 0.4 + (t1 - t0 - 0.8) * (i + 0.5) / n, o = o1 - 0.45 - 0.9 * hash2(i, b.model, 1, 904), h = 0.3 + 0.25 * hash2(i, b.model, 2, 904), [x, z] = frontPt(F.side, F.a + F.da * t + F.oa * o, F.n + F.dn * t + F.on * o); if (o - 0.4 > o0) s.cone(x, y + h / 2, z, 0.62, h, [0x6f7a44, 0x9aa060, 0x5f7050, 0xb0a058][i % 4], 4); } });
}
// One solid volume of a building over t0..t1, its front `set` m behind the front line and its back `back` m behind it (left out: the lot's back), from y0 to y1. A volume on the ground
// has a `base`. `holes` gives the openings of the wall over that on each face. `cope` is how far its coping passes the wall (null: it has no top of its own). `soffit` is the lit underside of one that hangs over the street, and a `blind` one has no windows in its back and sides. It returns its front face.
export interface RksBox { c?: number; skin?: RksSkin; base?: RksBase; holes?: (F: SbFace) => RksHole[]; back?: number; rec?: number; cope?: number | null; cc?: number; ct?: number; plant?: boolean; frame?: number; lintel?: number; trim?: number; soffit?: number; sideSkin?: RksSkin; blind?: boolean }
export function rksBox(K: RksKit, t0: number, t1: number, set: number, y0: number, y1: number, o: RksBox = {}): SbFace {
  const { b, s, R, L } = K, c = o.c ?? K.c, P: SbRect = { a0: R.a0 + t0, a1: R.a0 + t1, n0: R.n0 + set, n1: Math.min(R.n1 - 0.04 * K.v++, R.n0 + (o.back ?? 99)) }, ends = [t0 < 0.02, t1 > L - 0.02], fr = [0, ...[1, 2].filter((k) => ends[k - 1] && b.flank[k - 1] === "street")];
  const B = o.base, rec = Math.max(B?.rec ?? (B ? 0.4 : 0), o.holes ? o.rec ?? 0.35 : 0), win = b.mat === "wood" ? FACADE.SIDING : b.mat === "stone" ? FACADE.BRICK : FACADE.PUNCHED, ym = B ? Math.min(B.y1, y1) : y0, fl = (y: number) => Math.max(1, Math.round(y / 3.3)), tile = P.n1 - P.n0 > 5 && t1 - t0 > 2.5 && !o.blind ? win : -1;
  const e = { ...b, flank: b.flank.map((f, i) => (f === "gap" && (i ? L - t1 : t0) > 1.5 ? "party" : f)) } as Building;   // (a side that looks over another part of the building has no windows, which that part's roof would cut)
  if (B && !K.D && set < 0.02 && entryCut(b) && K.t > t0 && K.t < t1) { sbGround(e, s, P, y0, ym, c, fr, rec + 0.06, tile); if (y1 - ym > 0.02) sbBody(e, s, P, ym, y1, c, fr, rec + 0.06, y1 - ym > 2.4 ? tile : -1, fl(y1 - ym)); } else sbBody(e, s, P, y0, y1, c, fr, rec + 0.06, y1 - y0 > 2.4 ? tile : -1, fl(y1 - y0));
  const face = (k: number) => { const G = sbFace(b, s, P, k); if (!k) { G.c0 = G.c0 && ends[0]; G.c1 = G.c1 && ends[1]; } return G; }, F = face(0), D = P.n1 - P.n0;
  for (const k of fr) { const G = k ? face(k) : F, q = k ? o.sideSkin ?? o.skin : o.skin; if (B) rksBase(K, G, { ...B, y1: ym, c: B.c ?? c, skin: B.skin ?? q, rec: B.rec ?? 0.4 }); if (y1 - ym > 0.02) rksWall(K, G, 0, G.L, ym, y1, c, o.holes?.(G) ?? [], { skin: q, rec: o.rec ?? 0.35, frame: o.frame, lintel: o.lintel, trim: o.trim }); }
  if (rec >= 0.54) for (const k of fr) if (k) sbWall(F, k === 1 ? 0 : F.L - rec + 0.04, -D, k === 1 ? rec - 0.04 : F.L, -D, 0, -1, y0, y1, shade(c, 0.9));   // (the edge of a side street's wall, from the back, where it is deeper than what sbBody closes)
  if (y0 > 2 && P.n1 > R.n1 - 1) kitFineIn(s, () => { sbWall(F, 0.02, -D, F.L - 0.02, -D, 0, -1, y0 - 0.02 - 0.055 * K.v, y0, shade(c, 0.94)); for (const [k, t] of [[1, 0.012], [2, F.L - 0.012]] as const) if (ends[k - 1] && !fr.includes(k)) sbWall(F, t, -D, t, -0.5, k === 1 ? -1 : 1, 0, y0 - 0.1, y0 + 0.01, shade(c, 0.94)); });   // (its back wall comes lower, inside the walls under it, whose open top would show behind it, and a strip inside each end beside a neighbour closes the joint there)
  if (o.soffit !== undefined) shopLit(s, KIT_SHINE, () => sbFlat(F, F.c0 ? 0 : 0.015, F.c1 ? F.L : F.L - 0.015, Math.max(-D, -5), 0, y0, o.soffit!, -1));
  kitFineIn(s, () => { for (const [k, t] of [[1, 0], [2, F.L]] as const) if (!fr.includes(k)) sbWall(F, t, -rec - 0.06, t, 0, k === 1 ? -1 : 1, 0, y0, y1, shade(c, 0.96)); });
  if (o.cope === null) return F; const th = o.ct ?? 0.24, out = o.cope ?? 0.16, cc = o.cc ?? shade(c, 1.1); rksSlab(F, 0, F.L, -D, out, y1 + th, th, cc); rksRoof(K, F, 0.35, F.L - 0.35, 0.35 - D, -0.3, y1 + th + 0.014, o.plant ?? false); return F;
}
// A gable to the street over t0..t1, kept off a neighbour, its roof reaching `out` m over the front and `back` m behind it.
export function rksGable(K: RksKit, F: SbFace, t0: number, t1: number, y: number, rise: number, out: number, back: number, roof: number, end: number | null, o: { truss?: number | null; at?: number; glass?: number } = {}) {
  const a = Math.max(t0, 0.326), z = Math.min(t1, F.L - 0.326), m = a + (z - a) * (o.at ?? 0.5), q = rksOut(F, y - 0.3 * rise / Math.max(0.5, Math.min(m - a, z - m)), out); rckGable(F, a, z, y, rise, q, back, roof, o.glass === undefined ? end : null, o.truss ?? null, o.at ?? 0.5, 0.24);
  if (end !== null) for (const [t, e] of [[t0, a], [t1, z]] as const) if (Math.abs(t - e) > 0.05) kitFineIn(K.s, () => { sbFlat(F, Math.min(t, e), Math.max(t, e), -back, 0, y + 0.01, shade(end, 1.08)); });
  if (o.glass === undefined) return; const { s } = K, g = -o.glass, lit = (i: number) => hash2(i, K.b.model, 5, 905) < 0.45;   // (the gable is a wall of glass, `glass` m back under the roof, in timber bars)
  const n = Math.max(2, Math.round((z - a) / 1.8)), top = (t: number) => y + rise * (t < m ? (t - a) / (m - a) : (z - t) / (z - m)), cuts = [...new Set([m, ...Array.from({ length: n + 1 }, (_, i) => a + (z - a) * i / n)])].sort((p, e) => p - e);
  for (let i = 1; i < cuts.length; i++) { const [u, v] = [cuts[i - 1], cuts[i]]; if (v - u < 0.05) continue; rksPane(s, lit(i), shade(RKS_GLASS, 0.9 + 0.3 * hash2(i, K.b.model, 6, 905)), (q) => sbSlope(F, [u, g, y], [v, g, y], [v, g, top(v)], [u, g, top(u)], [0, 1, 0], q)); }
  kitFineIn(s, () => { sbFlat(F, a, z, g, 0, y + 0.012, shade(K.wood, 1.15)); for (const t of cuts.slice(1, -1)) sbQ(F, t - 0.06, t + 0.06, g + 0.03, y, top(t), K.wood); sbQ(F, a, z, g + 0.045, y, y + 0.18, K.wood); }); if (end !== null) { sbTri(F, [a, -back + 0.02, y], [z, -back + 0.02, y], [m, -back + 0.02, y + rise], [0, -1, 0], end); kitFineIn(s, () => sbWall(F, a, -back + 0.02, z, -back + 0.02, 0, -1, y - 0.09, y, end)); }
}
export interface RktKit {
  b: Building; s: Batch; M: (k: number) => number; Mi: (k: number, n: number) => number;
  R: SbRect; F: SbFace; w: number; d: number; fr: number[]; cell: number;
  D: number;        // the door's t
  stone: number; red: number; pale: number; deep: number;   // its wall, a red bed, a pale one, and a dark one for piers and bases
  timber: number;   // its dark wood
  roof: number;     // its roofs, copper or shingle
  gravel: number;   // its flat tops
  flip: boolean;    // whether a lopsided design is turned round
}
export const rktHash = (K: RktKit, i: number, k: number) => hash2(K.b.model, i, k, 0x40c);
export type RkhP = readonly [p: number, n: number, y: number];
export interface RkhKit {
  s: Batch; F: SbFace; w: number; d: number; P: number; fl: number; H: number; top: number;   // (H: a storey. top: the walls' top)
  M: (k: number) => number; v: number; seed: number; cell: number;
  dn: number; up: number; walk: boolean;   // the middles of the front's door and the back's, and whether the front has one
  out: number;                             // how far a deck may stand out over the slope
  wall: number; roof: number; stone: number; wood: number; pale: number; frame: number;
  head?: number;                           // how far under a storey's top the windows of the ends and the back end (0.55), more under a ledge
  proud?: readonly [number, number];       // how far the windows of the ends stand out, clear of baskets of stone
  under?: (side: number) => number;        // the highest a window of an end or the back may reach
}
// Two texels of glass in the atlas, as the tile's u and v and the tile, whose lamps after dark are all warm (facade.ts): a pale pane and a deep one.
const RKH_PANES = [[0.47, 0.61, FACADE.VICT_SHOPWIN], [0.33, 0.65, FACADE.VICT_GOTHIC]] as const;

// ---- pieces ------------------------------------------------------------------------------------------
// A box. `parts`: "f" front, "b" back, "l" and "r" its ends at p0 and p1, "t" top, "u" underside.
export function rkhBox(K: RkhKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c: number, parts = "fblr", top = c) {
  const F = K.F; if (p1 - p0 < 0.01 || n1 - n0 < 0.01 || y1 - y0 < 0.01) return;
  for (const q of parts) {
    if (q === "f") sbQ(F, p0, p1, -n0, y0, y1, c); else if (q === "b") sbWall(F, p0, -n1, p1, -n1, 0, -1, y0, y1, shade(c, 0.95));
    else if (q === "l") sbWall(F, p0, -n0, p0, -n1, -1, 0, y0, y1, c); else if (q === "r") sbWall(F, p1, -n0, p1, -n1, 1, 0, y0, y1, c);
    else sbFlat(F, p0, p1, -n1, -n0, q === "t" ? y1 : y0, q === "t" ? top : shade(c, 0.6), q === "t" ? 1 : -1);
  }
}
// The same with only `far` of its parts seen from afar.
export const rkhSlim = (K: RkhKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c: number, far: string, near: string, top = c) => { rkhBox(K, p0, p1, n0, n1, y0, y1, c, far, top); kitFine(K, () => rkhBox(K, p0, p1, n0, n1, y0, y1, c, near, top)); };
// A wall of glass from plan point A to B, from y0 up to ya at A and yb at B (or up to `tops` of the share of the way along), with n panes between its
// mullions. Each sheet of glass, two panes wide, is one texel of a window's glass, which is lit after dark or not by itself. It faces the way h points.
export function rkhGlass(K: RkhKit, A: readonly [number, number], B: readonly [number, number], y0: number, ya: number, yb: number, n: number, h: readonly [number, number], transom = 0, bar = K.frame, tops?: (u: number) => number) {
  const l = Math.hypot(...h), at = (u: number, y: number, o = 0): RkhP => [A[0] + (B[0] - A[0]) * u + h[0] / l * o, A[1] + (B[1] - A[1]) * u + h[1] / l * o, y], up = tops ?? ((u: number) => ya + (yb - ya) * u), m = tops ? n : Math.ceil(n / 2), H: SbP3 = [h[0], -h[1], 0], L = Math.hypot(B[0] - A[0], B[1] - A[1]);
  for (let i = 0; i < m; i++) {
    const u = i / m, v = (i + 1) / m; const [gu, gv, gt] = RKH_PANES[hash2(K.cell, K.seed, 3, 8) < 0.6 ? 0 : 1]; K.s.aux.set(K.cell++ + gu, gv, gt);
    if (up(v) - y0 > 0.05) hillLit(K, at(u, y0), at(v, y0), at(v, up(v)), H, 0xffffff); if (up(u) - y0 > 0.05) hillLit(K, at(u, y0), at(v, up(v)), at(u, up(u)), H, 0xffffff);
  }
  K.s.aux.set(0, 0, -1);
  const q = (u: number, v: number, a: number, b: number, c: number, d: number) => sbSlope(K.F, hillPt(at(u, a, 0.05)), hillPt(at(v, b, 0.05)), hillPt(at(v, d, 0.05)), hillPt(at(u, c, 0.05)), H, bar), k = 0.055 / L;
  kitFine(K, () => {
    for (let i = 0; i <= n; i++) { const u = Math.max(0, i / n - k), v = Math.min(1, i / n + k); if (up((u + v) / 2) - y0 > 0.3) q(u, v, y0, y0, up(u), up(v)); }
    if (transom) q(0, 1, y0 + transom, y0 + transom, y0 + transom + 0.1, y0 + transom + 0.1);
  });
}
// A window on a side: a frame round `n` panes in one sheet of glass, and under it a sill of `sill`'s colour. 2 triangles from afar.
export function rkhWin(K: RkhKit, side: number, pos: number, t0: number, t1: number, y0: number, y1: number, n = 2, frame = K.frame, sill = 0) {
  const F = hillSide(K, side, pos), [gu, gv, gt] = RKH_PANES[1], u = K.cell++ + gu; if (t1 - t0 < 0.3 || y1 - y0 < 0.3) return;
  sbQ(F, t0, t1, 0.04, y0, y1, 0xffffff, gt, u, 0, gv, 0);
  kitFine(K, () => {
    sbQ(F, t0 - 0.1, t1 + 0.1, 0.025, y0 - 0.1, y1 + 0.1, frame); for (let i = 1; i < n; i++) { const t = t0 + (t1 - t0) * i / n; sbQ(F, t - 0.045, t + 0.045, 0.055, y0, y1, frame); }
    if (sill) { sbQ(F, t0 - 0.2, t1 + 0.2, 0.14, y0 - 0.26, y0 - 0.1, sill); }
  });
}
// Beds of stone of uneven height on a side, over t0..t1 and y0..y1 of a wall `pos` in, some standing proud. A bed lower than skip[2] leaves skip[0]..skip[1] clear. `far` keeps them from afar.
export function rkhBeds(K: RkhKit, side: number, pos: number, t0: number, t1: number, y0: number, y1: number, c: number, key: number, bed = 0.75, far = false, skip?: readonly [number, number, number]) {
  const F = hillSide(K, side, pos), n = Math.max(1, Math.round((y1 - y0) / bed)), R = (i: number, k: number) => hash2(i, K.seed, key, k), at = (i: number) => i === 0 ? y0 : i === n ? y1 : y0 + (y1 - y0) * (i + 0.5 * (R(i, 1) - 0.5)) / n;
  const draw = () => { for (let i = 0; i < n; i++) {
    const [u, v] = [at(i), at(i + 1)], proud = side === 0 && i % 2 ? 0.09 : 0.02, col = shade(lerpColor(c, R(i, 2) < 0.4 ? 0xa4583c : 0xeedcb8, 0.12 + 0.38 * R(i, 3)), (i % 2 ? 0.98 : 0.84) + 0.16 * R(i, 4));
    for (const [a, e] of skip && u < skip[2] ? [[t0, skip[0]], [skip[1], t1]] : [[t0, t1]]) if (e - a > 0.05) { sbQ(F, a, e, proud, u, v, col); if (proud > 0.05) kitFine(K, () => { sbFlat(F, a, e, 0, proud, u, shade(col, 0.55), -1); }); }
  } };
  if (far) draw(); else kitFine(K, draw);
}
// A sloping slab over four points in order round it, which its underside lies on, `th` thick. `far` and `near` name its edges, each by the point it starts from.
export function rkhSlab(K: RkhKit, q: readonly RkhP[], th: number, c: number, far = "02", near = "13", under = shade(c, 0.5)) {
  const F = K.F, lo = q.map(hillPt), hi = q.map((v): SbP3 => [v[0], -v[1], v[2] + th]), mt = (lo[0][0] + lo[2][0]) / 2, mo = (lo[0][1] + lo[2][1]) / 2, edge = (e: string) => { for (const k of e) { const i = Number(k), j = (i + 1) % 4; sbSlope(F, lo[i], lo[j], hi[j], hi[i], [(lo[i][0] + lo[j][0]) / 2 - mt, (lo[i][1] + lo[j][1]) / 2 - mo, 0], shade(c, 0.78)); } };
  sbSlope(F, hi[0], hi[1], hi[2], hi[3], [0, 0, 1], c); edge(far); kitFine(K, () => { sbSlope(F, lo[0], lo[1], lo[2], lo[3], [0, 0, -1], under); edge(near); });
}
