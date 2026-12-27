// What Rainier Bay's buildings share (houses.ts, shops.ts and towers.ts): the frame a design is written in, walls with their
// windows as a row of letters, layered roofs whose ends lift, porches on tapered posts, and the small pieces between them.
//
// Lengths along the front are `p`, from the end of the longer run, so the door is always in the farther half and a design is written once and mirrors itself. `n` is metres in
// from the front wall's line (less than 0 is before it), and `y` metres up. Behind a deep recess the whole ground floor stands back at the door's plane (RbkKit.N), and the porch
// or the covered walk is what lies before it. What stays past Batch.fineFrom's distance is the walls, the roofs' upper sides, the posts and the windows' panes.
import type { RbkKit, RbkLid, RbkLine, RbkPost, RbkPt, RbkRailKind, RbkRect, RbkSkin } from "../../../src/kit/cherry.ts";
import type { SbFace } from "../../../src/streetblocks.ts";
import { lerpColor, shade } from "../../../src/colour.ts";
import { RBK_LAMP, RBK_PAPER, rbkAt, rbkBloom, rbkBox, rbkEven, rbkFlat, rbkFloor, rbkGlow, rbkHi, rbkLo, rbkMass, rbkPane, rbkPanes, rbkPost, rbkPosts, rbkQuad, rbkRail, rbkRoof, rbkSkin, rbkTri, rbkUnder, rbkWay } from "../../../src/kit/cherry.ts";
import { houseGable, houseInset, houseLess, houseOut, houseTop } from "../../../src/kit/house.ts";
import { KIT_SHINE, kitFine } from "../../../src/kit/kit.ts";
import { SB_G, SB_LOW, sbPt, sbQ, sbRound, sbWall } from "../../../src/streetblocks.ts";

// Where the stretch before the door ends on its wider side, for a wing or a bay window that must leave it clear.
const rbkSide = (K: RbkKit, most: number) => Math.min(K.a + most, K.q0 - 0.25);

// ---- faces -------------------------------------------------------------------------------------------
// A board along the front of a wall at n: `out` proud of it over p0..p1. Its top and underside go from afar.
export function rbkBand(K: RbkKit, p0: number, p1: number, n: number, y0: number, y1: number, out: number, c: number, parts = "f") { rbkBox(K, p0, p1, n - out, n, y0, y1, c, parts); kitFine(K, () => rbkBox(K, p0, p1, n - out, n, y0, y1, c, "tu")); }
// A plate `th` thick through four corners, given round its edge, with its top in `c`, its edges in `edge` and its underside dark, or lamplit with `glow`. 12 triangles.
export function rbkPlate(K: RbkKit, C: readonly [RbkPt, RbkPt, RbkPt, RbkPt], th: number, c: number, edge = K.trim, glow = false) {
  const D = C.map(([p, n, y]) => [K.ends[0] !== "street" && p < 0.06 && n >= 0 ? 0 : K.ends[1] !== "street" && p > K.w - 0.06 && n >= 0 ? K.w : p, n, y - th] as const), m = [0, 1].map((k) => C.reduce((q, v) => q + v[k], 0) / 4); houseTop(K, Math.max(...C.map((v) => v[2]))); rbkQuad(K, ...C, [0, 0, 1], c);
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; rbkQuad(K, D[i], D[j], C[j], C[i], [(C[i][0] + C[j][0]) / 2 - m[0], (C[i][1] + C[j][1]) / 2 - m[1], 0], i ? shade(edge, 0.92) : edge); }
  kitFine(K, () => rbkQuad(K, D[0], D[1], D[2], D[3], [0, 0, -1], glow ? RBK_LAMP : rbkUnder(c), glow ? KIT_SHINE : undefined));
}

// ---- roofs -------------------------------------------------------------------------------------------
// A gable whose slopes ease off towards the eaves, `k` of its rise at a fifth of the way up.
export const rbkSwept = (a: number, z: number, y: number, rise: number, k = 0.24, at = 0.5): RbkLine => { const m = a + (z - a) * at; return [[a, y], [a + (m - a) * 0.42, y + rise * k], [m, y + rise], [z - (z - m) * 0.42, y + rise * k], [z, y]]; };
// An arc of a wide circle: a barrel that stays low.
export const rbkArc = (a: number, z: number, y: number, rise: number, n = 6): RbkLine => Array.from({ length: n + 1 }, (_, i) => { const u = 2 * i / n - 1; return [a + (z - a) * i / n, y + rise * (1 - u * u)] as const; });
// The boards along a gable's front edge, `h` deep under its line and `out` before n. 2 triangles a slope, front and foot.
function rbkVerge(K: RbkKit, line: RbkLine, n: number, h: number, c: number) { kitFine(K, () => { for (let i = 0; i + 1 < line.length; i++) { const [x0, y0] = line[i], [x1, y1] = line[i + 1]; if (x1 - x0 > 0.05) rbkQuad(K, [x0, n, y0 - h], [x1, n, y1 - h], [x1, n, y1], [x0, n, y0], [0, -1, 0], c); } }); }
interface RbkHipSpec { over?: number; th?: number; c?: number; edge?: number; lift?: number; to?: RbkRect; in?: number; lamp?: boolean; top?: number | null; under?: boolean }
// A roof of four slopes on p0..p1 by n0..n1 at y, `h` tall. Its top is `to`, or a ridge along its longer way that begins `in` from its ends. Its corners rise by `lift`.
export function rbkHip(K: RbkKit, p0: number, p1: number, n0: number, n1: number, y: number, h: number, o: RbkHipSpec = {}) {
  const e = o.over ?? 0.5, th = o.th ?? 0.18, c = o.c ?? K.roof, edge = o.edge ?? K.trim, lift = o.lift ?? 0, wide = p1 - p0 > n1 - n0, r = o.in ?? Math.min(p1 - p0, n1 - n0) / 2, mp = (p0 + p1) / 2, mn = (n0 + n1) / 2, T = o.to ?? (wide ? [Math.min(mp, p0 + r), Math.max(mp, p1 - r), mn, mn] : [mp, mp, Math.min(mn, n0 + r), Math.max(mn, n1 - r)]) as unknown as RbkRect;
  let a = rbkLo(K, p0 - e, y - 0.25), z = rbkHi(K, p1 + e, y - 0.25), f = houseOut(K, y - 0.25, n0 - e), g = Math.min(n1 + e, K.d); a += houseInset(K, "l", a, f, g, y, y + th); z += houseInset(K, "r", z, f, g, y, y + th); f += houseInset(K, "f", f, a, z, y, y + th); g += houseInset(K, "b", g, a, z, y, y + th); houseTop(K, y + h);
  const C: RbkPt[] = [[a, f, y + lift], [z, f, y + lift], [z, g, y + lift], [a, g, y + lift]], t: RbkPt[] = [[T[0], T[2], y + h], [T[1], T[2], y + h], [T[1], T[3], y + h], [T[0], T[3], y + h]], H: RbkPt[] = [[0, -1, 0.6], [1, 0, 0.6], [0, 1, 0.6], [-1, 0, 0.6]], up = (v: RbkPt, d = th): RbkPt => [v[0], v[1], v[2] + d];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4, A = C[i], B = C[j], col = shade(c, [1.03, 0.94, 0.97, 1][i]), len = Math.hypot(B[0] - A[0], B[1] - A[1]), q = Math.min(1.6, len * 0.28) / len, on = (u: number): RbkPt => [A[0] + (B[0] - A[0]) * u, A[1] + (B[1] - A[1]) * u, y], E = lift ? [A, on(q), on(1 - q), B] : [A, B], ridge = Math.hypot(t[i][0] - t[j][0], t[i][1] - t[j][1]) > 0.002;
    if (lift) { rbkTri(K, up(E[0]), up(E[1]), t[i], H[i], shade(col, 1.03)); rbkTri(K, up(E[1]), up(E[2]), ridge ? t[j] : t[i], H[i], col); if (ridge) rbkTri(K, up(E[1]), t[j], t[i], H[i], col); rbkTri(K, up(E[2]), up(E[3]), t[j], H[i], shade(col, 1.03)); } else { rbkTri(K, up(A), up(B), t[j], H[i], col); if (ridge) rbkTri(K, up(A), t[j], t[i], H[i], col); }
    const wall = [n0, p1, n1, p0][i], out = [n0 - f, z - p1, g - n1, p0 - a][i] < 0.12, foot = (v: RbkPt): RbkPt => (!out ? v : i % 2 ? [wall, v[1], y] : [v[0], wall, y]);   // (where it hardly passes the wall, as at a party line, the edge's foot is the wall's top)
    const trim = () => { for (let k = 0; k + 1 < E.length; k++) rbkQuad(K, foot(E[k]), foot(E[k + 1]), up(E[k + 1]), up(E[k]), [H[i][0], H[i][1], 0], i ? shade(edge, 0.94) : edge); }; if (i === 2) kitFine(K, trim); else trim();
  }
  if (o.under !== false) kitFine(K, () => {   // (its corners rise with the eaves)
    const u = o.lamp ? RBK_LAMP : rbkUnder(c), tag = o.lamp ? KIT_SHINE : undefined, w = z - a, d = g - f, q = lift ? Math.min(1.6, w * 0.28) : 0, r = lift ? Math.min(1.6, d * 0.28) : 0, v = y - 0.004; if (!lift) { rbkFlat(K, a, z, f, g, v, u, -1, tag); return; }
    rbkFlat(K, a, z, f + r, g - r, v, u, -1, tag); for (const [n, m] of [[f, f + r], [g, g - r]]) { rbkFlat(K, a + q, z - q, Math.min(n, m), Math.max(n, m), v, u, -1, tag); for (const [p, k] of [[a, a + q], [z, z - q]]) { rbkTri(K, [k, n, v], [k, m, v], [p, m, v], [0, 0, -1], u, tag); rbkTri(K, [p, n, v + lift], [k, n, v], [p, m, v], [0, 0, -1], u, tag); } }
  });
  // (The walls' own corners go on up to the lifted soffit.)
  if (lift) kitFine(K, () => { const q = Math.min(1.6, (z - a) * 0.28), r = Math.min(1.6, (g - f) * 0.28); for (const [p, k, s] of [[p0, 1, p0 - a], [p1, -1, z - p1]]) for (const [n, m, t] of [[n0, 1, n0 - f], [n1, -1, g - n1]]) {
    const u = Math.max(0, s), v = Math.max(0, t), h = lift * (1 - u / q - v / r); if (h < 0.03) continue; const A: RbkPt = [p, n, y], B: RbkPt = [p, n, y + h]; rbkTri(K, A, B, [p + k * (q * (1 - v / r) - u), n, y], [0, -m, 0], rbkUnder(c)); rbkTri(K, A, B, [p, n + m * (r * (1 - u / q) - v), y], [-k, 0, 0], rbkUnder(c)); } });
  if (T[1] - T[0] > 0.05 && T[3] - T[2] > 0.05 && o.top !== null) rbkFlat(K, T[0], T[1], T[2], T[3], y + h, o.top ?? shade(c, 0.9));
}
// A flat roof on walls that end at y, inside a parapet `ph` tall of the wall's own colour under a coping.
export function rbkDeck(K: RbkKit, p0: number, p1: number, n0: number, n1: number, y: number, ph: number, c: number, o: { top?: number; cap?: number; parts?: string; k?: RbkSkin; out?: number } = {}) {
  const parts = o.parts ?? "fblr"; rbkFlat(K, p0 + (parts.includes("l") ? 0.02 : 0), p1 - (parts.includes("r") ? 0.02 : 0), n0 + 0.02, n1 - 0.02, y + 0.02, o.top ?? K.roof); if (ph < 0.05) return; const cap = o.cap ?? K.trim, t = 0.24, x = o.out ?? 0.07;
  rbkMass(K, p0, p1, n0, n1, y, y + ph, c, { parts, k: o.k ?? K.skin });
  for (const q of parts) { const R: RbkRect = q === "f" ? [p0, p1, n0, n0 + t] : q === "b" ? [p0, p1, n1 - t, n1] : q === "l" ? [p0, p0 + t, n0 + t, n1 - t] : [p1 - t, p1, n0 + t, n1 - t], fr = q === "f"; const cope = () => rbkBox(K, R[0] - (fr ? 0.05 : 0), R[1] + (fr ? 0.05 : 0), R[2] - (fr ? x : 0), R[3], y + ph, y + ph + 0.12, cap, q === "f" ? "ft" : q === "b" ? "bt" : q + "t"); cope(); kitFine(K, () => rbkBox(K, R[0], R[1], R[2], R[3], y + 0.02, y + ph + 0.118, shade(c, 0.85), q === "f" ? "b" : q === "b" ? "f" : q === "l" ? "r" : "l")); }
}

// ---- porches, posts and rails -----------------------------------------------------------------------
// A three-sided bracket under an eave or a beam, against the wall at n1 and reaching out to n0, its head at y: a knee brace seen from its side and before.
export function rbkKnee(K: RbkKit, p: number, n0: number, n1: number, y: number, drop: number, c: number, th = 0.14) {
  if (y - drop < SB_LOW && n1 < -K.b.n0) return; if (y < SB_LOW + 0.16) n0 = Math.max(n0, 0.05 - K.room); if (n1 - n0 < 0.15 || (y - drop < K.ky && n1 < K.N + 0.05 && Math.abs(p - K.pd) < K.q1 - K.pd + th)) return;
  kitFine(K, () => { for (const k of [-1, 1]) { const x = p + k * th / 2; rbkQuad(K, [x, n0, y], [x, n0, y - 0.14], [x, n1, y - drop], [x, n1, y - drop + 0.2], [k, 0, 0], shade(c, 0.92)); } rbkQuad(K, [p - th / 2, n0, y - 0.14], [p + th / 2, n0, y - 0.14], [p + th / 2, n1, y - drop], [p - th / 2, n1, y - drop], [0, -1, -1], c); rbkQuad(K, [p - th / 2, n0, y - 0.14], [p + th / 2, n0, y - 0.14], [p + th / 2, n0, y], [p - th / 2, n0, y], [0, -1, 0], c); });
}
// Rafter tails under an eave along the front: `m` short ends of beams from the wall at n1 out to n0. 4 triangles each, near only.
export function rbkTails(K: RbkKit, p0: number, p1: number, n0: number, n1: number, y: number, m: number, c: number) { if (y < SB_LOW + 0.35) n0 = Math.max(n0, 0.05 - K.room); kitFine(K, () => { for (let i = 0; i < m; i++) { const p = p0 + (p1 - p0) * (i + 0.5) / m; rbkQuad(K, [p - 0.07, n0, y - 0.02], [p + 0.07, n0, y - 0.02], [p + 0.07, n0, y - 0.18], [p - 0.07, n0, y - 0.18], [0, -1, 0], c); rbkQuad(K, [p - 0.07, n0, y - 0.18], [p + 0.07, n0, y - 0.18], [p + 0.07, n1, y - 0.3], [p - 0.07, n1, y - 0.3], [0, -1, -1], shade(c, 0.75)); } }); }
// Rails on the ground floor, with the way to the door left open.
const rbkRails = (K: RbkKit, p0: number, p1: number, n: number, y: number, c: number, k: RbkRailKind = "bars", h = 0.85) => { for (const [a, z] of houseLess(p0, p1, [rbkWay(K)], 0.1, 0.9)) rbkRail(K, a, z, n, y, c, k, h); };
// The height of the porch's floor: the door's sill where the porch lies behind the front line and is reached by steps, else the ground.
export const rbkFoot = (K: RbkKit) => (K.open && K.sill > SB_G + 0.05 ? K.sill : SB_G);
interface RbkPorchSpec {
  p0: number; p1: number; nw: number; no: number; y?: number; rise?: number;   // from the wall at nw out to `no`, its beam's foot at y and its roof `rise` over that at the wall
  k?: "shed" | "gable" | "swept" | "hip" | "flat" | "arc" | "bare";                      // a slope, a gable before the street, one with swept eaves, a slope hipped at its ends, a slab, an arc, or none (a roof drawn elsewhere runs over it)
  post?: RbkPost; n?: number | readonly number[]; th?: number; rail?: RbkRailKind; c?: number; roof?: number; beam?: number; end?: number; lift?: number; glaze?: boolean; floor?: boolean; at?: number; knees?: boolean; dark?: boolean;
}
// A porch: a deck, posts, a beam whose foot shines along its edge after dark, lamplit boards under its roof, and the roof. Where it has no depth for posts it is a hood on brackets.
export function rbkPorch(K: RbkKit, o: RbkPorchSpec) {
  const y = Math.max(o.y ?? K.ky, K.ky - 0.01), k = o.k ?? "shed", t = 0.2, no = Math.max(houseOut(K, y, o.no), k === "flat" ? 0.07 - K.room : -99), nw = o.nw, deep = nw - no > 0.95, foot = rbkFoot(K), post = o.post ?? "taper", th = o.th ?? (post === "taper" ? 0.5 : post === "pier" ? 0.6 : 0.2), c = o.c ?? K.cream, roof = o.roof ?? K.roof, beam = o.beam ?? K.trim, rise = o.rise ?? 0.6; if (nw - no < 0.22) return;
  const p0 = rbkLo(K, o.p0, y), p1 = rbkHi(K, o.p1, y), L = p1 - p0;
  rbkBox(K, p0, p1, no, nw, y, y + t, beam, "flr"); if (!o.dark) { sbQ(K.F, p0 + 0.05, p1 - 0.05, -no + 0.012, y + 0.02, y + 0.085, RBK_LAMP, KIT_SHINE); rbkGlow(K, p0 + 0.03, p1 - 0.03, no + 0.03, nw, y + 0.004); } else kitFine(K, () => rbkFlat(K, p0 + 0.03, p1 - 0.03, no + 0.03, nw, y + 0.004, shade(roof, 0.55), -1));
  const lid = { c: roof, edge: beam, th: 0.14, soffit: "none" as const, lift: o.lift };
  if (k === "gable" || k === "swept" || k === "arc") { const line = k === "gable" ? houseGable(p0, p1, y + t, rise) : k === "arc" ? rbkArc(p0, p1, y + t, rise) : rbkSwept(p0, p1, y + t, rise); const l0 = Math.max(no + 0.06, 0.17 - K.room); rbkRoof(K, "N", line, l0, nw, { ...lid, fo: 0.3, bo: -0.01, e0: 0.25, e1: 0.25, end: o.glaze ? RBK_PAPER : o.end ?? K.alt, endTag: o.glaze ? KIT_SHINE : undefined, back: K.b.floors < 2 && !o.glaze });   // (its back shows over the low eave of a one-storey house)
     if (o.glaze) kitFine(K, () => { for (let i = 1; i < 6; i++) { const x = p0 + L * i / 6, h = rbkAt(line, x); if (h - y - t > 0.1) sbQ(K.F, x - 0.035, x + 0.035, -l0 + 0.012, y + t, h, beam); } }); }
  else if (k === "bare") { houseTop(K, y + t); rbkFlat(K, p0 + 0.01, p1 - 0.01, no + 0.01, nw, y + t - 0.004, shade(beam, 0.9)); }   // (the beam's top, which the sky sees where the other roof stops short)
  else if (k === "flat") rbkBox(K, p0 - 0.15, p1 + 0.15, Math.max(no - 0.213, 0.05 - K.room), nw, y + t, y + t + 0.16, beam, "flrtu", { top: roof });
  else {
    const h = k === "hip" ? Math.min(L * 0.3, nw - no) : 0, up = o.lift ?? 0, e = 0.22, f0 = Math.max(houseOut(K, y, no - e), 0.045 - K.room), f = f0 + houseInset(K, "f", f0, p0 - 0.3, p1 + 0.3, y + t - 0.1, y + t + up), a = rbkLo(K, p0 - (h ? e : 0.12), y) + 0.014, z = rbkHi(K, p1 + (h ? e : 0.12), y) - 0.014, q = Math.min(1.2, L * 0.25), y0 = y + t, y1 = y0 + rise, A: RbkPt = [a, f, y0 + up], B: RbkPt = [z, f, y0 + up], C: RbkPt = [z - h, nw, y1], D: RbkPt = [a + h, nw, y1], d = (v: RbkPt): RbkPt => [v[0], v[1], v[2] - 0.1];
    if (up) { const U: RbkPt = [a + q, f, y0], V: RbkPt = [z - q, f, y0]; rbkTri(K, A, U, D, [0, -1, 1], shade(roof, 1.08)); rbkTri(K, U, V, C, [0, -1, 1], shade(roof, 1.04)); rbkTri(K, U, C, D, [0, -1, 1], shade(roof, 1.04)); rbkTri(K, V, B, C, [0, -1, 1], shade(roof, 1.08)); for (const [v, w] of [[A, U], [U, V], [V, B]]) rbkQuad(K, d(v), d(w), w, v, [0, -1, 0], beam); } else { rbkQuad(K, A, B, C, D, [0, -1, 1], shade(roof, 1.04)); rbkQuad(K, d(A), d(B), B, A, [0, -1, 0], beam); }
    rbkTri(K, A, D, [a, nw, y0], [-1, 0, h ? 1 : 0], shade(roof, 0.95)); rbkTri(K, B, C, [z, nw, y0], [1, 0, h ? 1 : 0], shade(roof, 0.95)); if (K.b.floors < 2) rbkQuad(K, [a, nw, y0], [z, nw, y0], C, D, [0, 1, 0], shade(roof, 0.9)); kitFine(K, () => { rbkQuad(K, [a, f, y0 - 0.1], [z, f, y0 - 0.1], [z, no, y0 - 0.1], [a, no, y0 - 0.1], [0, 0, -1], rbkUnder(roof)); });
  }
  const at = Math.max(o.at ?? no + 0.06, -K.room, K.open ? 0.02 : -9), ps = typeof o.n === "object" ? o.n : rbkEven(p0 + 0.04, p1 - 0.04, o.n ?? sbRound(L / (post === "pier" ? 4.4 : 3.2), 1, 8), th);
  if (deep && post !== "none") { const Q = rbkPosts(K, ps, post === "pair" ? th * 2.2 : th, foot); for (const p of Q) rbkPost(K, p, at, foot, y, th, c, post); if (o.rail) { const E = [...Q].sort((u, v) => u - v); rbkRails(K, E[0] + th / 2, E[E.length - 1] - th / 2, at + th / 2 - 0.035, foot + 0.02, post === "taper" || post === "pier" ? K.cream : c, o.rail); } }
  else if (o.knees !== false) for (const p of [p0 + 0.25, p1 - 0.25]) if (Math.abs(p - K.pd) > K.q1 - K.pd + 0.12) rbkKnee(K, p, no + 0.1, nw, y, Math.min(0.9, (nw - no) * 0.9), c);
  if (o.floor !== false && deep) rbkFloor(K, p0 + 0.02, p1 - 0.02, no + 0.03, nw);
}
// An upper gallery from the wall at nw out to `no`: a floor at y with lamplit boards under it, a rail, and posts up to `head` (0: none).
export function rbkGallery(K: RbkKit, p0: number, p1: number, nw: number, no: number, y: number, head = 0, o: { n?: number; c?: number; rail?: RbkRailKind; th?: number; edge?: number; ends?: boolean } = {}) {
  const c = o.c ?? K.cream, th = o.th ?? 0.18, f = houseOut(K, y - 0.2, no), a = rbkLo(K, p0, y - 0.2), z = rbkHi(K, p1, y - 0.2); if (nw - f < 0.3) return; rbkBox(K, a, z, f, nw, y - 0.2, y + 0.02, o.edge ?? K.trim, "flrt", { top: lerpColor(K.dark, 0xb89868, 0.55) }); rbkGlow(K, a + 0.03, z - 0.03, f + 0.03, nw, y - 0.19);
  if (head > y) for (const p of rbkEven(a + 0.03, z - 0.03, o.n ?? sbRound((z - a) / 3, 1, 8), th)) rbkPost(K, p, f + 0.06, y + 0.02, head, th, c); rbkRail(K, a + 0.05, z - 0.05, f + 0.1, y + 0.02, c, o.rail);
  if (o.ends !== false) kitFine(K, () => { for (const [p, k] of [[a + 0.04, -1], [z - 0.04, 1]] as const) sbWall(K.F, p, -f - 0.1, p, -nw, k, 0, y + 0.8, y + 0.92, c); });
}

// ---- parts --------------------------------------------------------------------------------------------
// A dormer on a slope that looks at the street: its face at n, its foot at y, back to n1, under a gable, a swept one, a hip, an arc or a slope of its own.
export function rbkDormer(K: RbkKit, p: number, w: number, n: number, n1: number, y: number, h: number, o: { k?: "gable" | "swept" | "hip" | "shed" | "arc"; fr?: string; c?: number; roof?: number; rise?: number; lift?: number; back?: boolean } = {}) {
  const c = o.c ?? K.wall, a = p - w / 2, z = p + w / 2, k = o.k ?? "gable", r = o.rise ?? w * 0.3, skin: RbkSkin = K.skin === "brick" ? "shake" : K.skin; rbkMass(K, a, z, n, n1, y, y + h, c, { parts: "flr", fr: o.fr ?? "w", k: skin }); const lid: RbkLid = { fo: 0.35, bo: 0, e0: 0.25, e1: 0.25, th: 0.13, c: o.roof, end: c, back: o.back ?? false, lift: o.lift };
  if (k === "hip") rbkHip(K, a, z, n, n1, y + h, r, { over: 0.3, th: 0.13, c: o.roof, to: [p - 0.01, p + 0.01, n + w / 2, Math.max(n + w / 2, n1)], lift: o.lift }); else if (k === "shed") rbkRoof(K, "P", [[n, y + h], [n1, y + h + r]], a, z, { ...lid, fo: 0.25, bo: 0.25, e0: 0.35, e1: 0 }); else rbkRoof(K, "N", k === "arc" ? rbkArc(a, z, y + h, r, 4) : k === "swept" ? rbkSwept(a, z, y + h, r) : houseGable(a, z, y + h, r), n, n1, lid);
}
// A bay window before the wall at n, `out` deep, from y0 to y1, square or with canted sides, under a little hipped roof `roof` tall (0: a flat top). `rows` storeys of windows by the letters `fr`.
export function rbkBay(K: RbkKit, p: number, w: number, n: number, out: number, y0: number, y1: number, c: number, o: { fr?: string; rows?: number; roof?: number; square?: boolean; lid?: number; k?: RbkSkin; base?: number; sides?: string } = {}) {
  const f = Math.max(n - out, houseOut(K, y0, -9) + 0.15), a = Math.max(p - w / 2, K.ends[0] === "street" ? 0.02 : 0.13), z = Math.min(p + w / 2, K.w - (K.ends[1] === "street" ? 0.02 : 0.13)), k = o.square ? 0 : Math.min(n - f, (z - a) * 0.27), rows = o.rows ?? 1, h = (y1 - y0) / rows, skin = o.k ?? K.skin, r = o.roof ?? 0.55, lid = o.lid ?? K.roof; if (n - f < 0.25 || z - a < 0.7) return;
  const N = f + houseInset(K, "f", f, a + k, z - k, y0, y1); houseTop(K, y1); rbkSkin(K.F, a + k, z - k, -N, y0, y1, c, skin); for (let i = 0; i < rows; i++) for (const q of rbkPanes(K, o.fr ?? "W", a + k, z - k, y0 + h * i, y0 + h * (i + 1), false)) rbkPane(K, K.F, -N, q);
  for (const [p0, n0, p1, n1, q] of [[a, n, a + k, N, -1], [z - k, N, z, n, 1]] as const) { const L = Math.hypot(p1 - p0, n1 - n0), G: SbFace = { ...K.F, a: K.F.a + K.F.da * p0, n: K.F.n + n0, da: K.F.da * (p1 - p0) / L, dn: (n1 - n0) / L, oa: K.F.da * q * Math.abs(n1 - n0) / L, on: -(p1 - p0) / L, L }; rbkSkin(G, 0, L, 0, y0, y1, shade(c, 0.95), skin); if (L > 0.6) for (let i = 0; i < rows; i++) for (const v of rbkPanes(K, o.sides ?? "w", 0, L, y0 + h * i, y0 + h * (i + 1), false)) kitFine(K, () => rbkPane(K, G, 0, v, K.trim, true)); }
  if (y0 > SB_G + 0.4) kitFine(K, () => rbkQuad(K, [a, n, y0], [a + k, N, y0], [z - k, N, y0], [z, n, y0], [0, 0, -1], shade(c, 0.6)));
  const e = 0.16, g = houseOut(K, y1, N - e), O: RbkPt[] = [[a - e * 0.4, n, y1], [a + k - e * 0.5, g, y1], [z - k + e * 0.5, g, y1], [z + e * 0.4, n, y1]], U = O.map((v) => [v[0], v[1], y1 + 0.13] as const); for (let i = 0; i < 3; i++) rbkQuad(K, O[i], O[i + 1], U[i + 1], U[i], [[-1, 0, 0], [0, -1, 0], [1, 0, 0]][i] as unknown as RbkPt, K.trim); kitFine(K, () => rbkQuad(K, O[0], O[1], O[2], O[3], [0, 0, -1], shade(K.trim, 0.75)));
  if (r) { const T: RbkPt[] = [[a + k * 0.8 + (o.square ? 0.4 : 0), n, y1 + 0.13 + r], [z - k * 0.8 - (o.square ? 0.4 : 0), n, y1 + 0.13 + r]]; rbkTri(K, U[0], U[1], T[0], [-1, -1, 1], lid); rbkQuad(K, U[1], U[2], T[1], T[0], [0, -1, 1], shade(lid, 1.06)); rbkTri(K, U[2], U[3], T[1], [1, -1, 1], lid); } else rbkQuad(K, U[0], U[1], U[2], U[3], [0, 0, 1], lid);
}
// A many-sided tower, bay or drum, r to its corners. `wins` are its windows' [foot, head] on the faces that look at the street, and `half` leaves out the sides behind, which one plain wall closes from the height `shut` up.
export function rbkDrum(K: RbkKit, p: number, n: number, r: number, y0: number, y1: number, c: number, o: { sides?: number; wins?: readonly (readonly [number, number])[]; r1?: number; half?: boolean; shut?: number; k?: string; skin?: RbkSkin; trim?: number; top?: number; tag?: number; turn?: number; foot?: number } = {}) {
  const m = o.sides ?? 8, r1 = o.r1 ?? r, at = (i: number, k: number): RbkPt => { const f = (i + 0.5) / m * Math.PI * 2, R = k ? r1 : r; return [p + Math.sin(f) * R, n - Math.cos(f) * R, k ? y1 : y0]; }; houseTop(K, y1);
  for (let i = 0; i < m; i++) {
    const f = i / m * Math.PI * 2, face = Math.cos(f); if (o.half && face < -0.3) continue; const A = at(i - 1, 0), B = at(i, 0), col = shade(c, 0.88 + 0.14 * Math.max(0, face)), h: RbkPt = [Math.sin(f), -face, 0], L = Math.hypot(B[0] - A[0], B[1] - A[1]), G: SbFace = { ...K.F, a: K.F.a + K.F.da * A[0], n: K.F.n + A[1], da: K.F.da * (B[0] - A[0]) / L, dn: (B[1] - A[1]) / L, oa: K.F.da * h[0], on: h[1], L };
    if (r1 === r && o.tag === undefined) rbkSkin(G, 0, L, 0, y0, y1, col, o.skin ?? K.skin); else rbkQuad(K, A, B, at(i, 1), at(i - 1, 1), h, o.tag === undefined ? col : c, o.tag);
    for (const [u, v] of o.wins ?? []) if (face > -0.1) { const w = Math.min(0.62, L * 0.36); rbkPane(K, G, 0, { a: L / 2 - w, z: L / 2 + w, u, v, k: o.k ?? "w" }, o.trim, face < 0.8); }
  }
  if (o.shut !== undefined) { let i = 0; while (Math.cos((i + 1) / m * Math.PI * 2) >= -0.3) i++; const A = at(-i - 1, 1), B = at(i, 1); rbkQuad(K, [A[0], A[1], o.shut], [B[0], B[1], o.shut], B, A, [0, 1, 0], shade(c, 0.88)); }
  if (o.top !== undefined) for (let i = 0; i < m; i++) rbkTri(K, at(i - 1, 1), at(i, 1), [p, n, y1], [0, 0, 1], o.top);
  if (o.foot !== undefined) for (let i = 0; i < m; i++) if (Math.cos(i / m * Math.PI * 2) > -0.1) rbkTri(K, at(i - 1, 0), at(i, 0), [p, n, y0], [0, 0, -1], o.foot);   // (its underside, where it stands out past the wall below)
}
// Its roof: the points `rows` ([radius, height over y]) turned round, from the eave in. The first is its outer edge. A dome, a low cap, a shell or a saucer.
export function rbkCap(K: RbkKit, p: number, n: number, y: number, rows: RbkLine, c: number, o: { sides?: number; under?: boolean; lamp?: boolean; two?: number } = {}) {
  const m = o.sides ?? 8, at = (i: number, k: number): RbkPt => { const f = (i + 0.5) / m * Math.PI * 2; return [p + Math.sin(f) * rows[k][0], n - Math.cos(f) * rows[k][0], y + rows[k][1]]; }; houseTop(K, y + rows[rows.length - 1][1]);
  for (let i = 0; i < m; i++) { const f = i / m * Math.PI * 2, col = i % 2 && o.two !== undefined ? o.two : shade(c, i % 2 ? 0.94 : 1.04); for (let k = 1; k < rows.length; k++) { const dr = rows[k][0] - rows[k - 1][0], dh = rows[k][1] - rows[k - 1][1], h: RbkPt = [Math.sin(f) * dh, -Math.cos(f) * dh, -dr]; rbkTri(K, at(i - 1, k - 1), at(i, k - 1), at(i, k), h, col); if (rows[k][0] > 0.01) rbkTri(K, at(i - 1, k - 1), at(i, k), at(i - 1, k), h, col); } if (o.under !== false) kitFine(K, () => rbkTri(K, at(i - 1, 0), at(i, 0), [p, n, y + rows[0][1]], [0, 0, -1], o.lamp ? RBK_LAMP : rbkUnder(c), o.lamp ? KIT_SHINE : undefined)); }
}
// A chimney of brick or river stone from y0 to y1, clear of the door. `clinker` sets a few dark burnt bricks proud of it.
export function rbkStack(K: RbkKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c = lerpColor(K.stone, 0x9a5a44, 0.8), o: { pots?: number; clinker?: boolean; cap?: number } = {}) {
  if (y0 < K.ky && n0 < K.N + 0.2) { const g = [K.q0 - 0.12, K.q1 + 0.12]; if (p1 > g[0] && p0 < g[1]) { const w = p1 - p0; p1 = g[0]; p0 = p1 - w; } } p0 = Math.max(0.06, p0); p1 = Math.min(K.w - 0.06, p1); if (p1 - p0 < 0.2) return;
  rbkBox(K, p0, p1, n0, n1, y0, y1, c, "fblr"); rbkBox(K, p0 - 0.09, p1 + 0.09, n0 - 0.09, n1 + 0.09, y1, y1 + 0.18, o.cap ?? shade(c, 1.2), "fblrt"); kitFine(K, () => { if (o.clinker) for (let i = 0; i < 9; i++) { const p = p0 + 0.08 + (p1 - p0 - 0.36) * K.M(200 + i), y = y0 + 0.4 + (y1 - y0 - 0.8) * (i + 0.5) / 9; if (y > y0 && n0 - 0.05 > houseOut(K, y, -9)) sbQ(K.F, p, p + 0.24, -n0 + 0.015, y, y + 0.13, i % 2 ? 0x4a3436 : shade(c, 1.35)); } for (let i = 0; i < (o.pots ?? 1); i++) { const [x, z] = sbPt(K.F, p0 + (p1 - p0) * (i + 0.5) / (o.pots ?? 1), -(n0 + n1) / 2); K.s.tubeSeg(x, y1 + 0.38, z, 0.13, 0.42, 0x8a4a34, 5); } });
}
export function rbkPipe(K: RbkKit, p: number, n: number, y0: number, y1: number, r = 0.14, c = 0x6a6e70, sides = 6) { const [x, z] = sbPt(K.F, p, -n); K.s.tubeSeg(x, (y0 + y1) / 2, z, r, y1 - y0, c, sides); kitFine(K, () => K.s.cone(x, y1 + r, z, r * 2, r * 1.6, shade(c, 0.85), sides)); houseTop(K, y1); }
// A trough of them standing out of a wall at n under a window or along a ledge.
export function rbkTrough(K: RbkKit, p0: number, p1: number, n: number, y: number, c = K.fir, out = 0.3, h = 0.4) { rbkBox(K, p0, p1, n - out, n, y, y + 0.26, c, "flr"); kitFine(K, () => { rbkBox(K, p0, p1, n - out, n, y, y + 0.26, c, "tu", { top: 0x4f7a3c }); }); rbkBloom(K, p0 + 0.05, p1 - 0.05, houseOut(K, y, n - out) + 0.05, y + 0.25, h); }
// A hedge or a planted ledge: a leafy front over p0..p1 at n, `h` tall and `t` deep.
export function rbkHedge(K: RbkKit, p0: number, p1: number, n: number, y: number, h: number, t = 0.45, v = 0) { const m = sbRound((p1 - p0) / 1.3, 1, 12), w = (p1 - p0) / m, top = (i: number) => y + h * (0.75 + 0.25 * K.M(300 + v + i)); for (let i = 0; i < m; i++) { const a = p0 + w * i, c = [0x4f9a50, 0x5fa452, 0x3f8a4c][(i + v) % 3]; rbkQuad(K, [a, n, y], [a + w, n, y], [a + w, n + 0.06, top(i + 1)], [a, n + 0.06, top(i)], [0, -1, 0], c); rbkQuad(K, [a, n + 0.06, top(i)], [a + w, n + 0.06, top(i + 1)], [a + w, n + t, y + h * 0.7], [a, n + t, y + h * 0.7], [0, 0, 1], shade(c, 1.12)); } kitFine(K, () => rbkQuad(K, [p0, n + t - 0.015, y], [p1, n + t - 0.015, y], [p1, n + t - 0.015, y + h * 0.7], [p0, n + t - 0.015, y + h * 0.7], [0, 1, 0], 0x3f8a4c)); }
// A low garden wall or fence along the pavement before a front garden, with the way to the door open: river stone under a coping, slats, or a hedge. It needs a garden 0.9 m deep.
export function rbkGarden(K: RbkKit, k: "wall" | "slats" | "hedge", h = 0.75, gate = false) {
  if (K.room < 0.95) return; const n = -K.room + 0.02, way = rbkWay(K); kitFine(K, () => { for (const [a, z] of houseLess(0.08, K.w - 0.08, [way], 0, 1)) {
    if (k === "hedge") kitFine(K, () => rbkHedge(K, a, z, n, SB_G - 0.02, h, 0.4, 7)); else if (k === "wall") { rbkBox(K, a, z, n, n + 0.3, SB_G - 0.03, SB_G + h - 0.1, K.stone, "flrb"); rbkBox(K, a - 0.03, z + 0.03, n - 0.03, n + 0.33, SB_G + h - 0.1, SB_G + h, K.cream, "ft"); } else rbkRail(K, a, z, n + 0.05, SB_G, K.fir, "slats", h);
  } });
  // The covered gate: two posts and a little lifted roof over the way in.
  const y = Math.max(SB_G + 2.75, K.ky - 0.12); if (gate && y < SB_LOW && K.room + (K.open ? 0 : K.po) > 1.9) { const a = way.a - 0.12, z = way.z + 0.12; if (a < 0.3 || z > K.w - 0.3) return; for (const p of [a, z]) rbkPost(K, p, n + 0.55, SB_G, y, 0.18, K.fir); rbkRoof(K, "P", rbkSwept(n + 0.34, n + 0.96, y, 0.36), a - 0.1, z + 0.1, { fo: 0.32, bo: 0.32, e0: 0.02, e1: 0.2, th: 0.1, lift: 0.12, run: 0.6, soffit: "all", end: K.fir }); }
}
