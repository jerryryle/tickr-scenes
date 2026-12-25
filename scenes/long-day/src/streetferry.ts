// The drawing kit of Ferryport's buildings on street fronts (streetferryhouses.ts, streetferryshops.ts, streetferrytowers.ts): bows, balconies, portholes, funnels, masts and sails.
//
// A building is drawn in its lot's own frame. `p` runs along the front from 0 to K.w, and it is mirrored so that the front door is always in the farther half (K.pd >= K.w / 2): what
// a design puts near p = 0 is clear of the door. `n` is metres in from the front wall's line, less than 0 before it, and `y` is metres up. The entrance is streetdoors.ts's.
// With `open` a recessed entrance is a verandah or an arcade: the whole ground floor stands back at the door's plane, K.N, and the design draws what stands before it.
//
// A **mass** (fykMass) is a box whose windows are written as letters. A **path** is a line of points on the plan, from the left to the right as seen from the street, and
// a wall (fykCurve), a deck (fykDeck), a rail (fykRail) and a lid (fykLid) are drawn along one, which makes bows, round ends, turrets and domes alike. A **profile** (fykRoof) is a roof's section drawn out along the depth or along the street.
// Everything small goes from afar (Batch.fineFrom): what stays is the walls, the roofs, the decks and the windows' pictures.
import type { Batch } from "./geom.ts";
import type { Rand } from "./rng.ts";
import type { Building, Flank } from "./streetbuild.ts";
import type { KerbDoor } from "./doors.ts";
import type { Entry } from "./streetdoors.ts";
import type { SbCrop, SbFace, SbRect } from "./streetblocks.ts";
import { fpart, frontRect } from "./citykit.ts";
import { lerpColor, shade } from "./colour.ts";
import { WALLS } from "./contents.ts";
import { DOOR_BACK, lookDoor } from "./doors.ts";
import { FACADE } from "./facadetiles.ts";
import { PLACED, solidMass, toTile } from "./placed.ts";
import { SB_ARCHED, SB_CASE, SB_G, SB_LOW, SB_OVER, SB_SASH, sbEntry, sbFace, sbFlat, sbLot, sbModel, sbOldShop, sbPic, sbPt, sbQ, sbRound, sbSeam, sbShopGlass, sbVar, sbWall } from "./streetblocks.ts";
import { drawEntry, ENTRY, entryCut, entryOf, SE_RISER, SE_TREAD } from "./streetdoors.ts";

export type FykSkin = "plain" | "lap" | "batten" | "slate" | "tile" | "brick" | "stone" | "seam" | "concrete";
export type FykP = readonly [p: number, n: number, y: number];
export type FykPath = readonly (readonly [p: number, n: number])[];
export type FykLine = readonly (readonly [x: number, y: number])[];
export type FykBox4 = readonly [p0: number, p1: number, n0: number, n1: number];
export interface FykPane { a: number; z: number; u: number; v: number; k: string }   // (a..z along a face and u..v up it, and the window's letter)
export interface FykKit {
  b: Building; s: Batch; M: (k: number) => number; Mi: (k: number, n: number) => number;
  R: SbRect; F: SbFace; w: number; d: number; rear: number; cell: number;   // (F: the front's face, along p. rear: how far in a roof may reach at the back. cell: the next window's room, lit after dark or not by its own number)
  E: Entry | null; open: boolean; N: number;            // the entrance, whether the ground floor stands back behind it, and the plane of the ground floor's wall
  pd: number; q0: number; q1: number; lane: number; sill: number;   // the door's middle, the stretch of the front the entrance takes, its way's half width, and its sill
  ky: number; h1: number; fh: number;                   // the height nothing hangs under at the door, the ground floor's ceiling, and an upper storey's height
  ends: readonly [Flank, Flank]; left: boolean; room: number;   // (room: how far a low piece may stand out before the front)
  planes: { k: string; at: number; a: number; z: number; u: number; v: number }[]; many: boolean; skin: FykSkin;
  wall: number; trim: number; hue: number; roof: number; band: number; white: number; line: number; dark: number; iron: number; stone: number; frame: number;
  win: SbCrop;
}
export const FYK_NAVY = 0x1f4f7a, FYK_RED = 0xc23a2c, FYK_SEA = 0x1f8a80, FYK_TAR = 0x2b3540, FYK_CREAM = 0xf6f4ec, FYK_WARM = 0xf2b866, FYK_GLOW = -6, FYK_LAMP = -2;
// A plain piece of a sash, which is lit in warm light alone, and a texel of its glass for a pane of any shape: the tile's u and v and the tile.
export const FYK_LIGHT: SbCrop = [FACADE.VICT_SASH, 51, 37, 63, 56], FYK_TEXEL = [0.45, 0.64, FACADE.VICT_SASH] as const;
const FYK_WINS: SbCrop[] = [SB_SASH, [FACADE.PUNCHED, 36, 20, 92, 98], [sbVar(FACADE.VICT_SASH, 2), 38, 18, 90, 106], [sbVar(FACADE.VICT_SASH, 3), 34, 12, 94, 108], [sbVar(FACADE.PUNCHED, 1), 41, 14, 87, 102], SB_CASE];
export const fykLum = (c: number) => ((c >> 16 & 255) * 0.3 + (c >> 8 & 255) * 0.59 + (c & 255) * 0.11) / 255;
const fykApart = (a: number, b: number) => Math.abs((a >> 16 & 255) - (b >> 16 & 255)) + Math.abs((a >> 8 & 255) - (b >> 8 & 255)) + Math.abs((a & 255) - (b & 255));

export function fykStart(b: Building, s: Batch, rnd: Rand, o: { open?: boolean; gh?: number; fh?: number } = {}): FykKit {
  const { M, Mi } = sbModel(b), R = sbLot(b), F0 = sbFace(b, s, R, 0), w = F0.L, E = entryOf(b), door = b.door - b.a0, left = door > w / 2 - 0.01, k = E ? [E.keep[0] - b.a0, E.keep[1] - b.a0] : [door - 0.85, door + 0.85];
  const F = left ? F0 : { ...F0, a: R.a1, da: -1, c0: F0.c1, c1: F0.c0 }, [q0, q1] = left ? k : [w - k[1], w - k[0]], ky = E ? E.top + 0.57 : SB_G + 3.03, open = !!o.open && !!E && E.kind === ENTRY.recess;
  // (Street trees and what the city hangs on a wall ask where the walls are, as facadeBox would tell them.)
  const r = frontRect(b.side, R.a0, R.a1, R.n0, R.n1), h1 = Math.max(ky + 0.12, SB_G + (o.gh ?? 3.1)), fh = o.fh ?? 2.85; for (const [x, z] of [[r.x0, r.z1], [r.x1, r.z1], [r.x1, r.z0], [r.x0, r.z0]]) PLACED.foot.push(...toTile(x, z)); WALLS.at = { x0: r.x0, z0: r.z0, x1: r.x1, z1: r.z1, top: h1 };
  const pale = fykLum(b.wall) > 0.6, white = fykLum(b.trim) > 0.6 ? b.trim : FYK_CREAM, bands = [FYK_NAVY, b.accent, FYK_SEA, FYK_RED, FYK_TAR].filter((c) => fykApart(c, b.wall) > 130), band = bands[Mi(61, bands.length)], old = b.year < 1926;
  return { b, s, M, Mi, R, F, w, d: b.d, rear: b.d + Math.min(0.28, Math.max(0.02, 13.95 - b.n0 - b.d)), cell: Math.floor(rnd() * 40), E, open, N: open ? E!.n - b.n0 : 0, pd: left ? door : w - door, q0, q1, lane: E?.lane ?? 0.7, sill: E ? E.sill : SB_G, ky, h1, fh,
    ends: left ? [b.flank[0], b.flank[1]] : [b.flank[1], b.flank[0]], left, room: Math.max(0, b.n0 - 0.04), planes: [], many: w * b.floors > 28, skin: ({ wood: Mi(62, 3) ? "lap" : "batten", shingle: "slate", stucco: "plain", brick: "brick", stone: "stone", concrete: "concrete", metal: "seam", glass: "plain", tile: "slate" } as const)[b.mat],
    wall: b.wall, trim: b.trim, hue: b.accent, roof: b.roof, band, white, line: pale ? band : white, dark: FYK_TAR, iron: Mi(63, 3) ? 0xf2f1ea : 0x2a343c, stone: 0xbcb8aa, frame: fykLum(b.trim) < 0.5 && Mi(64, 2) ? b.trim : FYK_CREAM, win: FYK_WINS[old ? Mi(65, 5) : Mi(65, 2) ? 5 : 4] };
}
// What f draws goes from afar.
export const fykFine = (K: FykKit, f: () => void) => { const m = K.s.mark(); f(); K.s.fineFrom(m); };
export const fykTop = (K: FykKit, y: number) => { if (WALLS.at) WALLS.at.top = Math.max(WALLS.at.top, y); };
// The face of the lot's end at p = 0 or p = K.w, whose t is n.
export const fykEnd = (K: FykKit, e: 0 | 1): SbFace => sbFace(K.b, K.s, K.R, (e === 0) === K.left ? 1 : 2);
// How far a piece whose foot is at y may go: over the pavement (the least n), and along the front to the lot's two ends, 5.5 cm inside at a neighbour's or a gap if it stands before the wall's line (n < 0).
export const fykOut = (K: FykKit, y: number, n: number) => Math.max(n, y >= SB_LOW ? -(K.b.n0 + SB_OVER - 0.03) : -K.room);
export const fykLo = (K: FykKit, p: number, y = 9, n = -1) => Math.max(p, K.ends[0] === "street" ? (y >= SB_LOW ? -SB_OVER + 0.02 : 0) : n < -0.005 ? 0.055 : 0), fykHi = (K: FykKit, p: number, y = 9, n = -1) => Math.min(p, K.w - (K.ends[1] === "street" ? (y >= SB_LOW ? -SB_OVER + 0.02 : 0) : n < -0.005 ? 0.055 : 0));
export const fykY = (K: FykKit, i: number) => (i > 0 ? K.h1 + (i - 1) * K.fh : SB_G);   // storey i's floor

// ---- faces -------------------------------------------------------------------------------------------
// A triangle and a quad by corners [p, n, y], facing roughly h. `tag` is the facade tag it shines by after dark: FYK_GLOW in its own colour, FYK_LAMP as a warm lamp.
export function fykTri(K: FykKit, P: FykP, Q: FykP, R: FykP, h: FykP, c: number, tag?: number) {
  const g = (v: FykP) => sbPt(K.F, v[0], -v[1]), p = g(P), q = g(Q), r = g(R), O = g([0, 0, 0]), H = g(h);
  if (tag !== undefined) K.s.aux.set(0, 0, tag); K.s.tri(p[0], P[2], p[1], q[0], Q[2], q[1], r[0], R[2], r[1], c, [H[0] - O[0], h[2], H[1] - O[1]], tag !== undefined); if (tag !== undefined) K.s.aux.set(0, 0, -1);
}
export const fykQuad = (K: FykKit, P: FykP, Q: FykP, R: FykP, S: FykP, h: FykP, c: number, tag?: number) => { fykTri(K, P, Q, R, h, c, tag); fykTri(K, P, R, S, h, c, tag); };
// A lamplit ceiling: a level rectangle seen from below, which shines after dark.
export const fykCeil = (K: FykKit, p0: number, p1: number, n0: number, n1: number, y: number, c = FYK_WARM) => { if (p1 - p0 > 0.2 && n1 - n0 > 0.1) fykQuad(K, [p0, n0, y], [p1, n0, y], [p1, n1, y], [p0, n1, y], [0, 0, -1], c, FYK_GLOW); };
// The face of a wall over the plan from (p0, n0) to (p1, n1), left to right as seen from outside: its t runs from the first point.
export function fykFace(K: FykKit, p0: number, n0: number, p1: number, n1: number): SbFace {
  const L = Math.hypot(p1 - p0, n1 - n0) || 1, u = (p1 - p0) / L, v = (n1 - n0) / L, F = K.F; return { ...F, a: F.a + F.da * p0, n: F.n + n0, da: F.da * u, dn: v, oa: F.da * v, on: -u, L };
}
// How far a face steps in so that it does not lie in one plane with one drawn before it that looks the same way: 0, or some steps of 5 cm. `k` is a letter of fykBox's `parts`, `at` the face's plane, and a..z and u..v its stretch.
export function fykInset(K: FykKit, k: string, at: number, a: number, z: number, u: number, v: number): number {
  const s = k === "f" || k === "l" || k === "u" ? 0.05 : -0.05; let e = 0;
  for (let i = 0; i < 9 && K.planes.some((q) => q.k === k && Math.abs(q.at - at - e) < 0.034 && Math.min(q.z, z) - Math.max(q.a, a) > 0.004 && Math.min(q.v, v) - Math.max(q.u, u) > 0.004); i++) e += s;
  K.planes.push({ k, at: at + e, a, z, u, v }); return e;
}
// A box, kept inside what the lot and the pavement allow. `parts`: "f" front, "b" back, "l" and "r" its ends at p0 and p1, "t" top, "u" underside. `tag` as fykTri's, for a lamp.
export function fykBox(K: FykKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c: number, parts = "fblrt", top = shade(c, 1.06), tag?: number) {
  const F = K.F; n0 = fykOut(K, y0, n0); p0 = fykLo(K, p0, y0, n0); p1 = fykHi(K, p1, y0, n0); if (p1 - p0 < 0.01 || n1 - n0 < 0.01 || y1 - y0 < 0.005) return; fykTop(K, y1);
  const e = (k: string, at: number, a: number, z: number, u: number, v: number) => (parts.includes(k) ? at + fykInset(K, k, at, a, z, u, v) : at), [P0, P1, N0, N1, Y0, Y1] = [p0, p1, n0, n1, y0, y1]; p0 = e("l", P0, N0, N1, Y0, Y1); p1 = e("r", P1, N0, N1, Y0, Y1); n0 = e("f", N0, P0, P1, Y0, Y1); n1 = e("b", N1, P0, P1, Y0, Y1); y0 = e("u", Y0, P0, P1, N0, N1); y1 = e("t", Y1, P0, P1, N0, N1);
  if (tag !== undefined) { const V = (i: number, y: number): FykP => [i === 0 || i === 3 ? p0 : p1, i < 2 ? n0 : n1, y]; [["f", 0, 1, 0, -1], ["r", 1, 2, 1, 0], ["b", 2, 3, 0, 1], ["l", 3, 0, -1, 0]].forEach(([q, i, j, hp, hn]) => { if (parts.includes(q as string)) fykQuad(K, V(i as number, y0), V(j as number, y0), V(j as number, y1), V(i as number, y1), [hp as number, hn as number, 0], c, tag); }); if (parts.includes("u")) fykQuad(K, V(0, y0), V(1, y0), V(2, y0), V(3, y0), [0, 0, -1], c, tag); return; }
  // (The sides keep the height that was asked for where the top or the underside has moved, so that no slit opens over or under the box.)
  // (A side that stands in from the wall it starts on goes down a little behind that wall, so no gap shows between the two.)
  // (It keeps its foot where another box already closes that place in the same plane.)
  const foot = (k: string, at: number, a: number, z: number) => (Y0 > 1 && !K.planes.some((q) => q.k === k && Math.abs(q.at - at) < 0.034 && q.v > Y0 - 0.1 && q.v < Y0 + 0.02 && Math.min(q.z, z) - Math.max(q.a, a) > 0.004) && K.planes.some((q) => { const out = (q.at - at) * (k === "l" ? -1 : 1); return q.k === k && out > 0.02 && out < 0.2 && Math.abs(q.v - Y0) < 0.02 && Math.min(q.z, z) - Math.max(q.a, a) > 0.1; }) ? Y0 - 0.1 : Y0);
  for (const q of parts) {
    if (q === "f") sbQ(F, p0, p1, -n0, Y0, Y1, c); else if (q === "b") sbWall(F, p0, -n1, p1, -n1, 0, -1, Y0, Y1, shade(c, 0.94));
    else if (q === "l") sbWall(F, p0, -n0, p0, -n1, -1, 0, foot("l", p0, n0, n1), Y1, shade(c, 0.95)); else if (q === "r") sbWall(F, p1, -n0, p1, -n1, 1, 0, foot("r", p1, n0, n1), Y1, shade(c, 0.95));
    else sbFlat(F, p0, p1, -n1, -n0, q === "t" ? y1 : y0, q === "t" ? top : shade(c, 0.7), q === "t" ? 1 : -1);
  }
}
// What is left of t0..t1 without the holes that cross u..v.
export function fykLess(t0: number, t1: number, H: readonly FykPane[], u: number, v: number): [number, number][] {
  let out: [number, number][] = [[t0, t1]]; for (const h of H) if (h.u < v - 0.004 && h.v > u + 0.004) out = out.flatMap(([a, z]): [number, number][] => (h.z <= a || h.a >= z ? [[a, z]] : [[a, h.a], [h.z, z]]));
  return out.filter(([a, z]) => z - a > 0.06);
}
// The stretch of the front the entrance takes, as a hole for fykLess, `e` m wider at each side.
export const fykKeep = (K: FykKit, e = 0): FykPane => ({ a: K.q0 - e, z: K.q1 + e, u: 0, v: K.ky, k: "" });
export const fykWay = (K: FykKit, e = 0.14): FykPane => ({ a: K.pd - K.lane - e, z: K.pd + K.lane + e, u: 0, v: K.E ? K.E.top + 0.2 : K.ky, k: "" });   // (the way in to the door alone)

// ---- walls and windows -------------------------------------------------------------------------------
const FYK_TILES: Record<FykSkin, readonly [tile: number, pitch: number]> = { plain: [FACADE.BLANK, 3.4], lap: [-1, 1], batten: [-1, 1], seam: [-1, 1], slate: [FACADE.VICT_PLAIN, 2.2], tile: [sbVar(FACADE.VICT_PLAIN, 1), 1.7], brick: [FACADE.VICT_PLAIN, 3.4], stone: [sbVar(FACADE.VICT_PLAIN, 2), 3.4], concrete: [sbVar(FACADE.BLANK, 1), 3.4] };
// A stretch of wall on a face, painted as its skin is (bricks, slates, stones), without the holes `H`, which must not touch its top where they are more than one.
export function fykSkinQ(G: SbFace, t0: number, t1: number, o: number, y0: number, y1: number, c: number, k: FykSkin, hole?: FykPane) {
  const [tile, pitch] = FYK_TILES[k], nu = sbRound((t1 - t0) / pitch, 1) / (t1 - t0), nv = sbRound((y1 - y0) / pitch, 1) / (y1 - y0), q = (a: number, z: number, u: number, v: number) => { if (z - a > 0.005 && v - u > 0.005) sbQ(G, a, z, o, u, v, c, tile, (a - t0) * nu, (z - a) * nu, (u - y0) * nv, (v - u) * nv); };
  if (!hole || hole.z <= t0 || hole.a >= t1) { q(t0, t1, y0, y1); return; } const v = Math.min(y1, hole.v); q(t0, Math.max(t0, hole.a), y0, y1); q(Math.min(t1, hole.z), t1, y0, y1); q(Math.max(t0, hole.a), Math.min(t1, hole.z), v, y1);
}
// The head of a wall, carried on 4 cm past its top. It closes the slit under a roof, a deck or a storey that starts a little over the wall.
export const fykHead = (G: SbFace, t0: number, t1: number, o: number, y1: number) => { sbSeam(G, t0, o, t1, o, 0, 1, y1, 0.04); };
// The boards or seams of a wall, clear of the holes: only near by. (A skin with a picture has none.)
export function fykClad(K: FykKit, G: SbFace, t0: number, t1: number, y0: number, y1: number, o: number, c: number, k: FykSkin, H: readonly FykPane[], top: (t: number) => number = () => y1) {
  if ((k !== "lap" && k !== "batten" && k !== "seam") || t1 - t0 < 0.5) return; const L = t1 - t0, side = G.which === 1 || G.which === 2, big = (K.many ? 1.6 : 1) * (side ? 2 : 1), ink = shade(c, k === "seam" ? 0.86 : 0.8);
  fykFine(K, () => {
    if (k === "lap") { const q = 0.85 * big; for (let y = y0 + q; y < y1 - 0.1; y += q) for (const [a, z] of fykLess(t0, t1, H, y - 0.03, y + 0.03)) if (Math.min(top(a), top(z)) > y + 0.04 || top((a + z) / 2) === y1) sbQ(G, a, z, o + 0.013, y - 0.025, y + 0.025, ink); }
    else { const n = sbRound(L / ((k === "seam" ? 1.5 : 1.2) * big), 1, 10); for (let i = 1; i < n; i++) { const t = t0 + L * i / n; let y = y0; const v1 = Math.min(top(t - 0.04), top(t + 0.04)) - 0.03; for (const h of H.filter((g) => g.a < t + 0.06 && g.z > t - 0.06).sort((p, g) => p.u - g.u)) { if (Math.min(h.u, v1) - y > 0.12) sbQ(G, t - 0.03, t + 0.03, o + 0.018, y, Math.min(h.u, v1), ink); y = Math.max(y, h.v); } if (v1 - y > 0.12) sbQ(G, t - 0.03, t + 0.03, o + 0.018, y, v1, ink); } }
  });
}
// A window on a face, `o` proud of it. Its glass stays from afar. The letters: "w" a sash or casement, "s" a small one, "a" one with a round head, "x" a sash between shutters, "p" a wide pair, "t" a tall light, "d" a glazed door to a balcony, "h" a ribbon,
// "g" a wall of glass in a frame, "l" a boarded hatch in the building's second colour, "o" a porthole.
export function fykPane(K: FykKit, G: SbFace, o: number, h: FykPane, c: number, plain = false, frame = K.frame) {
  const { a, z, u, v, k } = h, m = (a + z) / 2, w = z - a; if (w < 0.25 || v - u < 0.25) return;
  if (k === "o") { fykPort(K, G, m, (u + v) / 2, Math.min(w, v - u) / 2, frame, o); return; }
  if (k === "w" || k === "s" || k === "a" || k === "x") {
    sbPic(G, a, z, o + 0.03, u, v, k === "a" ? SB_ARCHED : k === "s" ? SB_CASE : K.win, c, K.cell++);
    if (k === "x") for (const [p, q] of [[a - 0.42, a - 0.02], [z + 0.02, z + 0.42]]) sbQ(G, p, q, o + 0.04, u + 0.12, v - 0.05, K.line); if (plain) return;
    if (u < (G.which === 0 ? 5.5 : 2)) fykFine(K, () => sbQ(G, a - 0.06, z + 0.06, o + 0.1, u - 0.05, u + 0.05, frame)); return;   // (Its sill is drawn where the street sees it. tools/doorprobe.ts reads the ones at street level.)
  }
  if (k === "l") { sbQ(G, a, z, o + 0.03, u, v, K.line); if (!plain) fykFine(K, () => { for (const t of [a, z - 0.1]) sbQ(G, t, t + 0.1, o + 0.045, u, v, shade(K.line, 0.75)); sbQ(G, m - 0.04, m + 0.04, o + 0.045, u, v, shade(K.line, 0.75)); }); return; }
  const n = k === "g" || k === "h" ? sbRound(w / (K.many || u > 7 ? 2.8 : 2.2), 1, 8) : k === "p" ? (w > 1.9 ? 3 : 2) : w > 0.9 ? 2 : 1, rooms = sbRound(w / 5, 1, 3), e = 0.09;
  fykFine(K, () => sbQ(G, a - e, z + e, o + 0.024, k === "d" ? u : u - e, v + e, frame)); for (let i = 0; i < rooms; i++) sbPic(G, a + w * i / rooms, a + w * (i + 1) / rooms, o + 0.032, u, v, FYK_LIGHT, 0xffffff, K.cell++);
  if (!plain) fykFine(K, () => { for (let i = 1; i < n; i++) { const t = a + w * i / n; sbQ(G, t - 0.035, t + 0.035, o + 0.046, u, v, frame); } if (v - u > (n > 1 ? 2.2 : 1.5)) { const y = k === "d" ? u + 0.72 : v - (v - u) * 0.3; sbQ(G, a, z, o + 0.058, y - 0.035, y + 0.035, frame); } });
}
// A porthole: six-sided glass that is lit after dark or not, as a room is, in a ring. `glow` lights it always.
export function fykPort(K: FykKit, G: SbFace, t: number, y: number, r: number, ring = K.frame, o = 0, glow = false) {
  const O = sbPt(G, 0, 0), H = sbPt(G, 0, 1), fan = (R: number, q: number, c: number, turn: number) => { const at = (i: number) => { const f = (i + turn) * Math.PI / 3, [x, z] = sbPt(G, t + Math.cos(f) * R, o + q); return [x, y + Math.sin(f) * R, z] as const; }; for (let i = 1; i < 5; i++) K.s.tri(...at(0), ...at(i), ...at(i + 1), c, [H[0] - O[0], 0, H[1] - O[1]], true); };
  if (glow) K.s.aux.set(0, 0, FYK_GLOW); else K.s.aux.set(K.cell++ + FYK_TEXEL[0], FYK_TEXEL[1], FYK_TEXEL[2]); fan(r, 0.036, glow ? 0xf6cf86 : 0xffffff, 0); K.s.aux.set(0, 0, -1); if (y < 9) fykFine(K, () => fan(r * 1.36, 0.024, ring, 0.5));
}
// A row of `n` portholes over t0..t1 of a face, those that would cross the holes left out.
export function fykPorts(K: FykKit, G: SbFace, t0: number, t1: number, n: number, y: number, r = 0.3, ring = K.frame, o = 0, H: readonly FykPane[] = []) { for (let i = 0; i < n; i++) { const t = t0 + (t1 - t0) * (i + 0.5) / n; if (!H.some((h) => h.a < t + r * 1.4 && h.z > t - r * 1.4 && h.u < y + r * 1.4 && h.v > y - r * 1.4)) fykPort(K, G, t, y, r, ring, o); } }
// The windows a row of letters makes in a wall, a letter to each equal bay: "." is none, and fykPane has the rest. Like letters "g" and "h" side by side join. On the door's wall they leave the entrance clear.
export function fykPanes(K: FykKit, fr: string, t0: number, t1: number, y0: number, y1: number, door = false): FykPane[] {
  const B = (t1 - t0) / fr.length, H = y1 - y0, out: FykPane[] = [], keep = fykKeep(K, 0.2);
  for (let i = 0; i < fr.length;) {
    let j = i + 1; const k = fr[i]; if (k === "g" || k === "h") while (j < fr.length && fr[j] === k) j++; const m = t0 + B * (i + j) / 2, W = B * (j - i); i = j; if (k === ".") continue;
    let e = Math.min(0.52, W * 0.36), u = y0 + 0.8, v = Math.min(y1 - 0.36, u + 1.75);
    if (k === "a" || k === "t") { u = y0 + 0.55; v = y1 - 0.4; if (k === "a") v = Math.min(v, u + 2.3); } else if (k === "p") e = Math.min(1.05, W * 0.42); else if (k === "s") { e = Math.min(0.4, W * 0.32); u = Math.max(u, v - 0.95); } else if (k === "h") { e = W / 2 - 0.16; u = Math.max(y0 + 0.3, v - 1.05); } else if (k === "g") { e = W / 2 - 0.14; u = y0 + 0.22; v = y1 - 0.28; } else if (k === "x") e = Math.min(0.46, (W - 1) / 2); else if (k === "l") { e = Math.min(0.95, W * 0.4); u = y0 + 0.15; v = y1 - 0.5; } else if (k === "d") { e = Math.min(0.62, W * 0.38); u = y0 + 0.1; v = Math.min(y1 - 0.35, y0 + 2.3); } else if (k === "o") { e = Math.min(0.36, W * 0.3, H * 0.3); u = y0 + H * 0.56 - e; v = u + 2 * e; }
    if (door && u < K.ky) { if (k === "g" || k === "h") { for (const [a, z] of fykLess(m - e, m + e, [keep], u, v)) if (z - a > 0.6) out.push({ a, z, u, v, k }); continue; } let c = m; const r = e + (k === "x" ? 0.45 : 0.1); if (c + r > keep.a && c - r < keep.z) c = c < K.pd ? keep.a - r : keep.z + r; if (c - r < t0 + 0.1 || c + r > t1 - 0.1 || out.some((q) => q.z + 0.25 > c - r && q.a - 0.25 < c + r)) continue; out.push({ a: c - e, z: c + e, u, v, k }); continue; }
    if (e > 0.17 && v - u > 0.3) out.push({ a: m - e, z: m + e, u, v, k });
  }
  return out;
}
export interface FykSpec { k?: FykSkin; fr?: string; sd?: string; parts?: string; top?: number; rows?: number; levels?: readonly number[]; base?: number; bh?: number; frame?: number; bare?: boolean }
// Puts down a box with a front and a back wall as one that hides what is behind it (chunkcull.ts), kept to the lot's own lines. One before an entrance that stands back is left out, since its ground floor is open.
export function fykSolid(K: FykKit, parts: string, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number) {
  p0 = Math.max(0, p0); p1 = Math.min(K.w, p1); n0 = Math.max(0, n0) + 0.1; if (!parts.includes("f") || !parts.includes("b") || y1 < 3 || p1 - p0 < 1 || n1 - n0 < 2 || (K.open && y0 < 1 && n0 < K.N)) return;
  solidMass([[p0, n1], [p1, n1], [p1, n0], [p0, n0]].map(([p, n]) => sbPt(K.F, p, -n)), y0, y1);
}
// A solid with walls. `fr` is its front's windows, storey by storey from the foot with "/" between (the last goes on up), and `sd` those of an end on a street. An end over a gap and the back have small ones. `rows` storeys, or the heights `levels` between them.
// `top` closes it with a flat roof of that colour, and `base` paints a band `bh` tall round its foot. Its front has the opening of a recessed entrance.
export function fykMass(K: FykKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c: number, o: FykSpec = {}) {
  n0 = fykOut(K, y0, n0); p0 = fykLo(K, p0, 0, n0); p1 = fykHi(K, p1, 0, n0); if (p1 - p0 < 0.2 || n1 - n0 < 0.2 || y1 - y0 < 0.05) return; fykTop(K, y1);
  const k = o.k ?? K.skin, parts = o.parts ?? "fblr", F = K.F, rows = o.rows ?? (o.levels ? o.levels.length + 1 : 1), ys = o.levels ? [y0, ...o.levels, y1] : Array.from({ length: rows + 1 }, (_, i) => y0 + (y1 - y0) * i / rows), tall = ys[1] - ys[0] > 2, bh = o.bh ?? 0.75, C = entryCut(K.b);
  // A side's windows on every storey with the height for them; the stub of wall under a parapet or a room up top stays plain.
  const each = (r: string) => (tall ? ys.slice(1).map((y, i) => (y - ys[i] > 2.2 ? r : ".")).join("/") : ".");
  const all = (fr: string, t0: number, t1: number, door: boolean) => { const L = fr.split("/"), H: FykPane[] = []; for (let r = 0; r < rows; r++) H.push(...fykPanes(K, L[Math.min(r, L.length - 1)], t0, t1, ys[r], ys[r + 1], door && r === 0)); return H; };
  if (parts.includes("f")) {
    n0 += fykInset(K, "f", n0, p0, p1, y0, y1); const door = Math.abs(n0 - K.N) < 0.13 && y0 < 1, cut = door && C && !K.open ? { a: K.pd - K.lane, z: K.pd + K.lane, u: 0, v: C.y1, k: "" } : undefined, H = all(o.fr ?? ".", p0, p1, door), holes = door ? [...H, fykKeep(K)] : H;
    fykSkinQ(F, p0, p1, -n0, y0, y1, c, k, cut); fykHead(F, p0, p1, -n0, y1); if (!o.bare) fykClad(K, F, p0, p1, y0 + (o.base === undefined ? 0 : bh), y1, -n0, c, k, holes); for (const h of H) fykPane(K, F, -n0, h, c, false, o.frame);
    if (o.base !== undefined) for (const [a, z] of fykLess(p0, p1, [...(door ? [fykKeep(K)] : []), ...H.filter((h) => h.k === "d" || h.k === "g")], y0, y0 + bh)) sbQ(F, a, z, -n0 + 0.014, y0, y0 + bh, o.base);
  }
  for (const e of [0, 1] as const) if (parts.includes(e ? "r" : "l")) {
    const S = fykEnd(K, e), x = (e ? p1 : p0) + fykInset(K, e ? "r" : "l", e ? p1 : p0, n0, n1, y0, y1), at = e ? x - K.w : -x, edge = e ? p1 > K.w - 0.5 : p0 < 0.5, fl = K.ends[e], party = edge && fl === "party", len = n1 - n0;
    const fr = !edge || party || len < 1.6 ? "." : fl === "street" ? o.sd ?? each("w.".repeat(sbRound(len / 3.6, 1, 4)).slice(0, -1)) : len > 4 ? each("..w.") : ".", H = all(fr, n0, n1, false);
    fykSkinQ(S, n0, n1, at, y0, y1, shade(c, 0.95), k); fykHead(S, n0, n1, at, y1); if (edge && fl === "street" && !o.bare) fykClad(K, S, n0, n1, y0 + (o.base === undefined ? 0 : bh), y1, at, shade(c, 0.95), k, H); if (o.base !== undefined && !party) sbQ(S, n0, n1, at + 0.014, y0, y0 + bh, shade(o.base, 0.95));
    for (const h of H) if (fl === "street") fykPane(K, S, at, h, shade(c, 0.95), false, o.frame); else fykFine(K, () => fykPane(K, S, at, h, shade(c, 0.95), true));
  }
  if (parts.includes("b")) { n1 += fykInset(K, "b", n1, p0, p1, y0, y1); const B = fykFace(K, p1, n1, p0, n1); fykSkinQ(B, 0, B.L, 0, y0, y1, shade(c, 0.93), k); fykHead(B, 0, B.L, 0, y1); if (tall) fykFine(K, () => { const m = sbRound(B.L / 8, 1, 2); let r = rows - 1; while (r > 0 && ys[r + 1] - ys[r] < 2.4) r--; for (let i = 0; i < m; i++) { const t = B.L * (i + 0.5) / m; sbPic(B, t - 0.5, t + 0.5, 0.03, ys[r] + 0.9, ys[r] + 2.3, K.win, shade(c, 0.93), K.cell++); } }); }
  if (o.top !== undefined) sbFlat(F, p0, p1, -n1, -n0, y1, o.top);
  fykSolid(K, parts, p0, p1, n0, n1, y0, y1);
}

// ---- curves ------------------------------------------------------------------------------------------
// A bow's path over the wall at n from p0 to p1, `out` deep at its middle, in m stretches.
export const fykBow = (p0: number, p1: number, n: number, out: number, m = 5): FykPath => Array.from({ length: m + 1 }, (_, i) => { const u = i / m * 2 - 1; return [p0 + (p1 - p0) * i / m, n - out * (1 - u * u)] as const; });
// An arc round (p, n) with radii rp and rn from angle f0 to f1 in degrees: 0 is its left (the least p), 90 its front, 180 its right and 270 its back.
export const fykArc = (p: number, n: number, rp: number, rn: number, f0: number, f1: number, m: number): FykPath => Array.from({ length: m + 1 }, (_, i) => { const f = (f0 + (f1 - f0) * i / m) * Math.PI / 180; return [p - Math.cos(f) * rp, n - Math.sin(f) * rn] as const; });
// A box's front corners rounded: from (p0, n1) round to (p1, n1), its front at n0, with corners of radii r0 and r1 in m stretches each (0: square).
export const fykRounded = (p0: number, p1: number, n0: number, n1: number, r0: number, r1: number, m = 3): FykPath => [[p0, n1], ...(r0 ? fykArc(p0 + r0, n0 + r0, r0, r0, 0, 90, m) : [[p0, n0] as const]), ...(r1 ? fykArc(p1 - r1, n0 + r1, r1, r1, 90, 180, m) : [[p1, n0] as const]), [p1, n1]];
// The path kept inside what the pavement and the lot allow for a piece whose foot is at y.
export const fykFit = (K: FykKit, P: FykPath, y: number): FykPath => P.map(([p, n]) => { const q = fykOut(K, y, n); return [Math.max(fykLo(K, -9, y, q), Math.min(fykHi(K, 99, y, q), p)), q] as const; });
// The path moved out by e, for an eave or a rail.
export function fykGrow(P: FykPath, e: number): FykPath {
  const m9 = P.length - 1, ring = m9 > 2 && Math.hypot(P[0][0] - P[m9][0], P[0][1] - P[m9][1]) < 1e-6;   // (A path that closes turns at its ends as at every other point.)
  return P.map((_, i) => { const a = P[i ? i - 1 : ring ? m9 - 1 : 0], b = P[i], c = P[i < m9 ? i + 1 : ring ? 1 : m9], N = (u: readonly [number, number], v: readonly [number, number]) => { const L = Math.hypot(v[0] - u[0], v[1] - u[1]); return L < 1e-6 ? null : [(v[1] - u[1]) / L, -(v[0] - u[0]) / L]; }, x = N(a, b), y = N(b, c), s = x ?? y!, t = y ?? x!, m = [s[0] + t[0], s[1] + t[1]], k = 2 / Math.max(0.6, m[0] * m[0] + m[1] * m[1]); return [b[0] + m[0] * k * e, b[1] + m[1] * k * e] as const; });
}
export interface FykCurveSpec { fr?: string | ((i: number, face: number) => string); rows?: number; levels?: readonly number[]; k?: FykSkin; frame?: number; base?: number; bh?: number; to?: FykPath }
// A wall along a path from y0 to y1. `fr` is a letter for each of its stretches, storey by storey with "/" between, or gives a stretch's letters by its number and how squarely it faces the street (1 to -1). Its windows fill their stretch. With `to` it leans: that is the path of its head.
// The strip that joins the end of a curved wall, which is kept a little inside the lot, to the end wall on the lot's line behind it.
export function fykSeal(K: FykKit, P: FykPath, y0: number, y1: number, c: number) {
  for (const [p, n] of [P[0], P[P.length - 1]]) if (n > 0.1) for (const e of [0, K.w]) if (Math.abs(p - e) > 0.005 && Math.abs(p - e) < 0.07) fykQuad(K, [Math.min(p, e), n + 0.002, y0], [Math.max(p, e), n + 0.002, y0], [Math.max(p, e), n + 0.002, y1], [Math.min(p, e), n + 0.002, y1], [0, -1, 0], shade(c, 0.95));
}
export function fykCurve(K: FykKit, P: FykPath, y0: number, y1: number, c: number, o: FykCurveSpec = {}) {
  // (A foot band on a stretch at a party wall stays inside it.)
  P = fykFit(K, P, y0).map(([p, n]) => [Math.max(K.ends[0] === "street" ? -9 : 0.02, Math.min(K.w + (K.ends[1] === "street" ? 9 : -0.02), p)), n] as const); fykTop(K, y1); const rows = o.rows ?? (o.levels ? o.levels.length + 1 : 1), ys = o.levels ? [y0, ...o.levels, y1] : Array.from({ length: rows + 1 }, (_, i) => y0 + (y1 - y0) * i / rows);
  fykSeal(K, P, y0, y1, c);
  for (let i = 0; i + 1 < P.length; i++) {
    const [a, b] = [P[i], P[i + 1]], G = fykFace(K, a[0], a[1], b[0], b[1]), face = -G.on; if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.05) continue; const col = shade(c, 0.93 + 0.07 * Math.max(0, face));
    if (o.to) { const A = o.to[i], B = o.to[i + 1]; fykQuad(K, [a[0], a[1], y0], [b[0], b[1], y0], [B[0], B[1], y1], [A[0], A[1], y1], [G.oa * K.F.da, G.on, (Math.hypot(A[0] - B[0], A[1] - B[1]) < G.L ? 0.3 : -0.3)], col); continue; }
    fykSkinQ(G, 0, G.L, 0, y0, y1, col, o.k ?? K.skin); if (o.base !== undefined) sbQ(G, 0, G.L, 0.014, y0, y0 + (o.bh ?? 0.75), o.base);
    const L = (typeof o.fr === "function" ? o.fr(i, face) : (o.fr ?? ".").split("/").map((q) => q[i % q.length]).join("/")).split("/");
    for (let r = 0; r < rows; r++) { const k = L[Math.min(r, L.length - 1)]; if (k === "." || !k || G.L < 0.55) continue; const u0 = ys[r], v0 = ys[r + 1], e = k === "g" || k === "h" ? 0.06 : k === "w" || k === "a" ? Math.max(G.L * 0.12, G.L / 2 - 0.55) : 0.14; if (k === "o" || k === "s") { for (const h of fykPanes(K, k, 0, G.L, u0, v0)) fykPane(K, G, 0, h, col, false, o.frame); continue; }
      const h: FykPane = { a: e, z: G.L - e, u: k === "g" || k === "d" ? u0 + 0.2 : k === "h" ? v0 - 1.5 : u0 + 0.72, v: v0 - 0.38, k: k === "h" ? "g" : k }; fykPane(K, G, 0, h, col, face < 0.3, o.frame); }
  }
}
// A lid over a path about the middle (p, n): rings at a share k of the path and y m over y0. [[1, 0], [0, 1.2]] is a cone, and more rings make a dome, a bell or an awning. `e` moves its eaves out, `edge` gives them a band `th` tall in that colour, and `alt` a second colour for every other stretch.
// Its last ring is closed level. For a coping, whose middle stays open, `in` is the height its inner wall goes down to, in the colour `ic`. `back` closes the open back of a half lid down to that height.
export function fykLid(K: FykKit, P: FykPath, mid: readonly [number, number], y0: number, rings: readonly (readonly [k: number, y: number])[], c: number, o: { e?: number; edge?: number; th?: number; alt?: number; under?: boolean; ue?: number; back?: number; in?: number; ic?: number } = {}) {
  const k9 = rings[rings.length - 1][0]; if (k9 > 0.01 && o.in === undefined) rings = [...rings, [0, rings[rings.length - 1][1]]];
  // (An open path's lid that is all but flat is closed along its back, so no slit shows there.)
  const back = o.back !== undefined ? o.back - 0.12 : Math.hypot(P[0][0] - P[P.length - 1][0], P[0][1] - P[P.length - 1][1]) > 0.1 && rings.every(([, y]) => y < 0.06) && Math.max(Math.abs(P[0][1] - mid[1]), Math.abs(P[P.length - 1][1] - mid[1])) < 0.05 ? y0 - 0.02 : undefined;
  const Q = fykFit(K, fykGrow(P, o.e ?? 0.18), y0), th = o.edge === undefined ? 0 : o.th ?? 0.16, at = (i: number, r: number): FykP => [mid[0] + (Q[i][0] - mid[0]) * rings[r][0], mid[1] + (Q[i][1] - mid[1]) * rings[r][0], y0 + th + rings[r][1]]; fykTop(K, y0 + th + rings[rings.length - 1][1]);
  for (let i = 0; i + 1 < Q.length; i++) {
    const a = Q[i], b = Q[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.03) continue; const hp = (b[1] - a[1]) / L, hn = -(b[0] - a[0]) / L, col = o.alt !== undefined && i % 2 ? o.alt : shade(c, i % 2 ? 0.96 : 1.03);
    for (let r = 1; r < rings.length; r++) { const dy = rings[r][1] - rings[r - 1][1], dk = rings[r - 1][0] - rings[r][0], R = Math.max(0.3, Math.hypot((a[0] + b[0]) / 2 - mid[0], (a[1] + b[1]) / 2 - mid[1])), h: FykP = [hp * dy, hn * dy, dk * R]; if (rings[r - 1][0] > 0.01) fykTri(K, at(i, r - 1), at(i + 1, r - 1), at(i + 1, r), h, col); if (rings[r][0] > 0.01) fykTri(K, at(i, r - 1), at(i + 1, r), at(i, r), h, col); }
    if (th) fykQuad(K, [a[0], a[1], y0], [b[0], b[1], y0], [b[0], b[1], y0 + th], [a[0], a[1], y0 + th], [hp, hn, 0], o.edge!); if (o.under !== false) fykFine(K, () => fykTri(K, [a[0], a[1], y0], [b[0], b[1], y0], [mid[0], mid[1], y0], [0, 0, -1], o.ue ?? shade(o.edge ?? c, 0.65)));
    if (o.in !== undefined) { const r = rings.length - 1, A = at(i, r), B = at(i + 1, r); fykQuad(K, [A[0], A[1], o.in], [B[0], B[1], o.in], B, A, [-hp, -hn, 0], shade(o.ic ?? c, 0.88)); }
  }
  if (o.in !== undefined) for (const i of [0, Q.length - 1]) { const A = at(i, rings.length - 1); fykQuad(K, [Q[i][0], Q[i][1], o.in], [A[0], A[1], o.in], A, [Q[i][0], Q[i][1], y0], [0, 1, 0], shade(o.ic ?? c, 0.88)); }
  if (back !== undefined) { const m = Q.length - 1, inn = 0.03 + (o.e ?? 0.18) * 0.15; let A: FykP = [Q[0][0], Q[0][1] - inn, back], B: FykP = [Q[m][0], Q[m][1] - inn, back];   // (It begins a little lower and a few cm in, so no slit shows over the roof behind, and lids laid on each other close in planes of their own.)
    for (let r = 0; r < rings.length; r++) { if (r && Math.abs(rings[r][1] - rings[r - 1][1]) < 0.003) continue; const set = ([p, n, y]: FykP): FykP => [p, n - inn, y], C = set(at(0, r)), D = set(at(m, r)); if (rings[r][0] > 0.01) fykQuad(K, A, B, D, C, [0, 1, 0], shade(c, 0.8)); else fykTri(K, A, B, C, [0, 1, 0], shade(c, 0.8)); [A, B] = [C, D]; } }
}
export const FYK_DOME: readonly (readonly [number, number])[] = [[1, 0], [0.88, 0.45], [0.55, 0.85], [0, 1]];
export const fykRings = (h: number, R: readonly (readonly [number, number])[] = FYK_DOME) => R.map(([k, y]) => [k, y * h] as const);
// A deck or a balcony: a slab `th` thick with its floor at y, from the wall's line at `nw` out to a path that begins and ends there, with a rail round it. `kind` and `h` are fykRail's. `lit` lights its underside.
export function fykDeck(K: FykKit, P: FykPath, nw: number, y: number, o: { th?: number; c?: number; floor?: number; kind?: FykRailKind | null; h?: number; rail?: number; lit?: boolean; under?: number; gate?: FykPane } = {}) {
  // (The floor goes on 3 cm behind the wall's line, so no slit shows along the foot of the wall.)
  const in0 = P.every(([, n]) => n < nw + 0.02) ? 0.03 : 0, back = (n: number) => (Math.abs(n - nw) < 0.02 ? nw + in0 : n);
  const th = o.th ?? 0.18, c = o.c ?? K.white, y0 = y - th, Q = fykFit(K, P, y0), m = (Q[0][0] + Q[Q.length - 1][0]) / 2; fykTop(K, y);
  for (let i = 0; i + 1 < Q.length; i++) { const [a, b] = [Q[i], Q[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.03) continue; fykQuad(K, [a[0], a[1], y0], [b[0], b[1], y0], [b[0], b[1], y], [a[0], a[1], y], [(b[1] - a[1]) / L, -(b[0] - a[0]) / L, 0], c);
    if (Math.abs(a[1] - nw) + Math.abs(b[1] - nw) > 0.02) { fykTri(K, [a[0], back(a[1]), y], [b[0], back(b[1]), y], [m, nw + in0, y], [0, 0, 1], o.floor ?? shade(c, 0.86)); fykTri(K, [a[0], a[1], y0], [b[0], b[1], y0], [m, nw, y0], [0, 0, -1], o.lit ? FYK_WARM : o.under ?? shade(c, 0.66), o.lit ? FYK_GLOW : undefined); } }
  if (o.kind !== null) fykRail(K, Q, y, o.kind ?? "iron", o.rail ?? (o.kind === "solid" ? c : K.iron), o.h);
}
export type FykRailKind = "iron" | "deck" | "solid" | "glass";
// A rail along a path, its foot at y: "iron" with balusters and a scrolled band, "deck" with a thin bar between posts as on a ship, "solid" a parapet, or "glass". Its top bar stays from afar.
export function fykRail(K: FykKit, P: FykPath, y: number, kind: FykRailKind, c: number, h = kind === "solid" ? 0.95 : 0.98) {
  const Q = fykGrow(P, -0.05); let run = 9; for (let i = 0; i + 1 < Q.length; i++) {
    const [a, b] = [Q[i], Q[i + 1]], G = fykFace(K, a[0], a[1], b[0], b[1]), L = G.L; if (L < 0.12) continue; const both = (t0: number, t1: number, u: number, v: number, o = 0) => { sbQ(G, t0, t1, o, u, v, c); sbWall(G, t0, o - 0.03, t1, o - 0.03, 0, -1, u, v, shade(c, 0.92)); };
    if (kind === "solid") { sbQ(G, 0, L, 0, y, y + h, c); sbWall(G, 0, -0.1, L, -0.1, 0, -1, y, y + h, shade(c, 0.88)); sbFlat(G, 0, L, -0.1, 0, y + h, shade(c, 1.05)); continue; }
    if (kind === "glass") { sbQ(G, 0, L, 0, y + 0.05, y + h - 0.08, 0xa9cdd2); fykFine(K, () => sbWall(G, 0, -0.03, L, -0.03, 0, -1, y + 0.05, y + h - 0.08, 0x9cc0c6)); both(0, L, y + h - 0.08, y + h); continue; }
    sbQ(G, 0, L, 0, y + h - 0.1, y + h, c); fykFine(K, () => { for (const [u, v] of kind === "iron" ? [[h - 0.1, h], [h * 0.56, h * 0.7]] : [[h - 0.1, h]]) sbWall(G, 0, 0, L, 0, 0, -1, y + u, y + v, shade(c, 0.92));   // (its back)
      const q = kind === "iron" ? (K.many ? 1.4 : 1.05) : 2.4, n = sbRound(L / q, 1, 8);
      if (kind === "deck") both(0, L, y + h * 0.48, y + h * 0.48 + 0.05); else sbQ(G, 0, L, 0.012, y + h * 0.56, y + h * 0.7, c);
      run += L; for (let j = i ? 1 : 0; j <= n; j++) { if (n === 1 && j && i + 2 < Q.length && run < q) continue; run = 0; const t = Math.max(0.03, Math.min(L - 0.03, L * j / n)); both(t - 0.025, t + 0.025, y, y + h - 0.1, 0.006); }   // (Short stretches of a bow share their posts.)
    });
  }
}
// A straight balcony's path: from the wall at nw out to `no` over p0..p1.
export const fykStrait = (p0: number, p1: number, nw: number, no: number): FykPath => [[p0, nw], [p0, no], [p1, no], [p1, nw]];

// ---- roofs -------------------------------------------------------------------------------------------
export interface FykRoofSpec { fo?: number; bo?: number; e0?: number; e1?: number; th?: number; c?: number; edge?: number; end?: number | null; back?: boolean; k?: FykSkin; wins?: FykPane[]; riser?: number; glass?: boolean; lines?: "seam" | "rows" | "none"; base?: number; wall?: number; stripe?: number; under?: number; inner?: boolean }
// A roof whose profile is the points `line` ([x, the wall's top there]), drawn out from l0 to l1: along the depth ("N": x is p) or along the street ("P": x is n). A step straight up in the line is a wall, or glass (`glass`). Its slopes run on past the line's two ends by e0 and e1,
// and past l0 and l1 by `fo` and `bo`. Its two ends are walls of colour `end` (null: open) down to `base`, with windows `wins` in the front one. `stripe` paints every other stretch along l in a second colour, and `inner` draws the inner side of the two end walls, for a lid over an open floor. Its thickness and underside are drawn. A slope down to the yard has neither underside nor lines.
export function fykRoof(K: FykKit, ax: "N" | "P", line: FykLine, l0: number, l1: number, o: FykRoofSpec = {}) {
  const c = o.c ?? K.roof, edge = o.edge ?? K.white, th = o.th ?? 0.18, P = (x: number, l: number, y: number): FykP => (ax === "N" ? [x, l, y] : [l, x, y]), m = line.length - 1, yb = o.base ?? Math.min(line[0][1], line[m][1]), L = line.map((q) => [q[0], q[1]] as [number, number]), front = ax === "N";
  const eave = Math.min(line[0][1], line[m][1]); let f = front ? fykOut(K, eave - 0.2, l0 - (o.fo ?? 0.4)) : fykLo(K, l0 - (o.fo ?? 0.3), eave), g = front ? Math.min(l1 + (o.bo ?? 0.25), K.rear) : fykHi(K, l1 + (o.bo ?? 0.3), eave);
  for (const [i, j, e, k] of [[0, 1, o.e0 ?? 0.3, -1], [m, m - 1, o.e1 ?? 0.3, 1]]) { const [x, y] = line[i], s = (line[j][1] - y) / (line[j][0] - x || 1), x2 = front ? (k < 0 ? fykLo(K, x - e, y - 0.3, f) : fykHi(K, x + e, y - 0.3, f)) : k < 0 ? fykOut(K, y - 0.3, x - e) : Math.min(x + e, K.rear); if (Math.abs(line[j][0] - x) > 0.02) L[i] = [x2, y + (x2 - x) * s]; }
  // (Its fasciae and its end walls keep out of the planes that other boards lie in.)
  { const lo = Math.min(...L.map((q) => q[1])), hi = Math.max(...L.map((q) => q[1])) + th; f += fykInset(K, front ? "f" : "l", f, L[0][0], L[m][0], lo, hi); g += fykInset(K, front ? "b" : "r", g, L[0][0], L[m][0], lo, hi);
    for (const [i, k] of [[0, front ? "l" : "f"], [m, front ? "r" : "b"]] as const) { const [x, y] = L[i], j = i ? m - 1 : 1; if (Math.abs(line[j][0] - line[i][0]) < 0.02) continue; const e = fykInset(K, k, x, f, g, y, y + th); L[i] = [x + e, y + e * (line[j][1] - line[i][1]) / (line[j][0] - line[i][0])]; } }
  fykTop(K, Math.max(...line.map((q) => q[1])) + th);
  for (let i = 0; i < m; i++) {
    const [x0, y0] = L[i], [x1, y1] = L[i + 1], dx = x1 - x0, dy = y1 - y0, h = P(-dy, 0, dx); if (Math.abs(dx) < 0.02) {   // a riser
      const lo = Math.min(y0, y1) + th - 0.02, hi = Math.max(y0, y1) + th; if (hi - lo < 0.05) continue; fykQuad(K, P(x0, l0, lo), P(x0, l1, lo), P(x0, l1, hi), P(x0, l0, hi), h, o.riser ?? K.wall);
      if (o.glass && hi - lo > 0.5) { const G = front ? (dy > 0 ? fykFace(K, x0, l1, x0, l0) : fykFace(K, x0, l0, x0, l1)) : dy > 0 ? fykFace(K, l0, x0, l1, x0) : fykFace(K, l1, x0, l0, x0); fykPane(K, G, 0, { a: 0.25, z: l1 - l0 - 0.25, u: lo + 0.14, v: hi - th - 0.16, k: "g" }, 0xffffff); } continue;
    }
    const rear = !front && i === m - 1 && m > 1 && dy < 0, col = shade(c, i % 2 ? 0.95 : 1.03), len = Math.hypot(dx, dy), G = g - f, ns = o.stripe === undefined ? 1 : sbRound(G / 1.3, 3, 11);
    for (let j = 0; j < ns; j++) { const a = f + G * j / ns, z = f + G * (j + 1) / ns; fykQuad(K, P(x0, a, y0 + th), P(x1, a, y1 + th), P(x1, z, y1 + th), P(x0, z, y0 + th), h, j % 2 ? o.stripe! : col); }
    fykQuad(K, P(x0, f, y0), P(x1, f, y1), P(x1, f, y1 + th), P(x0, f, y0 + th), P(0, -1, 0), edge); fykFine(K, () => { fykQuad(K, P(x0, g, y0), P(x1, g, y1), P(x1, g, y1 + th), P(x0, g, y0 + th), P(0, 1, 0), shade(edge, 0.92)); if (!rear) fykQuad(K, P(x0, f, y0), P(x1, f, y1), P(x1, g, y1), P(x0, g, y0), P(dy, 0, -dx), o.under ?? shade(edge, 0.62)); });
    const at = (u: number, l: number, e: number) => P(x0 + dx * u - dy / len * e, l, y0 + dy * u + th + dx / len * e), lines = o.lines ?? (o.stripe !== undefined ? "none" : "rows"); if (len > 0.9 && lines !== "none" && !rear) fykFine(K, () => {
      if (lines === "seam") { const n = sbRound(G / (m > 2 ? 3.4 : 2.4), 2, 5); for (let j = 1; j < n; j++) { const l = f + G * j / n; fykQuad(K, at(0.01, l - 0.04, 0.024), at(0.99, l - 0.04, 0.024), at(0.99, l + 0.04, 0.024), at(0.01, l + 0.04, 0.024), h, shade(col, 0.82)); } }
      else { const n = sbRound(len / 1.5, 1, 4), e = 0.05 / len; for (let j = 1; j < n; j++) fykQuad(K, at(j / n - e, f, 0.02), at(j / n + e, f, 0.02), at(j / n + e, g, 0.02), at(j / n - e, g, 0.02), h, shade(col, 0.82)); } });
  }
  for (const [i, k] of [[0, -1], [m, 1]]) if (Math.abs(line[i][0] - line[i ? i - 1 : 1][0]) > 0.02) { const [x, y] = L[i]; fykQuad(K, P(x, f, y), P(x, g, y), P(x, g, y + th), P(x, f, y + th), P(k, 0, 0), shade(edge, 0.96)); }
  const end = o.end ?? K.wall;
  // (Where the lot line sets the roof or its end walls in from the walls below, a strip is carried down behind those walls, so no gap shows between them. There is none before the front's wall, which stands at `wall` where the design sets it back.)
  const lap = 0.45, n0 = Math.max(0.02, K.open && yb < K.h1 + 0.2 ? K.N + 0.02 : 0, o.wall ?? 0), near = (x: number) => (x > 0.004 && x < 0.3) || (x > K.w - 0.3 && x < K.w - 0.004), rear = (x: number) => x > K.d - 0.2 && x < K.d - 0.004;
  if (front) for (const [i, k] of [[0, -1], [m, 1]]) { const x = line[i][0], v = L[i][0] - k * 0.02; if (near(L[i][0]) && ((x - L[i][0]) * k > 0.01 || near(x)) && l1 - Math.max(l0, n0) > 0.2) fykQuad(K, P(v, Math.max(l0, n0), yb - lap), P(v, l1, yb - lap), P(v, l1, L[i][1] + 0.02), P(v, Math.max(l0, n0), L[i][1] + 0.02), P(k, 0, 0), shade(end, 0.95)); }
  else if (o.end !== null && rear(L[m][0]) && Math.abs(line[m][0] - line[m - 1][0]) > 0.02) fykQuad(K, P(L[m][0] - 0.02, l0, yb - lap), P(L[m][0] - 0.02, l1, yb - lap), P(L[m][0] - 0.02, l1, L[m][1] + 0.02), P(L[m][0] - 0.02, l0, L[m][1] + 0.02), P(1, 0, 0), shade(end, 0.95));
  if (o.end === null) return;
  for (const [l, k, q] of [[l0, front ? "f" : "l", -1], [l1, front ? "b" : "r", 1]] as const) {
    if (q > 0 && front && o.back === false) continue; const hi = Math.max(...line.map((v) => v[1])), l2 = q < 0 ? Math.max(l, f) : Math.min(l, g), at = l2 + fykInset(K, k, l2, line[0][0], line[m][0], yb, hi), col = shade(end, front && q < 0 ? 1 : 0.95);
    const u = at - q * 0.02; if (front && q > 0 && rear(at)) fykQuad(K, P(line[0][0], u, yb - lap), P(line[m][0], u, yb - lap), P(line[m][0], u, yb + 0.02), P(line[0][0], u, yb + 0.02), P(0, 1, 0), col);
    if (!front && near(at) && line[m][0] - Math.max(line[0][0], n0) > 0.2) { const x = Math.max(line[0][0], n0); fykQuad(K, P(x, u, yb - lap), P(line[m][0], u, yb - lap), P(line[m][0], u, yb + 0.02), P(x, u, yb + 0.02), P(0, q, 0), col); }
    for (let i = 0; i < m; i++) { const [x0, y0] = line[i], [x1, y1] = line[i + 1]; if (x1 - x0 < 0.02) continue; if (y0 - yb > 0.01) fykTri(K, P(x0, at, yb), P(x0, at, y0), P(x1, at, y1), P(0, q, 0), col); if (y1 - yb > 0.01) fykTri(K, P(x0, at, yb), P(x1, at, yb), P(x1, at, y1), P(0, q, 0), col); if (o.inner && y1 - yb > 0.01) { fykTri(K, P(x0, at, yb), P(x1, at, yb), P(x1, at, y1), P(0, -q, 0), shade(col, 0.8)); if (y0 - yb > 0.01) fykTri(K, P(x0, at, yb), P(x0, at, y0), P(x1, at, y1), P(0, -q, 0), shade(col, 0.8)); } }
    if (front && q < 0) for (const h of o.wins ?? []) fykPane(K, K.F, -at, h, col);
  }
}
export const fykGable = (a: number, z: number, y: number, rise: number, at = 0.5, dz = 0): FykLine => [[a, y], [a + (z - a) * at, y + rise], [z, y + dz]];
export const fykGambrel = (a: number, z: number, y: number, rise: number): FykLine => [[a, y], [a + (z - a) * 0.18, y + rise * 0.62], [(a + z) / 2, y + rise], [z - (z - a) * 0.18, y + rise * 0.62], [z, y]];
export const fykBarrel = (a: number, z: number, y: number, rise: number, n = 6): FykLine => Array.from({ length: n + 1 }, (_, i) => { const f = Math.PI * i / n; return [(a + z) / 2 - Math.cos(f) * (z - a) / 2, y + Math.sin(f) * rise] as const; });
// One sweep of a sail from y at a to y + rise at z, bellied: sag above 0 curves it up early, below 0 late.
export const fykSweep = (a: number, z: number, y: number, rise: number, sag = 0.5, n = 5): FykLine => Array.from({ length: n + 1 }, (_, i) => { const u = i / n; return [a + (z - a) * u, y + rise * u + sag * 4 * u * (1 - u)] as const; });
export const fykWave = (a: number, z: number, y: number, amp: number, waves: number, n = 4): FykLine => Array.from({ length: n * waves + 1 }, (_, i) => [a + (z - a) * i / (n * waves), y + amp * (1 - Math.cos(i / n * Math.PI * 2)) / 2] as const);
// A window in the middle of a gable.
export const fykLoft = (m: number, w: number, u: number, v: number, k = "w"): FykPane[] => [{ a: m - w / 2, z: m + w / 2, u, v, k }];
// A solid whose walls lean: over `lo` at y0 and `hi` at y1. It is a hipped roof, a mansard or a battered base. `lines` draws its rows of slates or its seams near by.
export function fykTaper(K: FykKit, lo: FykBox4, y0: number, hi: FykBox4, y1: number, c: number, o: { parts?: string; top?: number; under?: number; lines?: "seam" | "rows" } = {}) {
  const V = (R: FykBox4, y: number): FykP[] => [[R[0], R[2], y], [R[1], R[2], y], [R[1], R[3], y], [R[0], R[3], y]], A = V(lo, y0), B = V(hi, y1), H: FykP[] = [[0, -1, 0], [1, 0, 0], [0, 1, 0], [-1, 0, 0]], parts = o.parts ?? "frbl"; fykTop(K, y1);
  for (let i = 0; i < 4; i++) if (parts.includes("frbl"[i])) {
    const j = (i + 1) % 4, ax = i % 2 ? 0 : 1, sg = i === 0 || i === 3 ? 1 : -1, lift = (B[i][ax] - A[i][ax]) * sg / (y1 - y0), h: FykP = [H[i][0], H[i][1], lift], col = shade(c, [1, 0.95, 0.92, 0.97][i]), wide = Math.hypot(B[j][0] - B[i][0], B[j][1] - B[i][1]) > 0.03, foot = Math.hypot(A[j][0] - A[i][0], A[j][1] - A[i][1]) > 0.03;
    // (The foot of a slope goes on a little below it, 1.2 cm in, so that no slit shows over the wall it stands on.)
    if (foot && o.under === undefined && lift >= 0) { const s = (q: FykP, z: number): FykP => [q[0] - H[i][0] * 0.012, q[1] - H[i][1] * 0.012, z]; fykQuad(K, s(A[i], y0 - 0.1), s(A[j], y0 - 0.1), s(A[j], y0 + 0.015), s(A[i], y0 + 0.015), H[i], col); }
    if (foot) fykTri(K, A[i], A[j], B[j], h, col); if (wide) fykTri(K, A[i], B[j], B[i], h, col);
    if (o.lines && i !== 2) fykFine(K, () => { const l = Math.hypot(1, lift), off = (q: FykP): FykP => [q[0] + h[0] / l * 0.02, q[1] + h[1] / l * 0.02, q[2] + lift / l * 0.02], mix = (P: FykP, Q: FykP, u: number): FykP => [P[0] + (Q[0] - P[0]) * u, P[1] + (Q[1] - P[1]) * u, P[2] + (Q[2] - P[2]) * u], len = Math.hypot(y1 - y0, lift * (y1 - y0));
      if (o.lines === "rows") { const n = sbRound(len / 1.5, 2, 4), w = 0.05 / len; for (let q = 1; q < n; q++) { const u = q / n; fykQuad(K, off(mix(A[i], B[i], u - w)), off(mix(A[j], B[j], u - w)), off(mix(A[j], B[j], u + w)), off(mix(A[i], B[i], u + w)), h, shade(col, 0.82)); } }
      else { const n = sbRound(Math.hypot(A[j][0] - A[i][0], A[j][1] - A[i][1]) / 2.4, 2, 5); for (let q = 1; q < n; q++) { const u = q / n, w = 0.02 / n; if (wide) fykQuad(K, off(mix(A[i], A[j], u - w)), off(mix(A[i], A[j], u + w)), off(mix(B[i], B[j], u + w)), off(mix(B[i], B[j], u - w)), h, shade(col, 0.82)); } } });
  }
  if (o.top !== undefined) fykQuad(K, B[0], B[1], B[2], B[3], [0, 0, 1], o.top); if (o.under !== undefined) fykQuad(K, A[0], A[1], A[2], A[3], [0, 0, -1], o.under);
}
// A hipped roof over R, whose eaves pass it by e and whose ridge is `rise` over them. `cut` under 1 stops it short with a flat top, which it returns.
export function fykHip(K: FykKit, R: FykBox4, y: number, rise: number, e: number, c = K.roof, edge = K.white, cut = 1, lines: "seam" | "rows" = "rows"): FykBox4 {
  const n0 = fykOut(K, y, R[2] - e), lo: FykBox4 = [fykLo(K, R[0] - e, y, n0), fykHi(K, R[1] + e, y, n0), n0, Math.min(R[3] + e, K.rear)], r = (Math.min(lo[1] - lo[0], lo[3] - lo[2]) / 2) * cut, hi: FykBox4 = [lo[0] + r, lo[1] - r, lo[2] + r, lo[3] - r], t = 0.18;
  // (Where the lot line cuts the eave short, its edge is carried down behind the wall below, so no gap shows between them.)
  const set = (lo[0] > R[0] - 0.004 && R[0] < 0.12 ? "l" : "") + (lo[1] < R[1] + 0.004 && R[1] > K.w - 0.12 ? "r" : ""), m0 = Math.max(lo[2], R[2], 0, K.open && y < K.h1 + 0.2 ? K.N : 0) + 0.02; if (set) fykBox(K, lo[0], lo[1], m0, Math.min(lo[3], R[3]) - 0.02, y - 0.25, y, shade(c, 0.8), set);
  fykTaper(K, lo, y + t, hi, y + t + rise, c, { lines, top: cut < 1 ? shade(c, 0.9) : undefined }); fykBox(K, lo[0], lo[1], lo[2], lo[3], y, y + t, edge, "flr".replace(/[lr]/g, (q) => (set.includes(q) ? "" : q))); if (set) fykBox(K, lo[0], lo[1], lo[2], lo[3], y, y + t, shade(c, 0.8), set); fykFine(K, () => fykBox(K, lo[0], lo[1], lo[2], lo[3], y, y + t, edge, "bu")); return hi;
}
// A flat roof over R at y inside a parapet `ph` tall and 0.2 thick, of colour c with a coping `cap`. The walls under it stop at y. Its front stands at R's, or `out` before it.
export function fykParapet(K: FykKit, R: FykBox4, y: number, ph: number, c: number, cap = K.line, o: { out?: number; parts?: string; cope?: number } = {}) {
  const [p0, p1, n0, n1] = R, f = fykOut(K, y, n0 - (o.out ?? 0)), t = 0.2, parts = o.parts ?? "flrb"; sbFlat(K.F, p0, p1, -n1, -n0, y + 0.02, K.roof); fykTop(K, y + ph);
  if (f < n0 - 0.01) fykFine(K, () => fykQuad(K, [fykLo(K, p0, y, f), f, y], [fykHi(K, p1, y, f), f, y], [fykHi(K, p1, y, f), n0, y], [fykLo(K, p0, y, f), n0, y], [0, 0, -1], shade(c, 0.7)));
  if (parts.includes("f")) { fykFine(K, () => fykBox(K, p0, p1, f, n0 + t + 0.04, y, y + ph, c, parts.replace(/[^lr]/g, ""))); fykBox(K, p0, p1, f, n0 + t, y, y + ph, c, "f"); fykBox(K, p0 + t, p1 - t, n0, n0 + t, y + 0.02, y + ph, c, "b"); fykBox(K, p0 - 0.05, p1 + 0.05, f - 0.07, n0 + t + 0.04, y + ph, y + ph + (o.cope ?? 0.12), cap, "fblrt", cap); }
  for (const [q, a, z] of [["l", p0, p0 + t], ["r", p1 - t, p1]] as const) if (parts.includes(q)) { fykBox(K, a, z, parts.includes("f") ? n0 + t + 0.04 : n0, n1, y + 0.001, y + ph, c, "lrt", cap); }
  if (parts.includes("b")) fykFine(K, () => { fykBox(K, p0, p1, n1 - t, n1, y, y + ph, c, "b"); fykBox(K, p0 + t, p1 - t, n1 - t, n1, y + 0.02, y + ph, c, "ft", cap); });
}
// Under a roof whose foot stands on the lot's side and back walls, at y over R: where it stands in from a side, that wall leans in at its top to meet it.
export function fykLean(K: FykKit, [p0, p1, , n1]: FykBox4, y: number) {
  const lean = (t0: number, o0: number, t1: number, o1: number, ht: number, ho: number, off: number) => { if (off < 0.2) sbSeam(K.F, t0, o0, t1, o1, ht, ho, y, 0.03, y, Math.max(0, off) + 0.0236); };
  lean(0, 0, 0, -K.d, -1, 0, p0); lean(K.w, 0, K.w, -K.d, 1, 0, K.w - p1); lean(0, -K.d, K.w, -K.d, 0, -1, K.d - n1);
}
// A surface over a grid of points, rows of the same length, the first towards the street, `th` thick: a sail, a canopy or a leaning roof. `h` is roughly which way its upper face looks, and `alt` a second colour for every other stretch along a row.
export function fykSheet(K: FykKit, rows: readonly (readonly FykP[])[], th: number, c: number, o: { edge?: number; under?: number; alt?: number; h?: FykP; lit?: boolean } = {}) {
  const h = o.h ?? [0, 0, 1], l = Math.hypot(...h), dn = (q: FykP): FykP => [q[0] - h[0] / l * th, q[1] - h[1] / l * th, q[2] - h[2] / l * th], n = rows[0].length - 1, m = rows.length - 1, edge = o.edge ?? K.white, neg: FykP = [-h[0], -h[1], -h[2]]; for (const r of rows) for (const q of r) fykTop(K, q[2]);
  const cen: FykP = [0, 1, 2].map((k) => (rows[0][0][k] + rows[0][n][k] + rows[m][0][k] + rows[m][n][k]) / 4) as unknown as FykP, band = (a: FykP, b: FykP) => { if (Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 0.03) return; const mid = [0, 1, 2].map((k) => (a[k] + b[k]) / 2 - cen[k]); fykQuad(K, a, b, dn(b), dn(a), mid as unknown as FykP, edge); };
  for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { const [a, b, d, e] = [rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]]; fykQuad(K, a, b, d, e, h, o.alt !== undefined && j % 2 ? o.alt : shade(c, 0.97 + 0.05 * (j % 2))); fykQuad(K, dn(a), dn(b), dn(d), dn(e), neg, o.under ?? shade(edge, 0.7), o.lit ? FYK_GLOW : undefined); }
  for (let j = 0; j < n; j++) { band(rows[0][j], rows[0][j + 1]); band(rows[m][j], rows[m][j + 1]); } for (let i = 0; i < m; i++) { band(rows[i][0], rows[i + 1][0]); band(rows[i][n], rows[i + 1][n]); }
}

// ---- posts, stairs and what stands on roofs -----------------------------------------------------------
// A square bar between two points. A thin one has no upper face.
export function fykBar(K: FykKit, P: FykP, Q: FykP, th: number, c: number) {
  const v = [Q[0] - P[0], Q[1] - P[1], Q[2] - P[2]], l = Math.hypot(v[0], v[1], v[2]) || 1, e = v.map((q) => q / l), ref = Math.abs(e[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0], x = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  let u = x(e, ref); const m = Math.hypot(u[0], u[1], u[2]); u = u.map((q) => q / m); const w = x(e, u), at = (A: FykP, i: number, j: number): FykP => [0, 1, 2].map((k) => A[k] + (u[k] * i + w[k] * j) * th / 2) as unknown as FykP, C = th < 0.12 ? [[-1, -0.8], [1, -0.8], [0, 1]] : [[-1, -1], [1, -1], [1, 1], [-1, 1]], N = C.length; fykTop(K, Math.max(P[2], Q[2]));   // (A thin one has three sides.)
  for (let i = 0; i < N; i++) { const [a, b] = C[i], [d, f] = C[(i + 1) % N], h = [0, 1, 2].map((k) => u[k] * (a + d) + w[k] * (b + f)) as unknown as FykP; fykQuad(K, at(P, a, b), at(Q, a, b), at(Q, d, f), at(P, d, f), h, shade(c, 0.88 + 0.06 * i)); }
}
// Where posts along the front may stand, clear of the way to the door and inside the lot: one that would stand in the way moves to its edge.
export function fykPostsAt(K: FykKit, ps: readonly number[], th = 0.16, y0 = SB_G): number[] {
  const out: number[] = []; for (const q of ps) { let p = Math.max(th / 2 + 0.06, Math.min(K.w - th / 2 - 0.06, q)); const g = K.lane + 0.14 + th / 2; if (y0 < K.ky && Math.abs(p - K.pd) < g) p = p < K.pd ? K.pd - g : K.pd + g; if (p > th / 2 + 0.05 && p < K.w - th / 2 - 0.05 && !out.some((v) => Math.abs(v - p) < 0.6)) out.push(p); } return out;
}
export const fykSpread = (p0: number, p1: number, n: number) => Array.from({ length: n + 1 }, (_, i) => p0 + (p1 - p0) * i / n);
// A thin column with n its middle: a square post, or with `round` a pipe. Its base and cap are drawn near by.
export function fykPost(K: FykKit, p: number, n: number, y0: number, y1: number, th: number, c: number, round = false, back = false) {
  if (round) { const [x, z] = sbPt(K.F, p, -n); K.s.tubeSeg(x, (y0 + y1) / 2, z, th / 2, y1 - y0, c, 5); } else { fykBox(K, p - th / 2, p + th / 2, n - th / 2, n + th / 2, y0, y1, c, "f"); fykFine(K, () => fykBox(K, p - th / 2, p + th / 2, n - th / 2, n + th / 2, y0, y1, c, back ? "lrb" : "lr")); }
}
// Curved brackets in the plane n either side of a post's head at (p, y), r m long, only near by.
export const fykKnees = (K: FykKit, p: number, n: number, y: number, r: number, c: number) => fykFine(K, () => { for (const k of [-1, 1]) if (p + k * r > 0.06 && p + k * r < K.w - 0.06) { fykTri(K, [p, n, y], [p + k * r, n, y], [p + k * r * 0.3, n, y - r * 0.3], [0, -1, 0], c); fykTri(K, [p, n, y], [p + k * r * 0.3, n, y - r * 0.3], [p, n, y - r], [0, -1, 0], c); } });
export function fykPipe(K: FykKit, p: number, n: number, y0: number, y1: number, r: number, c: number, seg = 4) { const [x, z] = sbPt(K.F, p, -n); K.s.tubeSeg(x, (y0 + y1) / 2, z, r, y1 - y0, c, seg); fykTop(K, y1); }
// A ship's funnel, its foot at y0: raked back by `rake`, an oval `r` by `r * 0.75` with a band of `band` and a black top.
export function fykFunnel(K: FykKit, p: number, n: number, r: number, y0: number, h: number, c: number, band: number, rake = 0.12, seg = 8) {
  const ring = (y: number): FykP[] => Array.from({ length: seg }, (_, i) => { const f = (i + 0.5) / seg * Math.PI * 2; return [p + Math.sin(f) * r, n - Math.cos(f) * r * 0.78 + (y - y0) * rake, y]; }), ys = [y0, y0 + h * 0.42, y0 + h * 0.7, y0 + h * 0.84, y0 + h], cs = [c, band, c, FYK_TAR]; fykTop(K, y0 + h);
  for (let k = 0; k < 4; k++) { const A = ring(ys[k]), B = ring(ys[k + 1]); for (let i = 0; i < seg; i++) { const j = (i + 1) % seg, f = (i + 1) / seg * Math.PI * 2; fykQuad(K, A[i], A[j], B[j], B[i], [Math.sin(f), -Math.cos(f), 0], shade(cs[k], 0.9 + 0.1 * Math.max(0, Math.cos(f)))); } } const T = ring(y0 + h - 0.02); for (let i = 1; i + 1 < seg; i++) fykTri(K, T[0], T[i], T[i + 1], [0, 0, 1], 0x14181c);
}
// A gaff on a mast at (p, n) with its foot at y0: a spar that slants up to one side.
export const fykGaff = (K: FykKit, p: number, n: number, y0: number, [y, l]: readonly [number, number], th: number, c: number) => fykBar(K, [p, n, y0 + y * 0.72], [Math.max(0.08, p + (p + l * 1.4 < K.w - 0.08 ? 1 : -1) * l * 1.4), n, y0 + y * 1.12], th, c);
// A mast without a flag: a pole from y0, `yards` as [height over y0, half length] (a single one is drawn as a gaff, so that the mast never reads as a cross), stays down to `stay` m either side, and a lamp of `lamp` at its head.
export function fykMast(K: FykKit, p: number, n: number, y0: number, h: number, o: { c?: number; r?: number; yards?: readonly (readonly [number, number])[]; stay?: number; lamp?: number } = {}) {
  const c = o.c ?? 0xf0efe8, r = o.r ?? 0.09; fykPipe(K, p, n, y0, y0 + h, r, c, 3); const Y = o.yards ?? [];
  if (Y.length === 1) fykGaff(K, p, n, y0, Y[0], 0.09, c); else for (const [y, l] of Y) fykBar(K, [Math.max(0.08, p - l), n, y0 + y], [Math.min(K.w - 0.08, p + l), n, y0 + y], 0.09, c);
  if (o.stay) fykFine(K, () => { for (const k of [-1, 1]) { const q = Math.max(0.1, Math.min(K.w - 0.1, p + k * o.stay!)); for (const s of [-1, 1]) fykQuad(K, [p, n, y0 + h * 0.94], [q, n, y0 + 0.02], [q + 0.05, n, y0 + 0.02], [p + 0.05, n, y0 + h * 0.94], [0, s, 0], 0x5a6268); } }); if (o.lamp !== undefined) fykLamp(K, p, n, y0 + h, o.lamp);
}
// A ship's lamp, which shines in its own colour after dark: red, green or warm.
export const fykLamp = (K: FykKit, p: number, n: number, y: number, c = FYK_WARM, r = 0.13) => { fykBox(K, p - r, p + r, n - r, n + r, y, y + r * 2.2, c, r > 0.17 ? "flrb" : "flr", c, FYK_GLOW); fykFine(K, () => fykBox(K, p - r * 1.4, p + r * 1.4, n - r * 1.4, n + r * 1.4, y + r * 2.2, y + r * 2.7, FYK_TAR, r > 0.3 ? "ftbu" : "ft")); };
// A flight of an outside stair from (p0, y0) up to (p1, y1), between n0 and n1, with its rail.
export function fykStair(K: FykKit, p0: number, y0: number, p1: number, y1: number, n0: number, n1: number, c: number, o: { rail?: number; solid?: boolean } = {}) {
  const k = Math.sign(p1 - p0), n = sbRound(Math.abs(y1 - y0) / 0.4, 2, 9), dp = (p1 - p0) / n, dy = (y1 - y0) / n, low = o.solid ? y0 : y1 - 0.3; for (const [q, h] of [[n0, -1], [n1, 1]]) fykQuad(K, [p0, q, y0], [p1, q, low], [p1, q, y1 + 0.02], [p0, q, y0 + 0.24], [0, h, 0], shade(c, h < 0 ? 1 : 0.9)); if (o.solid) fykQuad(K, [p1, n0, y0], [p1, n1, y0], [p1, n1, y1], [p1, n0, y1], [k, 0, 0], shade(c, 0.9)); else fykQuad(K, [p0, n0, y0], [p1, n0, low], [p1, n1, low], [p0, n1, y0], [k, 0, -1], shade(c, 0.6));
  fykQuad(K, [p0, n0 + 0.02, y0 + 0.14], [p1, n0 + 0.02, y1 - 0.08], [p1, n1 - 0.02, y1 - 0.08], [p0, n1 - 0.02, y0 + 0.14], [-k, 0, 1], shade(c, 0.8)); fykFine(K, () => { for (let i = 0; i < n; i++) { const q = p0 + dp * i, y = y0 + dy * (i + 1); fykQuad(K, [q, n0 + 0.03, y], [q + dp * 0.9, n0 + 0.03, y], [q + dp * 0.9, n1 - 0.03, y], [q, n1 - 0.03, y], [0, 0, 1], shade(c, 1.1)); } });
  if (o.rail !== undefined) { const r = o.rail; for (const h of [-1, 1]) fykQuad(K, [p0, n0 + 0.05, y0 + 1.08], [p1, n0 + 0.05, y1 + 0.9], [p1, n0 + 0.05, y1 + 0.99], [p0, n0 + 0.05, y0 + 1.17], [0, h, 0], r); fykFine(K, () => { for (let i = 0; i <= n; i += 2) { const p = p0 + dp * i, y = y0 + dy * i; fykBox(K, p - 0.03, p + 0.03, n0 + 0.02, n0 + 0.08, y + 0.1, y + 1.05, r, "fl"); } }); }
}
// A chimney with its cap and pots. It stands clear of the entrance.
export function fykStack(K: FykKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c = K.wall, o: { pots?: number; cap?: number } = {}) {
  p0 = Math.max(0.06, p0); p1 = Math.min(K.w - 0.06, p1); const cap = o.cap ?? K.band; fykBox(K, p0, p1, n0, n1, y0, y1, c, "fblr"); fykBox(K, p0 - 0.06, p1 + 0.06, n0 - 0.06, n1 + 0.06, y1, y1 + 0.24, cap, "flrt"); fykFine(K, () => { fykBox(K, p0 - 0.06, p1 + 0.06, n0 - 0.06, n1 + 0.06, y1, y1 + 0.24, cap, "b"); const m = o.pots ?? 2; for (let i = 0; i < m; i++) fykPipe(K, p0 + (p1 - p0) * (i + 0.5) / m, (n0 + n1) / 2, y1 + 0.22, y1 + 0.66, 0.12, 0xb06a4a, 3); });
}
// A dormer on a front slope: its face at n, its foot at y, under a gable, a barrel (`round`) or a hood of one slope (`shed`), back to n1. `closed` gives it a back wall there, for one that stands higher than the roof behind it.
export function fykDormer(K: FykKit, p: number, w: number, n: number, n1: number, y: number, h: number, o: { c?: number; shed?: boolean; round?: boolean; k?: string; rise?: number; roof?: number; edge?: number; closed?: boolean } = {}) {
  const c = o.c ?? K.wall, a = p - w / 2, z = p + w / 2; fykBox(K, a, z, n, n1, y, y + h, c, o.closed ? "flrb" : "flr"); fykPane(K, K.F, -n, { a: a + 0.2, z: z - 0.2, u: y + Math.min(0.4, h * 0.25), v: y + h - 0.12, k: o.k ?? "w" }, c);
  const r = o.rise ?? w * 0.4, R: FykRoofSpec = { fo: 0.24, bo: 0, e0: 0.16, e1: 0.16, th: 0.12, c: o.roof, edge: o.edge, end: c, back: !!o.closed, lines: "none" }; if (o.shed) fykRoof(K, "P", [[n, y + h], [n1, y + h + (n1 - n) * 0.16]], a, z, { ...R, fo: 0.16, bo: 0.16, e0: 0.3, e1: 0 }); else fykRoof(K, "N", o.round ? fykBarrel(a, z, y + h, r, 4) : fykGable(a, z, y + h, r), n, n1, R);
}

// ---- the ground floor --------------------------------------------------------------------------------
// The front door with its steps, on a wall that stands at K.N. Every building draws one.
export function fykDoor(K: FykKit, o: { wall?: number; hood?: boolean; head?: 0 | 1 | 2; wood?: number; stone?: number } = {}) {
  const { b, s, E } = K, stone = o.stone ?? K.stone, wood = o.wood ?? K.white; if (!E) { sbEntry(b, sbFace(b, s, K.R, 0), b.door - b.a0, "plain", SB_G + 3); return; }
  if (!K.open) { drawEntry(s, b, { stone, wood, wall: shade(o.wall ?? K.wall, 0.82), hood: o.hood ?? true, head: o.head, headC: K.line }); return; }
  const { side, door: D } = b, L = E.lane, box = (a0: number, a1: number, y0: number, y1: number, n0: number, n1: number, c: number, f: string) => fpart(s, f, side, a0, a1, y0, y1, n0, n1, c);
  lookDoor(s, { side, a: D, n: E.n, half: E.half, h: E.h, look: E.look, frame: wood, panel: b.accent } as KerbDoor, E.sill, DOOR_BACK);
  for (let k = 1; k < E.steps; k++) box(D - L, D + L, SB_G - 0.05, SB_G + SE_RISER * (E.steps - k), b.n0 - k * SE_TREAD, b.n0 - (k - 1) * SE_TREAD + (k > 1 ? 0.01 : 0), shade(stone, k % 2 ? 1 : 0.93), "FTLR");
  if (b.n0 - E.out > 0.4) box(D - L, D + L, SB_G - 0.03, SB_G + 0.025, 0.05, b.n0 - E.out - 0.004, shade(stone, 0.86), "T");
}
// The floor of a verandah or an arcade before a ground floor that stands back (K.open), over p0..p1: at the door's sill, with a plinth of c.
export function fykFloor(K: FykKit, p0: number, p1: number, c = shade(K.stone, 0.8), floor = 0xb8a88c, n1 = K.N) { if (!K.open) return; const y = Math.max(K.sill, SB_G + 0.045); fykBox(K, p0, p1, 0, n1, SB_G - 0.04, y, c, K.ends[0] === "street" || K.ends[1] === "street" ? "flrt" : "ft", floor); }
// The number of a shop pane. The shader gives a run of three numbers one kind of window (facade.ts), so all of a shop's panes are numbered inside one run.
function fykShopCell(K: FykKit, tile: number): number { const c = Math.floor(tile * 7.13) % 3; return 3 * (1 + K.b.model % 997) + (3 - c) % 3 + K.cell++ % 3; }
// Shop windows on a face over t0..t1 from y0 to yh, clear of the holes `H`: glass in frames of c, on a stall riser of `base`. `old` picks small-paned Victorian glass. The mullions between them are drawn near by, and `post` puts a round column before each instead.
export function fykShop(K: FykKit, G: SbFace, t0: number, t1: number, y0: number, yh: number, o: { at?: number; bay?: number; c?: number; base?: number; stall?: number; old?: boolean; H?: readonly FykPane[]; post?: number } = {}) {
  const at = o.at ?? 0, c = o.c ?? K.line, st = o.stall ?? 0.45, glass = o.old ? sbOldShop(K.b.shop) : sbShopGlass(K.b.shop); for (const [a, z] of fykLess(t0, t1, o.H ?? [], y0, yh)) {
    if (z - a < 0.7) continue; const n = sbRound((z - a) / (o.bay ?? 3), 1, 6), q = (z - a) / n; if (st) sbQ(G, a, z, at + 0.02, y0, y0 + st, o.base ?? c);
    for (let i = 0; i < n; i++) sbPic(G, a + q * i + 0.06, a + q * (i + 1) - 0.06, at + 0.02, y0 + st, yh - 0.08, glass, o.old ? c : 0xffffff, fykShopCell(K, glass[0]));
    fykFine(K, () => { for (let i = 0; i <= n; i++) { const t = a + q * i; sbQ(G, Math.max(a, t - 0.07), Math.min(z, t + 0.07), at + 0.05, y0 + st, yh, c); } sbQ(G, a, z, at + 0.05, yh - 0.1, yh, c); });
  }
}
// The holes on the front's ground floor for fykShop and fykLess: the entrance, `e` m wider at each side.
export const fykGaps = (K: FykKit, e = 0.12): FykPane[] => [fykKeep(K, e)];
// An anchor standing upright in the plane n, `h` tall with its foot at y, as a crest on a parapet: seen from both sides.
export function fykAnchor(K: FykKit, p: number, n: number, y: number, h: number, c: number) {
  const q = (a: number, z: number, u: number, v: number) => { for (const k of [-1, 1]) fykQuad(K, [p + a, n + k * 0.04, y + u], [p + z, n + k * 0.04, y + u], [p + z, n + k * 0.04, y + v], [p + a, n + k * 0.04, y + v], [0, k, 0], c); }, t = h * 0.055; q(-t, t, 0.02, h * 0.86); q(-h * 0.24, h * 0.24, h * 0.62, h * 0.71);
  for (const k of [-1, 1]) for (const s of [-1, 1]) { fykQuad(K, [p, n + s * 0.045, y], [p + k * h * 0.3, n + s * 0.045, y + h * 0.16], [p + k * h * 0.3, n + s * 0.045, y + h * 0.28], [p, n + s * 0.045, y + h * 0.13], [0, s, 0], c); fykTri(K, [p + k * h * 0.2, n + s * 0.05, y + h * 0.22], [p + k * h * 0.42, n + s * 0.05, y + h * 0.18], [p + k * h * 0.34, n + s * 0.05, y + h * 0.42], [0, s, 0], c); }
  for (let i = 0; i < 6; i++) { const at = (j: number, r: number): FykP => [p + Math.cos(j * Math.PI / 3) * r, n - 0.04, y + h * 0.92 + Math.sin(j * Math.PI / 3) * r]; for (const s of [-1, 1]) fykQuad(K, at(i, h * 0.05), at(i + 1, h * 0.05), at(i + 1, h * 0.1), at(i, h * 0.1), [0, s, 0], c); }
}
export const fykMix = lerpColor;
