// The drawing kit of Ferryport's buildings on street fronts (houses.ts, shops.ts, towers.ts): bows, balconies, portholes, funnels, masts and sails.
//
// A building is drawn in its lot's own frame. `p` runs along the front from 0 to K.w, and it is mirrored so that the front door is always in the farther half (K.pd >= K.w / 2): what
// a design puts near p = 0 is clear of the door. `n` is metres in from the front wall's line, less than 0 before it, and `y` is metres up. The entrance is streetdoors.ts's.
// With `open` a recessed entrance is a verandah or an arcade: the whole ground floor stands back at the door's plane, K.N, and the design draws what stands before it.
//
// A **mass** (fykMass) is a box whose windows are written as letters. A **path** is a line of points on the plan, from the left to the right as seen from the street, and
// a wall (fykCurve), a deck (fykDeck), a rail (fykRail) and a lid (fykLid) are drawn along one, which makes bows, round ends, turrets and domes alike. A **profile** (fykRoof) is a roof's section drawn out along the depth or along the street.
// Everything small goes from afar (Batch.fineFrom): what stays is the walls, the roofs, the decks and the windows' pictures.
import type { FykBox4, FykKit, FykLine, FykP, FykPane, FykPath, FykRailKind, FykRoofSpec } from "../../../src/kit/ferry.ts";
import type { SbFace } from "../../../src/streetblocks.ts";
import { lerpColor, shade } from "../../../src/colour.ts";
import { FYK_TAR, fykArc, fykBar, fykBox, fykFit, fykKeep, fykPane, fykPipe, fykPort, fykRail, fykRoof } from "../../../src/kit/ferry.ts";
import { houseGable, houseLess, houseQuad, houseShopCell, houseTop, houseTri } from "../../../src/kit/house.ts";
import { KIT_SHINE, kitFine } from "../../../src/kit/kit.ts";
import { towerCurve } from "../../../src/kit/tower.ts";
import { SB_G, sbOldShop, sbPic, sbQ, sbRound, sbSeam, sbShopGlass } from "../../../src/streetblocks.ts";

export const FYK_WARM = 0xf2b866;
const FYK_LAMP = -2;

// ---- faces -------------------------------------------------------------------------------------------
// A lamplit ceiling: a level rectangle seen from below, which shines after dark.
export const fykCeil = (K: FykKit, p0: number, p1: number, n0: number, n1: number, y: number, c = FYK_WARM) => { if (p1 - p0 > 0.2 && n1 - n0 > 0.1) houseQuad(K, [p0, n0, y], [p1, n0, y], [p1, n1, y], [p0, n1, y], [0, 0, -1], c, KIT_SHINE); };
const fykWay = (K: FykKit, e = 0.14): FykPane => ({ a: K.pd - K.lane - e, z: K.pd + K.lane + e, u: 0, v: K.E ? K.E.top + 0.2 : K.ky, k: "" });   // (the way in to the door alone)

// ---- walls and windows -------------------------------------------------------------------------------
// A row of `n` portholes over t0..t1 of a face, those that would cross the holes left out.
export function fykPorts(K: FykKit, G: SbFace, t0: number, t1: number, n: number, y: number, r = 0.3, ring = K.frame, o = 0, H: readonly FykPane[] = []) { for (let i = 0; i < n; i++) { const t = t0 + (t1 - t0) * (i + 0.5) / n; if (!H.some((h) => h.a < t + r * 1.4 && h.z > t - r * 1.4 && h.u < y + r * 1.4 && h.v > y - r * 1.4)) fykPort(K, G, t, y, r, ring, o); } }

// ---- curves ------------------------------------------------------------------------------------------
// A bow's path over the wall at n from p0 to p1, `out` deep at its middle, in m stretches.
export const fykBow = (p0: number, p1: number, n: number, out: number, m = 5): FykPath => Array.from({ length: m + 1 }, (_, i) => { const u = i / m * 2 - 1; return [p0 + (p1 - p0) * i / m, n - out * (1 - u * u)] as const; });
// A box's front corners rounded: from (p0, n1) round to (p1, n1), its front at n0, with corners of radii r0 and r1 in m stretches each (0: square).
export const fykRounded = (p0: number, p1: number, n0: number, n1: number, r0: number, r1: number, m = 3): FykPath => [[p0, n1], ...(r0 ? fykArc(p0 + r0, n0 + r0, r0, r0, 0, 90, m) : [[p0, n0] as const]), ...(r1 ? fykArc(p1 - r1, n0 + r1, r1, r1, 90, 180, m) : [[p1, n0] as const]), [p1, n1]];
export const FYK_DOME: readonly (readonly [number, number])[] = [[1, 0], [0.88, 0.45], [0.55, 0.85], [0, 1]];
export const fykRings = (h: number, R: readonly (readonly [number, number])[] = FYK_DOME) => R.map(([k, y]) => [k, y * h] as const);
// A deck or a balcony: a slab `th` thick with its floor at y, from the wall's line at `nw` out to a path that begins and ends there, with a rail round it. `kind` and `h` are fykRail's. `lit` lights its underside.
export function fykDeck(K: FykKit, P: FykPath, nw: number, y: number, o: { th?: number; c?: number; floor?: number; kind?: FykRailKind | null; h?: number; rail?: number; lit?: boolean; under?: number; gate?: FykPane } = {}) {
  // (The floor goes on 3 cm behind the wall's line, so no slit shows along the foot of the wall.)
  const in0 = P.every(([, n]) => n < nw + 0.02) ? 0.03 : 0, back = (n: number) => (Math.abs(n - nw) < 0.02 ? nw + in0 : n);
  const th = o.th ?? 0.18, c = o.c ?? K.white, y0 = y - th, Q = fykFit(K, P, y0), m = (Q[0][0] + Q[Q.length - 1][0]) / 2; houseTop(K, y);
  for (let i = 0; i + 1 < Q.length; i++) { const [a, b] = [Q[i], Q[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.03) continue; houseQuad(K, [a[0], a[1], y0], [b[0], b[1], y0], [b[0], b[1], y], [a[0], a[1], y], [(b[1] - a[1]) / L, -(b[0] - a[0]) / L, 0], c);
    if (Math.abs(a[1] - nw) + Math.abs(b[1] - nw) > 0.02) { houseTri(K, [a[0], back(a[1]), y], [b[0], back(b[1]), y], [m, nw + in0, y], [0, 0, 1], o.floor ?? shade(c, 0.86)); houseTri(K, [a[0], a[1], y0], [b[0], b[1], y0], [m, nw, y0], [0, 0, -1], o.lit ? FYK_WARM : o.under ?? shade(c, 0.66), o.lit ? KIT_SHINE : undefined); } }
  if (o.kind !== null) fykRail(K, Q, y, o.kind ?? "iron", o.rail ?? (o.kind === "solid" ? c : K.iron), o.h);
}
// A straight balcony's path: from the wall at nw out to `no` over p0..p1.
export const fykStrait = (p0: number, p1: number, nw: number, no: number): FykPath => [[p0, nw], [p0, no], [p1, no], [p1, nw]];

// ---- roofs -------------------------------------------------------------------------------------------
export const fykGambrel = (a: number, z: number, y: number, rise: number): FykLine => [[a, y], [a + (z - a) * 0.18, y + rise * 0.62], [(a + z) / 2, y + rise], [z - (z - a) * 0.18, y + rise * 0.62], [z, y]];
// One sweep of a sail from y at a to y + rise at z, bellied: sag above 0 curves it up early, below 0 late.
export const fykSweep = (a: number, z: number, y: number, rise: number, sag = 0.5, n = 5): FykLine => Array.from({ length: n + 1 }, (_, i) => { const u = i / n; return [a + (z - a) * u, y + rise * u + sag * 4 * u * (1 - u)] as const; });
export const fykWave = (a: number, z: number, y: number, amp: number, waves: number, n = 4): FykLine => Array.from({ length: n * waves + 1 }, (_, i) => [a + (z - a) * i / (n * waves), y + amp * (1 - Math.cos(i / n * Math.PI * 2)) / 2] as const);
// Under a roof whose foot stands on the lot's side and back walls, at y over R: where it stands in from a side, that wall leans in at its top to meet it.
export function fykLean(K: FykKit, [p0, p1, , n1]: FykBox4, y: number) {
  const lean = (t0: number, o0: number, t1: number, o1: number, ht: number, ho: number, off: number) => { if (off < 0.2) sbSeam(K.F, t0, o0, t1, o1, ht, ho, y, 0.03, y, Math.max(0, off) + 0.0236); };
  lean(0, 0, 0, -K.d, -1, 0, p0); lean(K.w, 0, K.w, -K.d, 1, 0, K.w - p1); lean(0, -K.d, K.w, -K.d, 0, -1, K.d - n1);
}
// A surface over a grid of points, rows of the same length, the first towards the street, `th` thick: a sail, a canopy or a leaning roof. `h` is roughly which way its upper face looks, and `alt` a second colour for every other stretch along a row.
export function fykSheet(K: FykKit, rows: readonly (readonly FykP[])[], th: number, c: number, o: { edge?: number; under?: number; alt?: number; h?: FykP; lit?: boolean } = {}) {
  const h = o.h ?? [0, 0, 1], l = Math.hypot(...h), dn = (q: FykP): FykP => [q[0] - h[0] / l * th, q[1] - h[1] / l * th, q[2] - h[2] / l * th], n = rows[0].length - 1, m = rows.length - 1, edge = o.edge ?? K.white, neg: FykP = [-h[0], -h[1], -h[2]]; for (const r of rows) for (const q of r) houseTop(K, q[2]);
  const cen: FykP = [0, 1, 2].map((k) => (rows[0][0][k] + rows[0][n][k] + rows[m][0][k] + rows[m][n][k]) / 4) as unknown as FykP, band = (a: FykP, b: FykP) => { if (Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 0.03) return; const mid = [0, 1, 2].map((k) => (a[k] + b[k]) / 2 - cen[k]); houseQuad(K, a, b, dn(b), dn(a), mid as unknown as FykP, edge); };
  for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { const [a, b, d, e] = [rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]]; houseQuad(K, a, b, d, e, h, o.alt !== undefined && j % 2 ? o.alt : shade(c, 0.97 + 0.05 * (j % 2))); houseQuad(K, dn(a), dn(b), dn(d), dn(e), neg, o.under ?? shade(edge, 0.7), o.lit ? KIT_SHINE : undefined); }
  for (let j = 0; j < n; j++) { band(rows[0][j], rows[0][j + 1]); band(rows[m][j], rows[m][j + 1]); } for (let i = 0; i < m; i++) { band(rows[i][0], rows[i + 1][0]); band(rows[i][n], rows[i + 1][n]); }
}

// ---- posts, stairs and what stands on roofs -----------------------------------------------------------
// Where posts along the front may stand, clear of the way to the door and inside the lot: one that would stand in the way moves to its edge.
export function fykPostsAt(K: FykKit, ps: readonly number[], th = 0.16, y0 = SB_G): number[] {
  const out: number[] = []; for (const q of ps) { let p = Math.max(th / 2 + 0.06, Math.min(K.w - th / 2 - 0.06, q)); const g = K.lane + 0.14 + th / 2; if (y0 < K.ky && Math.abs(p - K.pd) < g) p = p < K.pd ? K.pd - g : K.pd + g; if (p > th / 2 + 0.05 && p < K.w - th / 2 - 0.05 && !out.some((v) => Math.abs(v - p) < 0.6)) out.push(p); } return out;
}
export const fykSpread = (p0: number, p1: number, n: number) => Array.from({ length: n + 1 }, (_, i) => p0 + (p1 - p0) * i / n);
// Curved brackets in the plane n either side of a post's head at (p, y), r m long, only near by.
export const fykKnees = (K: FykKit, p: number, n: number, y: number, r: number, c: number) => kitFine(K, () => { for (const k of [-1, 1]) if (p + k * r > 0.06 && p + k * r < K.w - 0.06) { houseTri(K, [p, n, y], [p + k * r, n, y], [p + k * r * 0.3, n, y - r * 0.3], [0, -1, 0], c); houseTri(K, [p, n, y], [p + k * r * 0.3, n, y - r * 0.3], [p, n, y - r], [0, -1, 0], c); } });
// A ship's funnel, its foot at y0: raked back by `rake`, an oval `r` by `r * 0.75` with a band of `band` and a black top.
export function fykFunnel(K: FykKit, p: number, n: number, r: number, y0: number, h: number, c: number, band: number, rake = 0.12, seg = 8) {
  const ring = (y: number): FykP[] => Array.from({ length: seg }, (_, i) => { const f = (i + 0.5) / seg * Math.PI * 2; return [p + Math.sin(f) * r, n - Math.cos(f) * r * 0.78 + (y - y0) * rake, y]; }), ys = [y0, y0 + h * 0.42, y0 + h * 0.7, y0 + h * 0.84, y0 + h], cs = [c, band, c, FYK_TAR]; houseTop(K, y0 + h);
  for (let k = 0; k < 4; k++) { const A = ring(ys[k]), B = ring(ys[k + 1]); for (let i = 0; i < seg; i++) { const j = (i + 1) % seg, f = (i + 1) / seg * Math.PI * 2; houseQuad(K, A[i], A[j], B[j], B[i], [Math.sin(f), -Math.cos(f), 0], shade(cs[k], 0.9 + 0.1 * Math.max(0, Math.cos(f)))); } } const T = ring(y0 + h - 0.02); for (let i = 1; i + 1 < seg; i++) houseTri(K, T[0], T[i], T[i + 1], [0, 0, 1], 0x14181c);
}
// A gaff on a mast at (p, n) with its foot at y0: a spar that slants up to one side.
export const fykGaff = (K: FykKit, p: number, n: number, y0: number, [y, l]: readonly [number, number], th: number, c: number) => fykBar(K, [p, n, y0 + y * 0.72], [Math.max(0.08, p + (p + l * 1.4 < K.w - 0.08 ? 1 : -1) * l * 1.4), n, y0 + y * 1.12], th, c);
// A mast without a flag: a pole from y0, `yards` as [height over y0, half length] (a single one is drawn as a gaff, so that the mast never reads as a cross), stays down to `stay` m either side, and a lamp of `lamp` at its head.
export function fykMast(K: FykKit, p: number, n: number, y0: number, h: number, o: { c?: number; r?: number; yards?: readonly (readonly [number, number])[]; stay?: number; lamp?: number } = {}) {
  const c = o.c ?? 0xf0efe8, r = o.r ?? 0.09; fykPipe(K, p, n, y0, y0 + h, r, c, 3); const Y = o.yards ?? [];
  if (Y.length === 1) fykGaff(K, p, n, y0, Y[0], 0.09, c); else for (const [y, l] of Y) fykBar(K, [Math.max(0.08, p - l), n, y0 + y], [Math.min(K.w - 0.08, p + l), n, y0 + y], 0.09, c);
  if (o.stay) kitFine(K, () => { for (const k of [-1, 1]) { const q = Math.max(0.1, Math.min(K.w - 0.1, p + k * o.stay!)); for (const s of [-1, 1]) houseQuad(K, [p, n, y0 + h * 0.94], [q, n, y0 + 0.02], [q + 0.05, n, y0 + 0.02], [p + 0.05, n, y0 + h * 0.94], [0, s, 0], 0x5a6268); } }); if (o.lamp !== undefined) fykLamp(K, p, n, y0 + h, o.lamp);
}
// A ship's lamp, which shines in its own colour after dark: red, green or warm.
export const fykLamp = (K: FykKit, p: number, n: number, y: number, c = FYK_WARM, r = 0.13) => { fykBox(K, p - r, p + r, n - r, n + r, y, y + r * 2.2, c, r > 0.17 ? "flrb" : "flr", c, KIT_SHINE); kitFine(K, () => fykBox(K, p - r * 1.4, p + r * 1.4, n - r * 1.4, n + r * 1.4, y + r * 2.2, y + r * 2.7, FYK_TAR, r > 0.3 ? "ftbu" : "ft")); };
// A flight of an outside stair from (p0, y0) up to (p1, y1), between n0 and n1, with its rail.
export function fykStair(K: FykKit, p0: number, y0: number, p1: number, y1: number, n0: number, n1: number, c: number, o: { rail?: number; solid?: boolean } = {}) {
  const k = Math.sign(p1 - p0), n = sbRound(Math.abs(y1 - y0) / 0.4, 2, 9), dp = (p1 - p0) / n, dy = (y1 - y0) / n, low = o.solid ? y0 : y1 - 0.3; for (const [q, h] of [[n0, -1], [n1, 1]]) houseQuad(K, [p0, q, y0], [p1, q, low], [p1, q, y1 + 0.02], [p0, q, y0 + 0.24], [0, h, 0], shade(c, h < 0 ? 1 : 0.9)); if (o.solid) houseQuad(K, [p1, n0, y0], [p1, n1, y0], [p1, n1, y1], [p1, n0, y1], [k, 0, 0], shade(c, 0.9)); else houseQuad(K, [p0, n0, y0], [p1, n0, low], [p1, n1, low], [p0, n1, y0], [k, 0, -1], shade(c, 0.6));
  houseQuad(K, [p0, n0 + 0.02, y0 + 0.14], [p1, n0 + 0.02, y1 - 0.08], [p1, n1 - 0.02, y1 - 0.08], [p0, n1 - 0.02, y0 + 0.14], [-k, 0, 1], shade(c, 0.8)); kitFine(K, () => { for (let i = 0; i < n; i++) { const q = p0 + dp * i, y = y0 + dy * (i + 1); houseQuad(K, [q, n0 + 0.03, y], [q + dp * 0.9, n0 + 0.03, y], [q + dp * 0.9, n1 - 0.03, y], [q, n1 - 0.03, y], [0, 0, 1], shade(c, 1.1)); } });
  if (o.rail !== undefined) { const r = o.rail; for (const h of [-1, 1]) houseQuad(K, [p0, n0 + 0.05, y0 + 1.08], [p1, n0 + 0.05, y1 + 0.9], [p1, n0 + 0.05, y1 + 0.99], [p0, n0 + 0.05, y0 + 1.17], [0, h, 0], r); kitFine(K, () => { for (let i = 0; i <= n; i += 2) { const p = p0 + dp * i, y = y0 + dy * i; fykBox(K, p - 0.03, p + 0.03, n0 + 0.02, n0 + 0.08, y + 0.1, y + 1.05, r, "fl"); } }); }
}
// A chimney with its cap and pots. It stands clear of the entrance.
export function fykStack(K: FykKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c = K.wall, o: { pots?: number; cap?: number } = {}) {
  p0 = Math.max(0.06, p0); p1 = Math.min(K.w - 0.06, p1); const cap = o.cap ?? K.band; fykBox(K, p0, p1, n0, n1, y0, y1, c, "fblr"); fykBox(K, p0 - 0.06, p1 + 0.06, n0 - 0.06, n1 + 0.06, y1, y1 + 0.24, cap, "flrt"); kitFine(K, () => { fykBox(K, p0 - 0.06, p1 + 0.06, n0 - 0.06, n1 + 0.06, y1, y1 + 0.24, cap, "b"); const m = o.pots ?? 2; for (let i = 0; i < m; i++) fykPipe(K, p0 + (p1 - p0) * (i + 0.5) / m, (n0 + n1) / 2, y1 + 0.22, y1 + 0.66, 0.12, 0xb06a4a, 3); });
}
// A dormer on a front slope: its face at n, its foot at y, under a gable, a barrel (`round`) or a hood of one slope (`shed`), back to n1. `closed` gives it a back wall there, for one that stands higher than the roof behind it.
export function fykDormer(K: FykKit, p: number, w: number, n: number, n1: number, y: number, h: number, o: { c?: number; shed?: boolean; round?: boolean; k?: string; rise?: number; roof?: number; edge?: number; closed?: boolean } = {}) {
  const c = o.c ?? K.wall, a = p - w / 2, z = p + w / 2; fykBox(K, a, z, n, n1, y, y + h, c, o.closed ? "flrb" : "flr"); fykPane(K, K.F, -n, { a: a + 0.2, z: z - 0.2, u: y + Math.min(0.4, h * 0.25), v: y + h - 0.12, k: o.k ?? "w" }, c);
  const r = o.rise ?? w * 0.4, R: FykRoofSpec = { fo: 0.24, bo: 0, e0: 0.16, e1: 0.16, th: 0.12, c: o.roof, edge: o.edge, end: c, back: !!o.closed, lines: "none" }; if (o.shed) fykRoof(K, "P", [[n, y + h], [n1, y + h + (n1 - n) * 0.16]], a, z, { ...R, fo: 0.16, bo: 0.16, e0: 0.3, e1: 0 }); else fykRoof(K, "N", o.round ? towerCurve(a, z, y + h, r, 4) : houseGable(a, z, y + h, r), n, n1, R);
}

// ---- the ground floor --------------------------------------------------------------------------------
// The floor of a verandah or an arcade before a ground floor that stands back (K.open), over p0..p1: at the door's sill, with a plinth of c.
export function fykFloor(K: FykKit, p0: number, p1: number, c = shade(K.stone, 0.8), floor = 0xb8a88c, n1 = K.N) { if (!K.open) return; const y = Math.max(K.sill, SB_G + 0.045); fykBox(K, p0, p1, 0, n1, SB_G - 0.04, y, c, K.ends[0] === "street" || K.ends[1] === "street" ? "flrt" : "ft", floor); }
// Shop windows on a face over t0..t1 from y0 to yh, clear of the holes `H`: glass in frames of c, on a stall riser of `base`. `old` picks small-paned Victorian glass. The mullions between them are drawn near by, and `post` puts a round column before each instead.
export function fykShop(K: FykKit, G: SbFace, t0: number, t1: number, y0: number, yh: number, o: { at?: number; bay?: number; c?: number; base?: number; stall?: number; old?: boolean; H?: readonly FykPane[]; post?: number } = {}) {
  const at = o.at ?? 0, c = o.c ?? K.line, st = o.stall ?? 0.45, glass = o.old ? sbOldShop(K.b.shop) : sbShopGlass(K.b.shop); for (const [a, z] of houseLess(t0, t1, o.H ?? [], y0, yh)) {
    if (z - a < 0.7) continue; const n = sbRound((z - a) / (o.bay ?? 3), 1, 6), q = (z - a) / n; if (st) sbQ(G, a, z, at + 0.02, y0, y0 + st, o.base ?? c);
    for (let i = 0; i < n; i++) sbPic(G, a + q * i + 0.06, a + q * (i + 1) - 0.06, at + 0.02, y0 + st, yh - 0.08, glass, o.old ? c : 0xffffff, houseShopCell(K, glass[0]));
    kitFine(K, () => { for (let i = 0; i <= n; i++) { const t = a + q * i; sbQ(G, Math.max(a, t - 0.07), Math.min(z, t + 0.07), at + 0.05, y0 + st, yh, c); } sbQ(G, a, z, at + 0.05, yh - 0.1, yh, c); });
  }
}
// The holes on the front's ground floor for fykShop and houseLess: the entrance, `e` m wider at each side.
export const fykGaps = (K: FykKit, e = 0.12): FykPane[] => [fykKeep(K, e)];
// An anchor standing upright in the plane n, `h` tall with its foot at y, as a crest on a parapet: seen from both sides.
export function fykAnchor(K: FykKit, p: number, n: number, y: number, h: number, c: number) {
  const q = (a: number, z: number, u: number, v: number) => { for (const k of [-1, 1]) houseQuad(K, [p + a, n + k * 0.04, y + u], [p + z, n + k * 0.04, y + u], [p + z, n + k * 0.04, y + v], [p + a, n + k * 0.04, y + v], [0, k, 0], c); }, t = h * 0.055; q(-t, t, 0.02, h * 0.86); q(-h * 0.24, h * 0.24, h * 0.62, h * 0.71);
  for (const k of [-1, 1]) for (const s of [-1, 1]) { houseQuad(K, [p, n + s * 0.045, y], [p + k * h * 0.3, n + s * 0.045, y + h * 0.16], [p + k * h * 0.3, n + s * 0.045, y + h * 0.28], [p, n + s * 0.045, y + h * 0.13], [0, s, 0], c); houseTri(K, [p + k * h * 0.2, n + s * 0.05, y + h * 0.22], [p + k * h * 0.42, n + s * 0.05, y + h * 0.18], [p + k * h * 0.34, n + s * 0.05, y + h * 0.42], [0, s, 0], c); }
  for (let i = 0; i < 6; i++) { const at = (j: number, r: number): FykP => [p + Math.cos(j * Math.PI / 3) * r, n - 0.04, y + h * 0.92 + Math.sin(j * Math.PI / 3) * r]; for (const s of [-1, 1]) houseQuad(K, at(i, h * 0.05), at(i + 1, h * 0.05), at(i + 1, h * 0.1), at(i, h * 0.1), [0, s, 0], c); }
}
export const fykMix = lerpColor;
