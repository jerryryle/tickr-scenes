// What the buildings of Gray Haven share (houses.ts, shops.ts, towers.ts): a fishing town of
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
import type { GykKit, GykLid, GykLine, GykPt, GykSkin } from "../../../src/kit/grey.ts";
import { lerpColor, shade } from "../../../src/colour.ts";
import { GYK_WHITE, gykBar, gykBox, gykClad, gykDrum, gykFine, gykHeight, gykHi, gykLo, gykMass, gykPane, gykQuad, gykRoof, gykShopWin, gykSolid, gykTop, gykTri } from "../../../src/kit/grey.ts";
import { houseEnd, houseHole, houseOut, houseY } from "../../../src/kit/house.ts";
import { KIT_SHINE } from "../../../src/kit/kit.ts";
import { SB_G, SB_LOW, sbFlat, sbPt, sbRound } from "../../../src/streetblocks.ts";

export const GYK_AMBER = 0xf0a850, GYK_LAMP = -2;   // (a plain piece of a sash, lit in warm light alone; and facade.ts's tags: a face that shines in its own colour after dark, and a warm lamp)
export const GYK_ROPE = 0xb09a70;
const GYK_NETS = [0x3f8a96, 0xa0483a, 0x4f7a68, 0x8a7a52];
export const GYK_FLOATS = [0xe8702c, 0xf0e8d8, 0x3f8a96, 0xe8b04a];

// ---- faces -----------------------------------------------------------------------------------------
// A level rectangle seen from below, which shines like a lamp after dark.
export const gykGlow = (K: GykKit, p0: number, p1: number, n0: number, n1: number, y: number) => { if (p1 - p0 > 0.2 && n1 - n0 > 0.1) gykQuad(K, [p0, n0, y], [p1, n0, y], [p1, n1, y], [p0, n1, y], [0, 0, -1], GYK_AMBER, KIT_SHINE); };

// ---- walls -----------------------------------------------------------------------------------------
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
// A four-sided roof from the rectangle A = [p0, p1, n0, n1] at y0 up to B at y1.
export type GykQuadR = readonly [p0: number, p1: number, n0: number, n1: number];
export function gykHip(K: GykKit, A: GykQuadR, y0: number, B: GykQuadR, y1: number, c: number, o: { top?: number; k?: GykSkin; edge?: number; parts?: string } = {}) {
  if (y1 > y0 && A[3] > K.d - 0.02) y0 = K.planes.reduce((v, q) => (q.k === "b" && q.at > K.d - 0.06 && q.a < A[1] - 0.3 && q.z > A[0] + 0.3 && q.v > v && q.v < y0 + 0.2 ? q.v + 0.005 : v), y0);
  const n0 = houseOut(K, y0, A[2]), lo = gykLo(K, A[0], y0), up = gykHi(K, A[1], y0), a: GykQuadR = [lo < 0.02 && lo > 0 ? 0 : lo, up > K.w - 0.02 && up < K.w ? K.w : up, n0, Math.min(A[3], K.d + 0.02)], k = o.k ?? "shingle", q = (i: GykPt, j: GykPt, l: GykPt, m: GykPt, h: GykPt) => gykClad(K, i, j, l, m, h, c, k), parts = o.parts ?? "fblr"; gykTop(y1);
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
  gykPane(K, K.F, -n, houseHole(p, Math.min(w - 0.5, kind === "shed" || o.win === "g" ? w - 0.5 : 1.05), y + 0.22, y + h - 0.18, o.win ?? "w"));
  const lid: GykLid = { c: o.roof ?? K.roof, end: c, base: y + h, span: [p0, p1], o0: kind === "prow" ? 0.55 : 0.2, th: 0.13, ends: o.rear ? "01" : "0", k: K.skin };
  if (kind === "shed") gykRoof(K, "P", [[n - 0.22, y + h + 0.06], [back, y + h + 0.25]], p0, p1, { ...lid, o0: 0.12, o1: 0.12, ends: "" });
  else if (kind === "prow") { const e = n - 0.6, t = y + h + rise; for (const k of [-1, 1]) { gykTri(K, [p + k * (w / 2 + 0.15), n, y + h], [p + k * (w / 2 + 0.15), back, y + h], [p, back, t], [k, 0, 1], lid.c!); gykTri(K, [p + k * (w / 2 + 0.15), n, y + h], [p, back, t], [p, e, t + 0.12], [k, -0.1, 1], lid.c!); gykTri(K, [p + k * (w / 2 + 0.15), n, y + h - 0.02], [p, e, t + 0.1], [p, n, y + h - 0.02], [0, -1, -0.3], c); } }
  else gykRoof(K, "N", kind === "round" ? gykKeel(p0, p1, y + h, rise, 0.1).filter((_, i) => i % 2 === 0) : gykGable(p0, p1, y + h, rise, 0.14), n, back, lid);
}

// ---- round pieces ------------------------------------------------------------------------------------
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
const gykInLane = (K: GykKit, p0: number, p1: number) => p1 > K.pd - K.lane - 0.14 && p0 < K.pd + K.lane + 0.14;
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
  const c = o.c ?? K.dark, e = houseOut(K, y, n - (o.out ?? 1)), x = e + 0.16, d = o.drop ?? 1; gykBox(K, p - 0.1, p + 0.1, e, n, y, y + 0.22, c, "flrtu"); gykFine(K, () => {
    gykBar(K, [p, n - 0.02, y - 0.6], [p, n - (n - e) * 0.62, y], 0.11, c); gykBox(K, p - 0.09, p + 0.09, x - 0.09, x + 0.09, y - 0.26, y, 0x3a4246, "fblr"); if (o.load === "none" || y - d - 0.7 < SB_LOW) return; gykBox(K, p - 0.02, p + 0.02, x - 0.02, x + 0.02, y - d, y - 0.26, GYK_ROPE, "fblr");
    if (o.load === "float") { const [a, z] = sbPt(K.F, p, -x); K.s.ico(a, y - d - 0.24, z, 0.26, K.hue); } else if (o.load === "net") gykDrum(K, p, x, 0.1, y - d - 0.65, y - d, GYK_NETS[K.Mi(77, 4)], { sides: 5, r1: 0.05 }); else gykBox(K, p - 0.28, p + 0.28, x - 0.22, x + 0.22, y - d - 0.5, y - d, 0xb09868, "fblrtu");
  });
}
// A net hung in swags along the face at n from p0 to p1, its head at y, with floats along its foot.
export function gykNet(K: GykKit, p0: number, p1: number, n: number, y: number, h: number, c = GYK_NETS[K.Mi(78, 4)], floats = true, clear = false) {
  if (clear && gykInLane(K, p0, p1)) return; const m = sbRound((p1 - p0) / 1.1, 2, 6), at = (i: number) => p0 + (p1 - p0) * i / m, lo = (i: number) => y - h * (i % 2 ? 1 : 0.55);
  gykFine(K, () => { for (let i = 0; i < m; i++) { for (const k of [-1, 1]) gykQuad(K, [at(i), n + 0.006 * k, y], [at(i + 1), n + 0.006 * k, y], [at(i + 1), n + 0.006 * k, lo(i + 1)], [at(i), n + 0.006 * k, lo(i)], [0, k, 0], shade(c, i % 2 ? 0.9 : 1.04)); } if (floats) for (let i = 0; i <= m; i += K.big ? 2 : 1) gykBox(K, at(i) - 0.09, at(i) + 0.09, n - 0.13, n - 0.02, lo(i) - 0.09, lo(i) + 0.09, GYK_FLOATS[(i + K.Mi(79, 4)) % 4], "flru"); });
}
// The shop windows of the ground floor, on the front either side of the entrance and on an end on a street. They leave `gap` at the front's ends.
export function gykShopFront(K: GykKit, o: { y1?: number; trim?: number; gap?: number; p0?: number; p1?: number; side?: boolean } = {}) {
  const y1 = o.y1 ?? SB_G + 2.75, g = o.gap ?? 0.3, a = (o.p0 ?? K.a) + g, z = (o.p1 ?? K.z) - g; for (const [t0, t1] of [[a, Math.min(z, K.q0 - 0.18)], [Math.max(a, K.q1 + 0.18), z]]) gykShopWin(K, K.F, t0, t1, -K.N, y1, o.trim);
  if (o.side !== false) for (const e of [0, 1] as const) if (K.ends[e] === "street") gykShopWin(K, houseEnd(K, e), K.N + 0.5, Math.min(K.d - 1, K.N + 5.5), e ? K.z - K.w : -K.a, y1, o.trim);
}

// ---- bodies ------------------------------------------------------------------------------------------
interface GykBodySpec {
  f?: number; n0?: number; n1?: number; low?: string; up?: string | readonly string[]; c?: number; c2?: number; k?: GykSkin; k2?: GykSkin;   // its storeys, its front and back, the windows' letters of its ground and upper floors, and their colours and skins (c2 and k2 the upper floors')
  sd?: string | readonly string[]; posts?: number; beam?: number; trim?: number; tile?: readonly [tile: number, bays: number]; lit?: boolean;
}
// The walls of a part of the building from the ground up. Where the entrance is a porch its ground floor stands back at the door's wall, under a soffit on posts `posts` m apart (0: none). It returns the height of its top.
export function gykBody(K: GykKit, p0: number, p1: number, o: GykBodySpec = {}): number {
  const f = o.f ?? K.f, n0 = o.n0 ?? 0, n1 = o.n1 ?? K.d, g = Math.max(n0, K.N), c = o.c ?? K.wall, top = houseY(K, f), out = g - n0 > 0.3; gykMass(K, p0, p1, g, n1, SB_G, K.h1, c, { fr: o.low ?? ".", sd: o.sd, k: o.k, trim: o.trim });
  if (f > 1) gykMass(K, p0, p1, n0, n1, K.h1, top, o.c2 ?? c, { fr: o.up ?? ".", sd: o.sd, k: o.k2 ?? o.k, rows: f - 1, tile: o.tile, trim: o.trim });
  if (out) { gykSoffit(K, p0, p1, n0, g, K.h1, o.beam, o.lit ?? true); if (o.posts !== 0) for (const p of gykPosts(K, Math.max(p0, 0.05), Math.min(p1, K.w - 0.05), o.posts ?? 3)) gykPost(K, p, Math.max(n0 + 0.02, -K.room), K.sill, K.h1 - 0.24, 0.17, K.pale); }
  return top;
}
// A place to part the front at, about `t` of the way along the body and clear of the entrance, at least `lo` m from either end; or null where there is none.
export function gykSplit(K: GykKit, t: number, lo = 2.4): number | null {
  const m = 0.16; let p = Math.max(K.a + lo, Math.min(K.z - lo, K.a + K.W * t)); if (p > K.q0 - m && p < K.q1 + m) p = p < K.pd && K.q0 - m - K.a >= lo ? K.q0 - m : K.z - K.q1 - m >= lo ? K.q1 + m : K.q0 - m;
  return p - K.a >= lo - 0.01 && K.z - p >= lo - 0.01 ? p : null;
}
