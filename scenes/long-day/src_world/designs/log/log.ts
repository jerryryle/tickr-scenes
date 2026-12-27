// The kit the drawers of Cedar Junction share: a railway and timber town cut from the trees round it (houses.ts, shops.ts, towers.ts).
//
// A building is a few **masses** (ldkMass: a box whose windows are written as a row of letters) under roofs that are **profiles** (ldkRoof: a line of points drawn out along
// the lot's depth or along the street), with **porches** and **galleries** on posts before them. The town's own pieces follow those: crossed log ends, brackets under an eave,
// trusses, glass that fills a gable, field-stone chimneys, signal lamps and railway carriages.
// Lengths along the front are `p`, from the end of the longer run, so the door is always in the farther half and a design is written once and mirrors itself. `n` is metres in from
// the front line, and `y` metres up. Behind a deep recess the whole ground floor stands back at the door's plane (LdkKit.N), and the porch is what lies before it.
//
// What stays past Batch.fineFrom's distance is the masses, the roofs' upper sides, the posts, and the windows' panes.
import type { LdkKit, LdkLine, LdkPane, LdkPt, LdkQuadR } from "../../../src/kit/log.ts";
import type { SbFace } from "../../../src/streetblocks.ts";
import { lerpColor, shade } from "../../../src/colour.ts";
import { FACADE } from "../../../src/facadetiles.ts";
import { houseGable, houseInset, houseLess, houseOut, houseTop, houseY } from "../../../src/kit/house.ts";
import { KIT_LIGHT, KIT_SHINE, kitFine } from "../../../src/kit/kit.ts";
import { ldkBar, ldkBox, ldkClear, ldkCut, ldkGlow, ldkHi, ldkKnees, ldkLo, ldkMass, ldkPane, ldkPost, ldkPostsAt, ldkQuad, ldkRoof, ldkRubble, ldkStick, ldkTaper, ldkTri } from "../../../src/kit/log.ts";
import { SB_G, sbFlat, sbPic, sbPt, sbQ, sbRound } from "../../../src/streetblocks.ts";

// ---- roofs -------------------------------------------------------------------------------------------
// A hipped roof over R, whose eaves pass it by e and whose ridge is `rise` over them. `cut` under 1 stops it short with a flat top.
export function ldkHip(K: LdkKit, R: LdkQuadR, y: number, rise: number, e: number, c = K.roof, edge = K.trim, cut = 1): LdkQuadR {
  const lo: LdkQuadR = [ldkLo(K, R[0] - e, y), ldkHi(K, R[1] + e, y), houseOut(K, y, R[2] - e), Math.min(R[3] + e, K.rear)], r = (Math.min(lo[1] - lo[0], lo[3] - lo[2]) / 2) * cut, hi: LdkQuadR = [lo[0] + r, lo[1] - r, lo[2] + r, lo[3] - r], t = 0.18;
  ldkTaper(K, lo, y + t, hi, y + t + rise, c, { lines: K.shakes ? "rows" : "seam", top: cut < 1 ? shade(c, 0.9) : undefined }); ldkBox(K, lo[0], lo[1], lo[2], lo[3], y, y + t, edge, "flr"); kitFine(K, () => ldkBox(K, lo[0], lo[1], lo[2], lo[3], y, y + t, edge, "bu")); return hi;
}

// ---- timber, stairs and what stands on roofs ---------------------------------------------------------------
// A rail with its balusters at n, over p0..p1. Its top bar stays from afar. `x` crosses it with braces in place of balusters.
export function ldkRail(K: LdkKit, p0: number, p1: number, n: number, y: number, c: number, x = false) {
  if (p1 - p0 < 0.35) return; ldkBox(K, p0, p1, n, n + 0.07, y + 0.84, y + 0.95, c, "f");
  kitFine(K, () => { ldkBox(K, p0, p1, n, n + 0.07, y + 0.84, y + 0.95, c, "b"); ldkBox(K, p0, p1, n + 0.01, n + 0.06, y + 0.1, y + 0.17, c, "f"); if (x) { const m = sbRound((p1 - p0) / (K.big ? 2.6 : 1.7), 1, 12), q = (p1 - p0) / m; for (let i = 0; i < m; i++) for (const [a, z, e] of [[0.03, 0.97, 0.012], [0.97, 0.03, 0.03]]) { const A = p0 + q * (i + a), Z = p0 + q * (i + z); ldkQuad(K, [A, n + e, y + 0.17], [A, n + e, y + 0.25], [Z, n + e, y + 0.84], [Z, n + e, y + 0.76], [0, -1, 0], c); } }
    else { const m = sbRound((p1 - p0) / (K.big ? 1.9 : K.many ? 1 : 0.75), 1, 14); for (let i = 1; i < m; i++) { const p = p0 + (p1 - p0) * i / m; sbQ(K.F, p - 0.03, p + 0.03, -n - 0.03, y + 0.17, y + 0.84, c); } } });
}
// Rails between the posts `ps`, with the way to the door left open where they stand on the ground floor.
export function ldkRails(K: LdkKit, p0: number, p1: number, n: number, y: number, c: number, x = false) { if (y < K.ky && !K.deep) return; const way: LdkPane = { a: Math.min(K.q0, K.pd - K.lane - 0.12) - 0.03, z: Math.max(K.q1, K.pd + K.lane + 0.12) + 0.03, u: 0, v: K.ky, k: "" }; for (const [a, z] of houseLess(p0, p1, [way], y + 0.1, y + 0.9)) ldkRail(K, a, z, n, y, c, x); }
// The boards of a porch at the ground floor: at the door's sill behind the front line where it is reached by steps, and at the ground before a door in the front.
export function ldkDeck(K: LdkKit, p0: number, p1: number, no: number, nw: number) {
  const c = lerpColor(K.dark, 0xb89868, 0.55), y = K.open && K.sill > SB_G + 0.05 ? K.sill : SB_G + 0.044, L = K.lane + 0.02, way: LdkPane = { a: K.pd - L, z: K.pd + L, u: 0, v: 9, k: "" }, f = Math.max(no, -K.room); if (f < -0.01) [p0, p1] = ldkClear(K, p0, p1);
  if (y < SB_G + 0.1) { for (const [a, z] of f < -0.01 ? houseLess(p0, p1, [way], 0, 1) : []) ldkBox(K, a, z, f, Math.min(0, nw), SB_G - 0.04, y, c, "ft"); if (nw > 0.05) ldkBox(K, p0, p1, 0, nw, SB_G - 0.04, y, c, f < -0.01 ? "t" : "ft"); return; }
  for (const [a, z] of f < -0.05 ? houseLess(p0, p1, [way], 0, 1) : []) { ldkBox(K, a, z, f, 0, SB_G - 0.04, y, shade(K.dark, 0.9), "flr"); sbFlat(K.F, a, z, 0, -f, y, c); }
  ldkBox(K, p0, p1, 0, nw, SB_G - 0.04, y, shade(K.dark, 0.9), "flr"); sbFlat(K.F, p0, p1, -nw, 0, y, c);
}
interface LdkPorchSpec { p0: number; p1: number; nw: number; no: number; y?: number; y2?: number; posts?: number; rail?: boolean | "x"; c?: number; roof?: number; fat?: number; turned?: boolean; wrap?: boolean; bent?: boolean; up?: number; lit?: boolean }
// A porch: a sloping roof from the wall at nw (at y2) out to `no` (at y), its boards beneath, a deck, posts, brackets and rails. It turns the corner of a body set back from a street end (`wrap`).
// Where it has no depth for posts its roof hangs on struts. `bent` breaks its slope as a bullnose does. `up` is the floor it stands on, for one on an upper storey.
export function ldkPorch(K: LdkKit, o: LdkPorchSpec) {
  const y = Math.max(o.y ?? K.ky, o.up === undefined ? K.ky - 0.01 : 0), y2 = o.y2 ?? y + 0.62, t = 0.16, no = houseOut(K, y, o.no), nw = o.nw, c = o.c ?? K.post, roof = o.roof ?? K.roof, th = o.fat ?? 0.17, deep = nw - no > 0.95, foot = o.up ?? (K.open && K.sill > SB_G + 0.05 ? K.sill : SB_G);
  const W = [o.wrap && K.a > 1 && o.p0 <= K.a + 0.05, o.wrap && K.w - K.z > 1 && o.p1 >= K.z - 0.05], [q0, q1] = no < -0.01 ? ldkClear(K, ldkLo(K, o.p0, y), ldkHi(K, o.p1, y)) : [ldkLo(K, o.p0, y), ldkHi(K, o.p1, y)], p0 = W[0] ? 0.08 : q0 + houseInset(K, "l", q0, no, nw, y + t + 0.01, y2), p1 = W[1] ? K.w - 0.08 : q1 + houseInset(K, "r", q1, no, nw, y + t + 0.01, y2), i0 = W[0] ? K.a : p0, i1 = W[1] ? K.z : p1, nb = Math.min(K.d - 2.5, nw + 6.5);
  const rows: [number, number][] = o.bent ? [[0, y + t], [0.14, y + t + (y2 - y - t) * 0.5], [0.45, y + t + (y2 - y - t) * 0.86], [1, y2]] : [[0, y + t], [1, y2]];
  for (let i = 1; i < rows.length; i++) { const [u, a] = rows[i - 1], [v, z] = rows[i], P0 = (q: number) => p0 + (i0 - p0) * q, P1 = (q: number) => p1 + (i1 - p1) * q, Q = (q: number) => no + (nw - no) * q, col = shade(roof, 1.04 - 0.05 * i);
    ldkQuad(K, [P0(u), Q(u), a], [P1(u), Q(u), a], [P1(v), Q(v), z], [P0(v), Q(v), z], [0, -1, 1], col); if (W[0]) ldkQuad(K, [P0(u), Q(u), a], [P0(u), nb, a], [P0(v), nb, z], [P0(v), Q(v), z], [-1, 0, 1], shade(col, 0.96)); if (W[1]) ldkQuad(K, [P1(u), Q(u), a], [P1(u), nb, a], [P1(v), nb, z], [P1(v), Q(v), z], [1, 0, 1], shade(col, 0.96));
    for (const [e, w] of [[p0, W[0]], [p1, W[1]]] as const) if (!w) ldkQuad(K, [e, Q(u), y + t], [e, Q(u), a], [e, Q(v), z], [e, Q(v), y + t], [e === p0 ? -1 : 1, 0, 0], shade(roof, 0.86)); }
  kitFine(K, () => { const n = sbRound((p1 - p0) / (K.big ? 2.4 : 1.35), 2, 10); for (let i = 1; i < n; i++) { const p = p0 + (p1 - p0) * i / n; if (p < i0 || p > i1) continue; const [u, a] = rows[rows.length - 2], q = no + (nw - no) * u; ldkQuad(K, [p - 0.035, q + 0.02, a + 0.03], [p + 0.035, q + 0.02, a + 0.03], [p + 0.035, nw, y2 + 0.024], [p - 0.035, nw, y2 + 0.024], [0, -1, 1], shade(roof, 0.8)); } });
  const beam = c === K.post ? K.trim : c; ldkBox(K, p0, p1, no, nw, y, y + t, beam, `f${W[0] ? "" : "l"}${W[1] ? "" : "r"}`); if (o.lit !== false) ldkGlow(K, p0 + 0.04, p1 - 0.04, no + 0.04, nw, y + 0.012); for (const [w, a, z, k] of [[W[0], p0, i0, "l"], [W[1], i1, p1, "r"]] as const) if (w) { ldkBox(K, a, z, nw, nb, y, y + t, beam, k + "b"); ldkGlow(K, k === "l" ? a + 0.04 : a, k === "l" ? z : z - 0.04, nw, nb, y + 0.012); }
  const m = o.posts ?? sbRound((p1 - p0) / 2.6, 1, 9), at = Math.max(no + 0.08, -K.room, K.open && o.up === undefined ? 0.03 : -9), ps = ldkPostsAt(K, Array.from({ length: m + 1 }, (_, i) => p0 + th / 2 + 0.06 + (p1 - p0 - th - 0.12) * i / m), th, foot);
  if (deep) {
    for (const p of ps) { ldkPost(K, p, at, foot, y, th, c, o.turned); ldkKnees(K, p, at + th * 0.4, y, 0.55, c, p0, p1); } if (o.rail) ldkRails(K, p0 + th, p1 - th, at + th / 2 - 0.035, foot + 0.02, c, o.rail === "x");
    for (const [w, e, k] of [[W[0], 0, p0 + 0.08], [W[1], 1, p1 - 0.08 - th]] as const) if (w) for (let q = at + 2.6; q < nb; q += 2.4) ldkBox(K, k, k + th, q, q + th, SB_G - 0.02, y, c, e ? "fbrl" : "fbrl");
    if (o.up === undefined) { ldkDeck(K, p0 + 0.03, p1 - 0.03, Math.max(o.no, -K.room) + (K.open ? 0 : 0.02), nw); for (const [w, a, z] of [[W[0], p0 + 0.05, i0], [W[1], i1, p1 - 0.05]] as const) if (w) ldkBox(K, a, z, nw, nb, SB_G - 0.04, K.open && K.sill > SB_G + 0.05 ? K.sill : SB_G + 0.044, lerpColor(K.dark, 0xb89868, 0.55), "bt" + (a < K.a ? "l" : "r")); }
  } else for (const p of ps) if (Math.abs(p - K.pd) > K.q1 - K.pd + 0.15) ldkBar(K, [p, nw, y - 0.75], [p, no + 0.12, y], 0.1, c);
}
// An upper gallery from the wall at nw out to `no`: a floor at y with lamplit boards under it, a rail, and posts up to `head`.
export function ldkGallery(K: LdkKit, p0: number, p1: number, nw: number, no: number, y: number, head: number, o: { posts?: number; c?: number; x?: boolean; turned?: boolean; th?: number; lit?: boolean; under?: number } = {}) {
  const c = o.c ?? K.post, th = o.th ?? 0.17, f = houseOut(K, y - 0.2, no), [a, z] = f < -0.01 ? ldkClear(K, ldkLo(K, p0, y - 0.2), ldkHi(K, p1, y - 0.2)) : [ldkLo(K, p0, y - 0.2), ldkHi(K, p1, y - 0.2)], at = f + 0.07; ldkBox(K, a, z, f, nw, y - 0.2, y + 0.02, K.trim, "f"); kitFine(K, () => ldkBox(K, a, z, f, nw, y - 0.2, y + 0.02, K.trim, "lr")); sbFlat(K.F, a, z, -nw, -f, y + 0.02, lerpColor(K.dark, 0xb89868, 0.55)); if (o.lit !== false) ldkGlow(K, a + 0.03, z - 0.03, f + 0.03, nw, y - 0.19);
  const m = o.posts ?? sbRound((z - a) / 2.6, 1, 9), ps = Array.from({ length: m + 1 }, (_, i) => a + th / 2 + 0.05 + (z - a - th - 0.1) * i / m); for (const p of ps) { if (head > y) { ldkPost(K, p, at, y + 0.02, head, th, c); ldkKnees(K, p, at + th * 0.4, head, 0.5, c, a, z); } if (o.under !== undefined) { const q = ldkPostsAt(K, [p], th, SB_G)[0], g = Math.max(at + 0.01, -K.room); if (q !== undefined) { ldkPost(K, q, g, o.under, y - 0.2, th, c, o.turned); ldkKnees(K, q, g + th * 0.4, y - 0.2, 0.5, c, a, z); } } }
  ldkRail(K, a + th, z - th, at + th / 2 - 0.035, y + 0.02, c, o.x);
}
// A flight of an outside stair from (p0, y0) up to (p1, y1), between n0 and n1, with its rail.
export function ldkStair(K: LdkKit, p0: number, y0: number, p1: number, y1: number, n0: number, n1: number, c: number, rail = true) {
  const k = Math.sign(p1 - p0), n = sbRound(Math.abs(y1 - y0) / 0.36, 2, 12), dp = (p1 - p0) / n, dy = (y1 - y0) / n; for (const [q, h] of [[n0, -1], [n1, 1]]) ldkQuad(K, [p0, q, y0 - 0.12], [p1, q, y1 - 0.3], [p1, q, y1 + 0.02], [p0, q, y0 + 0.2], [0, h, 0], shade(c, h < 0 ? 1 : 0.9)); ldkQuad(K, [p0, n0, y0 - 0.12], [p1, n0, y1 - 0.3], [p1, n1, y1 - 0.3], [p0, n1, y0 - 0.12], [k, 0, -1], shade(c, 0.6));
  ldkQuad(K, [p0, n0 + 0.02, y0 + 0.05], [p1, n0 + 0.02, y1 - 0.12], [p1, n1 - 0.02, y1 - 0.12], [p0, n1 - 0.02, y0 + 0.05], [-k, 0, 1], shade(c, 0.8)); kitFine(K, () => { for (let i = 0; i < n; i++) { const q = p0 + dp * i, y = y0 + dy * (i + 1); ldkQuad(K, [q, n0 + 0.03, y], [q + dp * 0.9, n0 + 0.03, y], [q + dp * 0.9, n1 - 0.03, y], [q, n1 - 0.03, y], [0, 0, 1], shade(c, 1.15)); } });
  if (rail) { ldkBar(K, [p0, n0 + 0.05, y0 + 1.05], [p1, n0 + 0.05, y1 + 0.93], 0.09, c); kitFine(K, () => { for (let i = 0; i <= n; i += 2) { const p = p0 + dp * i, y = y0 + dy * i; ldkBox(K, p - 0.035, p + 0.035, n0 + 0.02, n0 + 0.08, y, y + 1, c, "flr"); } }); }
}
// A chimney of brick or stone, and an iron stovepipe with its hat.
export function ldkStack(K: LdkKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c = 0x9a5a44, o: { pots?: number; cap?: number } = {}) {
  if (y0 < K.ky && n0 < K.N + 0.2) { const g = [K.q0 - 0.12, K.q1 + 0.12]; if (p1 > g[0] && p0 < g[1]) { const w = p1 - p0; p1 = g[0]; p0 = p1 - w; } } p0 = Math.max(0.03, p0); p1 = Math.min(K.w - 0.03, p1); ldkBox(K, p0, p1, n0, n1, y0, y1, c, "fblr"); ldkBox(K, p0 - 0.1, p1 + 0.1, houseOut(K, y1, n0 - 0.1), n1 + 0.1, y1, y1 + 0.2, o.cap ?? shade(c, 1.2), "ft");
  kitFine(K, () => { ldkBox(K, p0 - 0.1, p1 + 0.1, houseOut(K, y1, n0 - 0.1), n1 + 0.1, y1, y1 + 0.2, o.cap ?? shade(c, 1.2), "blr"); for (let y = y1 - 0.42, i = 0; y > y0 + 0.3 && i < (K.big ? 1 : 3); y -= 0.95, i++) { sbQ(K.F, p0 + 0.03, p1 - 0.03, -n0 + 0.012, y, y + 0.22, shade(c, i % 2 ? 1.16 : 0.84)); } const m = K.big ? 1 : o.pots ?? 1; for (let i = 0; i < m; i++) { const [x, z] = sbPt(K.F, p0 + (p1 - p0) * (i + 0.5) / m, -(n0 + n1) / 2); K.s.tubeSeg(x, y1 + 0.42, z, 0.13, 0.46, 0x8a4a34, 5); } });
}
// The windows of a turret with its head at `y1`, where the edge of the roof it stands in meets it at `top`. Each one keeps clear of that edge: it ends 0.6 m under it, or is left out where that makes it too low.
// A turret tall enough gets one window over the edge.
function ldkTurretWins(wins: readonly (readonly [number, number])[], top: number, y1: number): (readonly [number, number])[] {
  const over = wins.filter((q) => q[0] >= top + 0.5); if (!over.length && y1 - top > 1.7) over.push([top + 0.55, Math.min(y1 - 0.35, top + 2)]);
  return [...wins.filter((q) => q[0] < top + 0.5).map((q) => [q[0], Math.min(q[1], top - 0.6)] as const).filter((q) => q[1] - q[0] > 0.8), ...over];
}
// A many-sided tower or tank, r to its corners, one face to the front. `wins` are the heights [foot, head] of windows on its front faces, and `half` leaves out the sides within the house. `wall` is the plane and the top of the wall it stands in: a window there keeps to the part of its side before that plane.
export function ldkDrum(K: LdkKit, p: number, n: number, r: number, y0: number, y1: number, c: number, o: { sides?: number; wins?: readonly (readonly [number, number])[]; r1?: number; hoops?: number; trim?: number; half?: boolean | number; every?: boolean; wall?: readonly [n: number, top: number] } = {}) {
  const m = o.sides ?? 8, r1 = o.r1 ?? r, at = (i: number, q = 0, k = 0): LdkPt => { const f = (i + 0.5) / m * Math.PI * 2, R = r + (r1 - r) * k; return [p + Math.sin(f) * (R + q), n - Math.cos(f) * (R + q), y0 + (y1 - y0) * k]; }, wins = o.wall ? ldkTurretWins(o.wins ?? [], o.wall[1], y1) : o.wins ?? []; houseTop(K, y1);
  for (let i = 0; i < m; i++) { const f = i / m * Math.PI * 2, h: LdkPt = [Math.sin(f), -Math.cos(f), 0], face = -h[1]; if (o.half === true && face < -0.3) continue; const e = typeof o.half === "number" && face < -0.3 ? (o.half - y0) / (y1 - y0) : 0, A = at(i - 1, 0, e), B = at(i, 0, e), C = at(i, 0, 1), D = at(i - 1, 0, 1), col = shade(c, 0.9 + 0.12 * Math.max(0, face)); ldkQuad(K, A, B, C, D, h, col);
    if (o.hoops && face > -0.8) kitFine(K, () => { for (let j = 1; j <= o.hoops!; j++) { const k = j / (o.hoops! + 1), e = 0.045 / (y1 - y0), q = 0.02; const P = (s: number, t: number): LdkPt => { const v = at(s, q, t); return v; }; ldkQuad(K, P(i - 1, k - e), P(i, k - e), P(i, k + e), P(i - 1, k + e), h, 0x4a3a30); } });
    for (const [u, v] of wins) if (face > (o.every ? -0.2 : 0.4)) { const L = Math.hypot(B[0] - A[0], B[1] - A[1]), G: SbFace = { ...K.F, a: K.F.a + K.F.da * A[0], n: K.F.n + A[1], da: K.F.da * (B[0] - A[0]) / L, dn: (B[1] - A[1]) / L, oa: K.F.da * h[0], on: h[1], L }, w = Math.min(0.46, L * 0.33), dn = (B[1] - A[1]) / L, cut = o.wall && u < o.wall[1] && Math.abs(dn) > 0.1 ? (o.wall[0] - 0.05 - A[1]) / dn : dn > 0 ? L : 0, t0 = dn < 0 ? Math.max(0, cut) : 0, t1 = dn > 0 ? Math.min(L, cut) : L, m = (t0 + t1) / 2; if (t1 - t0 > 2 * w + 0.24) ldkPane(K, G, 0, { a: m - w, z: m + w, u, v, k: "w" }, o.trim, face < 0.9); } }
}
// Its roof: a cone with a dark underside and a spike.
export function ldkCone(K: LdkKit, p: number, n: number, r: number, y: number, h: number, c: number, o: { sides?: number; spike?: number; under?: boolean } = {}) {
  const m = o.sides ?? 8, rows = [[r, 0], [0, h]], at = (i: number, k: number): LdkPt => { const f = (i + 0.5) / m * Math.PI * 2; return [p + Math.sin(f) * rows[k][0], n - Math.cos(f) * rows[k][0], y + rows[k][1]]; }; houseTop(K, y + h);
  for (let i = 0; i < m; i++) { const f = i / m * Math.PI * 2, g: LdkPt = [Math.sin(f), -Math.cos(f), 0.5], col = shade(c, i % 2 ? 0.93 : 1.04); for (let k = 1; k < rows.length; k++) { ldkTri(K, at(i - 1, k - 1), at(i, k - 1), at(i, k), g, col); if (rows[k][0] > 0) ldkTri(K, at(i - 1, k - 1), at(i, k), at(i - 1, k), g, col); } if (o.under !== false) kitFine(K, () => ldkTri(K, at(i - 1, 0), at(i, 0), [p, n, y], [0, 0, -1], shade(c, 0.5))); }
  if (o.spike) { const [x, z] = sbPt(K.F, p, -n); K.s.cone(x, y + h + o.spike / 2 - 0.1, z, 0.09, o.spike + 0.2, 0x3a3632, 4); }
}
// A round tank of staves on a stage of posts: its floor at y.
export function ldkTank(K: LdkKit, p: number, n: number, r: number, y: number, h: number, c: number, roof = K.roof) { ldkDrum(K, p, n, r, y, y + h, c, { hoops: 3, r1: r * 0.94 }); ldkCone(K, p, n, r * 1.12, y + h, r * 0.8, roof, { spike: 0.4 }); const u = r * 1.02; ldkBox(K, p - u, p + u, n - u, n + u, y - 0.22, y, K.dark, "fblrtu"); }
// Four legs from the square `lo` at y0 to `hi` at y1, with crossed braces on the front and the two ends.
export function ldkLegs(K: LdkKit, lo: LdkQuadR, y0: number, hi: LdkQuadR, y1: number, th: number, c: number, tiers = 1) {
  const V = (i: number, u: number): LdkPt => { const p = i === 0 || i === 3 ? 0 : 1, n = i < 2 ? 2 : 3; return [lo[p] + (hi[p] - lo[p]) * u, lo[n] + (hi[n] - lo[n]) * u, y0 + (y1 - y0) * u]; }, X = (i: number, j: number, u: number, v: number, e: number) => { const s = (q: LdkPt): LdkPt => (i + j === 1 ? [q[0], q[1] + e, q[2]] : [q[0] + e, q[1], q[2]]); ldkBar(K, s(V(i, u)), s(V(j, v)), th * 0.5, shade(c, 0.9)); };
  for (let i = 0; i < 4; i++) ldkBar(K, V(i, 0), V(i, 1), th, c); for (let t = 0; t < tiers; t++) { const u = t / tiers + 0.03, v = (t + 1) / tiers - 0.04; if (th > 0.15) { X(0, 1, u, v, 0); X(1, 0, u, v, 0.06); } kitFine(K, () => { if (th <= 0.15) { X(0, 1, u, v, 0); X(1, 0, u, v, 0.06); } X(0, 3, u, v, 0); X(1, 2, u, v, 0); X(3, 0, u, v, 0.06); X(2, 1, u, v, 0.06); }); if (t) X(0, 1, t / tiers, t / tiers, -0.04); }
}
// A dormer on a front slope: its face at n, its foot at y, under a gable, a hood of one slope or a pair of slopes, back to n1.
export function ldkDormer(K: LdkKit, p: number, w: number, n: number, n1: number, y: number, h: number, o: { c?: number; shed?: boolean; k?: string; rise?: number; roof?: number; back?: boolean } = {}) {
  const c = o.c ?? K.wall, a = p - w / 2, z = p + w / 2; ldkBox(K, a, z, n, n1, y, y + h, c, o.back ? "fblr" : "flr"); ldkPane(K, K.F, -n, { a: a + 0.22, z: z - 0.22, u: y + Math.min(0.42, h * 0.3), v: y + h - 0.2, k: o.k ?? "w" });
  const r = o.rise ?? w * 0.42; if (o.shed) ldkRoof(K, "P", [[n, y + h], [n1, y + h + (n1 - n) * 0.16]], a, z, { fo: 0.16, bo: 0.16, e0: 0.3, e1: 0, th: 0.13, c: o.roof, end: c, lines: "none" }); else ldkRoof(K, "N", houseGable(a, z, y + h, r), n, n1, { fo: 0.26, bo: 0, e0: 0.18, e1: 0.18, th: 0.13, c: o.roof, end: c, k: "plain", back: o.back ?? false, lines: "none" });
}
// A bay of three faces before the wall at n, `out` deep, from y0 to y1, under a little hipped roof. `rows` storeys of windows.
export function ldkBay(K: LdkKit, p: number, w: number, n: number, out: number, y0: number, y1: number, c: number, rows = 1, roof = 0.55) {
  const f = houseOut(K, y0, n - out), k = Math.min(n - f, w * 0.27), a = p - w / 2, z = p + w / 2, h = (y1 - y0) / rows; if (n - f < 0.25) return; const N = houseInset(K, "f", f, a + k, z - k, y0, y1) + f; sbQ(K.F, a + k, z - k, -N, y0, y1, c);
  const sides = [[a, n, a + k, N, -1], [z - k, N, z, n, 1]] as const; for (const [p0, n0, p1, n1, q] of sides) ldkQuad(K, [p0, n0, y0], [p1, n1, y0], [p1, n1, y1], [p0, n0, y1], [q, -1, 0], shade(c, 0.95));
  for (let i = 0; i < rows; i++) { const u = y0 + h * i + (rows > 1 || h > 2.4 ? 0.75 : 0.35), v = y0 + h * (i + 1) - 0.4; ldkPane(K, K.F, -N, { a: a + k + 0.16, z: z - k - 0.16, u, v, k: "p" }); for (const [p0, n0, p1, n1, q] of sides) { const L = Math.hypot(p1 - p0, n1 - n0), G: SbFace = { ...K.F, a: K.F.a + K.F.da * p0, n: K.F.n + n0, da: K.F.da * (p1 - p0) / L, dn: (n1 - n0) / L, oa: K.F.da * q * Math.abs(n1 - n0) / L, on: -(p1 - p0) / L, L }; if (L > 0.75) ldkPane(K, G, 0, { a: L / 2 - 0.23, z: L / 2 + 0.23, u, v, k: "w" }, K.trim, true); } }
  if (y0 > SB_G + 0.5) { ldkTri(K, [a, n, y0], [a + k, N, y0], [z, n, y0], [0, 0, -1], shade(c, 0.6)); ldkTri(K, [z - k, N, y0], [a + k, N, y0], [z, n, y0], [0, 0, -1], shade(c, 0.6)); }
  const e = 0.14, O: LdkPt[] = [[a - e, n, y1], [a + k - e * 0.5, houseOut(K, y1, N - e), y1], [z - k + e * 0.5, houseOut(K, y1, N - e), y1], [z + e, n, y1]], T: LdkPt[] = [[a + k, n, y1 + roof], [z - k, n, y1 + roof]]; ldkTri(K, O[0], O[1], T[0], [-1, -1, 1], K.roof); ldkQuad(K, O[1], O[2], T[1], T[0], [0, -1, 1], shade(K.roof, 1.06)); ldkTri(K, O[2], O[3], T[1], [1, -1, 1], K.roof); kitFine(K, () => ldkQuad(K, O[0], O[1], O[2], O[3], [0, 0, -1], shade(K.trim, 0.8)));
}
// Iron cresting: a row of spikes over p0..p1 at n (or along n at p).
function ldkCrest(K: LdkKit, P: LdkPt, Q: LdkPt, h = 0.5) { kitFine(K, () => { const L = Math.hypot(Q[0] - P[0], Q[1] - P[1]), m = sbRound(L / 0.6, 2, 12), along = Math.abs(Q[0] - P[0]) > Math.abs(Q[1] - P[1]); for (let i = 0; i < m; i++) { const at = (u: number, y: number): LdkPt => [P[0] + (Q[0] - P[0]) * u, P[1] + (Q[1] - P[1]) * u, P[2] + y]; for (const k of [-1, 1]) ldkTri(K, at((i + 0.15) / m, 0), at((i + 0.85) / m, 0), at((i + 0.5) / m, i % 2 ? h * 0.7 : h), along ? [0, k, 0] : [k, 0, 0], 0x33302c); } }); }
// A boxed conveyor gallery that climbs from (p0, y0) to (p1, y1), `h` tall, between n0 and n1, with a strip of small windows.
export function ldkConveyor(K: LdkKit, p0: number, y0: number, p1: number, y1: number, n0: number, n1: number, h: number, c: number, roof: number) {
  for (const [q, k] of [[n0, -1], [n1, 1]]) ldkQuad(K, [p0, q, y0], [p1, q, y1], [p1, q, y1 + h], [p0, q, y0 + h], [0, k, 0], k < 0 ? c : shade(c, 0.92)); const s = Math.sign(p1 - p0); ldkQuad(K, [p0, n0, y0], [p1, n0, y1], [p1, n1, y1], [p0, n1, y0], [s, 0, -1], shade(c, 0.55)); ldkQuad(K, [p0, n0 - 0.12, y0 + h], [p1, n0 - 0.12, y1 + h], [p1, n1 + 0.12, y1 + h], [p0, n1 + 0.12, y0 + h], [-s, 0, 1], roof); ldkQuad(K, [p0, n0 - 0.12, y0 + h - 0.14], [p1, n0 - 0.12, y1 + h - 0.14], [p1, n0 - 0.12, y1 + h], [p0, n0 - 0.12, y0 + h], [0, -1, 0], shade(roof, 0.8)); for (const [p, y, k] of [[p0, y0, -s], [p1, y1, s]]) ldkQuad(K, [p, n0, y], [p, n1, y], [p, n1, y + h], [p, n0, y + h], [k, 0, 0], shade(c, 0.85)); houseTop(K, Math.max(y0, y1) + h);
  const m = sbRound(Math.abs(p1 - p0) / 1.3, 1, 9), at = (u: number) => y0 + (y1 - y0) * u; for (let i = 0; i < m; i++) { const u = (i + 0.5) / m, p = p0 + (p1 - p0) * u, w = Math.min(0.36, Math.abs(p1 - p0) / m * 0.32); sbPic(K.F, p - w, p + w, -n0 + 0.02, at(u) + h * 0.34, at(u) + h * 0.72, KIT_LIGHT, 0xffffff, K.cell++); }
}
// Galleries over one another before the wall at nw, out to `no`: a deck and posts on the ground floor, and a gallery to each storey above, the last one's posts up to `top`.
function ldkTiers(K: LdkKit, p0: number, p1: number, nw: number, no: number, f: number, top: number, o: { posts?: number; x?: boolean; turned?: boolean; rail?: boolean; c?: number; th?: number } = {}) {
  const th = o.th ?? 0.18, c = o.c ?? K.post, foot = K.open && K.sill > SB_G + 0.05 ? K.sill : SB_G, at = Math.max(no + 0.08, K.open ? 0.03 : -K.room); ldkDeck(K, p0 + 0.02, p1 - 0.02, no, nw); if (o.rail !== false) ldkRails(K, p0 + 0.2, p1 - 0.2, at + 0.06, foot + 0.02, c, o.x);
  for (let i = 1; i < f; i++) ldkGallery(K, p0, p1, nw, no, houseY(K, i), i === f - 1 ? top : houseY(K, i + 1) - 0.2, { ...o, th, c, under: i === 1 ? foot : undefined });
  if (f < 2) { const m = o.posts ?? sbRound((p1 - p0) / 2.6, 1, 9); for (const p of ldkPostsAt(K, Array.from({ length: m + 1 }, (_, i) => p0 + th / 2 + 0.05 + (p1 - p0 - th - 0.1) * i / m), th, foot)) { ldkPost(K, p, at, foot, top, th, c, o.turned); ldkKnees(K, p, at + th * 0.4, top, 0.6, c, p0, p1); } }
}
// A moulding round a many-sided tower.
const ldkRing = (K: LdkKit, p: number, n: number, r: number, y: number, c = K.trim, h = 0.22) => kitFine(K, () => ldkDrum(K, p, n, r + 0.07, y - h / 2, y + h / 2, c, { half: true }));

// ---- what the town is made of ---------------------------------------------------------------------------
// The crossed ends of the logs at a corner of a wall whose face is at n, which stand out of the front past the corner at p: `k` is -1 at the end where p is least and 1 at the other. One post of end grain is seen from afar.
function ldkLogEnds(K: LdkKit, p: number, n: number, y0: number, y1: number, k: 1 | -1, out = 0.3) {
  const [a, z] = k < 0 ? [p, p + 0.3] : [p - 0.3, p], f = Math.max(n - out, -K.room), H = 0.44, m = sbRound((y1 - y0) / H, 2, 14), h = (y1 - y0) / m, c = lerpColor(K.log, 0xe0b880, 0.35); if (n - f < 0.05 || (y0 < K.ky && z > Math.min(K.q0, K.pd - K.lane - 0.14) && a < Math.max(K.q1, K.pd + K.lane + 0.14))) return;
  sbQ(K.F, Math.max(0.02, a) + 0.02, Math.min(K.w - 0.02, z) - 0.02, -n + 0.022, y0, y1, shade(c, 0.72)); kitFine(K, () => { for (let i = 0; i < m; i++) { const u = y0 + h * i + 0.05; ldkBox(K, a, z, f, n, u, u + h * 0.72, i % 2 ? c : shade(c, 0.88), K.big || K.many ? "f" : i % 2 ? "ft" : k < 0 ? "fr" : "fl"); } });
}
// Both corners of a log wall.
export const ldkLogs = (K: LdkKit, p0: number, p1: number, n: number, y0: number, y1: number, out = 0.3) => { ldkLogEnds(K, p0 + 0.05, n, y0, y1, -1, out); ldkLogEnds(K, p1 - 0.05, n, y0, y1, 1, out); };
// Big sawn brackets that carry an eave at y, `out` deep and `h` tall, from the wall at n. They go from afar unless `far`.
export function ldkBrackets(K: LdkKit, p0: number, p1: number, n: number, y: number, out: number, h: number, c: number, count = sbRound((p1 - p0) / 2.2, 2, 12), far = false) {
  const draw = () => { for (let i = 0; i < count; i++) { const p = p0 + 0.2 + (p1 - p0 - 0.4) * i / Math.max(1, count - 1), f = houseOut(K, y - h, n - out), t = 0.075; if (y - h < K.ky && p > K.q0 - 0.1 && p < K.q1 + 0.1) continue;
    for (const k of [-1, 1]) ldkTri(K, [p + k * t, n, y - h], [p + k * t, n, y], [p + k * t, f, y], [k, 0, 0], c); ldkQuad(K, [p - t, n, y - h], [p + t, n, y - h], [p + t, f, y], [p - t, f, y], [0, -1, -0.8], shade(c, 1.12)); } };
  if (far) draw(); else kitFine(K, draw);
}
// A truss in the front plane n under a gable from (a, y) up `rise` to its ridge at `at` of the span: a king post with struts, a queen post pair, crossed scissors, a sunburst of sticks, or an arch between hammer beams. Its tie stands over the line a..z. It has a back only where it is `free`.
export type LdkTrussKind = "king" | "queen" | "scissor" | "sun" | "arch";
export function ldkTruss(K: LdkKit, a: number, z: number, y: number, rise: number, n: number, kind: LdkTrussKind, c: number, o: { at?: number; th?: number; tie?: boolean; free?: boolean } = {}) {
  const w = z - a, th = o.th ?? 0.2, m = a + w * (o.at ?? 0.5), top = y + rise, on = (t: number) => (t < m ? y + rise * (t - a) / (m - a) : y + rise * (z - t) / (z - m)) - th * 0.6; n = houseOut(K, y, n);
  const stick = (p0: number, y0: number, p1: number, y1: number, e = 0, k = 1) => { ldkStick(K, p0, y0, p1, y1, n - e, th * k, c); if (o.free) kitFine(K, () => { const l = Math.hypot(p1 - p0, y1 - y0) || 1, dx = -(y1 - y0) / l * th * k / 2, dy = (p1 - p0) / l * th * k / 2; ldkQuad(K, [p0 + dx, n - e + 0.012, y0 + dy], [p1 + dx, n - e + 0.012, y1 + dy], [p1 - dx, n - e + 0.012, y1 - dy], [p0 - dx, n - e + 0.012, y0 - dy], [0, 1, 0], shade(c, 0.8)); }); };
  if (o.tie !== false) stick(a + th * 0.3, y + th * 0.4, z - th * 0.3, y + th * 0.4, 0.03);
  if (kind === "king") { stick(m, y + th, m, top - th, 0.06); for (const k of [-1, 1]) { const t = m + k * (k < 0 ? m - a : z - m) * 0.5; stick(m, y + th * 1.2, t, on(t), 0.045, 0.8); } }
  else if (kind === "queen") { const u = y + rise * 0.55; for (const k of [-1, 1]) { const q = m + k * (k < 0 ? m - a : z - m) * 0.42; stick(q, y + th, q, on(q), 0.06); stick(q + k * w * 0.02, y + th, m + k * (k < 0 ? m - a : z - m) * 0.72, on(m + k * (k < 0 ? m - a : z - m) * 0.72), 0.045, 0.7); } stick(m - (m - a) * 0.42, u, m + (z - m) * 0.42, u, 0.075, 0.9); }
  else if (kind === "scissor") { stick(a + (m - a) * 0.12, y + th * 0.5, m + (z - m) * 0.5, on(m + (z - m) * 0.5), 0.045); stick(z - (z - m) * 0.12, y + th * 0.5, m - (m - a) * 0.5, on(m - (m - a) * 0.5), 0.075); }
  else if (kind === "sun") for (const f of [0.12, 0.31, 0.5, 0.69, 0.88]) { const t = a + w * f; stick(m, y + th, t, on(t), 0.045 + 0.012 * Math.round(f * 5), 0.55); }
  else { const P = Array.from({ length: 7 }, (_, i) => { const f = Math.PI * i / 6; return [m - Math.cos(f) * w * 0.36, y - 0.1 + Math.sin(f) * rise * 0.62] as const; }); for (let i = 0; i < 6; i++) stick(P[i][0], P[i][1], P[i + 1][0], P[i + 1][1], 0.045 + (i % 2) * 0.014); stick(m, y + rise * 0.56, m, top - th, 0.075, 0.8); }
}
// Glass on a face (the front's when left out) from y0 up to `gap` under the line, over p0..p1, lit in rooms after dark: panes `every` m wide between bars, and a bar across at each height in `cross`.
export function ldkGlaze(K: LdkKit, line: LdkLine, p0: number, p1: number, n: number, y0: number, o: { gap?: number; every?: number; cross?: number[]; c?: number; F?: SbFace } = {}) {
  const F = o.F ?? K.F, gap = o.gap ?? 0.25, c = o.c ?? K.dark, top = ldkCut(line, p0, p1).map(([x, y]) => [x, y - gap] as [number, number]), O = sbPt(F, 0, 0), H = sbPt(F, 0, 1), h: [number, number, number] = [H[0] - O[0], 0, H[1] - O[1]], e = -n + 0.03, s = K.s, L = p1 - p0; if (L < 0.4) return;
  const tri = (a: readonly [number, number], b: readonly [number, number], d: readonly [number, number]) => { const P = [a, b, d].map((q) => [sbPt(F, q[0], e), q[1]] as const); s.tri(P[0][0][0], P[0][1], P[0][0][1], P[1][0][0], P[1][1], P[1][0][1], P[2][0][0], P[2][1], P[2][0][1], 0xffffff, h, true); };
  const rooms = sbRound(L / 3.6, 1, 6), lit = (k: number) => s.aux.set(K.cell + k + 0.445, 0.63, FACADE.VICT_SASH);
  for (let r = 0; r < rooms; r++) { lit(r); const Q = ldkCut(top, p0 + L * r / rooms, p0 + L * (r + 1) / rooms); for (let i = 1; i < Q.length; i++) { const [a, u] = Q[i - 1], [z, v] = Q[i]; if (u > y0 + 0.02) tri([a, y0], [a, u], [z, Math.max(y0, v)]); if (v > y0 + 0.02) tri([a, y0], [z, y0], [z, v]); } }
  s.aux.set(0, 0, -1); K.cell += rooms;
  kitFine(K, () => { const m = sbRound(L / (o.every ?? 1.4), 1, 14); for (let i = 0; i <= m; i++) { const x = p0 + L * i / m, a = Math.max(p0, x - 0.055), z = Math.min(p1, x + 0.055), v = Math.min(ldkCut(top, a, z)[0][1], ldkCut(top, a, z).at(-1)![1]); if (v - y0 > 0.3) sbQ(F, a, z, e + 0.035, y0, v, c); } for (const y of o.cross ?? []) { const inside = Array.from({ length: 25 }, (_, i) => p0 + L * i / 24).filter((x) => ldkCut(top, x, p1)[0][1] > y + 0.12); if (inside.length > 2) sbQ(F, inside[0], inside.at(-1)!, e + 0.02, y, y + 0.1, c); } });
}
// A railway signal lamp: a black hood over a red, green or amber eye, on the front at n.
const LDK_SIGNALS = [0xd83a2a, 0x35b06a, 0xf0a030];
export function ldkSignal(K: LdkKit, p: number, n: number, y: number, k: number, r = 0.14) { ldkBox(K, p - r - 0.05, p + r + 0.05, n - 0.2, n, y - r - 0.1, y + r + 0.12, 0x26282a, "flrt"); const o = -houseOut(K, y - r - 0.1, n - 0.2) + 0.015; sbQ(K.F, p - r, p + r, o, y - r, y + r, LDK_SIGNALS[k % 3], KIT_SHINE); }
// Crossed braces in a frame at n over a..z and y0..y1.
export function ldkCross(K: LdkKit, a: number, z: number, n: number, y0: number, y1: number, th: number, c: number) { if (z - a < 0.4) return; ldkStick(K, a, y0, z, y1, n, th, c); ldkStick(K, a, y1, z, y0, n - 0.02, th, c); }
// A wheel of a railway carriage, facing the front.
export function ldkWheel(K: LdkKit, p: number, n: number, y: number, r: number, c = 0x2c2a28) { const P = Array.from({ length: 8 }, (_, i): LdkPt => [p + Math.cos(i * Math.PI / 4 + 0.39) * r, n, y + Math.sin(i * Math.PI / 4 + 0.39) * r]); for (let i = 1; i < 7; i++) ldkTri(K, P[0], P[i], P[i + 1], [0, -1, 0], c); kitFine(K, () => sbQ(K.F, p - r * 0.32, p + r * 0.32, -n + 0.014, y - r * 0.32, y + r * 0.32, 0x8a4a34)); }
// A railway carriage along the street from p0 to p1 and n0 to n1, its floor at y: painted below and above a strip of `win` m wide windows, under a round roof with a clerestory (`deck`) or a caboose's cupola (`cupola`, its middle as a share of the length). `wheels` hangs its trucks under it.
export interface LdkCarSpec { blank?: string; c: number; band?: number; roof?: number; h?: number; deck?: boolean; cupola?: number; wheels?: boolean; win?: number; door?: number; steps?: boolean }
export function ldkCar(K: LdkKit, p0: number, p1: number, n0: number, n1: number, y: number, o: LdkCarSpec) {
  const h = o.h ?? 2.5, L = p1 - p0, D = n1 - n0, c = o.c, band = o.band ?? shade(c, 0.8), roof = o.roof ?? 0x4a4640, top = y + h, F = K.F, u = y + h * 0.42, v = y + h * 0.78;
  ldkMass(K, p0, p1, n0, n1, y, top, c, { k: "plain", bare: true, fr: ".", sd: "w", blank: o.blank }); const holes: LdkPane[] = n0 <= K.N + 0.2 && y < 2 ? [{ a: K.q0 - 0.02, z: K.q1 + 0.02, u: 0, v: 9, k: "" }] : [];
  for (const [a, z] of houseLess(p0 + 0.1, p1 - 0.1, holes, y, top)) { sbQ(F, a, z, -n0 + 0.02, y + 0.12, u - 0.18, band); const m = sbRound((z - a) / (o.win ?? 1.15), 1, 14), q = (z - a) / m; for (let i = 0; i < m; i++) { const x = a + q * i; sbPic(F, x + q * 0.14, x + q * 0.86, -n0 + 0.03, u, v, KIT_LIGHT, 0xffffff, K.cell++); } kitFine(K, () => { sbQ(F, a, z, -n0 + 0.02, u - 0.1, v + 0.12, shade(c, 1.18)); }); }
  kitFine(K, () => { for (const [a, z] of houseLess(p0, p1, holes, y, top)) { ldkBox(K, a, z, n0 - 0.05, n0, Math.max(SB_G, y - 0.1), y + 0.1, 0x33302c, "ftu"); sbQ(F, a + 0.05, z - 0.05, -n0 + 0.024, v + 0.2, v + 0.3, lerpColor(band, 0xf0d890, 0.6)); } });
  if (o.deck) { ldkRoof(K, "P", [[n0, top], [n0 + D * 0.24, top + 0.5], [n1 - D * 0.24, top + 0.5], [n1, top]], p0, p1, { fo: 0.25, bo: 0.25, e0: 0.16, e1: 0.16, th: 0.1, c: roof, end: c, lines: "none", edge: shade(roof, 0.8) }); const a = p0 + 0.35, z = p1 - 0.35, f = n0 + D * 0.27, g = n1 - D * 0.27, t = top + 0.6; ldkBox(K, a, z, f, g, t, t + 0.5, band, "fblr"); const m = sbRound(L / 1.6, 2, 12), q = (z - a) / m; for (let i = 0; i < m; i++) sbPic(F, a + q * (i + 0.15), a + q * (i + 0.85), -f + 0.014, t + 0.12, t + 0.42, KIT_LIGHT, 0xffffff, K.cell++); ldkRoof(K, "P", [[f, t + 0.5], [(f + g) / 2, t + 0.68], [g, t + 0.5]], a, z, { fo: 0.2, bo: 0.2, e0: 0.15, e1: 0.15, th: 0.08, c: shade(roof, 1.12), end: null, lines: "none", edge: shade(roof, 0.8) }); }
  else ldkRoof(K, "P", [[n0, top], [n0 + D * 0.25, top + 0.36], [n1 - D * 0.25, top + 0.36], [n1, top]], p0, p1, { fo: 0.3, bo: 0.3, e0: 0.18, e1: 0.18, th: 0.1, c: roof, end: c, lines: "none", edge: shade(roof, 0.8) });
  if (o.cupola !== undefined) { const m = p0 + L * o.cupola, a = Math.max(p0 + 0.2, m - 1.15), z = Math.min(p1 - 0.2, m + 1.15), f = n0 + 0.12, t = top + 1.42; ldkBox(K, a, z, f, n1 - 0.12, top + 0.05, t, c, "fblr"); for (const [x0, x1] of [[a + 0.16, (a + z) / 2 - 0.08], [(a + z) / 2 + 0.08, z - 0.16]]) sbPic(F, x0, x1, -f + 0.02, t - 0.72, t - 0.18, KIT_LIGHT, 0xffffff, K.cell++); ldkRoof(K, "P", [[f, t], [(f + n1 - 0.12) / 2, t + 0.22], [n1 - 0.12, t]], a, z, { fo: 0.22, bo: 0.22, e0: 0.2, e1: 0.2, th: 0.1, c: roof, end: null, lines: "none", edge: shade(roof, 0.8) }); }
  if (o.wheels && y > SB_G + 0.5) { const r = Math.min(0.42, (y - SB_G) * 0.46), f = n0 + 0.14; ldkBox(K, p0 + 0.3, p1 - 0.3, n0 + 0.3, n1 - 0.3, y - 0.26, y, 0x2c2a28, "fblr"); for (const m of [p0 + L * 0.2, p1 - L * 0.2]) { for (const k of [-1, 1]) ldkWheel(K, m + k * r * 1.25, f, SB_G + 0.14 + r, r); kitFine(K, () => ldkBox(K, m - r * 1.9, m + r * 1.9, f - 0.05, f + 0.1, SB_G + 0.06 + r, SB_G + 0.24 + r, 0x4a4440, "ftu")); } }
}
// A field-stone chimney whose shoulders draw in: `w` m wide at its foot and 0.62 of that over y1, up to y2. Over n0..n1.
export function ldkChimney(K: LdkKit, p: number, w: number, n0: number, n1: number, y0: number, y1: number, y2: number, c = K.stone) {
  if (y0 < K.ky && n0 < K.N + 0.2) { const g = w / 2 + 0.12; if (p > K.q0 - g && p < K.q1 + g) p = K.q0 - g; } p = Math.max(w / 2 + 0.06, Math.min(K.w - w / 2 - 0.06, p)); const v = w * 0.31, m = Math.min(w * 0.4, y1 - y0 - 0.1), k = (n1 - n0) * 0.14;
  ldkBox(K, p - w / 2, p + w / 2, n0, n1, y0, y1 - m, c, "fblr"); ldkTaper(K, [p - w / 2, p + w / 2, n0, n1], y1 - m, [p - v, p + v, n0 + k, n1 - k], y1, shade(c, 1.05)); ldkBox(K, p - v, p + v, n0 + k, n1 - k, y1, y2, c, "fblr"); ldkBox(K, p - v - 0.12, p + v + 0.12, n0 + k - 0.12, n1 - k + 0.12, y2, y2 + 0.2, shade(c, 0.82), "flrtb");
  kitFine(K, () => { ldkRubble(K, K.F, p - w / 2 + 0.06, p + w / 2 - 0.06, y0 + 0.05, y1 - m - 0.05, -n0 + 0.014, c, [], K.big ? 5 : 8); ldkRubble(K, K.F, p - v + 0.04, p + v - 0.04, y1 + 0.05, y2 - 0.05, -n0 - k + 0.014, c, [], K.big ? 3 : 5); });
}
