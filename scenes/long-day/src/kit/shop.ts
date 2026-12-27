// What the shops and works of several styles are drawn with.
// A function's K is the style's own record of the building it draws. It names the fields the function reads, so any style's fits.
import type { Batch } from "../geom.ts";
import type { SbCrop, SbFace, SbP3 } from "../streetblocks.ts";
import type { Building } from "../streetbuild.ts";
import type { Entry } from "../streetdoors.ts";
import { shade } from "../colour.ts";
import { FACADE } from "../facadetiles.ts";
import { hash2 } from "../rng.ts";
import { SB_G, SB_LOW, sbEntry, sbFlat, sbQ, sbRound, sbSlope, sbTri, sbVar, sbWall } from "../streetblocks.ts";
import { drawEntry, ENTRY } from "../streetdoors.ts";
import { KIT_LIGHT, kitFineIn, kitGrey } from "./kit.ts";

export type ShopP = readonly [x: number, y: number];
export type ShopShape = "flat" | "seg" | "round";
export type ShopSkin = "plain" | "ribs" | "clap" | "board" | "shingle" | "stone" | "brick";
export interface ShopBox { F: SbFace; S: SbFace[]; Q: number; w: number; a: number; z: number; y0: number; y: number; c: number; skin: ShopSkin }

export const SHOP_FRAME = 0.024;
export const SHOP_PANE = 0.046;
export const SHOP_BARS = 0.064;
export const SHOP_GRANITE = 0xaaa8a2;
export const SHOP_DAY = [0x93b0be, 0x84a2b3, 0xa3bcc6, 0x7b98aa];
// What fn draws in plain colour glows after dark, by its tag (facade.ts): -5 gold, -2 cream.
export function shopLit(s: Batch, tag: number, fn: () => void) { const m = s.mark(); fn(); const A = s.view().aux; if (A) for (let i = m; i < s.mark(); i++) if (A[i * 3 + 2] === -1) A[i * 3 + 2] = tag; }
// Glass drawn by fn, given its colour: most of it is lit after dark, and which is a matter of the window's number.
export function shopGlass(K: { cell: number; b: Building; s: Batch }, fn: (c: number) => void, share = 0.8) { const n = K.cell++, h = (i: number) => hash2(K.b.model, n, i, 0x5d5); shopLit(K.s, h(1) < share ? -5 : -1, () => fn(SHOP_DAY[Math.floor(h(2) * 4)])); }
// A stretch of a face as a face of its own, `set` m behind it, and the face of a wall that runs from p to q, each [t, o], on it.
export const shopSub = (F: SbFace, a: number, z: number, set = 0): SbFace => ({ ...F, a: F.a + F.da * a - F.oa * set, n: F.n + F.dn * a - F.on * set, L: z - a, high: F.high + set, low: F.low + set, c0: F.c0 && a < 0.02, c1: F.c1 && z > F.L - 0.02 });
export function shopFacet(F: SbFace, p: ShopP, q: ShopP): SbFace {
  const l = Math.hypot(q[0] - p[0], q[1] - p[1]), x = (q[0] - p[0]) / l, y = (q[1] - p[1]) / l;
  return { ...F, a: F.a + F.da * p[0] + F.oa * p[1], n: F.n + F.dn * p[0] + F.on * p[1], da: F.da * x + F.oa * y, dn: F.dn * x + F.on * y, oa: F.oa * x - F.da * y, on: F.on * x - F.dn * y, L: l, which: 9, low: 0.2, high: 0.2, c0: false, c1: false };
}
// How far a piece whose foot is at y may stand out of a face, at most `want`.
export const shopOut = (F: SbFace, y: number, want: number) => Math.min(want, y >= SB_LOW ? F.high - 0.02 : F.low - 0.05);
// A convex outline [t, y] on a face, in a plain colour or (`crop`) filled with a crop of a tile.
export function shopPoly(F: SbFace, P: readonly ShopP[], o: number, c: number, crop?: SbCrop, cell = 0) {
  const { s } = F, ys = P.map((p) => p[1]), y0 = Math.min(...ys), h = Math.max(...ys) - y0 || 1;
  for (let i = 1; i + 1 < P.length; i++) {
    const [p, q, r] = [P[0], P[i], P[i + 1]], m = s.mark(); if (Math.abs((q[0] - p[0]) * (r[1] - p[1]) - (r[0] - p[0]) * (q[1] - p[1])) < 1e-4) continue;
    sbTri(F, [p[0], o, p[1]], [q[0], o, q[1]], [r[0], o, r[1]], [0, 1, 0], c); if (!crop) continue;
    // (The crop is glass alone, so only the height matters to it, and a corner's height is read back from where it was written.)
    const { pos, aux: A } = s.view(); if (A) for (let j = m; j < m + 3; j++) { A[j * 3] = cell + (crop[1] + crop[3]) / 256; A[j * 3 + 1] = 1 - (crop[4] - (crop[4] - crop[2]) * (pos[j * 3 + 1] - y0) / h) / 128; A[j * 3 + 2] = crop[0]; }
  }
}
// A bar along a face from y0 to y1, `out` proud. It turns a street corner, where the side's bar meets it. `parts`: its front, ends, top and underside; all but `keep` go when far off.
export function shopBar(F: SbFace, t0: number, t1: number, y0: number, y1: number, out: number, c: number, parts = "fetu", keep = "", back = 0) {
  out = shopOut(F, y0, out); if (out - back < 0.012) return;
  const w0 = F.c0 && t0 < 0.02, w1 = F.c1 && t1 > F.L - 0.02, a = w0 ? -out : Math.max(t0, 0.015), z = w1 ? F.L + out : Math.min(t1, F.L - 0.015), a1 = w0 && F.which ? 0 : a, z1 = w1 && F.which ? F.L : z; if (z - a < 0.02) return;
  const draw = (p: string) => {
    if (p === "f") sbQ(F, a, z, out, y0, y1, c); if (p === "t") sbFlat(F, a1, z1, back, out, y1, shade(c, 1.06)); if (p === "u") sbFlat(F, a1, z1, back, out, y0, shade(c, 0.7), -1);
    if (p === "e") { if (!w0) sbWall(F, a, back, a, out, -1, 0, y0, y1, shade(c, 0.9)); if (!w1) sbWall(F, z, back, z, out, 1, 0, y0, y1, shade(c, 0.9)); }
  };
  for (const p of parts) if (keep.includes(p)) draw(p); else kitFineIn(F.s, () => draw(p));
}
// The same course on every front, its top at y.
export const shopCourse = (fs: readonly SbFace[], y: number, c: number, h = 0.2, out = 0.14, keep = "") => { for (const F of fs) shopBar(F, 0, F.L, y - h, y, out, c, "ftu", keep); };
// A cornice under a roof: a frieze board and a deeper member over it, with brackets under that where `n` is given.
export function shopCornice(K: { line: number; s: Batch }, fs: readonly SbFace[], y: number, h = 0.5, out = 0.34, every = 0, c = K.line) {
  for (const F of fs) { shopBar(F, 0, F.L, y - h, y - h * 0.38, 0.05, shade(c, 0.94), "f", "f"); shopBar(F, 0, F.L, y - h * 0.38, y, out, c, "ftu", "f"); if (every && !F.which) kitFineIn(K.s, () => { const n = sbRound(F.L / every, 2, 12); for (let i = 0; i < n; i++) { const t = 0.3 + (F.L - 0.6) * i / (n - 1); shopBar({ ...F, c0: false, c1: false }, t - 0.09, t + 0.09, y - h - 0.12, y - h * 0.39, out * 0.74, c, "feu"); } }); }
}
// A free-standing block: its front, sides, back and top.
export function shopBlock(F: SbFace, t0: number, t1: number, o0: number, o1: number, y0: number, y1: number, c: number, top: number | null = c) {
  sbQ(F, t0, t1, o1, y0, y1, c); sbWall(F, t0, o0, t0, o1, -1, 0, y0, y1, c); sbWall(F, t1, o0, t1, o1, 1, 0, y0, y1, c); sbWall(F, t0, o0, t1, o0, 0, -1, y0, y1, c); if (top !== null) sbFlat(F, t0, t1, o0, o1, y1, top);
}
// A straight member w tall and `th` thick between two points [t, y] over o0..o0 + th.
export function shopBeam(F: SbFace, p: ShopP, q: ShopP, o0: number, th: number, w: number, c: number) {
  if (p[0] > q[0]) [p, q] = [q, p]; const l = Math.hypot(q[0] - p[0], q[1] - p[1]), x = (q[1] - p[1]) / l * w / 2, y = (q[0] - p[0]) / l * w / 2, P = [[p[0] + x, p[1] - y], [q[0] + x, q[1] - y], [q[0] - x, q[1] + y], [p[0] - x, p[1] + y]], at = (i: number, o: number): SbP3 => [P[i][0], o, P[i][1]];
  for (const [o, k] of [[o0 + th, 1], [o0, -1]] as const) sbSlope(F, at(0, o), at(1, o), at(2, o), at(3, o), [0, k, 0], c); sbSlope(F, at(3, o0), at(2, o0), at(2, o0 + th), at(3, o0 + th), [-x, 0, y], shade(c, 1.1)); sbSlope(F, at(0, o0), at(1, o0), at(1, o0 + th), at(0, o0 + th), [x, 0, -y], shade(c, 0.7));
}
// A shape turned round an upright axis at (t, o) in n flat sides, through rings [radius, height] from the bottom up.
export function shopTurn(F: SbFace, t: number, o: number, n: number, rings: readonly ShopP[], c: number | ((ring: number, i: number) => number), rot = Math.PI / n) {
  const at = (r: number, y: number, i: number): SbP3 => { const g = rot + 2 * Math.PI * i / n; return [t + Math.cos(g) * r, o + Math.sin(g) * r, y]; };
  for (let j = 1; j < rings.length; j++) for (let i = 0; i < n; i++) {
    const [r0, y0] = rings[j - 1], [r1, y1] = rings[j], g = rot + 2 * Math.PI * (i + 0.5) / n, h: SbP3 = [Math.cos(g) * (y1 - y0 || 1e-3), Math.sin(g) * (y1 - y0 || 1e-3), r0 - r1], q = typeof c === "number" ? c : c(j - 1, i);
    if (r1 < 0.01) sbTri(F, at(r0, y0, i), at(r0, y0, i + 1), [t, o, y1], h, q); else if (r0 < 0.01) sbTri(F, at(r1, y1, i), at(r1, y1, i + 1), [t, o, y0], h, q); else sbSlope(F, at(r0, y0, i), at(r0, y0, i + 1), at(r1, y1, i + 1), at(r1, y1, i), h, q);
  }
}
export function shopChimney(F: SbFace, t: number, o: number, y0: number, y1: number, c: number, w = 0.9, d = 0.7) {
  const a = Math.max(0.05, Math.min(F.L - w - 0.05, t - w / 2)); shopBlock(F, a, a + w, o - d / 2, o + d / 2, y0, y1, c, 0x1f1f20); kitFineIn(F.s, () => shopBlock(F, a - 0.03, a + w + 0.03, o - d / 2 - 0.07, o + d / 2 + 0.07, y1 - 0.42, y1 - 0.14, shade(c, 1.16)));
}
// The outline of an opening w wide from y0 to y1, `grow` m larger all round but at its foot.
export function shopOutline(m: number, w: number, y0: number, y1: number, shape: ShopShape, grow = 0, n = 6): ShopP[] {
  const h = w / 2 + grow, rise = shape === "flat" ? 0 : shape === "seg" ? w * 0.18 : Math.min(w / 2, (y1 - y0) * 0.8), ys = y1 - rise, r = rise + grow, foot: ShopP[] = [[m - h, y0], [m + h, y0]]; if (shape === "flat") return [...foot, [m + h, y1 + grow], [m - h, y1 + grow]];
  const g = shape === "seg" ? 4 : n; return [...foot, ...Array.from({ length: g + 1 }, (_, i): ShopP => shape === "seg" ? [m + h - 2 * h * i / g, ys + r * (1 - (2 * i / g - 1) ** 2)] : [m + Math.cos(Math.PI * i / g) * h, ys + Math.sin(Math.PI * i / g) * r])];
}
export function shopFan(K: { line: number; cell: number; b: Building; s: Batch }, F: SbFace, m: number, r: number, y: number, ring = K.line, tall = 1, glow = false) {
  const n = r > 1.4 ? 8 : 6, arc = (q: number): ShopP[] => Array.from({ length: n + 1 }, (_, i): ShopP => [m - Math.cos(Math.PI * i / n) * r * q, y + Math.sin(Math.PI * i / n) * r * tall * q]); if (glow) shopGlass(K, (c) => shopPoly(F, arc(1), SHOP_PANE, c), 1); else shopPoly(F, arc(1), SHOP_PANE, 0xffffff, KIT_LIGHT, K.cell++);
  kitFineIn(K.s, () => { shopPoly(F, arc(1 + 0.16 / r), SHOP_FRAME, ring); for (let i = 1; i < 4; i++) { const g = Math.PI * i / 4, x = Math.sin(g) * 0.035, v = Math.cos(g) * 0.035, p = [m - Math.cos(g) * r * 0.96, y + Math.sin(g) * r * tall * 0.96]; sbSlope(F, [m - x, SHOP_BARS, y + v + 0.04], [m + x, SHOP_BARS, y - v + 0.04], [p[0] + x, SHOP_BARS, p[1] - v], [p[0] - x, SHOP_BARS, p[1] + v], [0, 1, 0], ring); } sbQ(F, m - r - 0.22, m + r + 0.22, 0.1, y - 0.15, y, ring); });
}
// A pair of boarded doors in a frame, o0 out from the wall, with braces over them.
export function shopDoors(K: { s: Batch }, F: SbFace, a: number, z: number, y0: number, y1: number, c: number, o = SHOP_PANE, brace = false) {
  const w = z - a; sbQ(F, a, z, o, y0, y1, c); kitFineIn(K.s, () => { const n = w > 2 ? 2 : 1, d = shade(c, kitGrey(c) > 90 ? 0.66 : 1.7), e = 0.07; for (let i = 0; i < n; i++) { const p = a + w * i / n + 0.05, q = a + w * (i + 1) / n - 0.05; for (const y of [y0 + 0.12, (y0 + y1) / 2, y1 - 0.24]) sbQ(F, p, q, o + 0.03, y, y + 0.13, d); if (brace) { const [u, v] = i ? [p, q] : [q, p]; sbSlope(F, [u - e, o + 0.016, y0 + 0.25], [u + e, o + 0.016, y0 + 0.25], [v + e, o + 0.016, (y0 + y1) / 2], [v - e, o + 0.016, (y0 + y1) / 2], [0, 1, 0], d); } } if (n > 1) sbQ(F, a + w / 2 - 0.03, a + w / 2 + 0.03, o + 0.044, y0, y1, shade(c, 0.5)); });
}
export const shopCorners = (K: { s: Batch; line: number }, V: ShopBox, w = 0.2, y1 = V.y - 0.02) => kitFineIn(K.s, () => { for (const G of [V.F, ...V.S]) for (const t of [w / 2 + 0.02, G.L - w / 2 - 0.02]) sbQ(G, t - w / 2, t + w / 2, SHOP_FRAME + 0.004, V.y0 + 0.03, y1, K.line); });
// How far a roof that runs along the front passes each end: over a street, and not over a neighbour.
export const shopOver = (F: SbFace): [number, number] => [F.c0 ? 0.3 : 0, F.c1 ? 0.3 : 0];
export const shopEnter = (K: { s: Batch; E: Entry | null; b: Building; line: number; F: SbFace; t: number }, y1: number, c: number) => kitFineIn(K.s, () => { if (K.E) drawEntry(K.s, K.b, { wood: K.line, wall: shade(c, 0.76), stone: SHOP_GRANITE }); else sbEntry(K.b, K.F, K.t, "plain", y1); });
// The middle of a piece w wide on the ground, clear of the entrance on its roomier side, at `f` of the room; null where there is none.
export function shopRoom(K: { far: 0 | 1; k1: number; L: number; k0: number }, w: number, f = 0.5): number | null { const [a, z] = K.far ? [K.k1 + 0.35, K.L - 0.35] : [0.35, K.k0 - 0.35]; return z - a < w ? null : K.far ? a + w / 2 + (z - a - w) * f : z - w / 2 - (z - a - w) * f; }
// The front in two: a stretch w wide at the roomier end or the other (`near`), and the rest. Where the rest would be under `least` wide, the first takes it all.
export function shopSplit(K: { far: 0 | 1; L: number }, w: number, least = 3, near = false): [readonly [number, number], readonly [number, number] | null] { const right = (K.far === 1) !== near; return K.L - w < least ? [[0, K.L], null] : right ? [[K.L - w, K.L], [0, K.L - w]] : [[0, w], [w, K.L]]; }
// Three stretches: a middle w wide, and what is left either side, or the middle alone where the sides would be under `least` wide.
export function shopThree(K: { L: number }, w: number, least = 2): [number, number][] { const e = (K.L - w) / 2; return e < least ? [[0, K.L]] : [[0, e], [e, e + w], [e + w, K.L]]; }
// A rail with posts along t0..t1 at `o` out, standing on y.
export function shopRail(K: { line: number; s: Batch }, F: SbFace, t0: number, t1: number, o: number, y: number, c = K.line, h = 0.9) {
  kitFineIn(K.s, () => { const n = sbRound((t1 - t0) / 1.5, 1, 9); for (const u of [y + h - 0.09, y + 0.16]) { sbQ(F, t0, t1, o, u, u + 0.09, c); sbWall(F, t0, o - 0.05, t1, o - 0.05, 0, -1, u, u + 0.09, shade(c, 0.8)); } for (let i = 0; i <= 3 * n; i++) { const t = t0 + (t1 - t0) * i / (3 * n), p = i % 3 ? 0.025 : 0.06; sbQ(F, Math.max(t0, t - p), Math.min(t1, t + p), o - 0.02, y, y + h + (i % 3 ? -0.09 : 0.1), c); } });
}
// Flat piers up a front at each of n + 1 places, or at the places given, with a cap.
export function shopPiers(K: { line: number; s: Batch }, F: SbFace, at: number | readonly number[], w: number, y0: number, y1: number, out: number, c = K.line, keep = "f") {
  const T = typeof at === "number" ? Array.from({ length: at + 1 }, (_, i) => F.L * i / at) : at; for (const t0 of T) { const t = Math.max(w / 2 + 0.03, Math.min(F.L - w / 2 - 0.03, t0)); shopBar({ ...F, c0: false, c1: false }, t - w / 2, t + w / 2, y0, y1, out, c, "fe", keep); kitFineIn(K.s, () => shopBar({ ...F, c0: false, c1: false }, t - w / 2 - 0.05, t + w / 2 + 0.05, y1 - 0.2, y1, out + 0.05, c, "feu")); }
}
// The front in stretches as wide as `parts` say, the first at the left end.
export function shopCells(L: number, parts: readonly number[]): [number, number][] { const sum = parts.reduce((p, q) => p + q, 0); let t = 0; return parts.map((p, i) => { const a = t; t = i === parts.length - 1 ? L : t + L * p / sum; return [a, t]; }); }
// A box's front from a to z of it, standing `set` m behind it, as a box that a roof or a dormer is drawn on.
export const shopPart = (V: ShopBox, a: number, z: number, y = V.y, Q = V.Q, set = 0): ShopBox => ({ ...V, F: { ...shopSub(V.F, a, z, set), c0: false, c1: false }, S: [], w: z - a, a: V.a + a, z: V.a + z, Q, y });
// Glass from y0 up to a roof's outline P, `e` m inside it, with n upright bars and level ones at `ys`.
export function shopUnder(K: { dark: number; cell: number; b: Building; s: Batch }, F: SbFace, P: readonly ShopP[], y0: number, e: number, n: number, bar = K.dark, ys: readonly number[] = []) {
  const Z = P.filter((p, i) => !i || Math.abs(p[0] - P[i - 1][0]) > 0.02), a = Z[0][0] + e, z = Z[Z.length - 1][0] - e, f = (t: number) => { let i = 1; while (i < Z.length - 1 && Z[i][0] < t) i++; const [p, q] = [Z[i - 1], Z[i]], g = (q[1] - p[1]) / (q[0] - p[0]); return p[1] + g * (t - p[0]) - e * Math.hypot(1, g); }, T = [a, ...Z.slice(1, -1).map((p) => p[0]).filter((t) => t > a + 0.05 && t < z - 0.05), z];
  shopGlass(K, (c) => { for (let i = 1; i < T.length; i++) { const p = f(T[i - 1] + 0.001), q = f(T[i] - 0.001); if (Math.max(p, q) < y0 + 0.1) continue; shopPoly(F, [[T[i - 1], y0], [T[i], y0], [T[i], Math.max(q, y0 + 0.02)], [T[i - 1], Math.max(p, y0 + 0.02)]], SHOP_PANE, c); } }, 1);
  kitFineIn(K.s, () => { for (let i = 0; i <= n; i++) { const t = a + (z - a) * i / n, y = f(Math.max(a + 0.001, Math.min(z - 0.001, t))); if (y > y0 + 0.2) sbQ(F, Math.max(a, t - 0.05), Math.min(z, t + 0.05), SHOP_BARS, y0, y - 0.03, bar); } for (const y of ys) if (y < Math.min(f(a + 0.001), f(z - 0.001)) - 0.1) sbQ(F, a, z, SHOP_BARS + 0.014, y - 0.05, y + 0.05, bar); });
}
export const shopWay = (looks: number[], depths: number[], w: number) => looks.flatMap((l) => depths.map((e) => ({ e: [ENTRY.recess, l, 0, e], w })));
export const shopPanes = (n: number): SbCrop => [sbVar(FACADE.VICT_SHOPWIN, 3), 6, 26, 6 + Math.round(116 * n / 3), 70];
// How far a piece at height y may stand out of a face, at most `want`.
export const shopOutSome = (F: SbFace, y: number, want: number) => Math.min(want, y >= SB_LOW ? F.high - 0.02 : Math.max(0.03, F.low - 0.04));
// The stretches of t0..t1 of the front that leave the way to the door free.
export const shopClear = (K: { t: number; E: Entry | null; k0: number; k1: number }, t: number, w = 0.12) => Math.abs(t - K.t) > (K.E ? K.E.lane : 1) + 0.16 + w && (t < K.k0 - w - 0.03 || t > K.k1 + w + 0.03);
// A round light of radius r in a ring, and a half-round one on a sill at y with bars like a fan (`tall`: its height by its half width).
export function shopEye(K: { line: number; cell: number; s: Batch }, F: SbFace, m: number, y: number, r: number, ring = K.line) { const at = (q: number): ShopP[] => Array.from({ length: 8 }, (_, i): ShopP => [m + Math.cos(2 * Math.PI * (i + 0.5) / 8) * q, y + Math.sin(2 * Math.PI * (i + 0.5) / 8) * q]); shopPoly(F, at(r), SHOP_PANE, 0xffffff, KIT_LIGHT, K.cell++); kitFineIn(K.s, () => { shopPoly(F, at(r + 0.16), SHOP_FRAME, ring); sbQ(F, m - 0.035, m + 0.035, SHOP_BARS, y - r * 0.92, y + r * 0.92, ring); sbQ(F, m - r * 0.92, m + r * 0.92, SHOP_BARS + 0.014, y - 0.035, y + 0.035, ring); }); }
// A roof over the pavement along t0..t1 of the front, its eave at y (over SB_LOW) and its back `rise` higher on the wall. Its posts stand on the lot where there is room for them, and otherwise struts hold it, which also keep to the lot.
export function shopPorch(K: { s: Batch; line: number; roof: number; c: number; t: number; E: Entry | null; k0: number; k1: number; F: SbFace }, F: SbFace, t0: number, t1: number, y: number, rise: number, o: { want?: number; c?: number; every?: number; round?: boolean; roof?: number; flat?: boolean } = {}) {
  const { s } = K, c = o.c ?? K.line, u = shopOut(F, y, o.want ?? 1.9), room = Math.min(u, F.low - 0.1), tip = Math.min(u * 0.8, F.low - 0.02), stand = !F.which && room > 0.95, a = Math.max(t0, 0.06), z = Math.min(t1, F.L - 0.06), n = sbRound((z - a) / (o.every ?? 2.6), 1, 8), roof = o.roof ?? K.roof, h = 0.3; if (u < 0.3) return;
  if (o.flat) { sbFlat(F, a, z, 0.0, u, y + h, roof); } else sbSlope(F, [a, u, y + h], [z, u, y + h], [z, 0.012, y + h + rise], [a, 0.012, y + h + rise], [0, rise, u], roof); sbQ(F, a, z, u, y, y + h, c);
  kitFineIn(s, () => { sbFlat(F, a, z, 0.0, u, y, shade(c, 0.6), -1); for (const [t, k] of [[a, -1], [z, 1]] as const) { sbWall(F, t, 0.0, t, u, k, 0, y, y + h, shade(c, 0.9)); if (!o.flat) sbTri(F, [t, u, y + h], [t, 0.012, y + h], [t, 0.012, y + h + rise], [k, 0, 0], shade(K.c, 0.92)); } });
  for (let i = 0; i <= n; i++) {
    const t = Math.max(a + 0.12, Math.min(z - 0.12, a + (z - a) * i / n)); if (!shopClear(K, t + F.a - K.F.a) && !F.which) continue;
    if (stand) { const p = 0.1, v = room - 0.16; if (o.round) shopTurn(F, t, v, 6, [[0.17, SB_G], [0.13, y]], c); else { sbQ(F, t - p, t + p, v + p, SB_G, y, c); kitFineIn(s, () => { sbWall(F, t - p, v - p, t - p, v + p, -1, 0, SB_G, y, shade(c, 0.86)); sbWall(F, t + p, v - p, t + p, v + p, 1, 0, SB_G, y, shade(c, 0.86)); sbWall(F, t - p, v - p, t + p, v - p, 0, -1, SB_G, y, shade(c, 0.8)); }); } }
    else if (tip > 0.2) kitFineIn(s, () => { const e = 0.05; for (const k of [-1, 1]) sbSlope(F, [t + k * e, 0.0, y - 0.02], [t + k * e, tip, y - 0.02], [t + k * e, tip, y - 0.14], [t + k * e, 0.0, y - 0.62], [k, 0, 0], c); sbSlope(F, [t - e, tip, y - 0.14], [t + e, tip, y - 0.14], [t + e, 0.0, y - 0.62], [t - e, 0.0, y - 0.62], [0, 1, -1], c); });
  }
}
