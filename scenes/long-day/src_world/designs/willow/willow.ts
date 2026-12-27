// The kit of Willow Creek's buildings: a village of painted cottages, shops and mills on hills along a creek (houses.ts, shops.ts and
// towers.ts draw with it; hill.ts does not).
//
// A building is a few **masses** (wlkMass: a box whose windows are written as a row of letters) under roofs. A straight roof is a **profile** (wlkRoof: a line of points drawn out along
// the lot's depth or along the street). A soft one is a **sheet** (wlkSheet: any curved surface over a small grid, which sags, rolls or sweeps), and the lines wlkRolled, wlkOgee, wlkKeel and
// wlkSwoop make are the town's own outlines. **Lace** (wlkLace, wlkBarge) is one flat board with cut teeth. Shaped panes (wlkGlass) are lit rooms like any sash.
//
// Lengths along the front are `p`, from the end of the longer run, so the door is always in the farther half and a design is written once and mirrors itself. `n` is metres in from
// the front line, and `y` metres up. Behind a deep recess the whole ground floor stands back at the door's plane (WlkKit.N), and the porch is what lies before it.
//
// What stays past Batch.fineFrom's distance is the masses, the roofs' upper sides, the posts, and the windows' panes.
import type { WlkCut, WlkKit, WlkLine, WlkPane, WlkPt, WlkQuadR } from "../../../src/kit/willow.ts";
import type { SbFace } from "../../../src/streetblocks.ts";
import { lerpColor, shade } from "../../../src/colour.ts";
import { houseCone, houseGable, houseInset, houseKnees, houseLess, houseOut, housePostsAt, houseQuad, houseTaper, houseTop, houseTri, houseY } from "../../../src/kit/house.ts";
import { KIT_LIGHT, KIT_SHINE, kitFine } from "../../../src/kit/kit.ts";
import { WLK_PALE, wlkBar, wlkBox, wlkDeck, wlkDisc, wlkGlow, wlkHi, wlkLace, wlkLo, wlkPane, wlkPoly, wlkPost, wlkRoof } from "../../../src/kit/willow.ts";
import { hash2 } from "../../../src/rng.ts";
import { SB_G, sbFlat, sbPic, sbPt, sbQ, sbRound } from "../../../src/streetblocks.ts";

// ---- roofs -------------------------------------------------------------------------------------------
// A hipped roof over R, whose eaves pass it by e and whose ridge is `rise` over them. `cut` under 1 stops it short with a flat top.
export function wlkHip(K: WlkKit, R: WlkQuadR, y: number, rise: number, e: number, c = K.roof, edge = K.trim, cut = 1): WlkQuadR {
  const lo: WlkQuadR = [wlkLo(K, R[0] - e, y), wlkHi(K, R[1] + e, y), houseOut(K, y, R[2] - e), Math.min(R[3] + e, K.rear)], r = (Math.min(lo[1] - lo[0], lo[3] - lo[2]) / 2) * cut, hi: WlkQuadR = [lo[0] + r, lo[1] - r, lo[2] + r, lo[3] - r], t = 0.18;
  houseTaper(K, lo, y + t, hi, y + t + rise, c, { lines: K.shakes ? "rows" : "seam", top: cut < 1 ? shade(c, 0.9) : undefined }); wlkBox(K, lo[0], lo[1], lo[2], lo[3], y, y + t, edge, "flr"); kitFine(K, () => wlkBox(K, lo[0], lo[1], lo[2], lo[3], y, y + t, edge, "bu")); return hi;
}

// ---- timber, stairs and what stands on roofs ---------------------------------------------------------------
// A rail with its balusters at n, over p0..p1. Its top bar stays from afar. `x` crosses it with braces in place of balusters.
export function wlkRail(K: WlkKit, p0: number, p1: number, n: number, y: number, c: number, x = false) {
  if (p1 - p0 < 0.35) return; wlkBox(K, p0, p1, n, n + 0.07, y + 0.84, y + 0.95, c, "f");
  kitFine(K, () => { wlkBox(K, p0, p1, n, n + 0.07, y + 0.84, y + 0.95, c, "b"); wlkBox(K, p0, p1, n + 0.01, n + 0.06, y + 0.1, y + 0.17, c, "f"); if (x) { const m = sbRound((p1 - p0) / (K.big ? 2.6 : 1.7), 1, 12), q = (p1 - p0) / m; for (let i = 0; i < m; i++) for (const [a, z, e] of [[0.03, 0.97, 0.012], [0.97, 0.03, 0.03]]) { const A = p0 + q * (i + a), Z = p0 + q * (i + z); houseQuad(K, [A, n + e, y + 0.17], [A, n + e, y + 0.25], [Z, n + e, y + 0.84], [Z, n + e, y + 0.76], [0, -1, 0], c); } }
    else { const m = sbRound((p1 - p0) / (K.big ? 1.2 : K.many ? 1 : 0.75), 1, 14); for (let i = 1; i < m; i++) { const p = p0 + (p1 - p0) * i / m; sbQ(K.F, p - 0.03, p + 0.03, -n - 0.03, y + 0.17, y + 0.84, c); } } });
}
// Rails between the posts `ps`, with the way to the door left open where they stand on the ground floor.
export function wlkRails(K: WlkKit, p0: number, p1: number, n: number, y: number, c: number, x = false) { const way: WlkPane = { a: K.pd - K.lane - 0.14, z: K.pd + K.lane + 0.14, u: 0, v: K.ky, k: "" }; for (const [a, z] of houseLess(p0, p1, [way], y + 0.1, y + 0.9)) wlkRail(K, a, z, n, y, c, x); }
interface WlkPorchSpec { p0: number; p1: number; nw: number; no: number; y?: number; y2?: number; posts?: number; rail?: boolean | "x"; c?: number; roof?: number; fat?: number; turned?: boolean; wrap?: boolean; bent?: boolean; up?: number; lit?: boolean }
// A porch: a sloping roof from the wall at nw (at y2) out to `no` (at y), its boards beneath, a deck, posts, brackets and rails. It turns the corner of a body set back from a street end (`wrap`).
// Where it has no depth for posts its roof hangs on struts. `bent` breaks its slope as a bullnose does. `up` is the floor it stands on, for one on an upper storey.
export function wlkPorch(K: WlkKit, o: WlkPorchSpec) {
  const y = Math.max(o.y ?? K.ky, o.up === undefined ? K.ky - 0.01 : 0), y2 = o.y2 ?? y + 0.62, t = 0.16, no = houseOut(K, y, o.no), nw = o.nw, c = o.c ?? K.post, roof = o.roof ?? K.roof, th = o.fat ?? 0.17, deep = nw - no > 0.95, foot = o.up ?? (K.open && K.sill > SB_G + 0.05 ? K.sill : SB_G);
  const W = [o.wrap && K.a > 1 && o.p0 <= K.a + 0.05, o.wrap && K.w - K.z > 1 && o.p1 >= K.z - 0.05], q0 = wlkLo(K, o.p0, y), q1 = wlkHi(K, o.p1, y), p0 = W[0] ? 0.08 : q0 + houseInset(K, "l", q0, no, nw, y + t + 0.01, y2), p1 = W[1] ? K.w - 0.08 : q1 + houseInset(K, "r", q1, no, nw, y + t + 0.01, y2), i0 = W[0] ? K.a : p0, i1 = W[1] ? K.z : p1, nb = Math.min(K.d - 2.5, nw + 6.5);
  const rows: [number, number][] = o.bent ? [[0, y + t], [0.14, y + t + (y2 - y - t) * 0.5], [0.45, y + t + (y2 - y - t) * 0.86], [1, y2]] : [[0, y + t], [1, y2]];
  for (let i = 1; i < rows.length; i++) { const [u, a] = rows[i - 1], [v, z] = rows[i], P0 = (q: number) => p0 + (i0 - p0) * q, P1 = (q: number) => p1 + (i1 - p1) * q, Q = (q: number) => no + (nw - no) * q, col = shade(roof, 1.04 - 0.05 * i);
    houseQuad(K, [P0(u), Q(u), a], [P1(u), Q(u), a], [P1(v), Q(v), z], [P0(v), Q(v), z], [0, -1, 1], col); if (W[0]) houseQuad(K, [P0(u), Q(u), a], [P0(u), nb, a], [P0(v), nb, z], [P0(v), Q(v), z], [-1, 0, 1], shade(col, 0.96)); if (W[1]) houseQuad(K, [P1(u), Q(u), a], [P1(u), nb, a], [P1(v), nb, z], [P1(v), Q(v), z], [1, 0, 1], shade(col, 0.96));
    for (const [e, w] of [[p0, W[0]], [p1, W[1]]] as const) if (!w) houseQuad(K, [e, Q(u), y + t], [e, Q(u), a], [e, Q(v), z], [e, Q(v), y + t], [e === p0 ? -1 : 1, 0, 0], shade(roof, 0.86)); }
  kitFine(K, () => { const n = sbRound((p1 - p0) / (K.big ? 2.4 : 1.35), 2, 10); for (let i = 1; i < n; i++) { const p = p0 + (p1 - p0) * i / n; if (p < i0 || p > i1) continue; const [u, a] = rows[rows.length - 2], q = no + (nw - no) * u; houseQuad(K, [p - 0.035, q + 0.02, a + 0.03], [p + 0.035, q + 0.02, a + 0.03], [p + 0.035, nw, y2 + 0.024], [p - 0.035, nw, y2 + 0.024], [0, -1, 1], shade(roof, 0.8)); } });
  const beam = c === K.post ? K.trim : c; wlkBox(K, p0, p1, no, nw, y, y + t, beam, `f${W[0] ? "" : "l"}${W[1] ? "" : "r"}`); if (o.lit !== false) wlkGlow(K, p0 + 0.04, p1 - 0.04, no + 0.04, nw, y + 0.012); for (const [w, a, z, k] of [[W[0], p0, i0, "l"], [W[1], i1, p1, "r"]] as const) if (w) { wlkBox(K, a, z, nw, nb, y, y + t, beam, k + "b"); wlkGlow(K, k === "l" ? a + 0.04 : a, k === "l" ? z : z - 0.04, nw, nb, y + 0.012); }
  const m = o.posts ?? sbRound((p1 - p0) / 2.6, 1, 9), at = Math.max(no + 0.08, -K.room, K.open && o.up === undefined ? 0.03 : -9), ps = housePostsAt(K, Array.from({ length: m + 1 }, (_, i) => p0 + th / 2 + 0.06 + (p1 - p0 - th - 0.12) * i / m), th, foot);
  if (deep) {
    for (const p of ps) { wlkPost(K, p, at, foot, y, th, c, o.turned); houseKnees(K, p, at + th * 0.4, y, 0.55, c, p0, p1); } if (o.rail) wlkRails(K, p0 + th, p1 - th, at + th / 2 - 0.035, foot + 0.02, c, o.rail === "x");
    for (const [w, e, k] of [[W[0], 0, p0 + 0.08], [W[1], 1, p1 - 0.08 - th]] as const) if (w) for (let q = at + 2.6; q < nb; q += 2.4) wlkBox(K, k, k + th, q, q + th, SB_G - 0.02, y, c, e ? "fbrl" : "fbrl");
    if (o.up === undefined) { wlkDeck(K, p0 + 0.03, p1 - 0.03, Math.max(o.no, -K.room) + (K.open ? 0 : 0.02), nw); for (const [w, a, z] of [[W[0], p0 + 0.05, i0], [W[1], i1, p1 - 0.05]] as const) if (w) wlkBox(K, a, z, nw, nb, SB_G - 0.04, K.open && K.sill > SB_G + 0.05 ? K.sill : SB_G + 0.044, lerpColor(K.dark, 0xb89868, 0.55), "bt" + (a < K.a ? "l" : "r")); }
  } else for (const p of ps) if (Math.abs(p - K.pd) > K.q1 - K.pd + 0.15) wlkBar(K, [p, nw, y - 0.75], [p, no + 0.12, y], 0.1, c);
}
// An upper gallery from the wall at nw out to `no`: a floor at y with lamplit boards under it, a rail, and posts up to `head`.
export function wlkGallery(K: WlkKit, p0: number, p1: number, nw: number, no: number, y: number, head: number, o: { posts?: number; c?: number; x?: boolean; turned?: boolean; th?: number; lit?: boolean; under?: number } = {}) {
  const c = o.c ?? K.post, th = o.th ?? 0.17, f = houseOut(K, y - 0.2, no), a = wlkLo(K, p0, y - 0.2), z = wlkHi(K, p1, y - 0.2), at = f + 0.07; wlkBox(K, a, z, f, nw, y - 0.2, y + 0.02, K.trim, "f"); kitFine(K, () => wlkBox(K, a, z, f, nw, y - 0.2, y + 0.02, K.trim, "lr")); sbFlat(K.F, a, z, -nw, -f, y + 0.02, lerpColor(K.dark, 0xb89868, 0.55)); if (o.lit !== false) wlkGlow(K, a + 0.03, z - 0.03, f + 0.03, nw, y - 0.19);
  const m = o.posts ?? sbRound((z - a) / 2.6, 1, 9), ps = Array.from({ length: m + 1 }, (_, i) => a + th / 2 + 0.05 + (z - a - th - 0.1) * i / m); for (const p of ps) { if (head > y) { wlkPost(K, p, at, y + 0.02, head, th, c); houseKnees(K, p, at + th * 0.4, head, 0.5, c, a, z); } if (o.under !== undefined) { const q = housePostsAt(K, [p], th, SB_G)[0], g = Math.max(at + 0.01, -K.room); if (q !== undefined) { wlkPost(K, q, g, o.under, y - 0.2, th, c, o.turned); houseKnees(K, q, g + th * 0.4, y - 0.2, 0.5, c, a, z); } } }
  wlkRail(K, a + th, z - th, at + th / 2 - 0.035, y + 0.02, c, o.x);
}
// A flight of an outside stair from (p0, y0) up to (p1, y1), between n0 and n1, with its rail.
export function wlkStair(K: WlkKit, p0: number, y0: number, p1: number, y1: number, n0: number, n1: number, c: number, rail = true) {
  const k = Math.sign(p1 - p0), n = sbRound(Math.abs(y1 - y0) / 0.36, 2, 12), dp = (p1 - p0) / n, dy = (y1 - y0) / n; for (const [q, h] of [[n0, -1], [n1, 1]]) houseQuad(K, [p0, q, y0 - 0.12], [p1, q, y1 - 0.3], [p1, q, y1 + 0.02], [p0, q, y0 + 0.2], [0, h, 0], shade(c, h < 0 ? 1 : 0.9)); houseQuad(K, [p0, n0, y0 - 0.12], [p1, n0, y1 - 0.3], [p1, n1, y1 - 0.3], [p0, n1, y0 - 0.12], [k, 0, -1], shade(c, 0.6));
  houseQuad(K, [p0, n0 + 0.02, y0 + 0.05], [p1, n0 + 0.02, y1 - 0.12], [p1, n1 - 0.02, y1 - 0.12], [p0, n1 - 0.02, y0 + 0.05], [-k, 0, 1], shade(c, 0.8)); kitFine(K, () => { for (let i = 0; i < n; i++) { const q = p0 + dp * i, y = y0 + dy * (i + 1); houseQuad(K, [q, n0 + 0.03, y], [q + dp * 0.9, n0 + 0.03, y], [q + dp * 0.9, n1 - 0.03, y], [q, n1 - 0.03, y], [0, 0, 1], shade(c, 1.15)); } });
  if (rail) { wlkBar(K, [p0, n0 + 0.05, y0 + 1.05], [p1, n0 + 0.05, y1 + 0.93], 0.09, c); kitFine(K, () => { for (let i = 0; i <= n; i += 2) { const p = p0 + dp * i, y = y0 + dy * i; wlkBox(K, p - 0.035, p + 0.035, n0 + 0.02, n0 + 0.08, y, y + 1, c, "flr"); } }); }
}
// A many-sided tower or tank, r to its corners, one face to the front. `wins` are the heights [foot, head] of windows on its front faces, and `half` leaves out the sides within the house. With `wall`, or a third number in one of `wins`, no window reaches behind the wall at that n.
export function wlkDrum(K: WlkKit, p: number, n: number, r: number, y0: number, y1: number, c: number, o: { sides?: number; wins?: readonly (readonly [number, number, number?])[]; r1?: number; hoops?: number; trim?: number; half?: boolean; every?: boolean; wall?: number } = {}) {
  const m = o.sides ?? 8, r1 = o.r1 ?? r, at = (i: number, q = 0, k = 0): WlkPt => { const f = (i + 0.5) / m * Math.PI * 2, R = r + (r1 - r) * k; return [p + Math.sin(f) * (R + q), n - Math.cos(f) * (R + q), y0 + (y1 - y0) * k]; }; houseTop(K, y1);
  for (let i = 0; i < m; i++) { const f = i / m * Math.PI * 2, h: WlkPt = [Math.sin(f), -Math.cos(f), 0], face = -h[1]; if (o.half && face < -0.3) continue; const A = at(i - 1), B = at(i), C = at(i, 0, 1), D = at(i - 1, 0, 1), col = shade(c, 0.9 + 0.12 * Math.max(0, face)); houseQuad(K, A, B, C, D, h, col);
    if (o.hoops && face > -0.8) kitFine(K, () => { for (let j = 1; j <= o.hoops!; j++) { const k = j / (o.hoops! + 1), e = 0.045 / (y1 - y0), q = 0.02; const P = (s: number, t: number): WlkPt => { const v = at(s, q, t); return v; }; houseQuad(K, P(i - 1, k - e), P(i, k - e), P(i, k + e), P(i - 1, k + e), h, 0x4a3a30); } });
    for (const [u, v, wall = o.wall] of o.wins ?? []) if (face > (o.every ? -0.2 : 0.4)) { const L = Math.hypot(B[0] - A[0], B[1] - A[1]), G: SbFace = { ...K.F, a: K.F.a + K.F.da * A[0], n: K.F.n + A[1], da: K.F.da * (B[0] - A[0]) / L, dn: (B[1] - A[1]) / L, oa: K.F.da * h[0], on: h[1], L }, w = Math.min(0.46, L * 0.33), far = (A[1] + B[1]) / 2 + Math.abs(B[1] - A[1]) * (w + 0.12) / L; if (wall === undefined || far < wall) wlkPane(K, G, 0, { a: L / 2 - w, z: L / 2 + w, u, v, k: "w" }, o.trim, face < 0.9); } }
}
// A round tank of staves on a stage of posts: its floor at y.
function wlkTank(K: WlkKit, p: number, n: number, r: number, y: number, h: number, c: number, roof = K.roof) { wlkDrum(K, p, n, r, y, y + h, c, { hoops: 3, r1: r * 0.94 }); houseCone(K, p, n, r * 1.12, y + h, r * 0.8, roof, { spike: 0.4 }); const u = r * 1.02; wlkBox(K, p - u, p + u, n - u, n + u, y - 0.22, y, K.dark, "fblru"); }
// Four legs from the square `lo` at y0 to `hi` at y1, with crossed braces on the front and the two ends.
function wlkLegs(K: WlkKit, lo: WlkQuadR, y0: number, hi: WlkQuadR, y1: number, th: number, c: number, tiers = 1) {
  const V = (i: number, u: number): WlkPt => { const p = i === 0 || i === 3 ? 0 : 1, n = i < 2 ? 2 : 3; return [lo[p] + (hi[p] - lo[p]) * u, lo[n] + (hi[n] - lo[n]) * u, y0 + (y1 - y0) * u]; }, X = (i: number, j: number, u: number, v: number, e: number) => { const s = (q: WlkPt): WlkPt => (i + j === 1 ? [q[0], q[1] + e, q[2]] : [q[0] + e, q[1], q[2]]); wlkBar(K, s(V(i, u)), s(V(j, v)), th * 0.5, shade(c, 0.9)); };
  for (let i = 0; i < 4; i++) wlkBar(K, V(i, 0), V(i, 1), th, c); for (let t = 0; t < tiers; t++) { const u = t / tiers + 0.03, v = (t + 1) / tiers - 0.04; if (th > 0.15) { X(0, 1, u, v, 0); X(1, 0, u, v, 0.06); } kitFine(K, () => { if (th <= 0.15) { X(0, 1, u, v, 0); X(1, 0, u, v, 0.06); } X(0, 3, u, v, 0); X(1, 2, u, v, 0); X(3, 0, u, v, 0.06); X(2, 1, u, v, 0.06); }); if (t) X(0, 1, t / tiers, t / tiers, -0.04); }
}
// A dormer on a front slope: its face at n, its foot at y, under a gable, a hood of one slope or a pair of slopes, back to n1, where a wall closes what stands over the slope.
export function wlkDormer(K: WlkKit, p: number, w: number, n: number, n1: number, y: number, h: number, o: { c?: number; shed?: boolean; k?: string; rise?: number; roof?: number } = {}) {
  const c = o.c ?? K.wall, a = p - w / 2, z = p + w / 2; wlkBox(K, a, z, n, n1, y, y + h, c, "fblr"); wlkPane(K, K.F, -n, { a: a + 0.22, z: z - 0.22, u: y + Math.min(0.42, h * 0.3), v: y + h - 0.2, k: o.k ?? "w" });
  const r = o.rise ?? w * 0.42; if (o.shed) wlkRoof(K, "P", [[n, y + h], [n1, y + h + (n1 - n) * 0.16]], a, z, { fo: 0.16, bo: 0.16, e0: 0.3, e1: 0, th: 0.13, c: o.roof, end: c, lines: "none" }); else wlkRoof(K, "N", houseGable(a, z, y + h, r), n, n1, { fo: 0.26, bo: 0, e0: 0.18, e1: 0.18, th: 0.13, c: o.roof, end: c, k: "plain", lines: "none" });
}
// A bay of three faces before the wall at n, `out` deep, from y0 to y1, under a little hipped roof. `rows` storeys of windows.
export function wlkBay(K: WlkKit, p: number, w: number, n: number, out: number, y0: number, y1: number, c: number, rows = 1, roof = 0.55) {
  const f = houseOut(K, y0, n - out), k = Math.min(n - f, w * 0.27), a = p - w / 2, z = p + w / 2, h = (y1 - y0) / rows; if (n - f < 0.25) return; const N = houseInset(K, "f", f, a + k, z - k, y0, y1) + f; sbQ(K.F, a + k, z - k, -N, y0, y1, c);
  const sides = [[a, n, a + k, N, -1], [z - k, N, z, n, 1]] as const; for (const [p0, n0, p1, n1, q] of sides) houseQuad(K, [p0, n0, y0], [p1, n1, y0], [p1, n1, y1], [p0, n0, y1], [q, -1, 0], shade(c, 0.95));
  for (let i = 0; i < rows; i++) { const u = y0 + h * i + (rows > 1 || h > 2.4 ? 0.75 : 0.35), v = y0 + h * (i + 1) - 0.4; wlkPane(K, K.F, -N, { a: a + k + 0.16, z: z - k - 0.16, u, v, k: "p" }); for (const [p0, n0, p1, n1, q] of sides) { const L = Math.hypot(p1 - p0, n1 - n0), G: SbFace = { ...K.F, a: K.F.a + K.F.da * p0, n: K.F.n + n0, da: K.F.da * (p1 - p0) / L, dn: (n1 - n0) / L, oa: K.F.da * q * Math.abs(n1 - n0) / L, on: -(p1 - p0) / L, L }; if (L > 0.75) wlkPane(K, G, 0, { a: L / 2 - 0.23, z: L / 2 + 0.23, u, v, k: "w" }, K.trim, true); } }
  if (y0 > SB_G + 0.5) { houseTri(K, [a, n, y0], [a + k, N, y0], [z, n, y0], [0, 0, -1], shade(c, 0.6)); houseTri(K, [z - k, N, y0], [a + k, N, y0], [z, n, y0], [0, 0, -1], shade(c, 0.6)); }
  const e = 0.14, O: WlkPt[] = [[a - e, n, y1], [a + k - e * 0.5, houseOut(K, y1, N - e), y1], [z - k + e * 0.5, houseOut(K, y1, N - e), y1], [z + e, n, y1]], T: WlkPt[] = [[a + k, n, y1 + roof], [z - k, n, y1 + roof]]; houseTri(K, O[0], O[1], T[0], [-1, -1, 1], K.roof); houseQuad(K, O[1], O[2], T[1], T[0], [0, -1, 1], shade(K.roof, 1.06)); houseTri(K, O[2], O[3], T[1], [1, -1, 1], K.roof); kitFine(K, () => houseQuad(K, O[0], O[1], O[2], O[3], [0, 0, -1], shade(K.trim, 0.8)));
}
// A boxed conveyor gallery that climbs from (p0, y0) to (p1, y1), `h` tall, between n0 and n1, with a strip of small windows.
export function wlkConveyor(K: WlkKit, p0: number, y0: number, p1: number, y1: number, n0: number, n1: number, h: number, c: number, roof: number) {
  for (const [q, k] of [[n0, -1], [n1, 1]]) houseQuad(K, [p0, q, y0], [p1, q, y1], [p1, q, y1 + h], [p0, q, y0 + h], [0, k, 0], k < 0 ? c : shade(c, 0.92)); const s = Math.sign(p1 - p0); houseQuad(K, [p0, n0, y0], [p1, n0, y1], [p1, n1, y1], [p0, n1, y0], [s, 0, -1], shade(c, 0.55)); houseQuad(K, [p0, n0 - 0.12, y0 + h], [p1, n0 - 0.12, y1 + h], [p1, n1 + 0.12, y1 + h], [p0, n1 + 0.12, y0 + h], [-s, 0, 1], roof); houseQuad(K, [p0, n0 - 0.12, y0 + h - 0.14], [p1, n0 - 0.12, y1 + h - 0.14], [p1, n0 - 0.12, y1 + h], [p0, n0 - 0.12, y0 + h], [0, -1, 0], shade(roof, 0.8)); for (const [p, y, k] of [[p0, y0, -s], [p1, y1, s]]) houseQuad(K, [p, n0, y], [p, n1, y], [p, n1, y + h], [p, n0, y + h], [k, 0, 0], shade(c, 0.9)); houseTop(K, Math.max(y0, y1) + h);
  const m = sbRound(Math.abs(p1 - p0) / 1.3, 1, 9), at = (u: number) => y0 + (y1 - y0) * u; for (let i = 0; i < m; i++) { const u = (i + 0.5) / m, p = p0 + (p1 - p0) * u, w = Math.min(0.36, Math.abs(p1 - p0) / m * 0.32); sbPic(K.F, p - w, p + w, -n0 + 0.02, at(u) + h * 0.34, at(u) + h * 0.72, KIT_LIGHT, 0xffffff, K.cell++); }
}
// Galleries over one another before the wall at nw, out to `no`: a deck and posts on the ground floor, and a gallery to each storey above, the last one's posts up to `top`.
export function wlkTiers(K: WlkKit, p0: number, p1: number, nw: number, no: number, f: number, top: number, o: { posts?: number; x?: boolean; turned?: boolean; rail?: boolean; c?: number; th?: number } = {}) {
  const th = o.th ?? 0.18, c = o.c ?? K.post, foot = K.open && K.sill > SB_G + 0.05 ? K.sill : SB_G, at = Math.max(no + 0.08, K.open ? 0.03 : -K.room); wlkDeck(K, p0 + 0.02, p1 - 0.02, no, nw); if (o.rail !== false) wlkRails(K, p0 + 0.2, p1 - 0.2, at + 0.06, foot + 0.02, c, o.x);
  for (let i = 1; i < f; i++) wlkGallery(K, p0, p1, nw, no, houseY(K, i), i === f - 1 ? top : houseY(K, i + 1) - 0.2, { ...o, th, c, under: i === 1 ? foot : undefined });
  if (f < 2) { const m = o.posts ?? sbRound((p1 - p0) / 2.6, 1, 9); for (const p of housePostsAt(K, Array.from({ length: m + 1 }, (_, i) => p0 + th / 2 + 0.05 + (p1 - p0 - th - 0.1) * i / m), th, foot)) { wlkPost(K, p, at, foot, top, th, c, o.turned); houseKnees(K, p, at + th * 0.4, top, 0.6, c, p0, p1); } }
}
// A moulding round a many-sided tower.
export const wlkRing = (K: WlkKit, p: number, n: number, r: number, y: number, c = K.trim, h = 0.22, sides = 8) => kitFine(K, () => wlkDrum(K, p, n, r + 0.07, y - h / 2, y + h / 2, c, { half: true, sides }));

// ---- soft roofs ----------------------------------------------------------------------------------------
// Outlines of the town's own roofs over a wall from a to z whose top is y, to give to wlkRoof with e0 and e1 at 0: they hold their own eaves, `e` past the wall.
// A rolled one turns down over its eaves as thatch does and is blunt at its ridge. An ogee flares at the foot, swells and comes to a point. A keel is an upturned boat's.
export const wlkRolled = (a: number, z: number, y: number, rise: number, at = 0.5, e = 0.36): WlkLine => { const m = a + (z - a) * at, q = Math.min(0.32, (z - a) * 0.06); return [[a - e, y - 0.3], [a - e * 0.5, y + 0.08], [a + (m - a) * 0.4, y + rise * 0.5], [m - q, y + rise * 0.95], [m + q, y + rise * 0.95], [z - (z - m) * 0.4, y + rise * 0.5], [z + e * 0.5, y + 0.08], [z + e, y - 0.3]]; };
export const wlkOgee = (a: number, z: number, y: number, rise: number, e = 0.3): WlkLine => { const W = z - a, L = [[0, 0.02], [0.17, 0.2], [0.29, 0.58], [0.41, 0.8], [0.5, 1]] as const; return [[a - e, y - 0.06], ...L.map(([u, v]) => [a + W * u, y + rise * v] as const), ...L.slice(0, -1).reverse().map(([u, v]) => [z - W * u, y + rise * v] as const), [z + e, y - 0.06]]; };
export const wlkKeel = (a: number, z: number, y: number, rise: number, e = 0.1): WlkLine => { const W = z - a, L = [[0.07, 0.42], [0.2, 0.74], [0.36, 0.92], [0.5, 1.04]] as const; return [[a - e, y - 0.05], ...L.map(([u, v]) => [a + W * u, y + rise * v] as const), ...L.slice(0, -1).reverse().map(([u, v]) => [z - W * u, y + rise * v] as const), [z + e, y - 0.05]]; };
// A slope from [x0, y0] to [x1, y1] in `n` straight pieces, which hangs `bend` of its height under the straight line (or, under 0, swells over it): a sweep down over a porch.
export const wlkSwoop = (x0: number, y0: number, x1: number, y1: number, bend = 0.16, n = 4): WlkLine => Array.from({ length: n + 1 }, (_, i) => { const u = i / n; return [x0 + (x1 - x0) * u, y0 + (y1 - y0) * u - Math.abs(y1 - y0) * bend * 4 * u * (1 - u)] as const; });
// A roof of any curved shape: f(u, v), both from 0 to 1, is a corner of its underside, v 0 its front edge and u 0 its edge at the lower p. `nu` by `nv` cells, `th` thick. `from` is a point under it that its upper side faces away from (left out: it faces up).
export function wlkSheet(K: WlkKit, f: (u: number, v: number) => WlkPt, nu: number, nv: number, c: number, o: { th?: number; edge?: number; from?: WlkPt; rows?: boolean; glaze?: boolean; back?: boolean } = {}) {
  const th = o.th ?? 0.16, edge = o.edge ?? K.trim, at = (i: number, j: number, e = 0): WlkPt => { const q = f(i / nu, j / nv), n = houseOut(K, q[2], q[1]); return [Math.max(wlkLo(K, 0, q[2]), Math.min(wlkHi(K, K.w, q[2]), q[0])), Math.min(n, K.rear), q[2] + e]; }, dir = (A: WlkPt, B: WlkPt): WlkPt => (o.from ? [(A[0] + B[0]) / 2 - o.from[0], (A[1] + B[1]) / 2 - o.from[1], (A[2] + B[2]) / 2 - o.from[2]] : [0, 0, 1]);
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const A = at(i, j, th), B = at(i + 1, j, th), C = at(i + 1, j + 1, th), D = at(i, j + 1, th); houseTop(K, Math.max(A[2], C[2])); houseQuad(K, A, B, C, D, dir(A, C), o.glaze ? WLK_PALE[(i + j) % 3] : shade(c, 0.97 + 0.05 * ((i + j) % 2)), o.glaze ? KIT_SHINE : undefined); if (o.rows && j) kitFine(K, () => { const P = at(i, j, th + 0.02), Q = at(i + 1, j, th + 0.02), k = (X: WlkPt, Y: WlkPt): WlkPt => [X[0] + (Y[0] - X[0]) * 0.07, X[1] + (Y[1] - X[1]) * 0.07, X[2] + (Y[2] - X[2]) * 0.07 + 0.02]; houseQuad(K, P, Q, k(Q, C), k(P, D), dir(A, C), shade(c, 0.82)); }); }
  for (let i = 0; i < nu; i++) { const A = at(i, 0), B = at(i + 1, 0); houseQuad(K, A, B, at(i + 1, 0, th), at(i, 0, th), [0, -1, 0], edge); houseQuad(K, A, B, at(i + 1, 1), at(i, 1), [0, 0, -1], shade(c, 0.5)); if (o.back !== false) kitFine(K, () => houseQuad(K, at(i, nv), at(i + 1, nv), at(i + 1, nv, th), at(i, nv, th), [0, 1, 0], shade(edge, 0.92))); }
  for (const [i, k] of [[0, -1], [nu, 1]] as const) for (let j = 0; j < nv; j++) houseQuad(K, at(i, j), at(i, j + 1), at(i, j + 1, th), at(i, j, th), [k, 0, 0], shade(edge, 0.95));
}
// An eyebrow window: a low arched swell, w wide and h tall, in a roof slope that rises to the back from y at n by `s` a metre. (Give the roof's upper side.)
export function wlkBrow(K: WlkKit, p: number, w: number, n: number, y: number, s: number, h: number, c = K.roof) {
  const m = 6, at = (i: number, r = 1): [number, number] => { const f = Math.PI * i / m; return [p - Math.cos(f) * w / 2 * r, Math.sin(f) ** 0.8 * h * r]; }, back = (i: number): WlkPt => { const [q, e] = at(i); return [q, n + e / s, y + e]; }, face = (r: number) => Array.from({ length: m + 1 }, (_, i) => { const [q, e] = at(i, r); return [q, y + e + (r < 1 ? 0.03 : 0)] as [number, number]; });
  for (let i = 0; i < m; i++) { const [q, e] = at(i), [r, g] = at(i + 1); houseTri(K, [q, n - 0.16, y + e], [r, n - 0.16, y + g], back(i + 1), [0, 0, 1], shade(c, 1.04)); if (i) houseTri(K, [q, n - 0.16, y + e], back(i + 1), back(i), [0, 0, 1], shade(c, 1.04)); }
  kitFine(K, () => wlkPoly(K, K.F, 0.16 - n, face(1), K.trim)); wlkPoly(K, K.F, 0.175 - n, face(0.74), null); kitFine(K, () => { for (const e of [-1, 1]) sbQ(K.F, p + e * w * 0.13 - 0.025, p + e * w * 0.13 + 0.025, 0.19 - n, y + 0.04, y + h * 0.66, K.trim); });
}

// ---- lace and other cut boards ------------------------------------------------------------------------------
// The laced bargeboards of a gable from a to z, whose eaves are at y0 and y1 and whose peak is at m and y: cut boards down both rakes at n, and a pierced panel in the peak with a drop or a spike by `peak` (0 none, 1 a drop, 2 a sunburst, 3 a cross-tie on a post).
export function wlkBarge(K: WlkKit, a: number, y0: number, m: number, y: number, z: number, y1: number, n: number, deep = 0.42, o: { c?: number; cut?: WlkCut; peak?: number } = {}) {
  const c = o.c ?? K.lace; wlkLace(K, [a, n, y0], [m, n, y], deep, c, { cut: o.cut }); wlkLace(K, [m, n - 0.012, y], [z, n - 0.012, y1], deep, c, { cut: o.cut }); const s = Math.min((y - y0) / (m - a), (y - y1) / (z - m)), r = Math.min(y - Math.max(y0, y1), Math.max(0.8, (z - a) * 0.17)), k = o.peak ?? 0; if (!k) return;
  kitFine(K, () => { if (k === 1) { wlkBar(K, [m, n - 0.03, y + 0.5], [m, n - 0.03, y - r], 0.1, c); houseTri(K, [m - 0.16, n - 0.09, y - r], [m + 0.16, n - 0.09, y - r], [m, n - 0.09, y - r - 0.4], [0, -1, 0], c); } if (k === 2) { const q = 5; for (let i = 0; i < q; i++) { const at = (j: number): WlkPt => { const u = j / q * 2 - 1; return [m + u * r / s, n - 0.03, y - r - 0.02]; }; houseTri(K, [m, n - 0.03, y - 0.03], at(i), at(i + 1), [0, -1, 0], i % 2 ? K.hue : c); } } if (k === 3) { wlkBox(K, m - r / s, m + r / s, n - 0.05, n + 0.05, y - r - 0.1, y - r + 0.03, c, "ft"); wlkBar(K, [m, n - 0.02, y - r], [m, n - 0.02, y + 0.55], 0.1, c); } });
}
// A fan of rays, a sunburst's half or a shell, r m round [p, y] on a face, in two colours by turns.
export function wlkFan(K: WlkKit, F: SbFace, o: number, p: number, y: number, r: number, c0: number, c1: number, m = 7, tall = 1) { const at = (i: number): [number, number] => { const f = Math.PI * i / m; return [p - Math.cos(f) * r, y + Math.sin(f) * r * tall]; }; for (let i = 0; i < m; i++) wlkPoly(K, F, o, [[p, y], at(i), at(i + 1)], i % 2 ? c1 : c0); }

// ---- small things ----------------------------------------------------------------------------------------
// A chimney of field stone that leans and bends as it goes up, w wide, with a cap and a pot.
export function wlkCrook(K: WlkKit, p: number, n: number, y0: number, y1: number, w = 0.85, c = K.stone, lean = 0.22) {
  const h = w / 2, m = y0 + (y1 - y0) * 0.55, sq = (q: number, e: number): WlkQuadR => { const x = Math.max(e + 0.03, Math.min(K.w - e - 0.03, q)); return [x - e, x + e, n - e, n + e]; }; houseTaper(K, sq(p, h * 1.15), y0, sq(p + lean, h * 0.95), m, c); houseTaper(K, sq(p + lean, h * 0.95), m, sq(p + lean * 0.4, h * 0.85), y1, shade(c, 1.05)); const q = sq(p + lean * 0.4, h * 1.08); wlkBox(K, q[0], q[1], q[2], q[3], y1, y1 + 0.16, shade(c, 1.12), "fblrtu"); kitFine(K, () => { const [x, z] = sbPt(K.F, p + lean * 0.4, -n); K.s.tubeSeg(x, y1 + 0.38, z, 0.14, 0.44, 0xa8604a, 5); });
}
// A lamp in a cage, its foot at y, which shines after dark. It hangs from its top, or stands.
export function wlkLantern(K: WlkKit, p: number, n: number, y: number, r = 0.11) { kitFine(K, () => { const m = K.s.aux; m.set(0, 0, -2); const [x, z] = sbPt(K.F, p, -n); K.s.boxOpen(3, x, y + 0.17, z, r * 2, 0.32, r * 2, 0xffe0a0); m.set(0, 0, -1); K.s.cone(x, y + 0.42, z, r * 2, 0.2, K.iron, 4, 0, Math.PI / 4); }); }
// A trellis of crossed laths on a wall that looks the way `F` does, from t0 to t1 and y0 to y1, with a climber on it.
function wlkTrellis(K: WlkKit, F: SbFace, o: number, t0: number, t1: number, y0: number, y1: number, c = K.lace, leaves = 5) {
  if (t1 - t0 < 0.3) return; kitFine(K, () => { const w = 0.05, m = Math.max(1, Math.round((y1 - y0) / (t1 - t0) / 1.2)), h = (y1 - y0) / m; for (let i = 0; i < m; i++) for (const k of [0, 1]) { const u = y0 + h * (k ? i + 1 : i), v = y0 + h * (k ? i : i + 1); wlkPoly(K, F, o + 0.02 + 0.012 * k, [[t0, u - w], [t1, v - w], [t1, v + w], [t0, u + w]], c); } for (let i = 0; i < leaves; i++) { const q = hash2(i, K.b.model, 3, 0x71f), t = t0 + (t1 - t0) * (0.15 + 0.7 * q), y = y0 + (y1 - y0) * (i + 0.3) / leaves, r = 0.2 + 0.14 * q; wlkPoly(K, F, o + 0.05 + 0.006 * (i % 3), wlkDisc(t, y + r, r, 5, q), i % 2 ? 0x5f8f4a : 0x78a85a); } });
}
// A rowing boat, its keel at y, `len` long along the front ("P") or into the lot ("N"), turned over (`flip`) or not.
export function wlkBoat(K: WlkKit, p: number, n: number, y: number, len: number, along: "P" | "N", c: number, flip = false) {
  const h = 0.5, w = 0.62, at = (u: number, v: number, e: number): WlkPt => { const f = flip ? h - e : e; return along === "P" ? [p + u * len / 2, n + v * w, y + f] : [p + v * w, n + u * len / 2, y + f]; }, L = [[-1, 0, 0.62], [-0.5, 0.85, 0.42], [0.35, 1, 0.42], [1, 0.1, 0.62]] as const;
  for (const k of [-1, 1]) for (let i = 1; i < 4; i++) { const [u0, v0, e0] = L[i - 1], [u1, v1, e1] = L[i], H: WlkPt = along === "P" ? [0, k, flip ? 0.4 : -0.3] : [k, 0, flip ? 0.4 : -0.3]; houseQuad(K, at(u0, k * v0, e0), at(u1, k * v1, e1), at(u1 * 0.86, k * v1 * 0.45, 0), at(u0 * 0.86, k * v0 * 0.45, 0), H, shade(c, k < 0 ? 1 : 0.9)); }
  kitFine(K, () => { for (let i = 1; i < 4; i++) { const [P, Q, S, T] = ([[i - 1, -1], [i, -1], [i, 1], [i - 1, 1]] as const).map(([j, k]) => { const [u, v, e] = L[j]; return flip ? at(u * 0.86, k * v * 0.45, 0) : at(u * 0.99, k * v * 0.97, e - 0.03); }); houseQuad(K, P, Q, S, T, [0, 0, 1], flip ? c : 0xb08a5c); } });   // (Its flat keel, or the boards inside it.)
}
// Canvas over a window, with a scalloped hem.
export function wlkCanvas(K: WlkKit, p0: number, p1: number, n: number, y: number, out: number, c = K.hue) {
  const no = houseOut(K, y, n - out), m = sbRound((p1 - p0) / 0.9, 2, 6); if (n - no < 0.25) return; for (let i = 0; i < m; i++) houseQuad(K, [p0 + (p1 - p0) * i / m, no, y], [p0 + (p1 - p0) * (i + 1) / m, no, y], [p0 + (p1 - p0) * (i + 1) / m, n - 0.02, y + 0.62], [p0 + (p1 - p0) * i / m, n - 0.02, y + 0.62], [0, -1, 1], i % 2 ? 0xf6efe0 : c);
  houseQuad(K, [p0, no, y], [p1, no, y], [p1, n - 0.02, y + 0.6], [p0, n - 0.02, y + 0.6], [0, 1, -1], shade(c, 0.55)); wlkLace(K, [p0, no - 0.012, y + 0.05], [p1, no - 0.012, y + 0.05], 0.28, c, { cut: "wave", m });
}
