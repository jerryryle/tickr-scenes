// What the buildings of Gray Haven share (streetgreyhouses.ts, streetgreyshops.ts, streetgreytowers.ts): a fishing town of
// silver boards and shingles whose roofs, lofts, lamp rooms and hoists come from boats and nets.
//
// A building is a few **masses** (gykMass: a box whose windows are written as a row of letters), under roofs that are
// **profiles** (gykRoof: a line of points drawn out along the lot's depth or along the street),
// with porches, piles, lamp rooms and boats before and on them. The walls' and roofs' boards and courses are crops of the
// facade atlas, so they cost no triangles.
// Lengths along the front are `p`, from the end of the longer run, so the door is always in the farther half and a design is
// written once and mirrors itself. `n` is metres in from the front line, and `y` metres up. Behind a deep recess an **open**
// building's whole ground floor stands back at the door's plane (GykKit.N), and a porch is what lies before it.
//
// What stays past Batch.fineFrom's distance is the masses, the roofs' upper sides and the windows' panes.
import type { Batch } from "./geom.ts";
import type { Rand } from "./rng.ts";
import type { Building, Flank } from "./streetbuild.ts";
import type { KerbDoor } from "./doors.ts";
import type { Entry } from "./streetdoors.ts";
import type { SbCrop, SbFace, SbRect } from "./streetblocks.ts";
import { frontRect } from "./citykit.ts";
import { lerpColor, shade } from "./colour.ts";
import { WALLS } from "./contents.ts";
import { DOOR_BACK, lookDoor } from "./doors.ts";
import { FACADE } from "./facadetiles.ts";
import { PLACED, toTile } from "./placed.ts";
import { SB_G, SB_LOW, SB_OVER, sbEntry, sbFace, sbFlat, sbHides, sbLot, sbModel, sbPic, sbPt, sbQ, sbRound, sbSeam, sbVar, sbWalled } from "./streetblocks.ts";
import { drawEntry, ENTRY, entryCut, entryOf, SE_RISER, SE_TREAD } from "./streetdoors.ts";

export type GykSkin = "lap" | "batten" | "shingle" | "brick" | "stone" | "concrete" | "metal" | "plain";
export type GykPt = readonly [p: number, n: number, y: number];
export type GykLine = readonly (readonly [x: number, y: number])[];   // a roof's profile: x along p or n
export interface GykPane { a: number; z: number; u: number; v: number; k: string }
interface GykSolid { p0: number; p1: number; n0: number; n1: number; y0: number; y1: number; has?: (p: number, n: number, y: number) => boolean }
interface GykDue { F: SbFace; o: number; h: GykPane; fine: boolean; draw: (h: GykPane) => void }
interface GykPlane { k: string; at: number; a: number; z: number; u: number; v: number }
export interface GykKit {
  b: Building; s: Batch; M: (k: number) => number; Mi: (k: number, n: number) => number;
  R: SbRect; F: SbFace; w: number; d: number; cell: number;   // (F: the front's face, along p)
  a: number; z: number; W: number;              // where the body begins and ends along p, and its width
  E: Entry | null; N: number; open: boolean;    // the entrance, the plane of the ground floor's front, and whether that stands back at the door
  pd: number; q0: number; q1: number; lane: number; sill: number;   // the door's middle, the stretch of the front the entrance takes, its way's half width, and its porch's floor
  ky: number; h1: number; fh: number; f: number;   // the height nothing hangs under at the door, the ground floor's ceiling, an upper storey's height, and the storeys
  ends: readonly [Flank, Flank]; left: boolean; room: number;   // what is at p = 0 and p = w, whether p runs with the frontage, and how far a piece at the ground may stand before the front line
  planes: GykPlane[]; solids: GykSolid[]; due: GykDue[]; at: { fine: number; slope: GykLine | null };   // (at.slope: the last roof whose eaves face the street; solids and due: what may cover a window, and the windows, which gykDoor draws last; at.fine: how many gykFine it is inside)
  big: boolean; skin: GykSkin; plain: boolean;   // (big: a wide or tall building, whose windows are drawn with less; plain: no fine trim)
  wall: number; trim: number; hue: number; roof: number; red: number; sea: number; dark: number; wood: number; stone: number; pale: number;
}
export const GYK_LIGHT: SbCrop = [FACADE.VICT_SASH, 51, 37, 63, 56], GYK_AMBER = 0xf0a850, GYK_GLOW = -6, GYK_LAMP = -2;   // (a plain piece of a sash, lit in warm light alone; and facade.ts's tags: a face that shines in its own colour after dark, and a warm lamp)
export const GYK_RED = 0xa0483a, GYK_WHITE = 0xf0ece0, GYK_ROPE = 0xb09a70, GYK_NETS = [0x3f8a96, 0xa0483a, 0x4f7a68, 0x8a7a52], GYK_FLOATS = [0xe8702c, 0xf0e8d8, 0x3f8a96, 0xe8b04a];
export const gykLum = (c: number) => ((c >> 16 & 255) * 0.3 + (c >> 8 & 255) * 0.59 + (c & 255) * 0.11) / 255;

export function gykStart(b: Building, s: Batch, rnd: Rand, o: { open?: boolean; shop?: boolean } = {}): GykKit {
  const { M, Mi } = sbModel(b), R = sbLot(b), F0 = sbFace(b, s, R, 0), w = F0.L, E = entryOf(b), door = b.door - b.a0, left = door > w / 2 - 0.01;
  // (A shop or a works without an entrance of its own may get a delivery's wide doors.)
  const e0 = o.open ? 0.85 : 1.5, k = E ? [E.keep[0] - b.a0, E.keep[1] - b.a0] : [door - e0, door + e0], [q0, q1] = left ? k : [w - k[1], w - k[0]];
  const F = left ? F0 : { ...F0, a: R.a1, da: -1, c0: F0.c1, c1: F0.c0 }, ky = E ? E.top + 0.57 : SB_G + 3.03, open = !!o.open && E?.kind === ENTRY.recess;
  const ends: readonly [Flank, Flank] = left ? [b.flank[0], b.flank[1]] : [b.flank[1], b.flank[0]];
  const set = (e: 0 | 1) => Math.max(0, Math.min(ends[e] === "party" ? 0 : 0.3, (e ? w - q1 : q0) - 0.12));
  // (Street trees and what the city hangs on a wall ask where the walls are, as facadeBox would tell them.)
  const r = frontRect(b.side, R.a0, R.a1, R.n0, R.n1); for (const [x, z] of [[r.x0, r.z1], [r.x1, r.z1], [r.x1, r.z0], [r.x0, r.z0]]) PLACED.foot.push(...toTile(x, z));
  WALLS.at = { x0: r.x0, z0: r.z0, x1: r.x1, z1: r.z1, top: ky + 0.2 };
  const a = set(0), z = w - set(1), skin: GykSkin = b.mat === "shingle" ? "shingle" : b.mat === "brick" ? "brick" : b.mat === "stone" ? "stone" : b.mat === "concrete" ? "concrete" : b.mat === "metal" ? "metal" : Mi(60, 5) < 3 ? "lap" : "batten";
  const pale = gykLum(b.trim) > 0.55;
  return { b, s, M, Mi, R, F, w, d: b.d, cell: Math.floor(rnd() * 40), a, z, W: z - a, E, N: open ? E!.n - b.n0 : 0, open, pd: left ? door : w - door, q0, q1, lane: E?.lane ?? 0.7, sill: E ? E.sill : SB_G,
    ky, h1: o.shop ? Math.max(ky, SB_G + 3.2) + 1.05 : Math.max(ky + 0.14, SB_G + 2.95), fh: 2.8, f: b.floors, ends, left, room: Math.max(0, b.n0 - 0.12), planes: [], solids: [], due: [], at: { fine: 0, slope: null }, big: w * b.floors > 34, skin, plain: false,
    wall: b.wall, trim: b.trim, hue: b.accent, roof: b.roof, red: gykLum(b.wall) < 0.45 ? GYK_WHITE : lerpColor(GYK_RED, b.accent, 0.12), sea: lerpColor(0x5a8890, b.accent, 0.1), dark: lerpColor(b.wall, 0x33383a, 0.72), wood: lerpColor(b.wall, 0x8a7d6a, 0.45), stone: lerpColor(0x9a9c98, b.wall, 0.2), pale: pale ? b.trim : GYK_WHITE };
}
export const gykFine = (K: GykKit, f: () => void) => { const m = K.s.mark(); K.at.fine++; f(); K.at.fine--; K.s.fineFrom(m); };
export const gykTop = (y: number) => { if (WALLS.at) WALLS.at.top = Math.max(WALLS.at.top, y); };
export const gykEnd = (K: GykKit, e: 0 | 1): SbFace => sbFace(K.b, K.s, K.R, (e === 0) === K.left ? 1 : 2);   // the face of the lot's end at p = 0 or p = w, whose t is n
// How far a piece at height y may go: over the pavement (the least n), and along the front past the lot's two ends.
export const gykOut = (K: GykKit, y: number, n: number) => Math.max(n, y >= SB_LOW ? -(K.b.n0 + SB_OVER - 0.03) : -K.room);
export const gykLo = (K: GykKit, p: number, y = 9, n = 0) => Math.max(p, K.ends[0] === "street" && y >= SB_LOW ? -SB_OVER + 0.02 : n < -0.01 ? 0.052 : 0.013), gykHi = (K: GykKit, p: number, y = 9, n = 0) => Math.min(p, K.w + (K.ends[1] === "street" && y >= SB_LOW ? SB_OVER - 0.02 : n < -0.01 ? -0.052 : -0.013));
export const gykY = (K: GykKit, i: number) => (i > 0 ? K.h1 + (i - 1) * K.fh : SB_G);   // storey i's floor
export const gykRow = (len: number, k: string, each: number, lo = 1, hi = 9) => Array.from({ length: sbRound(len / each, lo, hi) }, () => k).join("");

// ---- faces -----------------------------------------------------------------------------------------
const gykAt = (K: GykKit, P: GykPt): [number, number, number] => { const [x, z] = sbPt(K.F, P[0], -P[1]); return [x, P[2], z]; };
const gykDir = (K: GykKit, h: GykPt): [number, number, number] => { const O = sbPt(K.F, 0, 0), H = sbPt(K.F, h[0], -h[1]); return [H[0] - O[0], h[2], H[1] - O[1]]; };
// A triangle and a quad by corners [p, n, y], facing roughly h. `tag` is the facade tag it shines by.
export function gykTri(K: GykKit, P: GykPt, Q: GykPt, R: GykPt, h: GykPt, c: number, tag?: number) {
  if (tag !== undefined) K.s.aux.set(0, 0, tag); K.s.tri(...gykAt(K, P), ...gykAt(K, Q), ...gykAt(K, R), c, gykDir(K, h), tag !== undefined); if (tag !== undefined) K.s.aux.set(0, 0, -1);
}
export const gykQuad = (K: GykKit, P: GykPt, Q: GykPt, R: GykPt, S: GykPt, h: GykPt, c: number, tag?: number) => { gykTri(K, P, Q, R, h, c, tag); gykTri(K, P, R, S, h, c, tag); };
// A skin's tile, and how much of it lies across and up a wall of w by h m.
function gykSkinUV(k: GykSkin, w: number, h: number): readonly [tile: number, uLen: number, vLen: number] {
  if (k === "lap") return [FACADE.SIDING, 0.16, h / 3];
  if (k === "batten" || k === "metal") return [FACADE.INDUSTRIAL, w / (k === "metal" ? 2.2 : 4.6), 0.7];
  if (k === "shingle") return [sbVar(FACADE.VICT_PLAIN, 1), w / 2.7, h / 2.7];
  if (k === "brick") return [FACADE.VICT_PLAIN, w / 3.2, h / 3.2]; if (k === "stone") return [sbVar(FACADE.VICT_PLAIN, 2), w / 3.4, h / 3.4];
  return k === "concrete" ? [sbVar(FACADE.BLANK, 2), w / 3, h / 2.6] : [-1, 0, 0];
}
// A quad in a skin: P to Q is its foot and S to R its head.
export function gykClad(K: GykKit, P: GykPt, Q: GykPt, R: GykPt, S: GykPt, h: GykPt, c: number, k: GykSkin) {
  let [p, q, r, s] = [P, Q, R, S].map((v) => gykAt(K, v)); const H = gykDir(K, h), len = (i: readonly number[], j: readonly number[]) => Math.hypot(i[0] - j[0], i[1] - j[1], i[2] - j[2]);
  const u = [0, 1, 2].map((i) => q[i] - p[i]), v = [0, 1, 2].map((i) => s[i] - p[i]), dot = (u[1] * v[2] - u[2] * v[1]) * H[0] + (u[2] * v[0] - u[0] * v[2]) * H[1] + (u[0] * v[1] - u[1] * v[0]) * H[2];
  if (dot < 0) [p, q, r, s] = [q, p, s, r]; const [tile, uLen, vLen] = gykSkinUV(k, Math.max(len(p, q), len(r, s)), len(p, s)); K.s.quad(p, q, r, s, c, tile, uLen, vLen);
}
// A level rectangle seen from below, which shines like a lamp after dark.
export const gykGlow = (K: GykKit, p0: number, p1: number, n0: number, n1: number, y: number) => { if (p1 - p0 > 0.2 && n1 - n0 > 0.1) gykQuad(K, [p0, n0, y], [p1, n0, y], [p1, n1, y], [p0, n1, y], [0, 0, -1], GYK_AMBER, GYK_GLOW); };
// How far a face steps in so that it does not lie in one plane with one drawn before it that looks the same way: 0, or some steps of 5 cm. `k` is a letter of gykBox's `parts`, `at` the face's plane, and a..z and u..v its stretch.
export function gykInset(K: GykKit, k: string, at: number, a: number, z: number, u: number, v: number): number {
  const s = k === "f" || k === "l" || k === "u" ? 0.05 : -0.05; let e = 0;
  for (let i = 0; i < 12 && K.planes.some((q) => q.k === k && Math.abs(q.at - at - e) < 0.034 && Math.min(q.z, z) - Math.max(q.a, a) > 0.004 && Math.min(q.v, v) - Math.max(q.u, u) > 0.004); i++) e += s;
  K.planes.push({ k, at: at + e, a, z, u, v }); return e;
}
// A box. `parts`: "f" front, "b" back, "l" and "r" its ends at p0 and p1, "t" top, "u" underside. `tag` as gykTri's.
export function gykBox(K: GykKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c: number, parts = "fblrt", top = shade(c, 1.06), tag?: number) {
  n0 = gykOut(K, y0, n0); p0 = gykLo(K, p0, y0, n0); p1 = gykHi(K, p1, y0, n0); if (p1 - p0 < 0.01 || n1 - n0 < 0.01 || y1 - y0 < 0.005) return; gykTop(y1);
  const e = (k: string, at: number, a: number, z: number, u: number, v: number) => (parts.includes(k) ? at + gykInset(K, k, at, a, z, u, v) : at), [P0, P1, N0, N1, Y0, Y1] = [p0, p1, n0, n1, y0, y1]; gykSolid(K, p0, p1, n0, n1, y0, y1);
  p0 = e("l", P0, N0, N1, Y0, Y1); p1 = e("r", P1, N0, N1, Y0, Y1); n0 = e("f", N0, P0, P1, Y0, Y1); n1 = e("b", N1, P0, P1, Y0, Y1); y0 = e("u", Y0, P0, P1, N0, N1); y1 = e("t", Y1, P0, P1, N0, N1);
  if (N1 > K.d - 0.02 && !parts.includes("b") && parts.includes("f") && /[lr]/.test(parts)) gykBack(K, p0, p1, K.d - 0.012, Y0, Y1, c);   // (a band that ends at the lot's back is closed there, just inside the wall under it)
  // (Where it stands in from the lot's end over a wall that ends beside it, a strip closes the head of that wall.)
  for (const [k, x, e] of [["l", p0, 0], ["r", p1, K.w]] as const) if (parts.includes(k) && Math.abs(x - e) < 0.12 && K.ends[k === "l" ? 0 : 1] === "party") { const q = K.planes.find((q) => q.k === k && Math.abs(q.at - e) < 0.002 && q.v > Y0 - 0.02 && q.v < Y1 - 0.02 && q.a < N1 - 0.3 && q.z > N0 + 0.3 && q.z - q.a > 1); if (q) gykFine(K, () => gykQuad(K, [Math.min(x, e), Math.max(q.a, N0), q.v + 0.006], [Math.max(x, e), Math.max(q.a, N0), q.v + 0.006], [Math.max(x, e), Math.min(q.z, N1), q.v + 0.006], [Math.min(x, e), Math.min(q.z, N1), q.v + 0.006], [0, 0, 1], shade(c, 0.9))); }
  for (const q of parts) {
    if (q === "f") gykQuad(K, [p0, n0, y0], [p1, n0, y0], [p1, n0, y1], [p0, n0, y1], [0, -1, 0], c, tag); else if (q === "b") gykQuad(K, [p0, n1, y0], [p1, n1, y0], [p1, n1, y1], [p0, n1, y1], [0, 1, 0], shade(c, 0.94), tag);
    else if (q === "l" || q === "r") { const x = q === "l" ? p0 : p1; gykQuad(K, [x, n0, y0], [x, n1, y0], [x, n1, y1], [x, n0, y1], [q === "l" ? -1 : 1, 0, 0], shade(c, 0.95), tag); }
    else { const y = q === "t" ? y1 : y0; gykQuad(K, [p0, n0, y], [p1, n0, y], [p1, n1, y], [p0, n1, y], [0, 0, q === "t" ? 1 : -1], q === "t" ? top : shade(c, 0.7), tag); }
  }
}
// A beam of `th` between two points. `cap` closes its ends.
export function gykBar(K: GykKit, P: GykPt, Q: GykPt, th: number, c: number, sides = 3, cap = false) {
  const p = gykAt(K, P), q = gykAt(K, Q), d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], L = Math.hypot(...d) || 1, up = Math.abs(d[1]) / L > 0.95 ? [1, 0, 0] : [0, 1, 0];
  let e = [d[1] * up[2] - d[2] * up[1], d[2] * up[0] - d[0] * up[2], d[0] * up[1] - d[1] * up[0]]; const le = Math.hypot(...e); e = e.map((v) => v / le); const g = [e[1] * d[2] - e[2] * d[1], e[2] * d[0] - e[0] * d[2], e[0] * d[1] - e[1] * d[0]].map((v) => v / L), r = th / (sides === 3 ? 1.6 : 1.42);
  for (let i = 0; i < sides; i++) {
    const A = 2 * Math.PI * (i + 0.25) / sides, B = 2 * Math.PI * (i + 1.25) / sides, o = (t: number) => [0, 1, 2].map((j) => (e[j] * Math.cos(t) + g[j] * Math.sin(t)) * r), a = o(A), b = o(B), h: [number, number, number] = [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
    const c1 = shade(c, 0.88 + 0.06 * i); K.s.tri(p[0] + a[0], p[1] + a[1], p[2] + a[2], q[0] + a[0], q[1] + a[1], q[2] + a[2], q[0] + b[0], q[1] + b[1], q[2] + b[2], c1, h); K.s.tri(p[0] + a[0], p[1] + a[1], p[2] + a[2], q[0] + b[0], q[1] + b[1], q[2] + b[2], p[0] + b[0], p[1] + b[1], p[2] + b[2], c1, h);
    if (cap && i) { const a0 = o(2 * Math.PI * 0.25 / sides); for (const [e, k] of [[p, -1], [q, 1]] as const) K.s.tri(e[0] + a0[0], e[1] + a0[1], e[2] + a0[2], e[0] + a[0], e[1] + a[1], e[2] + a[2], e[0] + b[0], e[1] + b[1], e[2] + b[2], c1, [k * d[0], k * d[1], k * d[2]]); }
  }
}

// ---- windows ---------------------------------------------------------------------------------------
// Something solid that may cover a window: a box, or the part of it that `has` tells.
const gykSolid = (K: GykKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, has?: GykSolid["has"]) => { if (p1 - p0 > 0.05 && n1 - n0 > 0.05 && y1 - y0 > 0.05) K.solids.push({ p0, p1, n0, n1, y0, y1, has }); };
// The largest part of a window on a face at `o` that nothing covers, or null when too little of it is left. A porthole stays round.
function gykFree(K: GykKit, F: SbFace, o: number, h: GykPane): GykPane | null {
  const e = 0.09, at = (t: number): [number, number] => { const x = o + 0.03; return [(F.a + F.da * t + F.oa * x - K.F.a) * K.F.da, F.n + F.dn * t + F.on * x - K.F.n]; }, [pa, na] = at(h.a - e), [pz, nz] = at(h.z + e), W = h.z - h.a, H = h.v - h.u;
  const S = K.solids.filter((q) => q.p0 < Math.max(pa, pz) && q.p1 > Math.min(pa, pz) && q.n0 < Math.max(na, nz) && q.n1 > Math.min(na, nz) && q.y0 < h.v + e && q.y1 > h.u - e); if (!S.length) return h;
  const m = Math.ceil(W / 0.12) + 1, q = Math.ceil(H / 0.12) + 1, T = (i: number) => h.a - e + (W + 2 * e) * i / m, Y = (j: number) => h.u - e + (H + 2 * e) * j / q, up = new Array<number>(m + 1).fill(0); let best = 0, r = [0, 0, 0, 0], any = false;
  for (let j = 0; j <= q; j++) for (let i = 0, y = Y(j); i <= m; i++) { const [p, n] = at(T(i)), hit = S.some((v) => p > v.p0 && p < v.p1 && n > v.n0 && n < v.n1 && y > v.y0 && y < v.y1 && (!v.has || v.has(p, n, y))); any ||= hit; up[i] = hit ? 0 : up[i] + 1; if (i === m) for (let l = 0; l <= m; l++) for (let z = l, k = 99; z <= m && (k = Math.min(k, up[z])); z++) if ((z - l) * (k - 1) > best) { best = (z - l) * (k - 1); r = [l, z, j - k + 1, j]; } }
  if (!any) return h; let a = T(r[0]) + e, z = T(r[1]) - e, u = Y(r[2]) + e, v = Y(r[3]) - e; const wide = h.k === "g" || h.k === "h"; if (!best || z - a < Math.min(0.5, W * 0.9) || v - u < Math.min(wide ? 0.4 : 0.7, H * 0.9) || !wide && z - a < W * 0.5) return null;
  if (h.k === "o") { const k = Math.min(z - a, v - u) / 2, t = Math.max(a + k, Math.min(z - k, (h.a + h.z) / 2)), y = Math.max(u + k, Math.min(v - k, (h.u + h.v) / 2)); a = t - k; z = t + k; u = y - k; v = y + k; }
  return { ...h, a, z, u, v };
}
// Keeps a window until everything that may cover it stands. `draw` puts down what is left of it.
export const gykLater = (K: GykKit, F: SbFace, o: number, h: GykPane, draw: GykDue["draw"]) => { K.due.push({ F, o, h, fine: K.at.fine > 0, draw }); };
function gykWindows(K: GykKit) { for (const { F, o, h, fine, draw } of K.due.splice(0)) { const q = gykFree(K, F, o, h); if (q) { if (fine) gykFine(K, () => draw(q)); else draw(q); } } }
// A window on a face at `o`: a pane, which stays from afar, on a flat casing, with its sill and its bars.
export function gykPane(K: GykKit, F: SbFace, o: number, h: GykPane, trim = K.trim) {
  if (h.z - h.a < 0.2 || h.v - h.u < 0.2) return; const cell = K.cell; K.cell += h.k === "l" || h.k === "v" ? 0 : h.k === "g" ? sbRound((h.z - h.a) / 4.5, 1) : 1; gykLater(K, F, o, h, (q) => gykGlaze(K, F, o, q, trim, cell));
}
function gykGlaze(K: GykKit, F: SbFace, o: number, h: GykPane, trim: number, cell: number) {
  const { a, z, u, v, k } = h, e = k === "g" || k === "h" ? 0.08 : 0.13, W = z - a, H = v - u, m = (a + z) / 2;
  if (k === "l" || k === "v") {   // a loading door or a louvre
    const c = k === "l" ? K.red : K.dark; sbQ(F, a, z, o + 0.045, u, v, c); gykFine(K, () => {
      sbQ(F, a - e, z + e, o + 0.028, u - 0.05, v + e, trim);
      if (k === "v") for (let i = 0, n = sbRound(H / 0.42, 2, 5); i < n; i++) sbQ(F, a + 0.05, z - 0.05, o + 0.06, u + H * (i + 0.2) / n, u + H * (i + 0.62) / n, shade(c, 1.45));
      else { sbQ(F, m - 0.03, m + 0.03, o + 0.06, u, v, shade(c, 0.6)); for (const y of [u + H * 0.2, u + H * 0.72]) sbQ(F, a + 0.06, z - 0.06, o + 0.06 + 0.01 * (y > u + H / 2 ? 1 : 2), y, y + 0.09, shade(c, 0.72)); }
    }); return;
  }
  if (k === "o") { gykDisc(K, F, m, (u + v) / 2, H / 2 + 0.14, o + 0.03, trim, 8); gykDisc(K, F, m, (u + v) / 2, H / 2, o + 0.045, 0x33454f, 8); sbPic(F, m - H * 0.34, m + H * 0.34, o + 0.055, (u + v) / 2 - H * 0.34, (u + v) / 2 + H * 0.34, GYK_LIGHT, 0xffffff, cell); return; }
  const rooms = k === "g" ? sbRound(W / 4.5, 1) : 1, top = k === "a" ? v - W * 0.3 : v;
  for (let i = 0; i < rooms; i++) sbPic(F, a + W * i / rooms, a + W * (i + 1) / rooms, o + 0.045, u, top, GYK_LIGHT, 0xffffff, cell + i);
  if (k === "a") for (const [q, out, c] of [[e, 0.03, trim], [0, 0.045, 0x33454f]] as const) { const X = [-1, -0.7, 0, 0.7, 1], Y = [0, 0.72, 1, 0.72, 0]; for (let i = 0; i < 4; i++) gykFaceTri(K, F, m, top, m + X[i] * (W / 2 + q), top + Y[i] * (W * 0.3 + q), m + X[i + 1] * (W / 2 + q), top + Y[i + 1] * (W * 0.3 + q), o + out, c); }
  gykFine(K, () => {
    sbQ(F, a - e, z + e, o + 0.03, u - e * 0.8, k === "a" ? top : v + e * 1.1, trim); if (k === "x") for (const [p, q] of [[a - 0.55, a - 0.15], [z + 0.15, z + 0.55]]) sbQ(F, p, q, o + 0.04, u, v, K.red);
    if (K.plain) return; if (k !== "g" && k !== "h") { sbQ(F, a - e - 0.05, z + e + 0.05, o + 0.1, u - 0.17, u - 0.07, trim); if (!K.big) sbFlat(F, a - e - 0.05, z + e + 0.05, o + 0.03, o + 0.1, u - 0.07, trim); }
    if (k === "g" || k === "h") { const n = sbRound(W / (K.big ? 2 : 1.2), 1, 9); for (let i = 1; i < n; i++) sbQ(F, a + W * i / n - 0.045, a + W * i / n + 0.045, o + 0.06, u, v, trim); if (H > 2) sbQ(F, a, z, o + 0.07, v - 0.72, v - 0.64, trim); }
    else { if (H > 0.9) sbQ(F, a, z, o + 0.06, (u + top) / 2 - 0.035, (u + top) / 2 + 0.035, trim); if (W > (K.big ? 1.3 : 0.7)) sbQ(F, m - 0.035, m + 0.035, o + 0.07, u, top, trim); }
  });
}
export function gykFaceTri(K: GykKit, F: SbFace, t0: number, y0: number, t1: number, y1: number, t2: number, y2: number, o: number, c: number, tag?: number) {
  const P = sbPt(F, t0, o), Q = sbPt(F, t1, o), R = sbPt(F, t2, o), O = sbPt(F, 0, 0), H = sbPt(F, 0, 1);
  if (tag !== undefined) K.s.aux.set(0, 0, tag); K.s.tri(P[0], y0, P[1], Q[0], y1, Q[1], R[0], y2, R[1], c, [H[0] - O[0], 0, H[1] - O[1]], tag !== undefined); if (tag !== undefined) K.s.aux.set(0, 0, -1);
}
export function gykDisc(K: GykKit, F: SbFace, t: number, y: number, r: number, o: number, c: number, n = 8, tag?: number) {
  const at = (i: number) => { const f = 2 * Math.PI * (i + 0.5) / n; return [t + Math.cos(f) * r, y + Math.sin(f) * r]; };
  for (let i = 1; i < n - 1; i++) gykFaceTri(K, F, at(0)[0], at(0)[1], at(i)[0], at(i)[1], at(i + 1)[0], at(i + 1)[1], o, c, tag);
}
// The windows a row of letters makes in a wall, a letter to each equal bay: "." none, "w" a sash, "t" a tall one, "p" a wide one, "s" a small one, "h" a band under the ceiling, "g" glass from floor to ceiling, "i" an upright slot,
// "o" a porthole, "a" a round-headed one, "x" a sash between shutters, "l" a loading door and "v" a louvre. Letters "g" and "h" alike beside one another make one window. On the door's wall they leave the entrance clear.
export function gykPanes(K: GykKit, fr: string, t0: number, t1: number, y0: number, y1: number, door: boolean): GykPane[] {
  const B = (t1 - t0) / fr.length, H = y1 - y0, out: GykPane[] = [], k0 = K.q0 - 0.2, k1 = K.q1 + 0.2;
  for (let i = 0; i < fr.length;) {
    let j = i + 1; const k = fr[i]; if (k === "g" || k === "h") while (j < fr.length && fr[j] === k) j++; let m = t0 + B * (i + j) / 2; const W = B * (j - i); i = j; if (k === ".") continue;
    let e = Math.min(0.5, W * 0.3), u = y0 + 0.9, v = Math.min(y1 - 0.34, u + 1.65);
    if (k === "t" || k === "a") { u = y0 + 0.5; v = Math.min(y1 - 0.32, u + 2.1); e = Math.min(k === "a" ? 0.6 : 0.5, W * 0.32); } else if (k === "p") e = Math.min(1.05, W * 0.38); else if (k === "s") { e = Math.min(0.38, W * 0.3); v = Math.min(y1 - 0.4, y0 + 2.2); u = v - 0.75; }
    else if (k === "h") { e = W / 2 - 0.14; v = y1 - 0.24; u = Math.max(y0 + 0.25, v - 0.8); } else if (k === "g") { e = W / 2 - 0.13; u = y0 + 0.22; v = y1 - 0.24; } else if (k === "i") { e = Math.min(0.24, W * 0.3); u = y0 + 0.3; v = y1 - 0.3; }
    else if (k === "o") { e = Math.min(0.5, W * 0.3, H * 0.26); v = y0 + H * 0.58 + e; u = v - 2 * e; } else if (k === "x") e = Math.min(0.42, W / 2 - 0.62); else if (k === "l") { e = Math.min(0.95, W * 0.36); u = y0 + 0.12; v = Math.min(y1 - 0.3, u + 2.25); } else if (k === "v") { e = Math.min(0.7, W * 0.34); }
    if (e < 0.16 || v - u < 0.25) continue;
    if (door && u < K.ky) {
      const r = e + (k === "x" ? 0.58 : 0.14);
      if (k === "g" || k === "h") { for (const [a, z] of [[m - e, Math.min(m + e, k0)], [Math.max(m - e, k1), m + e]]) if (z - a > 0.6) out.push({ a, z, u, v, k }); continue; }
      if (m + r > k0 && m - r < k1) { m = m < K.pd ? k0 - r : k1 + r; if (m - r < t0 + 0.04 || m + r > t1 - 0.04 || out.some((q) => q.z + 0.25 > m - r && q.a - 0.25 < m + r)) continue; }
    }
    out.push({ a: m - e, z: m + e, u, v, k });
  }
  return out;
}

// ---- walls -----------------------------------------------------------------------------------------
export interface GykSpec {
  k?: GykSkin; fr?: string | readonly string[]; sd?: string | readonly string[];   // the skin, and the rows of letters of its front and of an end on a street, one for each storey from the lowest (the last repeats)
  parts?: string; top?: number; trim?: number; rows?: number; bare?: boolean;    // its faces, the colour of a flat top, its windows' trim, its storeys, and no corner boards
  tile?: readonly [tile: number, bays: number];                                  // its front as a whole wall of an atlas tile in place of `fr`
}
const gykRowOf = (r: string | readonly string[] | undefined, i: number, or: string) => (r === undefined ? or : typeof r === "string" ? r : r[Math.min(i, r.length - 1)]);
const gykBackTile = (k: GykSkin) => (k === "brick" ? FACADE.BRICK : k === "stone" ? sbVar(FACADE.VICT_SASH, 2) : k === "concrete" ? sbVar(FACADE.PUNCHED, 2) : k === "metal" ? sbVar(FACADE.INDUSTRIAL, 3) : sbVar(FACADE.SIDING, 2));
// The head of a wall, carried on 4 cm past its top. It closes the slit under a roof, a deck or a storey that starts a little over the wall.
const gykHead = (F: SbFace, t0: number, t1: number, o: number, y1: number) => sbSeam(F, t0, o, t1, o, 0, 1, y1, 0.04);
// A solid with walls. An end over a gap and its back have small windows from the atlas.
export function gykMass(K: GykKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c = K.wall, o: GykSpec = {}) {
  n0 = gykOut(K, y0, n0); const l0 = p0, l1 = p1; p0 = Math.max(n0 < -0.01 && K.ends[0] !== "street" ? 0.05 : 0, p0); p1 = Math.min(n0 < -0.01 && K.ends[1] !== "street" ? K.w - 0.05 : K.w, p1); if (p1 - p0 < 0.2 || n1 - n0 < 0.2 || y1 - y0 < 0.05) return; gykTop(y1);
  const k = o.k ?? K.skin, parts = o.parts ?? "fblr", rows = o.rows ?? 1, H = (y1 - y0) / rows, trim = o.trim ?? K.trim, F = K.F, door = Math.abs(n0 - K.N) < 0.06 && y0 < SB_G + 0.6, skin = (f: SbFace, t0: number, t1: number, at: number, u: number, v: number, col: number) => { const [tile, uLen, vLen] = gykSkinUV(k, t1 - t0, v - u); sbQ(f, t0, t1, at, u, v, col, tile, 0, uLen, 0, vLen); };
  if (parts.includes("f")) {
    n0 += gykInset(K, "f", n0, p0, p1, y0, y1); const C = door && !K.open && p0 < K.pd && p1 > K.pd ? entryCut(K.b) : null;
    if (C) { const x0 = K.pd - K.lane + 0.01, x1 = K.pd + K.lane - 0.01, y = C.y1 - 0.01; skin(F, p0, x0, -n0, y0, y1, c); skin(F, x1, p1, -n0, y0, y1, c); if (y1 > y) skin(F, x0, x1, -n0, y, y1, c); }
    else if (o.tile) sbQ(F, p0, p1, -n0, y0, y1, c, o.tile[0], K.cell++, o.tile[1], 0, rows); else skin(F, p0, p1, -n0, y0, y1, c); gykHead(F, p0, p1, -n0, y1);
    for (let r = 0; r < rows; r++) for (const h of gykPanes(K, gykRowOf(o.fr, r, "."), p0, p1, y0 + H * r, y0 + H * (r + 1), door && !r)) gykPane(K, F, -n0, h, trim);
    if (!o.bare && !K.plain && (k === "lap" || k === "shingle" || k === "batten") && y1 - y0 > 2 && p1 - p0 > 1.6) gykFine(K, () => { for (const [t0, t1] of [[p0 + 0.012, p0 + 0.16], [p1 - 0.16, p1 - 0.012]]) { const y = door && t1 > K.q0 - 0.05 && t0 < K.q1 + 0.05 ? K.ky : y0; if (y1 - y > 0.1) sbQ(F, t0, t1, -n0 + 0.026, y, y1, trim); } });
  }
  // (An end wall that stands back on a ledge starts 3 cm under it, so that no slit shows along its foot.)
  for (const e of [0, 1] as const) if (parts.includes(e ? "r" : "l")) {
    const S = gykEnd(K, e), q = e ? p1 : p0, x = q + gykInset(K, e ? "r" : "l", q, n0, n1, y0, y1), at = e ? x - K.w : -x, edge = e ? p1 > K.z - 0.3 : p0 < K.a + 0.3, fl = edge ? K.ends[e] : "party", len = n1 - n0;
    if (fl === "gap" && len > 4 && H > 2 && x === q) sbQ(S, n0, n1, at, y0, y1, shade(c, 0.95), gykBackTile(k), K.cell++, sbRound(len / 4.4, 1), 0, rows); else skin(S, n0, n1, at, y0 - (n0 < -0.01 && y0 > SB_LOW - 0.1 && y0 < SB_LOW + 2 && (e ? p1 < l1 : p0 > l0) ? 0.03 : 0), y1, shade(c, 0.95)); gykHead(S, n0, n1, at, y1);
    if (fl === "street" && H > 1.9 && x === q) { const own = o.sd ?? (len > 3 ? gykRow(len, ".w", 2.9) + "." : "."); for (let r = 0; r < rows; r++) for (const h of gykPanes(K, gykRowOf(own, r, "."), n0, n1, y0 + H * r, y0 + H * (r + 1), false)) gykPane(K, S, at, h, trim); }
  }
  if (parts.includes("b")) { const x = n1 + gykInset(K, "b", n1, p0, p1, y0, y1), B = { ...F, n: F.n + x, on: 1 }, tall = H > 2.2 && p1 - p0 > 2; if (tall) sbQ(B, p0, p1, 0, y0, y1, shade(c, 0.95), gykBackTile(k), K.cell++, sbRound((p1 - p0) / 4.2, 1), 0, rows); else skin(B, p0, p1, 0, y0, y1, shade(c, 0.95)); gykHead(B, p0, p1, 0, y1); }
  if (sbWalled(parts)) sbHides(K.b, F, p0, p1, n0, n1, y0, y1); if (parts.includes("f") && parts.length > 1) gykSolid(K, p0, p1, n0, n1, y0, y1);
  if (n0 < -0.01 && y0 > SB_LOW - 0.1) for (const [t0, t1] of [[l0, p0], [p1, l1]]) if (t1 - t0 > 0.02 && t1 - t0 < 0.06) sbFlat(F, t0, t1, -n1, 0, y0 - 0.004, shade(c, 0.9));   // (the ledge it leaves on the wall below)
  if (o.top !== undefined) sbFlat(F, p0, p1, -n1, -n0, y1 + gykInset(K, "t", y1, p0, p1, n0, n1), o.top);
}
// The underside of an upper floor that stands out over a porch or on piles, with a beam along its edge.
export function gykSoffit(K: GykKit, p0: number, p1: number, n0: number, n1: number, y: number, beam = K.trim, lit = false) {
  if (n1 - n0 < 0.06) return; if (lit) gykGlow(K, p0 + 0.02, p1 - 0.02, n0 + 0.02, n1, y - 0.01); else gykQuad(K, [p0 + 0.02, n0 + 0.02, y], [p1 - 0.02, n0 + 0.02, y], [p1 - 0.02, n1, y], [p0 + 0.02, n1, y], [0, 0, -1], shade(K.wall, 0.62));
  gykBox(K, p0, p1, n0 - 0.05, n0 + 0.12, y - 0.24, y + 0.003, beam, "fblrtu");
}

// ---- roofs -----------------------------------------------------------------------------------------
// A gable over x0..x1, `h` tall over y, with its eaves `over` out and its ridge at `at` of the way.
export function gykGable(x0: number, x1: number, y: number, h: number, over = 0.35, at = 0.5): GykLine {
  const m = x0 + (x1 - x0) * at, l = h / Math.max(0.1, m - x0), r = h / Math.max(0.1, x1 - m); return [[x0 - over, y - over * l], [m, y + h], [x1 + over, y - over * r]];
}
export const gykGambrel = (x0: number, x1: number, y: number, h: number, over = 0.3): GykLine => { const w = x1 - x0, g = h * 0.68, q = w * 0.17, k = g / q; return [[x0 - over, y - over * Math.min(k, 0.7)], [x0, y], [x0 + q, y + g], [(x0 + x1) / 2, y + h], [x1 - q, y + g], [x1, y], [x1 + over, y - over * Math.min(k, 0.7)]]; };
// A boat's section turned over: full sides drawn in to a keel.
export const gykKeel = (x0: number, x1: number, y: number, h: number, over = 0): GykLine => [-1, -0.92, -0.72, -0.4, 0, 0.4, 0.72, 0.92, 1].map((u, i): [number, number] => [(x0 + x1) / 2 + u * ((x1 - x0) / 2 + over), y + h * [0, 0.3, 0.6, 0.84, 1, 0.84, 0.6, 0.3, 0][i]]);
export function gykHeight(L: GykLine, x: number): number { for (let i = 1; i < L.length; i++) if (x <= L[i][0] || i === L.length - 1) { const [a, b] = [L[i - 1], L[i]], t = Math.max(0, Math.min(1, (x - a[0]) / (b[0] - a[0] || 1))); return a[1] + (b[1] - a[1]) * t; } return L[0][1]; }
function gykClip(L: GykLine, lo: number, hi: number): [number, number][] { const out: [number, number][] = [[Math.max(lo, L[0][0]), gykHeight(L, Math.max(lo, L[0][0]))]]; for (const [x, y] of L) if (x > lo + 0.01 && x < hi - 0.01 && x > L[0][0] + 0.001 && x < L[L.length - 1][0] - 0.001) out.push([x, y]); const e = Math.min(hi, L[L.length - 1][0]); out.push([e, gykHeight(L, e)]); return out; }
export interface GykLid {
  c?: number; end?: number; edge?: number; k?: GykSkin; roofK?: GykSkin;   // colours: the roof, its gable ends' walls, its edges; the ends' skin and the roof's
  base?: number; span?: readonly [number, number]; th?: number;            // the height its ends' walls stand on, their stretch of the profile, and the roof's thickness
  o0?: number; o1?: number; wins?: readonly GykPane[]; ends?: string;      // how far it passes its two ends, windows in the first end, and which ends have a wall ("0", "1", "01" or "")
  high?: string;                                                           // the sides ("l", "r") that end high over `base` and get a wall there
}
// A roof: the profile L, drawn out from e0 to e1 (axis "N": the profile lies along the front and its first gable faces the street; "P": it lies along the depth, its eaves to the street).
export function gykRoof(K: GykKit, axis: "N" | "P", L: GykLine, e0: number, e1: number, o: GykLid = {}) {
  const c = o.c ?? K.roof, end = o.end ?? K.wall, edge = o.edge ?? K.trim, th = o.th ?? 0.2, N = axis === "N";
  // (Where a wall under one of its eaves stands a little higher than the roof there, the roof is raised onto it.)
  if (!N && o.ends !== "" && L.length > 1) for (const [k, i, j] of [["f", 0, 1], ["b", L.length - 1, L.length - 2]] as const) {
    const s = o.span?.[k === "f" ? 0 : 1] ?? L[i][0], y = gykHeight(L, s), v = K.planes.reduce((v, q) => (q.k === k && Math.abs(q.at - s) < 0.06 && q.a < e1 - 0.3 && q.z > e0 + 0.3 && q.v > v && q.v < y + 0.45 ? q.v : v), y - 0.01) + 0.01, [x0, y0] = L[i], [x1, y1] = L[j];
    if (v > y + 0.001 && Math.abs(x1 - s) > 0.4 && (s - x0) * (x1 - s) >= 0) L = L.map((q, t) => (t === i ? [x0, y1 + (v - y1) * (x0 - x1) / (s - x1)] : q)) as GykLine; else if (v > y + 0.001 && (x0 - s) * (x1 - s) > 0 && Math.abs(x0 - s) < 0.06) L = L.map((q, t) => (t === i ? [x0, Math.max(y0, v)] : q)) as GykLine;
  }
  const low = Math.min(L[0][1], L[L.length - 1][1]) - th, base = o.base ?? Math.max(L[0][1], L[L.length - 1][1]);
  const back = N ? K.d + 0.02 : gykHi(K, 99, low), f0 = N ? gykOut(K, low, e0 - (o.o0 ?? 0.35)) : gykLo(K, e0 - (o.o0 ?? 0.3), low), f1 = Math.min(back, e1 + (o.o1 ?? (N ? 0.02 : 0.3)));
  const Q = N ? gykClip(L, gykLo(K, -9, low, f0), gykHi(K, 99, low, f0)) : gykClip(L, gykOut(K, L[0][1] - th, L[0][0]), K.d + 0.02), P = (x: number, e: number, y: number): GykPt => (N ? [x, e, y] : [e, x, y]), H = (x: number, e: number, y: number): GykPt => (N ? [x, e, y] : [e, x, y]);
  let hi = 0; for (const q of Q) hi = Math.max(hi, q[1]); gykTop(hi);
  { const x0 = Q[0][0], x1 = Q[Q.length - 1][0], s0 = o.span?.[0] ?? x0, s1 = o.span?.[1] ?? x1, has = (x: number, e: number, y: number) => { const v = y - gykHeight(L, x); return v < 0 && (v > -th || o.ends !== "" && y > base && x > s0 && x < s1 && e > e0 && e < e1); }, y0 = Math.min(base, low); if (N) gykSolid(K, x0, x1, f0, f1, y0, hi, has); else if (o.ends !== "") K.at.slope = L; if (!N) gykSolid(K, f0, f1, x0, x1, y0, hi, (p, n, y) => has(n, p, y)); }
  let under = Math.min(o.span?.[0] ?? L[0][0], Q[Q.length - 1][0]); if (!N) while (under < Q[Q.length - 1][0] - 0.1 && gykHeight(L, under) < base + th && gykHeight(L, under + 0.1) > gykHeight(L, under)) under += 0.1;
  const tight = [f0 > e0 - (N ? 0.034 : 0.06), N || f1 < e1 + 0.06], far = Q[Q.length - 1][0], over = (i: number) => (tight[i] && (o.ends ?? "01").includes(String(i)) ? N ? Q[0][0] : under : far);   // (An end with no room for an edge board has one only out to `over`, before its wall starts, and that wall goes up to the roof.)
  const at = [f0, f1].map((f, i) => (tight[i] && (o.ends ?? "01").includes(String(i)) ? f + (i ? 0.006 : -0.006) : over(i) - Q[0][0] < 0.02 ? f : f + gykInset(K, N ? (i ? "b" : "f") : i ? "r" : "l", f, Q[0][0], over(i), low, hi)));
  const [A0, A1] = [f0, f1].map((f, i) => (tight[i] ? (N && i || !(o.ends ?? "01").includes(String(i)) ? f : N ? e0 : i ? Math.max(f, e1) : Math.min(f, e0)) : at[i]));   // (the ends of its slopes)
  for (let i = 1; i < Q.length; i++) {
    const [x0, y0] = Q[i - 1], [x1, y1] = Q[i], up = H(y0 - y1, 0, x1 - x0); if (Math.hypot(x1 - x0, y1 - y0) < 0.03) continue;
    if (y0 <= y1) gykClad(K, P(x0, A0, y0), P(x0, A1, y0), P(x1, A1, y1), P(x1, A0, y1), up, c, o.roofK ?? "shingle"); else gykClad(K, P(x1, A0, y1), P(x1, A1, y1), P(x0, A1, y0), P(x0, A0, y0), up, c, o.roofK ?? "shingle");
    gykFine(K, () => { for (const [i, f, h] of [[0, at[0], -1], [1, at[1], 1]]) { const x = Math.min(x1, over(i)), y = gykHeight(L, x); if (x - x0 > 0.01) gykQuad(K, P(x0, f, y0), P(x, f, y), P(x, f, y - th), P(x0, f, y0 - th), H(0, h, 0), edge); } if (Q.length < 5 || Math.max(e0 - f0, N ? 0 : f1 - e1) > 0.05) gykQuad(K, P(x0, A0, y0 - th), P(x1, A0, y1 - th), P(x1, N ? e0 : A1, y1 - th), P(x0, N ? e0 : A1, y0 - th), H(0, 0, -1), shade(edge, 0.7)); });
  }
  gykFine(K, () => { for (const [q, h] of [[Q[0], -1], [Q[Q.length - 1], 1]] as const) { const x = q[0] + gykInset(K, N ? (h < 0 ? "l" : "r") : h < 0 ? "f" : "b", q[0], f0, f1, q[1] - th, q[1]); gykQuad(K, P(x, A0, q[1]), P(x, A1, q[1]), P(x, A1, q[1] - th), P(x, A0, q[1] - th), H(h, 0, 0), shade(edge, 0.94)); } });
  // (A steep eave has an underside past the wall too, seen from the other side.)
  if (N && o.span && Q.length < 5) for (const [i, j, w] of [[0, 1, o.span[0]], [Q.length - 1, Q.length - 2, o.span[1]]]) { const [x, y] = Q[i], [u, v] = Q[j], k = (v - y) / Math.abs(u - x); if (k > 1 && Math.abs(w - x) > 0.1 && (w - x) * (u - x) > 0) gykFine(K, () => gykQuad(K, [x, e0, y - th], [x, A1, y - th], [w, A1, y - th + k * Math.abs(w - x)], [w, e0, y - th + k * Math.abs(w - x)], [w - x, 0, -1], shade(edge, 0.7))); }
  if (N && o.span && Q.length >= 5) gykFine(K, () => { for (const [q, w] of [[Q[0], o.span![0]], [Q[Q.length - 1], o.span![1]]]) if (Math.abs((w as number) - (q as readonly number[])[0]) > 0.1) { const [x, y] = q as readonly [number, number]; gykQuad(K, [x, e0, y - th], [x, A1, y - th], [w as number, A1, y - th], [w as number, e0, y - th], [0, 0, -1], shade(edge, 0.7)); if (o.k !== "plain") gykQuad(K, [x, e0 + 0.008, y - th], [w as number, e0 + 0.008, y - th], [w as number, e0 + 0.008, y + 0.02], [x, e0 + 0.008, y + 0.02], [0, -1, 0], end); } });
  if (!N && Q.length >= 5 && (o.span?.[0] ?? -9) - Q[0][0] > 0.1) { const x = Q[0][0], y = Math.max(Q[0][1] - th, Math.min(Q[0][1], base) - 0.01); gykFine(K, () => gykQuad(K, [e0, x, y], [Math.min(e1, f1), x, y], [Math.min(e1, f1), o.span![0], y], [e0, o.span![0], y], [0, 0, -1], shade(edge, 0.7))); }
  const s = o.span?.[0] ?? L[0][0], z = o.span?.[1] ?? L[L.length - 1][0], hull = N && Q.length >= 5 && o.k !== "plain", S = [hull || !N && Q.length >= 5 && gykHeight(L, s) > base + 0.5 ? Q[0][0] : s, hull ? Q[Q.length - 1][0] : z], G = gykClip(L, Math.max(S[0], Q[0][0]), Math.min(S[1], Q[Q.length - 1][0])).map(([x, y]): [number, number] => [x, y - th * 0.7]);
  const B = G.map(([x, y]): [number, number] => [x, y + th * 0.7 - 0.01]);
  // A wall closes the roof under an eave that the lot's end cuts off, under the high back of one slope that faces the street, and at the sides that `high` names.
  if (o.ends !== "") for (const h of [-1, 1]) {
    const [x, y] = h < 0 ? G[0] : G[G.length - 1], l = h < 0 ? L[0] : L[L.length - 1], cut = Math.abs(l[0] - (h < 0 ? Q[0] : Q[Q.length - 1])[0]) > 0.01 && l[1] <= base + 0.05, v = cut && N ? y + th * 0.7 - 0.005 : y - th * 0.3; if (v - base > (cut ? 0.02 : 0.12) && (cut || (N ? o.high?.includes(h < 0 ? "l" : "r") : h > 0))) { const w = h < 0 ? Math.min(x, s) : Math.max(x, z), g = Math.abs(w - x) < 0.06 ? w : x - h * 0.012; gykClad(K, P(g, e0, base), P(g, Math.min(e1, back), base), P(x - h * 0.012, Math.min(e1, back), v), P(x - h * 0.012, e0, v), H(h, 0, 0), shade(end, 0.95), o.k ?? K.skin); }
  }
  // Its ends' walls have a back where they hang in an open porch.
  if (!N && o.ends !== "" && K.N > 0.3 && base < K.h1 - 0.02 && S[0] < K.N - 0.1) for (const [e, h] of [[e0 + 0.065, 1], [e1 - 0.065, -1]]) gykQuad(K, [e, S[0], base], [e, K.N, base], [e, K.N, K.h1], [e, S[0], K.h1], [h, 0, 0], shade(end, 0.9));
  // (They begin where a wall in the same plane ends.)
  const foot = (i: number) => K.planes.reduce((v, q) => (q.k === (N ? (i ? "b" : "f") : i ? "r" : "l") && Math.abs(q.at - (i ? e1 : e0)) < 0.034 && q.a < s + (N ? 0 : K.N) + 0.02 && q.z > z - 0.02 && q.v > v && q.v > base - 0.12 && q.v < base + 0.35 ? q.v : v), -9), sole = [foot(0), foot(1)].map((v) => (v < 0 ? base : v));
  for (const [i, e, h] of [[0, e0, -1], [1, e1, 1]] as const) if ((o.ends ?? "01").includes(String(i))) gykGableWall(K, N, tight[i] ? B : G, tight[i] ? 0.01 : th * 0.7, sole[i], e + gykInset(K, N ? (i ? "b" : "f") : i ? "r" : "l", e, S[0], S[1], sole[i], hi), h, i && N ? shade(end, 0.95) : end, o.k ?? K.skin, i ? undefined : o.wins);
}
// The wall under a profile with one peak that lies `up` below the roof's upper side, from `base` up, in level slices so that its boards lie level.
function gykGableWall(K: GykKit, N: boolean, G: GykLine, up: number, base: number, e: number, h: number, c: number, k: GykSkin, wins?: readonly GykPane[]) {
  const ys = [...new Set([base, ...G.map((g) => g[1])].map((y) => Math.round(y * 1000) / 1000))].filter((y) => y >= base - 0.001).sort((a, b) => a - b), x0 = G[0][0], x1 = G[G.length - 1][0];
  const span = (y: number): [number, number] => { let l = x1, r = x0; for (let i = 0; i < G.length; i++) { if (G[i][1] >= y - 0.002) { l = Math.min(l, G[i][0]); r = Math.max(r, G[i][0]); } if (i) { const [a, b] = [G[i - 1], G[i]]; if ((a[1] - y) * (b[1] - y) < 0) { const x = a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]); l = Math.min(l, x); r = Math.max(r, x); } } } return [l, r]; };
  for (let i = 1, j = 0; i < ys.length; i++) { const u = ys[j], v = ys[i]; if (v - u < 0.02) continue; j = i; let [a, z] = span(u + 0.002), [p, q] = span(v - 0.002); if (z - a < 0.02) continue; if (q - p < 0.01) q = p + 0.01; const P = (x: number, y: number): GykPt => (N ? [x, e, y] : [e, x, y]); gykClad(K, P(a, u), P(z, u), P(q, v), P(p, v), N ? [0, h, 0] : [h, 0, 0], c, k === "batten" ? "lap" : k); }
  // (Behind its rake, 1 cm in, a strip goes on up to the roof's upper side, so that no slit shows between the two. It stops where that side falls below the base.)
  for (let i = 1; i < G.length; i++) {
    const P = (x: number, y: number): GykPt => (N ? [x, e - h * 0.01, y] : [e - h * 0.01, x, y]), lift = up - 0.002; let [p, u] = G[i - 1], [q, v] = G[i]; if (Math.max(u, v) + lift <= base) continue;
    if (u + lift < base) [p, u] = [p + (q - p) * (base - lift - u) / (v - u), base - lift]; else if (v + lift < base) [q, v] = [q + (p - q) * (base - lift - v) / (u - v), base - lift];
    if (q - p > 0.05) gykQuad(K, P(p, Math.max(base, u - 0.08)), P(q, Math.max(base, v - 0.08)), P(q, v + lift), P(p, u + lift), N ? [0, h, 0] : [h, 0, 0], c);
  }
  if (wins && N) for (const w of wins) gykPane(K, K.F, -e, w);
}
// A window in a gable, its middle at p.
export const gykWin = (p: number, w: number, u: number, v: number, k = "w"): GykPane => ({ a: p - w / 2, z: p + w / 2, u, v, k });
// A four-sided roof from the rectangle A = [p0, p1, n0, n1] at y0 up to B at y1.
export type GykQuadR = readonly [p0: number, p1: number, n0: number, n1: number];
export function gykHip(K: GykKit, A: GykQuadR, y0: number, B: GykQuadR, y1: number, c: number, o: { top?: number; k?: GykSkin; edge?: number; parts?: string } = {}) {
  if (y1 > y0 && A[3] > K.d - 0.02) y0 = K.planes.reduce((v, q) => (q.k === "b" && q.at > K.d - 0.06 && q.a < A[1] - 0.3 && q.z > A[0] + 0.3 && q.v > v && q.v < y0 + 0.2 ? q.v + 0.005 : v), y0);
  const n0 = gykOut(K, y0, A[2]), lo = gykLo(K, A[0], y0), up = gykHi(K, A[1], y0), a: GykQuadR = [lo < 0.02 && lo > 0 ? 0 : lo, up > K.w - 0.02 && up < K.w ? K.w : up, n0, Math.min(A[3], K.d + 0.02)], k = o.k ?? "shingle", q = (i: GykPt, j: GykPt, l: GykPt, m: GykPt, h: GykPt) => gykClad(K, i, j, l, m, h, c, k), parts = o.parts ?? "fblr"; gykTop(y1);
  const e = y1 > y0 ? 1 : -1; if (e > 0) gykSolid(K, a[0], a[1], a[2], a[3], y0, y1, (p, n, y) => { const t = (y - y0) / (y1 - y0), l = (i: 0 | 1 | 2 | 3) => a[i] + (B[i] - a[i]) * t; return p > l(0) && p < l(1) && n > l(2) && n < l(3); });
  if (parts.includes("f")) q([a[0], a[2], y0], [a[1], a[2], y0], [B[1], B[2], y1], [B[0], B[2], y1], [0, -1, 0.3 * e]); if (parts.includes("b")) q([a[0], a[3], y0], [a[1], a[3], y0], [B[1], B[3], y1], [B[0], B[3], y1], [0, 1, 0.3 * e]);
  if (parts.includes("l")) q([a[0], a[2], y0], [a[0], a[3], y0], [B[0], B[3], y1], [B[0], B[2], y1], [-1, 0, 0.3 * e]); if (parts.includes("r")) q([a[1], a[2], y0], [a[1], a[3], y0], [B[1], B[3], y1], [B[1], B[2], y1], [1, 0, 0.3 * e]);
  if (o.top !== undefined || e > 0 && B[1] - B[0] > 0.02 && B[3] - B[2] > 0.02) gykQuad(K, [B[0], B[2], y1], [B[1], B[2], y1], [B[1], B[3], y1], [B[0], B[3], y1], [0, 0, 1], o.top ?? c);
  if (o.edge !== undefined) gykFine(K, () => gykBox(K, a[0], a[1], a[2], a[3], y0 - 0.18, y0, o.edge!, a[3] > K.d - 0.02 ? "flru" : "fblru"));
}
// A chimney, `h` tall over y, with its cap and its pots.
export function gykChimney(K: GykKit, p: number, n: number, y: number, h: number, wp = 0.8, wn = 0.7, c = lerpColor(0x8a6a5c, K.stone, 0.35), pots = 1) {
  p = Math.max(gykLo(K, 0) + wp / 2 + 0.12, Math.min(gykHi(K, 99) - wp / 2 - 0.12, p)); gykBox(K, p - wp / 2, p + wp / 2, n - wn / 2, n + wn / 2, y, y + h, c, "fblrt", shade(c, 0.5));
  gykFine(K, () => { gykBox(K, p - wp / 2 - 0.08, p + wp / 2 + 0.08, n - wn / 2 - 0.08, n + wn / 2 + 0.08, y + h - 0.3, y + h - 0.1, shade(c, 1.18), "fblrtu"); for (let i = 0; i < pots; i++) gykBox(K, p + (i + 0.5 - pots / 2) * 0.36 - 0.11, p + (i + 0.5 - pots / 2) * 0.36 + 0.11, n - 0.11, n + 0.11, y + h, y + h + 0.34, 0xa86a4c, "fblrt", 0x3a2c26); });
}
// A stovepipe with a cap, leaning with its height when `bend`.
export function gykPipe(K: GykKit, p: number, n: number, y: number, h: number, r = 0.14, c = 0x5a5f60, bend = 0) {
  p = Math.max(gykLo(K, 0) + 0.35, Math.min(gykHi(K, 99) - 0.35, p)); const k = bend ? h * 0.55 : h, q = p + bend; gykBar(K, [p, n, y], [p, n, y + k], r * 2, c, 4, !!bend); if (bend) { gykBar(K, [p, n, y + k - 0.04], [q, n, y + k + 0.42], r * 2, shade(c, 0.9), 4, true); gykBar(K, [q, n, y + k + 0.36], [q, n, y + h], r * 2, c, 4, true); }
  const [x, z] = sbPt(K.F, q, -n); gykFine(K, () => K.s.cone(x, y + h + 0.2, z, r * 2.2, 0.3, shade(c, 0.8), 5)); gykTop(y + h);
}
// A plain wall that faces the yard, the back of a piece that stands clear of what is behind it. Each one at the lot's back stands 8 mm inside the one it crosses.
export const gykBack = (K: GykKit, p0: number, p1: number, n: number, y0: number, y1: number, c = K.wall) => { if (p1 - p0 < 0.02 || y1 - y0 < 0.02) return; if (n > K.d - 0.02) { const at = n; while (K.planes.some((q) => q.k === "yard" && Math.abs(q.at - n) < 0.004 && q.a < p1 && q.z > p0 && q.u < y1 && q.v > y0) && at - n < 0.045) n -= 0.008; K.planes.push({ k: "yard", at: n, a: p0, z: p1, u: y0, v: y1 }); } gykQuad(K, [p0, n, y0], [p1, n, y0], [p1, n, y1], [p0, n, y1], [0, 1, 0], shade(c, 0.94)); };
// A plain wall over the lot's depth from n0 to n1 at p that looks to p's lower (h = -1) or higher side.
export const gykSide = (K: GykKit, p: number, h: number, n0: number, n1: number, y0: number, y1: number, c = K.wall) => { if (n1 - n0 > 0.02 && y1 - y0 > 0.02) gykQuad(K, [p, n0, y0], [p, n1, y0], [p, n1, y1], [p, n0, y1], [h, 0, 0], shade(c, 0.95)); };
// The inner sides of walls p0..p1 that stand up to y round a roof L whose back falls below them.
export function gykParapet(K: GykKit, L: GykLine, p0: number, p1: number, y: number, c = K.wall) {
  const d = K.d - 0.012, v = gykHeight(L, d); let n = d; for (let i = L.length - 1; i > 0; i--) { const [a, b] = [L[i - 1], L[i]]; if (a[1] > y && b[1] <= y) { n = a[0] + (b[0] - a[0]) * (a[1] - y) / (a[1] - b[1]); break; } } if (y - v < 0.05 || d - n < 0.05) return;
  gykQuad(K, [p0, d, v], [p1, d, v], [p1, d, y], [p0, d, y], [0, -1, 0], shade(c, 0.9)); for (const [p, h] of [[p0 + 0.012, 1], [p1 - 0.012, -1]]) gykTri(K, [p, n, y], [p, d, y], [p, d, v], [h, 0, 0], shade(c, 0.88));
}
// The low back of a house whose roof L comes down past the head of its walls, from `top` to an eave at `eave`: its walls behind the place, which it returns, where the roof goes below `top`.
export function gykRear(K: GykKit, L: GykLine, p0: number, p1: number, top: number, eave: number, c = K.wall, y0 = SB_G, k = K.skin): number {
  const [[n0, v0], [n1, v1]] = L.slice(-2), n = n0 + (n1 - n0) * (v0 - top) / (v0 - v1); gykMass(K, p0, p1, n, K.d, y0, eave, c, { parts: "blr", bare: true, k });
  for (const [p, h] of [[p0, -1], [p1, 1]]) gykClad(K, [p, n, eave], [p, K.d, eave], [p, K.d, eave + 0.02], [p, n, top], [h, 0, 0], shade(c, 0.95), k); return n;
}
// A dormer whose front stands at n on a roof that rises toward the back: w wide, its walls h tall over y, under a gable, a shed or a boat's prow. `rear` closes one that rises over the ridge.
export function gykDormer(K: GykKit, p: number, w: number, n: number, y: number, h: number, back: number, o: { c?: number; kind?: "gable" | "shed" | "prow" | "round"; win?: string; roof?: number; rise?: number; rear?: boolean } = {}) {
  // (Its front comes forward to where the roof is as low as its foot, or its foot goes up.)
  const L = K.at.slope; if (L && gykHeight(L, n) > y + 0.05) { let e = n; while (e > 0.08 && gykHeight(L, e) > y + 0.05) e -= 0.05; n = e; y = Math.max(y, gykHeight(L, n) - 0.05); }
  const c = o.c ?? K.wall, kind = o.kind ?? "gable", p0 = p - w / 2, p1 = p + w / 2, rise = o.rise ?? w * 0.42; gykMass(K, p0, p1, n, back, y, y + h, c, { fr: ".", parts: o.rear ? "fblr" : "flr", bare: true });
  gykPane(K, K.F, -n, gykWin(p, Math.min(w - 0.5, kind === "shed" || o.win === "g" ? w - 0.5 : 1.05), y + 0.22, y + h - 0.18, o.win ?? "w"));
  const lid: GykLid = { c: o.roof ?? K.roof, end: c, base: y + h, span: [p0, p1], o0: kind === "prow" ? 0.55 : 0.2, th: 0.13, ends: o.rear ? "01" : "0", k: K.skin };
  if (kind === "shed") gykRoof(K, "P", [[n - 0.22, y + h + 0.06], [back, y + h + 0.25]], p0, p1, { ...lid, o0: 0.12, o1: 0.12, ends: "" });
  else if (kind === "prow") { const e = n - 0.6, t = y + h + rise; for (const k of [-1, 1]) { gykTri(K, [p + k * (w / 2 + 0.15), n, y + h], [p + k * (w / 2 + 0.15), back, y + h], [p, back, t], [k, 0, 1], lid.c!); gykTri(K, [p + k * (w / 2 + 0.15), n, y + h], [p, back, t], [p, e, t + 0.12], [k, -0.1, 1], lid.c!); gykTri(K, [p + k * (w / 2 + 0.15), n, y + h - 0.02], [p, e, t + 0.1], [p, n, y + h - 0.02], [0, -1, -0.3], c); } }
  else gykRoof(K, "N", kind === "round" ? gykKeel(p0, p1, y + h, rise, 0.1).filter((_, i) => i % 2 === 0) : gykGable(p0, p1, y + h, rise, 0.14), n, back, lid);
}

// ---- round pieces ------------------------------------------------------------------------------------
// A drum of `sides` round (p, n), r wide at y0 and r1 at y1, its flat side to the street. `win` gives a pane on every facet that can be seen.
export function gykDrum(K: GykKit, p: number, n: number, r: number, y0: number, y1: number, c: number, o: { sides?: number; r1?: number; tag?: number; win?: GykPane; top?: number; k?: GykSkin; under?: number; half?: boolean } = {}) {
  const S = o.sides ?? 8, r1 = o.r1 ?? r, f = (i: number, q: number, y: number): GykPt => { const t = 2 * Math.PI * (i + 0.5) / S; return [p + Math.sin(t) * q, n - Math.cos(t) * q, y]; }; gykTop(y1); { const c = Math.cos(Math.PI / S), R = Math.max(r, r1); gykSolid(K, p - R, p + R, n - R, n + R, y0, y1, (x, v, y) => { const q = (r + (r1 - r) * (y - y0) / (y1 - y0)) * c; for (let i = 0; i < S; i++) { const t = 2 * Math.PI * i / S; if ((x - p) * Math.sin(t) - (v - n) * Math.cos(t) > q) return false; } return true; }); }
  for (let i = 0; i < S; i++) {
    const t = 2 * Math.PI * (i + 1) / S, h: GykPt = [Math.sin(t), -Math.cos(t), r1 < r - 0.02 ? 0.5 : 0]; if (o.half && h[1] > 0.3) continue; const A = f(i, r, y0), B = f(i + 1, r, y0), C = f(i + 1, r1, y1), D = f(i, r1, y1), col = shade(c, 1 - 0.1 * Math.abs(h[0]) - (h[1] > 0 ? 0.08 : 0));
    if (r1 < 0.03) gykTri(K, A, B, C, h, col, o.tag); else if (o.k && o.tag === undefined) gykClad(K, A, B, C, D, h, col, o.k); else gykQuad(K, A, B, C, D, h, col, o.tag);
    if (o.win && h[1] < 0.1) { const w = o.win, L = 2 * r * Math.sin(Math.PI / S), g = Math.min(L * 0.32, 0.45), k = r * Math.cos(Math.PI / S), F: SbFace = { ...K.F, a: K.F.a + K.F.da * (p + h[0] * k), n: K.F.n + n + h[1] * k, da: K.F.da * -h[1], dn: h[0], oa: K.F.da * h[0], on: h[1], L }; gykPane(K, F, 0.01, { a: -g, z: g, u: w.u, v: w.v, k: w.k }); }
    if (o.top !== undefined) gykTri(K, D, C, [p, n, y1], [0, 0, 1], o.top); if (o.under !== undefined) gykTri(K, A, B, [p, n, y0], [0, 0, -1], o.under);
  }
}
export const gykCone = (K: GykKit, p: number, n: number, r: number, y: number, h: number, c: number, sides = 8) => gykDrum(K, p, n, r, y, y + h, c, { sides, r1: 0, under: shade(c, 0.6) });
// A lamp room on a tower: its gallery, its glass, which burns after dark, and its cap.
export function gykLamp(K: GykKit, p: number, n: number, r: number, y: number, h: number, cap: number, o: { sides?: number; rail?: number; dome?: boolean } = {}) {
  const S = o.sides ?? 8, g = r * 1.5; gykDrum(K, p, n, g, y, y + 0.16, K.trim, { sides: S, top: shade(K.trim, 0.9), under: shade(K.trim, 0.6) });
  gykDrum(K, p, n, r, y + 0.16, y + 0.16 + h, 0x9cb4b4, { sides: S, tag: GYK_LAMP });
  gykFine(K, () => { for (let i = 0; i < S; i++) { const t = 2 * Math.PI * (i + 0.5) / S, x = Math.sin(t), v = -Math.cos(t); if (v > 0.6) continue; gykBar(K, [p + x * r * 1.02, n + v * r * 1.02, y + 0.16], [p + x * r * 1.02, n + v * r * 1.02, y + 0.16 + h], 0.09, 0x3a4246); } for (let i = 0; i < S; i++) { const f = (j: number, v: number): GykPt => { const t = 2 * Math.PI * (j + 0.5) / S; return [p + Math.sin(t) * g * 0.96, n - Math.cos(t) * g * 0.96, v]; }, t = 2 * Math.PI * (i + 1) / S; for (const k of [-1, 1]) gykQuad(K, f(i, y + 0.72), f(i + 1, y + 0.72), f(i + 1, y + 0.79), f(i, y + 0.79), [Math.sin(t) * k, -Math.cos(t) * k, 0], o.rail ?? 0x3a4246); } });
  const c0 = y + 0.16 + h; gykDrum(K, p, n, r * 1.28, c0, c0 + (o.dome ? r * 0.55 : r * 0.95), cap, { sides: S, r1: o.dome ? r * 0.85 : 0, under: shade(cap, 0.6) }); if (o.dome) gykDrum(K, p, n, r * 0.85, c0 + r * 0.55, c0 + r, cap, { sides: S, r1: 0 });
  gykFine(K, () => gykBar(K, [p, n, c0 + r * 0.9], [p, n, c0 + r * 0.95 + 0.7], 0.07, 0x3a4246)); gykTop(c0 + r + 0.7);
}

// ---- porches, piles, stairs ----------------------------------------------------------------------------
// Whether a piece from p0 to p1 stands in the way in to the door.
export const gykInLane = (K: GykKit, p0: number, p1: number) => p1 > K.pd - K.lane - 0.14 && p0 < K.pd + K.lane + 0.14;
// Where posts th thick stand along a..z, about `each` apart, moved clear of the way in.
export function gykPosts(K: GykKit, a: number, z: number, each: number, th = 0.16): number[] {
  const n = sbRound((z - a) / each, 1, 9), l = K.pd - K.lane - 0.15 - th / 2, r = K.pd + K.lane + 0.15 + th / 2, out: number[] = [];
  for (let i = 0; i <= n; i++) { let p = a + th / 2 + 0.02 + (z - a - th - 0.04) * i / n; if (p > l && p < r) p = p < K.pd ? l : r; if (p < a + th / 2 || p > z - th / 2 || out.some((q) => Math.abs(q - p) < th + 0.25)) continue; out.push(p); }
  return out.sort((p, q) => p - q);
}
export const gykPost = (K: GykKit, p: number, n: number, y0: number, y1: number, th: number, c: number, parts = p < K.a + 0.5 || p > K.z - 0.5 ? "fblr" : "flr") => gykBox(K, p - th / 2, p + th / 2, n, n + th, y0, y1, c, parts);
// A rail along the front at n from p0 to p1, standing on y, clear of the way in: `x` crossed, else level bars, which `both` draws from behind too.
export function gykRail(K: GykKit, p0: number, p1: number, n: number, y: number, c = K.pale, x = false, clear = true, both = false) {
  const l = K.pd - K.lane - 0.16, r = K.pd + K.lane + 0.16; for (const [a, z] of clear && l < p1 && r > p0 ? [[p0, l], [r, p1]] : [[p0, p1]]) if (z - a > 0.4) gykFine(K, () => {
    gykBox(K, a, z, n, n + 0.07, y + 0.82, y + 0.92, c, both ? "fbt" : "ft"); if (x) { const m = sbRound((z - a) / 1.8, 1, 6); for (let i = 0; i < m; i++) { const u = a + (z - a) * i / m, v = a + (z - a) * (i + 1) / m; for (const [e, g, k] of [[0.08, 0.8, 0], [0.8, 0.08, 1]]) gykQuad(K, [u, n + 0.03 - 0.012 * k, y + e], [v, n + 0.03 - 0.012 * k, y + g], [v, n + 0.03 - 0.012 * k, y + g + 0.07], [u, n + 0.03 - 0.012 * k, y + e + 0.07], [0, -1, 0], c); if (both) for (const [e, g] of [[0.08, 0.8], [0.8, 0.08]]) gykQuad(K, [u, n + 0.04, y + e], [v, n + 0.04, y + g], [v, n + 0.04, y + g + 0.07], [u, n + 0.04, y + e + 0.07], [0, 1, 0], shade(c, 0.94)); } }
    else for (const e of [0.3, 0.56]) gykQuad(K, [a, n + 0.03, y + e], [z, n + 0.03, y + e], [z, n + 0.03, y + e + 0.06], [a, n + 0.03, y + e + 0.06], [0, -1, 0], c);
    if (both && !x) for (const e of [0.3, 0.56]) gykQuad(K, [a, n + 0.04, y + e], [z, n + 0.04, y + e], [z, n + 0.04, y + e + 0.06], [a, n + 0.04, y + e + 0.06], [0, 1, 0], shade(c, 0.94));
  });
}
// The floor of an open porch over p0..p1 as high as the door's sill, and the steps up to it.
export function gykDeck(K: GykKit, p0 = K.a, p1 = K.z, n0 = 0, c = K.wood) {
  if (K.E && K.open) { const y = K.sill; if (y > SB_G + 0.05) { gykBox(K, p0, p1, n0, K.N, SB_G - 0.04, y, shade(c, 0.8), "flr"); sbFlat(K.F, gykLo(K, p0, 0), gykHi(K, p1, 0), -K.N, -n0, y - 0.004, c); } else sbFlat(K.F, gykLo(K, p0, 0), gykHi(K, p1, 0), -K.N, -n0, SB_G + 0.014, c); }
}
// The door, its frame, its steps and what leads to it.
export function gykDoor(K: GykKit, o: { hood?: boolean; head?: 0 | 1 | 2 } = {}) {
  gykWindows(K); const { b, s, E, F } = K, D = b.door; if (!E) { sbEntry(b, sbFace(b, s, K.R, 0), D - b.a0, "plain", K.ky); return; }
  if (!K.open) { drawEntry(s, b, { hood: o.hood ?? true, head: o.head, stone: K.stone, wood: K.trim, headC: K.pale }); return; }
  lookDoor(s, { side: b.side, a: D, n: E.n, half: E.half, h: E.h, look: E.look, frame: K.trim, panel: b.accent } as KerbDoor, E.sill, DOOR_BACK); const L = K.lane, x = [K.pd - L, K.pd + L];
  for (let k = 1; k < E.steps; k++) { const y = E.sill - k * SE_RISER, n = -k * SE_TREAD, e = 0.012 * k; gykQuad(K, [x[0] + e, n, SB_G - 0.04], [x[1] - e, n, SB_G - 0.04], [x[1] - e, n, y], [x[0] + e, n, y], [0, -1, 0], shade(K.stone, 0.86)); gykQuad(K, [x[0] + e, n, y], [x[1] - e, n, y], [x[1] - e, n + SE_TREAD, y], [x[0] + e, n + SE_TREAD, y], [0, 0, 1], shade(K.stone, 1 - 0.04 * (k % 2))); for (const q of [0, 1]) gykQuad(K, [x[q] + (q ? -e : e), n, SB_G - 0.04], [x[q] + (q ? -e : e), 0, SB_G - 0.04], [x[q] + (q ? -e : e), 0, y], [x[q] + (q ? -e : e), n, y], [q ? 1 : -1, 0, 0], shade(K.stone, 0.78)); }
  if (b.n0 - E.out > 0.4) sbFlat(F, x[0], x[1], E.out + 0.01, b.n0 - 0.05, SB_G + 0.025, shade(K.stone, 0.86));
}
// An outside stair along the front from (p0, y0) up to (p1, y1), its outer edge at n and `wide` deep: a string, treads and a rail.
export function gykStair(K: GykKit, p0: number, y0: number, p1: number, y1: number, n: number, wide = 0.85, c = K.wood) {
  const rise = y1 - y0, m = sbRound(rise / (K.big ? 0.5 : 0.36), 4, 10), at = (i: number): [number, number] => [p0 + (p1 - p0) * i / m, y0 + rise * i / m];
  for (const [e, k] of [[n, -1], [n + wide, 1], [n + wide - 0.01, -1]] as const) gykQuad(K, [p0, e, y0 - 0.02], [p1, e, y1 - 0.3], [p1, e, y1], [p0, e, y0 + 0.28], [0, k, 0], shade(c, 0.86));
  gykQuad(K, [p0, n, y0 - 0.02], [p1, n, y1 - 0.3], [p1, n + wide, y1 - 0.3], [p0, n + wide, y0 - 0.02], [0, 0, -1], shade(c, 0.6));
  for (let i = 0; i < m; i++) { const [a] = at(i), [z, v] = at(i + 1); gykQuad(K, [a, n + 0.02, v], [z, n + 0.02, v], [z, n + wide - 0.02, v], [a, n + wide - 0.02, v], [0, 0, 1], shade(c, 1.08)); gykTri(K, [a, n + 0.012, v - rise / m], [z, n + 0.012, v], [a, n + 0.012, v], [0, -1, 0], shade(c, 0.86)); gykFine(K, () => gykQuad(K, [a, n + 0.02, v - rise / m], [a, n + wide - 0.02, v - rise / m], [a, n + wide - 0.02, v], [a, n + 0.02, v], [p0 < p1 ? -1 : 1, 0, 0], shade(c, 0.8))); }
  gykFine(K, () => { for (const e of [0.95, 0.6]) gykQuad(K, [p0, n + 0.03, y0 + e + 0.1], [p1, n + 0.03, y1 + e - 0.2], [p1, n + 0.03, y1 + e - 0.12], [p0, n + 0.03, y0 + e + 0.18], [0, -1, 0], K.pale); for (const i of [0, m >> 1, m]) { const [p, y] = at(i), q = Math.max(Math.min(p0, p1) + 0.05, Math.min(Math.max(p0, p1) - 0.05, p)); gykQuad(K, [q - 0.04, n + 0.018, y], [q + 0.04, n + 0.018, y], [q + 0.04, n + 0.018, y + 0.98], [q - 0.04, n + 0.018, y + 0.98], [0, -1, 0], K.pale); } });
}
// Round piles under an upper floor, crossed between.
export function gykPiles(K: GykKit, ps: readonly number[], n: number, y: number, r = 0.15, c = K.wood, cross = true) {
  n = Math.max(n, -K.room + r); for (const p of ps) { gykBar(K, [p, n, SB_G - 0.04], [p, n, y], r * 2, c, 4, true); gykFine(K, () => gykBar(K, [p, n, SB_G + 0.35], [p, n, SB_G + 0.62], r * 2.35, 0x4a5654, 4)); }
  if (cross) gykFine(K, () => { for (let i = 1; i < ps.length; i++) if (!gykInLane(K, ps[i - 1] + 0.1, ps[i] - 0.1) && ps[i] - ps[i - 1] > 1) { gykBar(K, [ps[i - 1], n + 0.05, y - 1.25], [ps[i], n + 0.05, y - 0.25], 0.11, c); gykBar(K, [ps[i], n + 0.14, y - 1.25], [ps[i - 1], n + 0.14, y - 0.25], 0.11, c); } });
}

// ---- things of the sea -----------------------------------------------------------------------------
// A small boat, its middle at (p, n) and its keel at y: `len` long along p, or along n with its bow to the street, and the right way up or turned over.
export function gykBoat(K: GykKit, p: number, n: number, y: number, len: number, beam: number, h: number, c: number, o: { axis?: "p" | "n"; over?: boolean; rim?: number; inside?: number } = {}) {
  const X = [-0.5, -0.24, 0.2, 0.5], B = [0.02, 0.86, 1, 0.62], up = (v: number) => (o.over ? y + h - v : y + v), pt = (i: number, side: number, deep: boolean): GykPt => { const t = X[i] * len, w = side * beam / 2 * B[i] * (deep ? 0.5 : 1), v = deep ? (i === 0 ? h * 0.3 : 0) : h * (i === 0 ? 1.18 : 1); return o.axis === "n" ? [p + w, n + t, up(v)] : [p + t, n + w, up(v)]; }, e = o.over ? 1 : -1, D = (t: number, w: number, v: number): GykPt => (o.axis === "n" ? [w, t, v] : [t, w, v]);
  for (const k of [-1, 1]) for (let i = 1; i < 4; i++) { const A = pt(i - 1, k, false), C = pt(i, k, false), E = pt(i, k, true), G = pt(i - 1, k, true); gykQuad(K, A, C, E, G, D(i === 1 ? -0.3 : 0, k, 0.35 * e), shade(c, k < 0 ? 1 : 0.92)); }
  for (let i = 1; i < 4; i++) { gykQuad(K, pt(i - 1, -1, true), pt(i, -1, true), pt(i, 1, true), pt(i - 1, 1, true), [0, 0, e], shade(c, 0.8)); if (!o.over) gykQuad(K, pt(i - 1, -1, false).map((v, j) => (j === 2 ? v - 0.12 : v)) as unknown as GykPt, pt(i, -1, false).map((v, j) => (j === 2 ? v - 0.12 : v)) as unknown as GykPt, pt(i, 1, false).map((v, j) => (j === 2 ? v - 0.12 : v)) as unknown as GykPt, pt(i - 1, 1, false).map((v, j) => (j === 2 ? v - 0.12 : v)) as unknown as GykPt, [0, 0, 1], o.inside ?? 0x8a7d66); }
  gykQuad(K, pt(3, -1, false), pt(3, 1, false), pt(3, 1, true), pt(3, -1, true), D(1, 0, 0), shade(c, 0.86));
  gykFine(K, () => { for (const k of [-1, 1]) for (let i = 1; i < 4; i++) { const A = pt(i - 1, k, false), C = pt(i, k, false), q = (P: GykPt, dy: number, dw: number): GykPt => (o.axis === "n" ? [P[0] + k * dw, P[1], P[2] + dy] : [P[0], P[1] + k * dw, P[2] + dy]); gykQuad(K, q(A, -0.1, 0.03), q(C, -0.1, 0.03), q(C, 0.05, 0.03), q(A, 0.05, 0.03), D(-0.1, k, 0), o.rim ?? GYK_WHITE); if (!o.over) gykQuad(K, q(A, -0.13, 0.03), q(C, -0.13, 0.03), q(C, 0.05, 0.03), q(A, 0.05, 0.03), D(0, -k, 0), shade(o.rim ?? GYK_WHITE, 0.85)); } });
}
// A hoist beam out of a gable at height y from the wall at n: its brace, its tackle and what hangs from it, over the pavement.
export function gykHoist(K: GykKit, p: number, n: number, y: number, o: { out?: number; load?: "bale" | "net" | "float" | "none"; drop?: number; c?: number } = {}) {
  const c = o.c ?? K.dark, e = gykOut(K, y, n - (o.out ?? 1)), x = e + 0.16, d = o.drop ?? 1; gykBox(K, p - 0.1, p + 0.1, e, n, y, y + 0.22, c, "flrtu"); gykFine(K, () => {
    gykBar(K, [p, n - 0.02, y - 0.6], [p, n - (n - e) * 0.62, y], 0.11, c); gykBox(K, p - 0.09, p + 0.09, x - 0.09, x + 0.09, y - 0.26, y, 0x3a4246, "fblr"); if (o.load === "none" || y - d - 0.7 < SB_LOW) return; gykBox(K, p - 0.02, p + 0.02, x - 0.02, x + 0.02, y - d, y - 0.26, GYK_ROPE, "fblr");
    if (o.load === "float") { const [a, z] = sbPt(K.F, p, -x); K.s.ico(a, y - d - 0.24, z, 0.26, K.hue); } else if (o.load === "net") gykDrum(K, p, x, 0.1, y - d - 0.65, y - d, GYK_NETS[K.Mi(77, 4)], { sides: 5, r1: 0.05 }); else gykBox(K, p - 0.28, p + 0.28, x - 0.22, x + 0.22, y - d - 0.5, y - d, 0xb09868, "fblrtu");
  });
}
// A net hung in swags along the face at n from p0 to p1, its head at y, with floats along its foot.
export function gykNet(K: GykKit, p0: number, p1: number, n: number, y: number, h: number, c = GYK_NETS[K.Mi(78, 4)], floats = true, clear = false) {
  if (clear && gykInLane(K, p0, p1)) return; const m = sbRound((p1 - p0) / 1.1, 2, 6), at = (i: number) => p0 + (p1 - p0) * i / m, lo = (i: number) => y - h * (i % 2 ? 1 : 0.55);
  gykFine(K, () => { for (let i = 0; i < m; i++) { for (const k of [-1, 1]) gykQuad(K, [at(i), n + 0.006 * k, y], [at(i + 1), n + 0.006 * k, y], [at(i + 1), n + 0.006 * k, lo(i + 1)], [at(i), n + 0.006 * k, lo(i)], [0, k, 0], shade(c, i % 2 ? 0.9 : 1.04)); } if (floats) for (let i = 0; i <= m; i += K.big ? 2 : 1) gykBox(K, at(i) - 0.09, at(i) + 0.09, n - 0.13, n - 0.02, lo(i) - 0.09, lo(i) + 0.09, GYK_FLOATS[(i + K.Mi(79, 4)) % 4], "flru"); });
}
// A shop's window of the atlas on the front at n over p0..p1, in a frame of its own over a stall riser.
export function gykShopWin(K: GykKit, F: SbFace, t0: number, t1: number, o: number, y1: number, trim = K.trim, y0 = SB_G) {
  if (t1 - t0 < 0.8) return; const v = 1 + (K.b.shop + K.cell) % 3, n = sbRound((t1 - t0) / 3.4, 1, 5), w = (t1 - t0) / n, old = K.b.year < 1950, u = y0 + (old ? 0.62 : 0.35);
  gykFine(K, () => sbQ(F, t0, t1, o + 0.02, y0 + 0.02, y1 + 0.14, trim)); for (let i = 0; i < n; i++) sbPic(F, t0 + w * i + 0.1, t0 + w * (i + 1) - 0.1, o + 0.04, u, y1, old ? [sbVar(FACADE.VICT_SHOPWIN, v), 10, 32, 118, 104] : [sbVar(FACADE.STOREFRONT, v), 8, 38, 86, 114], 0xffffff, K.cell++);
  gykFine(K, () => { if (old) sbQ(F, t0 + 0.1, t1 - 0.1, o + 0.035, y0 + 0.12, u - 0.1, K.hue); });
}
// The shop windows of the ground floor, on the front either side of the entrance and on an end on a street. They leave `gap` at the front's ends.
export function gykShopFront(K: GykKit, o: { y1?: number; trim?: number; gap?: number; p0?: number; p1?: number; side?: boolean } = {}) {
  const y1 = o.y1 ?? SB_G + 2.75, g = o.gap ?? 0.3, a = (o.p0 ?? K.a) + g, z = (o.p1 ?? K.z) - g; for (const [t0, t1] of [[a, Math.min(z, K.q0 - 0.18)], [Math.max(a, K.q1 + 0.18), z]]) gykShopWin(K, K.F, t0, t1, -K.N, y1, o.trim);
  if (o.side !== false) for (const e of [0, 1] as const) if (K.ends[e] === "street") gykShopWin(K, gykEnd(K, e), K.N + 0.5, Math.min(K.d - 1, K.N + 5.5), e ? K.z - K.w : -K.a, y1, o.trim);
}

// ---- bodies ------------------------------------------------------------------------------------------
export interface GykBodySpec {
  f?: number; n0?: number; n1?: number; low?: string; up?: string | readonly string[]; c?: number; c2?: number; k?: GykSkin; k2?: GykSkin;   // its storeys, its front and back, the windows' letters of its ground and upper floors, and their colours and skins (c2 and k2 the upper floors')
  sd?: string | readonly string[]; posts?: number; beam?: number; trim?: number; tile?: readonly [tile: number, bays: number]; lit?: boolean;
}
// The walls of a part of the building from the ground up. Where the entrance is a porch its ground floor stands back at the door's wall, under a soffit on posts `posts` m apart (0: none). It returns the height of its top.
export function gykBody(K: GykKit, p0: number, p1: number, o: GykBodySpec = {}): number {
  const f = o.f ?? K.f, n0 = o.n0 ?? 0, n1 = o.n1 ?? K.d, g = Math.max(n0, K.N), c = o.c ?? K.wall, top = gykY(K, f), out = g - n0 > 0.3; gykMass(K, p0, p1, g, n1, SB_G, K.h1, c, { fr: o.low ?? ".", sd: o.sd, k: o.k, trim: o.trim });
  if (f > 1) gykMass(K, p0, p1, n0, n1, K.h1, top, o.c2 ?? c, { fr: o.up ?? ".", sd: o.sd, k: o.k2 ?? o.k, rows: f - 1, tile: o.tile, trim: o.trim });
  if (out) { gykSoffit(K, p0, p1, n0, g, K.h1, o.beam, o.lit ?? true); if (o.posts !== 0) for (const p of gykPosts(K, Math.max(p0, 0.05), Math.min(p1, K.w - 0.05), o.posts ?? 3)) gykPost(K, p, Math.max(n0 + 0.02, -K.room), K.sill, K.h1 - 0.24, 0.17, K.pale); }
  return top;
}
// A place to part the front at, about `t` of the way along the body and clear of the entrance, at least `lo` m from either end; or null where there is none.
export function gykSplit(K: GykKit, t: number, lo = 2.4): number | null {
  const m = 0.16; let p = Math.max(K.a + lo, Math.min(K.z - lo, K.a + K.W * t)); if (p > K.q0 - m && p < K.q1 + m) p = p < K.pd && K.q0 - m - K.a >= lo ? K.q0 - m : K.z - K.q1 - m >= lo ? K.q1 + m : K.q0 - m;
  return p - K.a >= lo - 0.01 && K.z - p >= lo - 0.01 ? p : null;
}
