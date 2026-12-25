// The drawing kit of Pleasantville, the town that 1955 built: what its houses (streetspaceagehouses.ts), its shops and works
// (streetspaceageshops.ts) and its halls and hotels (streetspaceagetowers.ts) share.
//
// Everything is placed by [p, n, y] in metres. `p` runs along the front from the end that is farther from the door, so the door is always in the
// farther half and a design written once mirrors itself. `n` runs in from the front wall's line (b.n0), and is negative in front of it. `y` is the height
// over the pavement. Every corner is kept inside what a building may take (pvkFit): the lot, its forecourt under 3.6 m, and SB_OVER over the pavement above.
//
// A building is **masses** (pvkMass: walls whose windows are a row of letters), **outlines** drawn out into solids (pvkCut a shape that faces the street,
// pvkPlan one seen from above, pvkFin one seen from along the street), **roofs** drawn along a line of points (pvkRoof), and turned shapes (pvkTurn).
// What goes inside pvkFine is left out from Batch.fineFrom's distance.
import * as THREE from "three@0.187.0";
import type { Batch } from "./geom.ts";
import type { Rand } from "./rng.ts";
import type { KerbDoor } from "./doors.ts";
import type { Building, BuildingType, Flank } from "./streetbuild.ts";
import type { Entry } from "./streetdoors.ts";
import type { SbCrop, SbFace, SbRect } from "./streetblocks.ts";
import { frontRect } from "./citykit.ts";
import { lerpColor, shade } from "./colour.ts";
import { WALLS } from "./contents.ts";
import { DOOR_BACK, lookDoor } from "./doors.ts";
import { FACADE } from "./facadetiles.ts";
import { PLACED, solidMass, toTile } from "./placed.ts";
import { SB_G, SB_OVER, sbEntry, sbFace, sbLot, sbModel, sbPic, sbPt, sbQ, sbRound, sbShopGlass, sbVar, sbWall } from "./streetblocks.ts";
import { drawEntry, ENTRY, entryCut, entryOf, SE_RISER, SE_TREAD } from "./streetdoors.ts";

export type PvkPt = readonly [p: number, n: number, y: number];
export type PvkXY = readonly [u: number, v: number];
export const PVK_LOW = 3.6;   // m: under this nothing passes the lot line
export const PVK_GLOW = -6, PVK_LAMP = -2, PVK_GLASS = 99;   // what a face's `tag` makes of it: it shines in its own colour after dark, it is a warm lamp, or it is a pane of glass
export const PVK_PANE: SbCrop = [FACADE.VICT_SASH, 51, 29, 63, 58];   // the upper light of a sash: plain glass, lit warm, and tall enough to show a blind part of the way down
export const PVK_SHUTTER = (v: number): SbCrop => [sbVar(FACADE.DOCK, v % 4), 18, 12, 110, 112];
export const PVK_CLEAR: SbCrop = [FACADE.LOBBY, 6, 40, 34, 60];   // glass that never has a blind (FACADE_PANES has no entry for a lobby)
// The glass a building may have, of which each building takes one: dark blue, teal, slate and green.
const PVK_GLASSES: readonly SbCrop[] = [PVK_PANE, PVK_CLEAR, [sbVar(FACADE.LOBBY, 2), 6, 40, 34, 60], [sbVar(FACADE.OFFICE, 2), 10, 16, 40, 90]];
// The number of a shop pane. The shader gives a run of three numbers one kind of window (facade.ts), so all of a shop's panes are numbered inside one run.
function pvkShopCell(K: PvkKit, tile: number): number { const c = Math.floor(tile * 7.13) % 3; return 3 * (1 + K.b.model % 997) + (3 - c) % 3 + K.cell++ % 3; }
const PVK_LAPS: SbCrop = [FACADE.SIDING, 4, 0, 30, 128], PVK_RIBS: SbCrop = [sbVar(FACADE.INDUSTRIAL, 2), 0, 0, 128, 128];

interface PvkPlane { k: string; at: number; a: number; z: number; u: number; v: number }
export interface PvkKit {
  b: Building; s: Batch; rnd: Rand; M: (k: number) => number; Mi: (k: number, n: number) => number;
  R: SbRect; F: SbFace; left: boolean;          // F is the front's face, along p
  w: number; d: number; rear: number; room: number;   // the lot's width and depth, how far in a roof may reach, and how far out a piece near the ground may
  a: number; z: number;                         // where the body begins and ends along p: a house on a gap or a corner keeps a little off the lot's ends
  ends: readonly [Flank, Flank];                // what is at p = 0 and at p = w
  E: Entry | null; N: number;                   // the entrance, and how far in its door's wall stands (0 but for a recess)
  open: boolean;                                // whether the whole ground floor at the door stands back at N under a porch, in place of a recess in the front wall
  pd: number; q0: number; q1: number; lane: number; sill: number; ky: number;   // the door's middle, the stretch of front it takes, its way's half width, its foot, and the height under which nothing else hangs there
  h1: number; fh: number;                       // the ground floor's ceiling and an upper storey's height
  cell: number; pane: SbCrop; planes: PvkPlane[];
  wall: number; trim: number; hue: number; roof: number; alt: number; pale: number; dark: number; chrome: number; stone: number;   // its colours: `hue` is the accent, `alt` the wall towards it
}
export const pvkLum = (c: number) => ((c >> 16 & 255) * 0.3 + (c >> 8 & 255) * 0.59 + (c & 255) * 0.11) / 255;
export const pvkClamp = (v: number, a: number, z: number) => Math.max(a, Math.min(z, v));
export interface PvkStart { yard?: boolean; open?: boolean; h1?: number; fh?: number }
export function pvkStart(b: Building, s: Batch, rnd: Rand, o: PvkStart = {}): PvkKit {
  const { M, Mi } = sbModel(b), R = sbLot(b), F0 = sbFace(b, s, R, 0), w = F0.L, E = entryOf(b), door = b.door - b.a0, left = door > w / 2 - 0.01, k = E ? [E.keep[0] - b.a0, E.keep[1] - b.a0] : b.shop && b.year > 1940 ? [door - 1.25, door + 1.25] : [door - 0.8, door + 0.8];   // (without an entrance, the way in is streetblocks.ts sbEntry's)
  const F: SbFace = left ? F0 : { ...F0, a: R.a1, da: -1, c0: F0.c1, c1: F0.c0 }, [q0, q1] = left ? k : [w - k[1], w - k[0]], ky = E ? E.top - SB_G + 0.57 : 2.95, ends: readonly [Flank, Flank] = left ? [b.flank[0], b.flank[1]] : [b.flank[1], b.flank[0]];
  const off = (e: 0 | 1) => (!o.yard || ends[e] === "party" ? 0 : Math.max(0, Math.min(ends[e] === "gap" ? 0.34 : 0.3, (e ? w - q1 : q0) - 0.12)));
  // (Street trees, and what the city hangs on a wall, ask where the walls are.)
  const r = frontRect(b.side, R.a0, R.a1, R.n0, R.n1); for (const [x, z] of [[r.x0, r.z1], [r.x1, r.z1], [r.x1, r.z0], [r.x0, r.z0]]) PLACED.foot.push(...toTile(x, z)); WALLS.at = { x0: r.x0, z0: r.z0, x1: r.x1, z1: r.z1, top: SB_G + ky + 0.2 };
  const recess = !!E && E.kind === ENTRY.recess, dark = lerpColor(b.wall, 0x2c3a48, 0.75);
  return { b, s, rnd, M, Mi, R, F, left, w, d: b.d, rear: b.d + pvkClamp(13.95 - b.n0 - b.d, 0.02, 0.3), room: Math.max(0, b.n0 - 0.05), a: off(0), z: w - off(1), ends, E, N: recess ? E!.n - b.n0 : 0, open: !!o.open && recess,
    pd: left ? door : w - door, q0, q1, lane: E?.lane ?? 0.65, sill: E ? E.sill - SB_G : 0, ky, h1: Math.max(o.h1 ?? 2.95, ky + 0.08), fh: o.fh ?? 2.75, cell: Math.floor(rnd() * 40), pane: PVK_GLASSES[Mi(90, 4)], planes: [],
    wall: b.wall, trim: b.trim, hue: b.accent, roof: b.roof, alt: lerpColor(b.wall, b.accent, 0.45), pale: lerpColor(b.wall, 0xfdf6e6, 0.72), dark, chrome: lerpColor(0xd4dade, b.wall, 0.08), stone: lerpColor(0xc8b698, b.wall, 0.2) };
}
export const pvkFine = (K: PvkKit, f: () => void) => { const m = K.s.mark(); f(); K.s.fineFrom(m); };
export const pvkTop = (K: PvkKit, y: number) => { if (WALLS.at) WALLS.at.top = Math.max(WALLS.at.top, y + SB_G); };
export const pvkY = (K: PvkKit, i: number) => (i > 0 ? K.h1 + (i - 1) * K.fh : 0);   // storey i's floor
export const pvkEnd = (K: PvkKit, e: 0 | 1): SbFace => sbFace(K.b, K.s, K.R, (e === 0) === K.left ? 1 : 2);   // the face at p = 0 or p = w, whose t is n
export const pvkStreets = (K: PvkKit): (0 | 1)[] => ([0, 1] as const).filter((e) => K.ends[e] === "street");
// The least n a piece at height y may have, and a corner moved inside what the building may take.
export const pvkOut = (K: PvkKit, y: number, n = -99) => Math.max(n, y >= PVK_LOW ? -(K.b.n0 + SB_OVER - 0.03) : -K.room);
export function pvkFit(K: PvkKit, [p, n, y]: PvkPt): PvkPt {
  n = Math.min(K.rear, pvkOut(K, y, n)); const lim = (e: 0 | 1) => (K.ends[e] === "street" ? (y >= PVK_LOW ? -SB_OVER + 0.02 : -0.1) : n < -0.005 ? 0.05 : 0);
  return [pvkClamp(p, lim(0), K.w - lim(1)), n, y];
}

// A piece that comes out over the pavement keeps 5 cm off a neighbour (see pvkFit), all the way back. This closes the top of the wall under it at y, from n0 back to n1, on its side at p, with a steep strip that takes the light as a wall does.
function pvkShelf(K: PvkKit, p: number, n1: number, y: number, c: number, n0 = 0) {
  if (n1 - n0 < 0.3 || y < 1) return; const e = p < 0.06 ? 0 : p > K.w - 0.06 ? 1 : null; if (e === null || K.ends[e] === "street") return;
  if (K.planes.some((w) => w.k === (e ? "r" : "l") && Math.abs(w.at - (e ? K.w - 0.05 : 0.05)) < 0.01 && Math.abs(w.v - y) < 0.06 && w.v - w.u > 1 && w.a < n0 + 0.1 && w.z > n1 - 0.1)) return;   // (the wall under it keeps off the neighbour too)
  const o = e ? K.w : 0, q = e ? K.w - 0.05 : 0.05; pvkFace(K, [[o, n0, y - 0.06], [o, n1, y - 0.06], [q, n1, y + 0.06], [q, n0, y + 0.06]], [e ? 1 : -1, 0, 0], shade(c, 0.95));
}

// ---- faces -------------------------------------------------------------------------------------------
// A flat outline of corners [p, n, y] facing roughly h, in colour c or, with a tag, lit (see PVK_GLOW). It need not be convex.
export function pvkFace(K: PvkKit, pts: readonly PvkPt[], h: PvkPt, c: number, tag = -1) {
  const Q = pts.map((q) => pvkFit(K, q)), g = Q.map((q) => sbPt(K.F, q[0], -q[1])), O = sbPt(K.F, 0, 0), H = sbPt(K.F, h[0], -h[1]), f = [H[0] - O[0], h[2], H[1] - O[1]] as const;
  const glass = tag === PVK_GLASS; if (glass) { K.s.aux.set(K.cell++ + (K.pane[1] + K.pane[3]) / 256, 1 - (K.pane[2] + K.pane[4]) / 256, K.pane[0]); c = 0xffffff; } else if (tag !== -1) K.s.aux.set(0, 0, tag);
  const put = (i: number, j: number, k: number) => { const [A, B, C] = [Q[i], Q[j], Q[k]], ux = B[0] - A[0], un = B[1] - A[1], uy = B[2] - A[2], vx = C[0] - A[0], vn = C[1] - A[1], vy = C[2] - A[2]; if (Math.hypot(un * vy - uy * vn, uy * vx - ux * vy, ux * vn - un * vx) < 1e-4) return; K.s.tri(g[i][0], A[2] + SB_G, g[i][1], g[j][0], B[2] + SB_G, g[j][1], g[k][0], C[2] + SB_G, g[k][1], c, f, tag !== -1); };
  if (Q.length < 5) { put(0, 1, 2); if (Q.length === 4) put(0, 2, 3); }
  else { const k = Math.abs(h[1]) >= Math.abs(h[0]) && Math.abs(h[1]) >= Math.abs(h[2]) ? [0, 2] : Math.abs(h[2]) >= Math.abs(h[0]) ? [0, 1] : [1, 2]; for (const [i, j, l] of THREE.ShapeUtils.triangulateShape(Q.map((q) => new THREE.Vector2(q[k[0]], q[k[1]])), [])) put(i, j, l); }
  if (tag !== -1) K.s.aux.set(0, 0, -1);
}
// How far a face steps in so that it does not share a plane with one drawn before it that looks the same way: 0, or some steps of 5 cm.
// `k` is the way it looks (f, b, l, r, t or u), `at` its plane, and a..z and u..v its stretch.
export function pvkInset(K: PvkKit, k: string, at: number, a: number, z: number, u: number, v: number): number {
  const s = k === "f" || k === "l" || k === "u" ? 0.05 : -0.05; let e = 0;
  for (let i = 0; i < 9 && K.planes.some((q) => q.k === k && Math.abs(q.at - at - e) < 0.034 && Math.min(q.z, z) - Math.max(q.a, a) > 0.004 && Math.min(q.v, v) - Math.max(q.u, u) > 0.004); i++) e += s;
  K.planes.push({ k, at: at + e, a, z, u, v }); return e;
}
// A plain upright wall on a face F at `o` out from it, textured by what it is made of.
export function pvkSkin(K: PvkKit, F: SbFace, t0: number, t1: number, o: number, y0: number, y1: number, c: number, mat: string = K.b.mat) {
  const L = t1 - t0, H = y1 - y0; if (L < 0.01 || H < 0.01) return; const q = (k: SbCrop, u: number, m: number) => sbQ(F, t0, t1, o, y0 + SB_G, y1 + SB_G, c, k[0], k[1] / 128, u, y0 / m - Math.floor(y0 / m), H / m);
  if (mat === "wood") q(PVK_LAPS, 26 / 128, 2.6); else if (mat === "metal") q(PVK_RIBS, Math.max(1, Math.round(L / 3)), 3.4);
  else if (mat === "brick") q([FACADE.VICT_PLAIN, 0, 0, 128, 128], Math.max(1, Math.round(L / 3.4)), 3.4); else sbQ(F, t0, t1, o, y0 + SB_G, y1 + SB_G, c);
}

// ---- windows ------------------------------------------------------------------------------------------
// A window in a face: from a to z along it, u to v up it, and its letter. "w" is a pair of lights, "s" a small one, "t" a tall one, "x" an old sash between shutters, "a" a
// sash under a round head, "p" a picture window, "h" a ribbon under the ceiling, "g" a wall of glass from floor to ceiling, "q" a shop window, "o" a porthole, "z" a lozenge, "v" three slots,
// "k" a screen of breeze blocks, and "d" a garage's or a works' shutter.
export interface PvkPane { a: number; z: number; u: number; v: number; k: string }
const PVK_WIDE = "ghqk";   // (letters that join with their neighbours into one)
// Whether a building is so long and tall that its windows do without the tops of their sills.
const pvkLong = (K: PvkKit) => K.w * K.b.floors > 84;
export function pvkPane(K: PvkKit, F: SbFace, o: number, h: PvkPane, trim = K.trim, plain = false) {
  const { a, z, u, v, k } = h, m = (a + z) / 2, y = (u + v) / 2, W = z - a, G = SB_G; if (W < 0.2 || v - u < 0.2) return;
  const bar = (t0: number, t1: number, y0: number, y1: number, e: number, c = trim) => sbQ(F, t0, t1, o + e, y0 + G, y1 + G, c);
  if (k === "o" || k === "z") { const r = Math.min(W, v - u) / 2, n = k === "o" ? 8 : 4; pvkRing(K, F, m, y, o + 0.03, r + 0.13, n, trim, true); pvkRing(K, F, m, y, o + 0.045, r, n, 0xffffff, false, PVK_GLASS); return; }
  if (k === "d") { pvkFine(K, () => bar(a - 0.12, z + 0.12, u, v + 0.12, 0.02)); sbPic(F, a, z, o + 0.035, u + G, v + G, PVK_SHUTTER(K.b.model), trim); return; }
  if (k === "k") { bar(a, z, u, v, 0.05); pvkBreeze(K, F, o + 0.05, a, z, u, v, trim, K.dark); return; }
  if (k === "v") { for (const i of [-1, 0, 1]) { const w = Math.min(0.22, W * 0.12); sbPic(F, m + i * W * 0.33 - w, m + i * W * 0.33 + w, o + 0.03, u + G, v + G, K.pane, 0xffffff, K.cell++); } return; }
  const e = k === "g" || k === "q" || k === "h" ? 0.08 : 0.1;
  pvkFine(K, () => bar(a - e, z + e, u - e, v + (k === "a" ? 0 : e), 0.02));
  const cut = pvkCuts(K, k, W).map((q) => a + W * q), n = cut.length - 1;
  if (k === "q") for (let i = 0; i < n; i++) sbPic(F, cut[i], cut[i + 1], o + 0.035, u + G, v + G, sbShopGlass(K.b.shop), 0xffffff, pvkShopCell(K, sbShopGlass(K.b.shop)[0]));
  else { const l = k === "g" || k === "h" ? sbRound(W / 4, 1, 9) : 1; for (let i = 0; i < l; i++) sbPic(F, a + W * i / l, a + W * (i + 1) / l, o + 0.035, u + G, v + G, K.pane, 0xffffff, K.cell++); }
  if (k === "a") { pvkRing(K, F, m, v, o + 0.02, W / 2 + e, 5, trim, true, -1, Math.PI); K.cell--; pvkRing(K, F, m, v, o + 0.035, W / 2, 5, 0xffffff, false, PVK_GLASS, Math.PI); }   // (The head is the same room's as the pane under it.)
  if (k === "x") for (const q of [a - 0.5, z + 0.12]) bar(q, q + 0.38, u, v, 0.03, K.hue);
  if (plain) return;
  pvkFine(K, () => {
    for (let i = 1; i < n; i++) bar(cut[i] - 0.035, cut[i] + 0.035, u, v, 0.075);
    if ((k === "g" || k === "q") && v - u > 2 && K.M(92) < 0.55) bar(a, z, v - 0.62, v - 0.54, 0.09); if (k === "t" || k === "x" || k === "a") bar(a, z, y - 0.035, y + 0.035, 0.075);
    if ("wtxsap".includes(k) && u > 0.3) { sbQ(F, a - 0.13, z + 0.13, o + 0.1, u - 0.17 + G, u - 0.08 + G, trim); if (pvkLong(K)) return; const p0 = sbPt(F, a - 0.13, o), q0 = sbPt(F, z + 0.13, o), q1 = sbPt(F, z + 0.13, o + 0.1), p1 = sbPt(F, a - 0.13, o + 0.1), Y = u - 0.08 + G; K.s.tri(p0[0], Y, p0[1], q0[0], Y, q0[1], q1[0], Y, q1[1], trim); K.s.tri(p0[0], Y, p0[1], q1[0], Y, q1[1], p1[0], Y, p1[1], trim); }
  });
}
// Where the bars of a window stand, as shares of its width from 0 to 1. Each building has its own rhythm for its wide windows: even, broad and narrow by turns, or widest in the middle.
function pvkCuts(K: PvkKit, k: string, W: number): number[] {
  if (k === "p") return [0, 0.22, 0.78, 1]; if (k === "w") return [0, 0.5, 1]; if (!"ghq".includes(k)) return [0, 1];
  const n = sbRound(W / (k === "q" ? 2.3 + 1.5 * K.M(91) : 1.2 + 0.9 * K.M(91)), 1, 12), g = K.Mi(93, 3), w = Array.from({ length: n }, (_, i) => (g === 0 || n < 3 ? 1 : g === 1 ? (i % 2 ? 0.55 : 1.2) : 1.5 - Math.abs(i - (n - 1) / 2) / n * 1.5)), sum = w.reduce((p, q) => p + q, 0); let x = 0; return [0, ...w.map((q) => (x += q / sum))];
}
// A flat round plate (or a sector of one, from 0 to `arc`) on a face, of n sides: 4 make a lozenge. `fine` leaves it out from afar.
export function pvkRing(K: PvkKit, F: SbFace, t: number, y: number, o: number, r: number, n: number, c: number, fine = false, tag = -1, arc = Math.PI * 2, squash = 1) {
  const O = sbPt(F, 0, 0), H = sbPt(F, 0, 1), f = [H[0] - O[0], 0, H[1] - O[1]] as const, whole = arc > 6.2, P = Array.from({ length: whole ? n : n + 1 }, (_, i) => { const q = arc * i / n + (whole && n === 8 ? Math.PI / 8 : 0), [x, z] = sbPt(F, t + Math.cos(q) * r, o); return [x, y + SB_G + Math.sin(q) * r * squash, z] as const; });
  const draw = () => { if (tag === PVK_GLASS) K.s.aux.set(K.cell++ + (K.pane[1] + K.pane[3]) / 256, 1 - (whole ? (K.pane[2] + K.pane[4]) / 2 : K.pane[2] + 1) / 128, K.pane[0]); else if (tag !== -1) K.s.aux.set(0, 0, tag); for (let i = 1; i + 1 < P.length; i++) K.s.tri(...P[0], ...P[i], ...P[i + 1], tag === PVK_GLASS ? 0xffffff : c, f, tag !== -1); K.s.aux.set(0, 0, -1); };
  if (fine) pvkFine(K, draw); else draw();
}
// Lozenge holes in rows on a screen of breeze blocks. It is drawn on a plate that stands there already.
export function pvkBreeze(K: PvkKit, F: SbFace, o: number, a: number, z: number, u: number, v: number, c: number, hole = K.dark, size = 0.75) {
  const n = sbRound((z - a) / size, 1, 14), m = sbRound((v - u) / size, 1, 8), w = (z - a) / n, h = (v - u) / m; void c;
  const O = sbPt(F, 0, 0), H = sbPt(F, 0, 1), f = [H[0] - O[0], 0, H[1] - O[1]] as const, P = (t: number, y: number) => { const [x, q] = sbPt(F, t, o + 0.014); return [x, y + SB_G, q] as const; };
  pvkFine(K, () => { for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const t = a + w * (i + 0.5), y = u + h * (j + 0.5), A = P(t - w * 0.38, y), B = P(t, y + h * 0.38), C = P(t + w * 0.38, y), D = P(t, y - h * 0.38); K.s.tri(...A, ...B, ...C, hole, f); K.s.tri(...A, ...C, ...D, hole, f); } });
}
// The windows a row of letters makes in a wall, one to each equal bay ("." none). `door`: the wall holds the entrance, which they leave clear.
export function pvkPanes(K: PvkKit, fr: string, t0: number, t1: number, y0: number, y1: number, door = false): PvkPane[] {
  const B = (t1 - t0) / fr.length, H = y1 - y0, out: PvkPane[] = [];
  for (let i = 0; i < fr.length;) {
    let j = i + 1; const k = fr[i]; if (PVK_WIDE.includes(k)) while (j < fr.length && fr[j] === k) j++; const m = t0 + B * (i + j) / 2, W = B * (j - i); i = j; if (k === ".") continue;
    let e = Math.min(0.75, W * 0.36), u = y0 + 0.92, v = Math.min(u + 1.4, y1 - 0.4);
    if (k === "s") { e = Math.min(0.42, W * 0.3); v = y1 - 0.45; u = v - 0.8; } else if (k === "t") { e = Math.min(0.5, W * 0.3); u = y0 + 0.4; v = y1 - 0.4; } else if (k === "x" || k === "a") { e = Math.min(0.48, (W - 1.1) / 2); u = y0 + 0.75; v = Math.min(u + 1.7, y1 - 0.4 - (k === "a" ? e : 0)); if (k === "a") e = Math.min(0.55, W * 0.32); }
    else if (k === "p") { e = Math.min(1.45, W * 0.42); u = y0 + 0.62; v = Math.min(u + 1.85, y1 - 0.4); } else if (k === "h") { e = W / 2 - 0.2; v = y1 - 0.28; u = Math.max(y0 + 0.4, v - 0.85); } else if (k === "g") { e = W / 2 - 0.14; u = y0 + 0.16; v = y1 - 0.2; } else if (k === "q") { e = W / 2 - 0.16; u = y0 + 0.42; v = Math.min(y1 - 0.25, y0 + 3.1); }
    else if (k === "o" || k === "z") { e = Math.min(k === "o" ? 0.62 : 0.8, W * 0.36, H * 0.33); u = y0 + H * 0.54 - e; v = u + 2 * e; } else if (k === "v") { e = Math.min(0.9, W * 0.4); u = y0 + 0.7; v = y1 - 0.5; } else if (k === "k") { e = W / 2 - 0.12; u = y0 + 0.12; v = y1 - 0.25; } else if (k === "d") { e = Math.min(1.35, W * 0.44); u = y0; v = Math.min(y0 + 2.35, y1 - 0.3); }
    if (!PVK_WIDE.includes(k)) e = Math.min(e, W / 2 - (k === "x" ? 0.66 : 0.24));
    if (door && u < K.ky) {
      const g = k === "x" ? 0.56 : 0.14, lo = K.q0 - 0.16 - g, hi = K.q1 + 0.16 + g;
      if (PVK_WIDE.includes(k)) { for (const [a, z] of [[m - e, Math.min(m + e, lo)], [Math.max(m - e, hi), m + e]]) if (z - a > 0.6) out.push({ a, z, u, v, k }); if (m + e < lo || m - e > hi) { if (out.length > 1 && out[out.length - 1].a === out[out.length - 2].a) out.pop(); } continue; }
      let c = m; if (c + e > lo && c - e < hi) c = c < K.pd ? lo - e : hi + e; if (c - e - g < t0 || c + e + g > t1 || out.some((q) => q.z + 0.3 > c - e && q.a - 0.3 < c + e)) continue; out.push({ a: c - e, z: c + e, u, v, k }); continue;
    }
    if (e > 0.15 && v - u > 0.3) out.push({ a: m - e, z: m + e, u, v, k });
  }
  return out;
}

// ---- masses -------------------------------------------------------------------------------------------
export interface PvkSpec {
  mat?: string; trim?: number;   // what its walls are (the building's own material by default) and its windows' frames
  fr?: string; sd?: string;      // its windows' letters on the front, and on an end that faces a street (a corner's second front)
  rows?: number;                 // storeys of them
  parts?: string;                // which walls it has: "f" front, "b" back, "l" and "r" its ends at p0 and p1
  top?: number;                  // the colour of a flat top, if it needs one
  back?: string;                 // the letters on its back
  solid?: boolean;               // false for one that others show through: by default a mass that stands on the ground hides what is behind it
}
// A box of walls from p0 to p1, n0 to n1 and y0 to y1. The front wall that the door is in opens for a recessed entrance.
export function pvkMass(K: PvkKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c: number, o: PvkSpec = {}) {
  n0 = pvkOut(K, y0, n0); [p0] = pvkFit(K, [p0, n0, y0]); [p1] = pvkFit(K, [p1, n0, y0]); n1 = Math.min(n1, K.rear); if (p1 - p0 < 0.2 || n1 - n0 < 0.2 || y1 - y0 < 0.05) return; pvkTop(K, y1); if (n0 < -0.005) for (const p of [p0, p1]) pvkShelf(K, p, n1, y0, c);
  const parts = o.parts ?? "fblr", F = K.F, G = SB_G, rows = o.rows ?? 1, tall = y1 - y0 > 2, trim = o.trim ?? K.trim, mat = o.mat ?? K.b.mat;
  const all = (fr: string, t0: number, t1: number, door: boolean) => { const H: PvkPane[] = []; for (let r = 0; r < rows; r++) H.push(...pvkPanes(K, fr, t0, t1, y0 + (y1 - y0) * r / rows, y0 + (y1 - y0) * (r + 1) / rows, door && r === 0)); return H; };
  if (parts.includes("f")) {
    n0 += pvkInset(K, "f", n0, p0, p1, y0, y1); const mine = K.pd > p0 && K.pd < p1 && y0 < K.ky, door = mine && Math.abs(n0 - (K.open ? K.N : 0)) < 0.13, C = door && !K.open ? entryCut(K.b) : null;
    if (C) { const h0 = K.pd - K.lane + 0.01, h1 = K.pd + K.lane - 0.01, y = C.y1 - G - 0.01; pvkSkin(K, F, p0, h0, -n0, y0, y1, c, mat); pvkSkin(K, F, h1, p1, -n0, y0, y1, c, mat); pvkSkin(K, F, h0, h1, -n0, y, y1, c, mat); }
    else pvkSkin(K, F, p0, p1, -n0, y0, y1, c, mat);
    for (const h of all(o.fr ?? ".", p0, p1, door)) pvkPane(K, F, -n0, h, trim);
  }
  for (const e of [0, 1] as const) if (parts.includes(e ? "r" : "l")) {
    const S = pvkEnd(K, e), q = e ? p1 : p0, x = q + pvkInset(K, e ? "r" : "l", q, n0, n1, y0, y1), at = e ? x - K.w : -x, edge = e ? p1 > K.z - 0.4 : p0 < K.a + 0.4, fl = K.ends[e], len = n1 - n0;
    pvkSkin(K, S, n0, n1, at, y0, y1, shade(c, 0.95), mat); if (!edge || fl === "party" || !tall) continue;
    const street = fl === "street", H = all(street ? o.sd ?? "w".repeat(sbRound(len / 2.8, 1, 5)) : len > 4 ? ".w.w." : ".", n0, n1, false); if (street) for (const h of H) pvkPane(K, S, at, h, trim); else pvkFine(K, () => { for (const h of H) pvkPane(K, S, at, h, trim, true); });
  }
  if (parts.includes("b")) { n1 += pvkInset(K, "b", n1, p0, p1, y0, y1); const B: SbFace = { ...F, n: F.n + n1, on: 1 }; pvkSkin(K, B, p0, p1, 0, y0, y1, shade(c, 0.94), mat); if (tall) pvkFine(K, () => { for (const h of all(o.back ?? "w".repeat(sbRound((p1 - p0) / 4.2, 1, 5)), p0, p1, false)) pvkPane(K, B, 0, h, trim, true); }); }
  if (o.top !== undefined) pvkFace(K, [[p0, n0, y1], [p1, n0, y1], [p1, n1, y1], [p0, n1, y1]], [0, 0, 1], o.top);
  if (o.solid !== false && y0 < 1 && parts === "fblr" && !K.open && y1 > 3) { const q = K.N + 0.1, g = ([p, n]: PvkXY) => sbPt(F, p, -n); if (n1 - n0 - q > 2) solidMass([g([p0, n1]), g([p1, n1]), g([p1, n0 + q]), g([p0, n0 + q])], y0 + G, y1 + G); }
}
// A plain box. `parts` as a mass's, with "t" its top and "u" its underside.
export function pvkBox(K: PvkKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c: number, parts = "flrt", top = shade(c, 1.06), tag = -1) {
  n0 = pvkOut(K, y0, n0); [p0] = pvkFit(K, [p0, n0, y0]); [p1] = pvkFit(K, [p1, n0, y0]); n1 = Math.min(n1, K.rear); if (p1 - p0 < 0.01 || n1 - n0 < 0.01 || y1 - y0 < 0.005) return; if (parts.includes("f")) for (const p of [p0, p1]) if (n0 < -0.005 || (p > 0.005 && p < K.w - 0.005)) pvkShelf(K, p, n1, y0, c, Math.max(n0, 0));
  const e = (k: string, at: number, a: number, z: number, u: number, v: number) => (parts.includes(k) ? at + pvkInset(K, k, at, a, z, u, v) : at), [P0, P1, N0, N1, Y0, Y1] = [p0, p1, n0, n1, y0, y1]; p0 = e("l", P0, N0, N1, Y0, Y1); p1 = e("r", P1, N0, N1, Y0, Y1); n0 = e("f", N0, P0, P1, Y0, Y1); n1 = e("b", N1, P0, P1, Y0, Y1); y0 = e("u", Y0, P0, P1, N0, N1); y1 = e("t", Y1, P0, P1, N0, N1);
  for (const q of parts) {
    if (q === "f") pvkFace(K, [[p0, n0, y0], [p1, n0, y0], [p1, n0, y1], [p0, n0, y1]], [0, -1, 0], c, tag); else if (q === "b") pvkFace(K, [[p0, n1, y0], [p1, n1, y0], [p1, n1, y1], [p0, n1, y1]], [0, 1, 0], shade(c, 0.94), tag);
    else if (q === "l" || q === "r") { const x = q === "l" ? p0 : p1; pvkFace(K, [[x, n0, y0], [x, n1, y0], [x, n1, y1], [x, n0, y1]], [q === "l" ? -1 : 1, 0, 0], shade(c, 0.95), tag); }
    else { const y = q === "t" ? y1 : y0; pvkFace(K, [[p0, n0, y], [p1, n0, y], [p1, n1, y], [p0, n1, y]], [0, 0, q === "t" ? 1 : -1], q === "t" ? top : shade(c, 0.72), tag); }
  }
}

// ---- outlines drawn out into solids ----------------------------------------------------------------------
export interface PvkCut { parts?: string; edge?: number; tag?: number; back?: number; etag?: number }   // `parts`: "f" the face at l0, "b" the one at l1, "e" the edges; `edge` and `back` their colours; `tag` lights the front, and `etag` the edges
function pvkDraw(K: PvkKit, at: (u: number, v: number, l: number) => PvkPt, way: PvkPt, kinds: string, pts: readonly PvkXY[], l0: number, l1: number, c: number, o: PvkCut) {
  const parts = o.parts ?? "fbe", U = pts.map((q) => q[0]), V = pts.map((q) => q[1]), box = [Math.min(...U), Math.max(...U), Math.min(...V), Math.max(...V)] as const; let A = 0; pts.forEach((q, i) => { const r = pts[(i + 1) % pts.length]; A += q[0] * r[1] - r[0] * q[1]; });
  if (parts.includes("f")) l0 += pvkInset(K, kinds[0], l0, ...box); if (parts.includes("b")) l1 += pvkInset(K, kinds[1], l1, ...box);
  if (parts.includes("f")) pvkFace(K, pts.map(([u, v]) => at(u, v, l0)), way.map((q) => -q) as unknown as PvkPt, c, o.tag); if (parts.includes("b")) pvkFace(K, pts.map(([u, v]) => at(u, v, l1)), way, o.back ?? shade(c, 0.92));
  if (parts.includes("e")) pts.forEach((q, i) => { const r = pts[(i + 1) % pts.length], du = r[0] - q[0], dv = r[1] - q[1], s = A > 0 ? 1 : -1, O = at(0, 0, 0), H = at(dv * s, -du * s, 0); if (Math.hypot(du, dv) > 0.02) pvkFace(K, [at(q[0], q[1], l0), at(r[0], r[1], l0), at(r[0], r[1], l1), at(q[0], q[1], l1)], [H[0] - O[0], H[1] - O[1], H[2] - O[2]], o.edge ?? shade(c, 0.88), o.etag); });
}
// An outline of [p, y] that faces the street, from n0 back to n1.
export const pvkCut = (K: PvkKit, pts: readonly PvkXY[], n0: number, n1: number, c: number, o: PvkCut = {}) => pvkDraw(K, (u, v, l) => [u, l, v], [0, 1, 0], "fb", pts, n0, n1, c, o);
// An outline of [p, n] seen from above, from y0 up to y1: "f" is its underside and "b" its top.
export function pvkPlan(K: PvkKit, pts: readonly PvkXY[], y0: number, y1: number, c: number, o: PvkCut = {}) {
  pvkDraw(K, (u, v, l) => [u, v, l], [0, 0, 1], "ut", pts, y0, y1, c, { ...o, back: o.back ?? shade(c, 1.05) });
  const P = pts.map((q) => q[0]), N = pts.map((q) => q[1]), n1 = Math.max(...N); if (Math.min(...N) < -0.005 && n1 > 1) for (const p of [Math.min(...P), Math.max(...P)]) pvkShelf(K, p, n1, y0, c, Math.max(0, Math.min(...pts.filter((q) => Math.abs(q[0] - p) < 0.01).map((q) => q[1]))));   // (from where a rounded corner ends)
}
// An outline of [n, y] seen from along the street, from p0 to p1.
export const pvkFin = (K: PvkKit, pts: readonly PvkXY[], p0: number, p1: number, c: number, o: PvkCut = {}) => pvkDraw(K, (u, v, l) => [l, u, v], [1, 0, 0], "lr", pts, p0, p1, c, o);
// A wall of quads along a path of [p, n] that runs from left to right as p grows, facing out to the street: a curved or a raked front. With `tag` PVK_GLASS it is glass.
export function pvkRun(K: PvkKit, path: readonly PvkXY[], y0: number, y1: number, c: number, o: { tag?: number; out?: number; crop?: SbCrop; lean?: number } = {}) {
  const e = o.out ?? 0, N = path.map((q, i) => { const a = path[Math.max(0, i - 1)], z = path[Math.min(path.length - 1, i + 1)], l = Math.hypot(z[0] - a[0], z[1] - a[1]) || 1; return [(z[1] - a[1]) / l, -(z[0] - a[0]) / l] as const; }), at = (i: number, x: number): PvkXY => [path[i][0] + N[i][0] * x, path[i][1] + N[i][1] * x];
  for (let i = 0; i + 1 < path.length; i++) {
    const A = at(i, e), B = at(i + 1, e), C = at(i, e + (o.lean ?? 0)), D = at(i + 1, e + (o.lean ?? 0)), h: PvkPt = [B[1] - A[1], -(B[0] - A[0]), 0];
    if (o.crop && !o.lean) { const [a, z] = [pvkFit(K, [...A, y0]), pvkFit(K, [...B, y0])]; sbWall(K.F, a[0], -a[1], z[0], -z[1], h[0], -h[1], y0 + SB_G, y1 + SB_G, c, o.crop[0], K.cell++ + o.crop[1] / 128, (o.crop[3] - o.crop[1]) / 128, 1 - o.crop[4] / 128, (o.crop[4] - o.crop[2]) / 128); }
    else pvkFace(K, [[...A, y0], [...B, y0], [...D, y1], [...C, y1]], h, c, o.tag);
  }
}
// The outline of a box from above whose front corners are rounded by rl and rr, each in k steps, from its back left corner along the front to its back right one.
export function pvkRound(p0: number, p1: number, n0: number, n1: number, rl: number, rr: number, k = 4): PvkXY[] {
  const arc = (p: number, n: number, r: number, f: number): PvkXY[] => (r < 0.05 ? [[f ? p + r : p - r, n - r]] : Array.from({ length: k + 1 }, (_, i) => { const q = Math.PI / 2 * i / k; return f ? [p + Math.sin(q) * r, n - Math.cos(q) * r] : [p - Math.cos(q) * r, n - Math.sin(q) * r]; }));
  return [[p0, n1], ...arc(p0 + rl, n0 + rl, rl, 0), ...arc(p1 - rr, n0 + rr, rr, 1), [p1, n1]];
}
// Points round an ellipse from angle a0 to a1 (0 is towards +p, and a quarter turn is up).
export const pvkArc = (p: number, y: number, rp: number, ry: number, n: number, a0 = 0, a1 = Math.PI * 2): PvkXY[] => Array.from({ length: Math.abs(a1 - a0) > 6.2 ? n : n + 1 }, (_, i) => { const q = a0 + (a1 - a0) * i / n; return [p + Math.cos(q) * rp, y + Math.sin(q) * ry]; });
// A boomerang's outline round [p, y]: its bend up, `w` across, `h` tall and `t` thick.
export const pvkBoomerang = (p: number, y: number, w: number, h: number, t: number): PvkXY[] => [[p - w / 2, y - h * 0.5], [p - w * 0.2, y + h * 0.28], [p, y + h * 0.5], [p + w * 0.2, y + h * 0.28], [p + w / 2, y - h * 0.5], [p + w / 2 - t * 0.9, y - h * 0.5 - t * 0.1], [p + w * 0.12, y + h * 0.28 - t], [p - w * 0.12, y + h * 0.28 - t], [p - w / 2 + t * 0.9, y - h * 0.5 - t * 0.1]];

// ---- roofs --------------------------------------------------------------------------------------------
export type PvkLine = readonly PvkXY[];
export interface PvkLid {
  fo?: number; bo?: number; e0?: number; e1?: number;   // how far it runs on past l0, past l1, and past the line's two ends
  th?: number; c?: number; edge?: number; etag?: number;   // its thickness, its colour, its edges' colour, and a tag that lights its front edge
  end?: number | null; base?: number; glass?: boolean; back?: boolean;   // the walls under its two ends: their colour (null: none), their foot (its lowest point by default), glass in the front one, and none at the back
  under?: number;
}
// A roof drawn along `line`: the points [x, its underside there]. Seen from the street ("N") x is p, and it runs from l0 to l1 in the lot's depth. Seen from the side ("P") x is n, and it runs along the street.
export function pvkRoof(K: PvkKit, ax: "N" | "P", line: PvkLine, l0: number, l1: number, o: PvkLid = {}) {
  const c = o.c ?? K.roof, edge = o.edge ?? K.trim, th = o.th ?? 0.18, front = ax === "N", at = (x: number, l: number, y: number): PvkPt => (front ? [x, l, y] : [l, x, y]), m = line.length - 1, L = line.map((q) => [q[0], q[1]] as [number, number]), ys = line.map((q) => q[1]), base = o.base ?? Math.min(...ys);
  let f = l0 - (o.fo ?? 0.5), g = l1 + (o.bo ?? 0.2); const low = Math.min(...ys); if (front) { f = pvkOut(K, low, f); g = Math.min(g, K.rear); }
  for (const [i, j, e, s] of [[0, 1, o.e0 ?? 0.35, -1], [m, m - 1, o.e1 ?? 0.35, 1]]) { const [x, y] = line[i], k = (line[j][1] - y) / (line[j][0] - x || 1); let x2 = x + s * e; const q = pvkFit(K, at(x2, f, y)); x2 = front ? q[0] : s < 0 ? pvkOut(K, y - Math.max(0, k * e), x2) : Math.min(x2, K.rear); if ((x2 - x) * s > 0) L[i] = [x2, y + (x2 - x) * k]; }
  { const a = L[0][0], z = L[m][0], hi = Math.max(...ys) + th; f += pvkInset(K, front ? "f" : "l", f, front ? a : a, z, low, hi); if (!front || g < K.rear - 0.01) g += pvkInset(K, front ? "b" : "r", g, a, z, low, hi); }
  pvkTop(K, Math.max(...ys) + th); const flat = o.end === null && m === 1 && Math.abs(ys[0] - ys[1]) < 0.16 ? Math.min(...ys) : 99;   // (A lid that tips a little and has no walls of its own is level underneath, so that it lies on the walls under it.)
  if (front && f < -0.005) for (const i of [0, m]) pvkShelf(K, line[i][0], g, line[i][1], edge);
  if (!front && L[0][0] < -0.005) for (const l of [l0, l1]) { const [[x0, u0], [x1, u1]] = line, y0 = flat < 99 ? Math.min(u0, u1) : u0, y1 = flat < 99 ? y0 : u1, q = pvkFit(K, [l, -0.1, y0])[0]; if (Math.abs(q - l) > 0.01) pvkFace(K, [[l, x0, y0 - 0.004], [l, x1, y1 - 0.004], [q, x0, y0 - 0.004]], [0, (y0 - y1) / (x1 - x0), 1], edge); }   // (the same, up the slope at its front)
  for (let i = 0; i < m; i++) {
    const [x0, y0] = L[i], [x1, y1] = L[i + 1], dx = x1 - x0, dy = y1 - y0; if (Math.hypot(dx, dy) < 0.02) continue; const h = at(-dy, 0, dx), col = shade(c, i % 2 ? 0.94 : 1.03);
    if (Math.abs(dx) < 0.02) { pvkFace(K, [at(x0, f, y0 + th), at(x0, g, y0 + th), at(x1, g, y1 + th), at(x1, f, y1 + th)], h, o.end ?? K.wall); continue; }
    pvkFace(K, [at(x0, f, y0 + th), at(x1, f, y1 + th), at(x1, g, y1 + th), at(x0, g, y0 + th)], h, col); const u0 = flat < 99 ? flat : y0, u1 = flat < 99 ? flat : y1, [tf, tg] = [f - l0, l1 - g].map((v) => (flat < 99 && Math.abs(v) < 0.02 ? 1 : 0)); pvkFace(K, [at(x0, f + 0.004 * tf, u0 - 0.015 * tf), at(x1, f + 0.004 * tf, u1 - 0.015 * tf), at(x1, f, y1 + th), at(x0, f, y0 + th)], at(0, -1, 0), edge, o.etag);   // (A level lid with no eave tucks its foot in behind the wall's top there too.)
   
    pvkFine(K, () => { pvkFace(K, [at(x0, g - 0.004 * tg, u0 - 0.015 * tg), at(x1, g - 0.004 * tg, u1 - 0.015 * tg), at(x1, g, y1 + th), at(x0, g, y0 + th)], at(0, 1, 0), shade(edge, 0.92)); pvkFace(K, [at(x0, f, u0), at(x1, f, u1), at(x1, g, u1), at(x0, g, u0)], at(dy, 0, -dx), o.under ?? shade(c, 0.62)); });
  }
  for (const [i, s] of [[0, -1], [m, 1]]) { const [x, y] = L[i], q = Math.abs(x - line[i][0]) < 0.02 ? 1 : 0, x0 = x - s * 0.004 * q, y0 = (flat < 99 ? flat : y) - 0.015 * q; pvkFace(K, [at(x0, f, y0), at(x0, g, y0), at(x, g, y + th), at(x, f, y + th)], at(s, 0, 0), shade(edge, 0.96)); }   // (with no eave its foot goes in a little behind the wall's top, so that no light shows between them)
  if (o.end === null) return; const end = o.end ?? K.wall, fill = (l: number, k: string, s: number, col: number, tag?: number) => { const e = front && s > 0 && l > K.rear - 0.01 ? K.rear : (s < 0 ? Math.max : Math.min)(l + pvkInset(K, k, l, line[0][0], line[m][0], base, Math.max(...ys)), s < 0 ? f : g), foot = l - s * 0.003, P: PvkXY[] = [...line]; if (ys[m] > base + 0.01) P.push([line[m][0], base]); if (ys[0] > base + 0.01) P.push([line[0][0], base]); if (P.length > 2) pvkFace(K, P.map(([x, y]) => (e !== l && y < base + 0.02 ? at(x, foot, y - 0.03) : at(x, e, y))), at(0, s, 0), col, tag); };   // (An end never stands out past the roof's own edge. One that keeps clear of another plane still has its foot on the wall under it.)
  for (const [i, s, k] of [[0, -1, front ? "l" : "f"], [m, 1, front ? "r" : "b"]] as const) { const [x, y] = line[i]; if (y - base < 0.02) continue; const e = x + pvkInset(K, k, x, l0, l1, base, y), foot = e !== x ? x - s * 0.003 : e, y0 = e !== x ? base - 0.03 : base; pvkFace(K, [at(foot, l0, y0), at(foot, l1, y0), at(e, l1, y), at(e, l0, y)], at(s, 0, 0), shade(end, 0.95)); }   // (and the walls under its eaves, where they stand over the walls' foot)
  fill(l0, front ? "f" : "l", -1, o.glass ? 0xffffff : end, o.glass ? PVK_GLASS : undefined); if (o.back !== false) fill(l1, front ? "b" : "r", 1, shade(end, 0.94));
}
// Lines for roofs, from a to z: a gable (its ridge at `at` across), a gambrel, a butterfly, a bow, and a row of folds.
export const pvkGable = (a: number, z: number, y: number, rise: number, at = 0.5, dz = 0): PvkLine => [[a, y], [a + (z - a) * at, y + rise], [z, y + dz]];
export const pvkGambrel = (a: number, z: number, y: number, rise: number, in0 = 0.17, k = 0.62): PvkLine => [[a, y], [a + (z - a) * in0, y + rise * k], [(a + z) / 2, y + rise], [z - (z - a) * in0, y + rise * k], [z, y]];
export const pvkButterfly = (a: number, z: number, y: number, ha: number, hz: number, at = 0.5): PvkLine => [[a, y + ha], [a + (z - a) * at, y], [z, y + hz]];
export const pvkBow = (a: number, z: number, y: number, rise: number, n = 6, sharp = 1): PvkLine => Array.from({ length: n + 1 }, (_, i) => { const f = Math.PI * i / n; return [(a + z) / 2 - Math.cos(f) * (z - a) / 2, y + Math.sin(f) ** sharp * rise] as const; });
export const pvkFolds = (a: number, z: number, y: number, rise: number, n: number, first = 0): PvkLine => Array.from({ length: 2 * n + 1 }, (_, i) => [a + (z - a) * i / (2 * n), y + ((i + first) % 2 ? rise : 0)] as const);
// A solid whose walls lean, over `lo` at y0 and `hi` at y1, each [p0, p1, n0, n1]: a hipped roof, a mansard, a funnel or a raked front. `tags` lights its front ("f"), or makes it glass.
export type PvkR = readonly [p0: number, p1: number, n0: number, n1: number];
export function pvkTaper(K: PvkKit, lo: PvkR, y0: number, hi: PvkR, y1: number, c: number, o: { parts?: string; top?: number; under?: number; front?: number } = {}) {
  const V = (R: PvkR, y: number): PvkPt[] => [[R[0], R[2], y], [R[1], R[2], y], [R[1], R[3], y], [R[0], R[3], y]].map((q) => pvkFit(K, q as unknown as PvkPt)), A = V(lo, y0), B = V(hi, y1), H: PvkPt[] = [[0, -1, 0], [1, 0, 0], [0, 1, 0], [-1, 0, 0]], parts = o.parts ?? "frbl"; pvkTop(K, y1);
  for (let i = 0; i < 4; i++) if (parts.includes("frbl"[i])) { const j = (i + 1) % 4, ax = i % 2 ? 0 : 1, lean = (B[i][ax] - A[i][ax]) * (i === 0 || i === 3 ? 1 : -1) / (y1 - y0), h: PvkPt = [H[i][0], H[i][1], lean]; pvkFace(K, [A[i], A[j], B[j], B[i]], h, shade(c, [1, 0.95, 0.92, 0.97][i]), i ? -1 : o.front); }
  if (o.top !== undefined) pvkFace(K, B, [0, 0, 1], o.top); if (o.under !== undefined) pvkFace(K, A, [0, 0, -1], o.under);
}
// A hipped roof over R with eaves `e` wide. `cut` under 1 stops it short with a flat top.
export function pvkHip(K: PvkKit, R: PvkR, y: number, rise: number, e: number, c = K.roof, edge = K.trim, cut = 1, b0 = -9): PvkR {   // (from b0 on it is drawn: what lies before that is inside a taller part)
  const [p0, n0] = pvkFit(K, [R[0] - e, R[2] - e, y]), [p1, n1] = pvkFit(K, [R[1] + e, R[3] + e, y]), r = Math.min(p1 - p0, n1 - n0) / 2 * cut, hi: PvkR = [p0 + r, p1 - r, n0 + r, n1 - r], t = 0.17; const q: [number, number, number, number] = [Math.max(p0, n0 < 0 ? 0.05 : 0), p1, n0, n1];
  if (b0 > q[0] && b0 < hi[0] && cut === 1) {
    const u = (b0 - p0) / r, Y = y + t, T = Y + rise, m = Y + rise * u, i = n0 + r * u, j = n1 - r * u; q[0] = b0;
    for (const [e0, e1, f0, h, s] of [[n0, i, hi[2], -1, 1], [n1, j, hi[3], 1, 0.92]] as const) pvkFace(K, [[b0, e0, Y], [p1, e0, Y], [hi[1], f0, T], [hi[0], f0, T], [b0, e1, m]], [0, h, r / rise], shade(c, s));
    pvkFace(K, [[p1, n0, Y], [p1, n1, Y], [hi[1], hi[3], T], [hi[1], hi[2], T]], [1, 0, r / rise], shade(c, 0.95)); pvkFace(K, [[b0, i, m], [hi[0], hi[2], T], [hi[0], hi[3], T], [b0, j, m]], [-1, 0, r / rise], shade(c, 0.97));
  } else pvkTaper(K, q, y + t, hi, y + t + rise, c, { top: cut < 1 ? shade(c, 0.9) : undefined });
  pvkBox(K, q[0], q[1], q[2], q[3], y, y + t, edge, "flr"); pvkFine(K, () => pvkBox(K, q[0], q[1], q[2], q[3], y, y + t, edge, "ub")); return hi;
}
// A flat roof at y inside a low parapet of colour c, on top of walls that end at y.
export function pvkFlat(K: PvkKit, p0: number, p1: number, n0: number, n1: number, y: number, ph: number, c: number, cap = shade(c, 0.86)) {
  const Y = y + (ph < 0.05 ? 0 : 0.02); pvkFace(K, [[p0, n0, Y], [p1, n0, Y], [p1, n1, Y], [p0, n1, Y]], [0, 0, 1], K.roof); if (ph < 0.05) return; const t = 0.2, i: PvkR = [p0 + t, p1 - t, n0 + t, n1 - t];
  pvkBox(K, p0, p1, n0, n1, y, y + ph, c, "fblr"); const o: PvkPt[] = [[p0, n0, y + ph], [p1, n0, y + ph], [p1, n1, y + ph], [p0, n1, y + ph]], q: PvkPt[] = [[i[0], i[2], y + ph], [i[1], i[2], y + ph], [i[1], i[3], y + ph], [i[0], i[3], y + ph]];
  for (let k = 0; k < 4; k++) { const j = (k + 1) % 4; pvkFace(K, [o[k], o[j], q[j], q[k]], [0, 0, 1], cap); pvkFace(K, [q[k], q[j], [q[j][0], q[j][1], y], [q[k][0], q[k][1], y]], [[0, 1, 0], [-1, 0, 0], [0, -1, 0], [1, 0, 0]][k] as unknown as PvkPt, shade(c, 0.8)); }
}
// A sheet by its upper corners, `th` thick: a tilted plane or a twisted sail.
export function pvkSheet(K: PvkKit, pts: readonly PvkPt[], th: number, c: number, edge = K.trim, etag = -1) {
  pvkFace(K, pts, [0, 0, 1], c); const m = pts.reduce((q, v) => [q[0] + v[0] / pts.length, q[1] + v[1] / pts.length], [0, 0]);
  pts.forEach((P, i) => { const Q = pts[(i + 1) % pts.length], x = Q[1] - P[1], y = P[0] - Q[0], s = x * ((P[0] + Q[0]) / 2 - m[0]) + y * ((P[1] + Q[1]) / 2 - m[1]) < 0 ? -1 : 1; pvkFace(K, [P, Q, [Q[0], Q[1], Q[2] - th], [P[0], P[1], P[2] - th]], [x * s, y * s, 0], edge, etag); }); pvkFine(K, () => pvkFace(K, pts.map(([p, n, y]) => [p, n, y - th]), [0, 0, -1], shade(c, 0.62)));
}

// ---- turned and round things ----------------------------------------------------------------------------
// The middle of something r across, moved so that it stays inside the lot (or, high up, over the pavement).
export function pvkMid(K: PvkKit, p: number, n: number, r: number, y: number): PvkXY { const lo = (e: 0 | 1) => r + (K.ends[e] === "street" && y >= PVK_LOW ? -0.8 : 0.05); return [K.w < lo(0) + lo(1) ? K.w / 2 : pvkClamp(p, lo(0), K.w - lo(1)), Math.min(K.rear - r, Math.max(n, pvkOut(K, y) + r))]; }
// A shape turned round an upright axis: `prof` is [radius, height] pairs from the bottom up, each at most 1, drawn r across and h tall with its foot at y. `key` names the profile: two profiles never share one.
// `under` closes the foot of one that hangs in the air or stands out over what carries it.
export function pvkTurn(K: PvkKit, key: string, prof: readonly PvkXY[], p: number, n: number, y: number, r: number, h: number, c: number, seg = 10, tag = -1, under = false) {
  const [q, m] = pvkMid(K, p, n, r, y), [x, z] = sbPt(K.F, q, -m); if (tag !== -1) K.s.aux.set(0, 0, tag); K.s.lathe(`pvk:${key}`, prof, x, y + SB_G, z, r, h, c, seg); if (under) { const e = r * prof[0][0], Y = y + SB_G + h * prof[0][1], at = (i: number) => [x + Math.sin(i / seg * Math.PI * 2) * e, z + Math.cos(i / seg * Math.PI * 2) * e] as const, A = at(0); for (let i = 1; i + 1 < seg; i++) { const B = at(i), C = at(i + 1); K.s.tri(A[0], Y, A[1], B[0], Y, B[1], C[0], Y, C[1], shade(c, 0.7), [0, -1, 0], tag !== -1); } } if (tag !== -1) K.s.aux.set(0, 0, -1); pvkTop(K, y + h);
}
export const PVK_DOME: readonly PvkXY[] = [[1, 0], [0.87, 0.5], [0.5, 0.87], [0, 1]], PVK_BALL: readonly PvkXY[] = [[0, 0], [0.74, 0.16], [1, 0.5], [0.74, 0.84], [0, 1]], PVK_DRUM: readonly PvkXY[] = [[1, 0], [1, 1], [1, 1], [0, 1]], PVK_TUBE: readonly PvkXY[] = [[1, 0], [1, 1]];
export const PVK_SAUCER: readonly PvkXY[] = [[0.22, 0], [0.96, 0.42], [1, 0.5], [0.94, 0.58], [0.45, 0.86], [0, 1]], PVK_CONE: readonly PvkXY[] = [[1, 0], [0, 1]];
export const pvkBall = (K: PvkKit, p: number, n: number, y: number, r: number, c: number, seg = 7, tag = -1) => pvkTurn(K, "ball", PVK_BALL, p, n, y - r, r, 2 * r, c, seg, tag);   // (y is its middle)
// A thin round column from y0 to y1, moved clear of the way to the door. It returns where it stands.
export function pvkPost(K: PvkKit, p: number, n: number, y0: number, y1: number, r: number, c: number, seg = 5): number {
  const g = K.lane + 0.14 + r; if (y0 < K.ky && n < Math.max(K.N, 0.01) && Math.abs(p - K.pd) < g) p = p < K.pd ? K.pd - g : K.pd + g; if (n < K.N && (p < r + 0.05 || p > K.w - r - 0.05)) p = pvkClamp(p, r + 0.05, K.w - r - 0.05); if (y0 < K.ky && n < Math.max(K.N, 0.01) && Math.abs(p - K.pd) < g - 0.01) return -1;
  const m = Math.max(n, pvkOut(K, y0) + r), [x, z] = sbPt(K.F, p, -m); K.s.tubeSeg(x, (y0 + y1) / 2 + SB_G, z, r, y1 - y0, c, seg); return p;
}
// A round rod between two points.
export function pvkRod(K: PvkKit, P: PvkPt, Q: PvkPt, r: number, c: number, seg = 4, tag = -1, caps = false) {
  P = pvkFit(K, P); Q = pvkFit(K, Q); const v = [Q[0] - P[0], Q[1] - P[1], Q[2] - P[2]], l = Math.hypot(v[0], v[1], v[2]) || 1, e = v.map((q) => q / l), ref = Math.abs(e[2]) > 0.8 ? [1, 0, 0] : [0, 0, 1], x = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  let u = x(e, ref); const m = Math.hypot(u[0], u[1], u[2]); u = u.map((q) => q / m); const w = x(e, u), at = (A: PvkPt, i: number): PvkPt => { const f = Math.PI * 2 * (i + 0.5) / seg; return [0, 1, 2].map((k) => A[k] + (u[k] * Math.cos(f) + w[k] * Math.sin(f)) * r) as unknown as PvkPt; }, dir = (i: number): PvkPt => { const f = Math.PI * 2 * (i + 1) / seg; return [0, 1, 2].map((k) => u[k] * Math.cos(f) + w[k] * Math.sin(f)) as unknown as PvkPt; };
  for (let i = 0; i < seg; i++) { const h = dir(i); pvkFace(K, [at(P, i), at(Q, i), at(Q, i + 1), at(P, i + 1)], h, shade(c, 0.92 + 0.1 * h[2]), tag); }
  if (caps) for (const [A, s] of [[P, -1], [Q, 1]] as const) pvkFace(K, Array.from({ length: seg }, (_, i) => at(A, i)), [e[0] * s, e[1] * s, e[2] * s], c, tag);
}
// A star of `n` thin spikes that faces the street, r long, seen from both sides. Every other spike is shorter.
export function pvkStar(K: PvkKit, p: number, n: number, y: number, r: number, spikes: number, c: number, tag = PVK_GLOW) {
  const [q, m] = pvkMid(K, p, n, r * 0.8, y), at = (a: number, l: number): PvkPt => [q + Math.cos(a) * l, m, y + Math.sin(a) * l];
  for (let i = 0; i < spikes; i++) { const a = Math.PI / 2 + Math.PI * 2 * i / spikes, l = r * (i % 2 ? 0.62 : 1), e = Math.PI / spikes; for (const s of [-1, 1]) pvkFace(K, [at(a, l), at(a - e * 1.1, r * 0.17), at(a + e * 1.1, r * 0.17)].map((v) => [v[0], v[1] + (i % 2 ? 0.012 : 0), v[2]] as const), [0, s, 0], c, tag); }
}
// A line of light on the front: a thin bar that shines in colour c after dark.
export function pvkNeon(K: PvkKit, P: PvkXY, Q: PvkXY, n: number, c: number, w = 0.07) {
  const dx = Q[0] - P[0], dy = Q[1] - P[1], l = Math.hypot(dx, dy) || 1, ex = -dy / l * w / 2, ey = dx / l * w / 2; pvkFace(K, [[P[0] - ex, n, P[1] - ey], [Q[0] - ex, n, Q[1] - ey], [Q[0] + ex, n, Q[1] + ey], [P[0] + ex, n, P[1] + ey]], [0, -1, 0], c, PVK_GLOW);
}

// ---- the entrance ----------------------------------------------------------------------------------------
// The building's front door: its own entrance (streetdoors.ts), or a plain one. Behind an open porch (K.open) the door stands in the wall at N, over a floor from p0 to p1.
export function pvkDoor(K: PvkKit, c = K.wall, o: { hood?: boolean; p0?: number; p1?: number; floor?: number; glass?: boolean } = {}) {
  const { b, s, E } = K; if (!E) { sbEntry(b, K.F, K.pd, (o.glass ?? (b.shop > 0 && b.year > 1940)) && K.q1 - K.q0 > 2.4 ? "glass" : "plain", SB_G + 3); return; }
  if (!K.open) { drawEntry(s, b, { hood: o.hood ?? false, wall: shade(c, 0.78), wood: K.trim, stone: K.stone }); return; }
  lookDoor(s, { side: b.side, a: b.door, n: E.n, half: E.half, h: E.h, look: E.look, frame: K.trim, panel: b.accent } as KerbDoor, E.sill, DOOR_BACK);
  const p0 = o.p0 ?? K.a, p1 = o.p1 ?? K.z, floor = o.floor ?? K.stone, L = K.lane; pvkBox(K, p0, p1, 0.004, K.N, -0.05, Math.max(0.02, K.sill), shade(floor, 0.9), "flrt", floor);
  for (let k = 1; k < E.steps; k++) pvkBox(K, K.pd - L + 0.012 * k, K.pd + L - 0.012 * k, -k * SE_TREAD, 0.01 - (k - 1) * SE_TREAD, -0.05, SE_RISER * (E.steps - k), shade(floor, k % 2 ? 0.93 : 1), "flrt");
  if (b.n0 - E.out > 0.4) pvkBox(K, K.pd - L, K.pd + L, 0.05 - b.n0, -E.out - 0.004, -0.03, 0.025, shade(floor, 0.9), "t");
}
// A chimney or a slab of wall that runs up through the roof.
export const pvkSlab = (K: PvkKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c: number) => { pvkBox(K, p0, p1, n0, n1, y0, y1, c, "fblrt"); pvkTop(K, y1); };
// A box of plants on the ground from p0 to p1, left out where the way to the door runs. Its shrubs are out of sight from afar.
export function pvkPlanter(K: PvkKit, p0: number, p1: number, n0: number, n1: number, h: number, c: number, green = 0x4f8a4a) {
  const lo = K.pd - K.lane - 0.16, hi = K.pd + K.lane + 0.16; for (const [a, z] of p1 < lo || p0 > hi ? [[p0, p1]] : [[p0, lo], [hi, p1]]) {
    if (z - a < 0.5) continue; pvkBox(K, a, z, n0, n1, -0.02, h, c, "fblrt", shade(green, 0.7)); const m = sbRound((z - a) / 1.1, 1, 6), r = Math.min(0.34, (n1 - n0) * 0.6);
    pvkFine(K, () => { for (let i = 0; i < m; i++) { const [q, n] = pvkMid(K, a + (z - a) * (i + 0.5) / m, (n0 + n1) / 2, r, h); pvkTurn(K, "bush", [[0.7, 0], [1, 0.45], [0, 1]], q, n, h - 0.02, r, r * (1.3 + 0.7 * K.M(60 + i)), shade(green, 0.9 + 0.25 * K.M(70 + i)), 5); } });
  }
}
// A screen of breeze blocks that stands free at n, clear of the way to the door.
export function pvkScreen(K: PvkKit, p0: number, p1: number, n: number, y0: number, y1: number, c: number, hole = K.dark) {
  const lo = K.pd - K.lane - 0.2, hi = K.pd + K.lane + 0.2; if (y0 < K.ky && n < K.N + 0.05 && p1 > lo && p0 < hi) { if (lo - p0 > p1 - hi) p1 = lo; else p0 = hi; } if (p1 - p0 < 0.7) return; pvkBox(K, p0, p1, n, n + 0.14, y0, y1, c, "fblrt"); const [q0, m] = pvkFit(K, [p0, n, y0]), [q1] = pvkFit(K, [p1, n, y0]); pvkBreeze(K, K.F, -m + 0.004, q0 + 0.08, q1 - 0.08, y0 + 0.08, y1 - 0.08, c, hole);
}
// The street end's face as a place to stand a second front on: f gets the end (0 or 1), its face, and how far that face stands from p = 0 or w.
export const pvkSides = (K: PvkKit, f: (e: 0 | 1, S: SbFace) => void) => { for (const e of pvkStreets(K)) f(e, pvkEnd(K, e)); };
export const PVK_HOME = (r: number, looks: readonly number[]): BuildingType["entries"] => looks.flatMap((l, i) => [{ e: [ENTRY.recess, l, 0, r], w: 3 - i * 0.5 }, { e: [ENTRY.recess, l, 1, Math.round(r * 10 + 1) / 10], w: 2 - i * 0.4 }]);   // a door back under a porch r deep
export const PVK_FLUSH = (looks: readonly number[], w = 2): NonNullable<BuildingType["entries"]> => looks.map((l) => ({ e: [ENTRY.flush, l], w }));
