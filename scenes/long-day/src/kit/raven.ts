// What the raven style's buildings are drawn with, that they call too often to be drawn from a table (docs/building-tables.md).
// Their designs are in src_world/designs/raven/.
import type { SbCrop, SbFace } from "../streetblocks.ts";
import type { FykKit, FykLine, FykPane } from "./ferry.ts";
import { shade } from "../colour.ts";
import { SB_G, SB_SASH, sbFlat, sbPic, sbPt, sbQ } from "../streetblocks.ts";
import { fykBox, fykKeep, fykPane, fykPipe, fykRoof, fykStart } from "./ferry.ts";
import { houseEnd, houseLess, houseQuad, houseTop } from "./house.ts";
import { kitFine } from "./kit.ts";

const RVN_FLAGS = 0x93938d;
const RVN_POT = 0xb0704c;
// A slate roof whose ridge runs along the front, from the front wall to the back at height y, `rise` tall. At an end with a neighbour the wall between the two rises 0.45 m over the slates,
// as the Brick Order has it, and a chimney stands across its ridge with `pots` pots: `stacks` says at which ends this house draws one. It draws the wall at its own p = 0 alone, so that a row never draws one twice.
export function rvnRoof(K: FykKit, y: number, rise: number, o: { n0?: number; n1?: number; at?: number; stacks?: readonly [boolean, boolean]; pots?: number; wall?: number; eave?: number; line?: FykLine } = {}) {
  const n0 = o.n0 ?? 0, n1 = o.n1 ?? K.rear, c = o.wall ?? K.wall, L: FykLine = o.line ?? [[n0, y], [n0 + (n1 - n0) * (o.at ?? 0.5), y + rise], [n1, y]], [ridge, top] = L.reduce((a, q) => (q[1] > a[1] ? q : a));
  fykRoof(K, "P", L, 0, K.w, { e0: o.eave ?? 0.2, e1: 0.15, fo: 0, bo: 0, end: c, back: true, k: "slate", c: K.roof, edge: shade(K.roof, 0.8), lines: "none", th: 0.12 });
  // (The Building's a runs the same way in every house of a row, so the wall drawn is the one at a0.)
  const low = K.left ? 0 : 1; if (K.b.flank[0] === "party") rvnWall(K, low ? K.w - 0.3 : -0.06, low ? K.w + 0.06 : 0.3, L, c);   // (6 cm past the line, to where the next roof starts)
  const stacks = o.stacks ?? [true, false];
  ([[0, stacks[0]], [1, stacks[1]]] as const).forEach(([e, on]) => { if (on) rvnStack(K, (e === 0) === K.left ? 0.05 : K.w - 0.65, ridge, top, { pots: o.pots, c }); });
  houseTop(K, top + 1.6);
}
// The wall between two houses where it rises `up` m over the slates, from p = q0 to q1 along the front: its coping, its two sides and its front end, over the roof line L.
export function rvnWall(K: FykKit, q0: number, q1: number, L: FykLine, c: number, up = 0.45) {
  const P = (p: number, n: number, h: number) => [p, n, h] as const, y = L[0][1], n = L[0][0] - 0.02;   // (2 cm before the slates' edge, so that the two never share a plane)
  for (let i = 0; i + 1 < L.length; i++) {
    const [e, u] = L[i], [z, v] = L[i + 1], a = i ? e : n;
    houseQuad(K, P(q0, a, u + up), P(q1, a, u + up), P(q1, z, v + up), P(q0, z, v + up), [0, 0, 1], shade(c, 1.12));
    for (const [q, h] of [[q0, -1], [q1, 1]] as const) houseQuad(K, P(q, a, u - 0.1), P(q, z, v - 0.1), P(q, z, v + up), P(q, a, u + up), [h, 0, 0], shade(c, 0.86));
  }
  houseQuad(K, P(q0, n, y - 0.1), P(q1, n, y - 0.1), P(q1, n, y + up), P(q0, n, y + up), [0, -1, 0], c);
}
// A chimney across a ridge: 0.6 m along the front from p, its middle at n, standing 1.3 m over the ridge at y, with a row of clay pots.
export function rvnStack(K: FykKit, p: number, n: number, y: number, o: { pots?: number; c?: number; h?: number; w?: number } = {}) {
  const c = o.c ?? K.wall, pots = o.pots ?? 4, half = 0.2 + pots * 0.19, h = o.h ?? 1.3, w = o.w ?? 0.6;
  fykBox(K, p, p + w, n - half, n + half, y - 1.1, y + h, shade(c, 0.88), "fblrt", 0x2c2a29);
  kitFine(K, () => { fykBox(K, p - 0.05, p + w + 0.05, n - half - 0.05, n + half + 0.05, y + h - 0.3, y + h - 0.12, shade(c, 0.76), "fblrt"); for (let i = 0; i < pots; i++) fykPipe(K, p + w / 2, n - half + (i + 0.5) * half * 2 / pots, y + h, y + h + 0.42, 0.11, RVN_POT, 4); });
}
// The kit's start for a Ravensgate building. Its plain windows are the Victorian sash, which only gaslight lights after dark.
// A front that stands a step back from the pavement (up to 0.9 m) has the pavement's stone up to its wall, where a hill town's lot would show grass.
export function rvnStart(...a: Parameters<typeof fykStart>): FykKit {
  const K = fykStart(...a), n = K.b.n0; K.win = SB_SASH;
  // (A building with no entrance of its own has the double doors of a trade that takes goods by the barrow, 2.4 m wide: src/facilities.ts wideDoor.)
  if (!K.E) { K.q0 = Math.max(0.05, Math.min(K.q0, K.pd - 1.38)); K.q1 = Math.min(K.w - 0.05, Math.max(K.q1, K.pd + 1.38)); }
  if (n > 0.03 && n < 0.9) sbFlat(K.F, 0, K.w, 0, n, SB_G + 0.015, RVN_FLAGS); return K;
}

// ---- timber ------------------------------------------------------------------------------------------
// A flat strip of oak on a face from (t0, y0) to (t1, y1), w wide and o proud of it.
export function rvoStrip(K: FykKit, G: SbFace, t0: number, y0: number, t1: number, y1: number, w: number, o: number, c: number) {
  const l = Math.hypot(t1 - t0, y1 - y0) || 1, a = -(y1 - y0) / l * w / 2, b = (t1 - t0) / l * w / 2, O = sbPt(G, 0, 0), H = sbPt(G, 0, 1), h = [H[0] - O[0], 0, H[1] - O[1]] as [number, number, number];
  const at = (t: number, y: number) => { const [x, z] = sbPt(G, t, o); return [x, y, z] as const; }, [p, q, r, v] = [at(t0 - a, y0 - b), at(t1 - a, y1 - b), at(t1 + a, y1 + b), at(t0 + a, y0 + b)];
  K.s.tri(...p, ...q, ...r, c, h); K.s.tri(...p, ...r, ...v, c, h);
}

// ---- windows and doors ---------------------------------------------------------------------------------
// A sash window on a face with its middle at t, under a flat arch of colour `arch` and over a pale sill. A `blind` one is bricked up and keeps both.
export function rvyWin(K: FykKit, G: SbFace, t: number, w: number, u: number, v: number, c: number, o: { blind?: boolean; arch?: number; sill?: number } = {}) {
  const a = t - w / 2, z = t + w / 2;
  if (o.blind) sbQ(G, a, z, 0.03, u, v, shade(c, 1.2)); else sbPic(G, a, z, 0.03, u, v, SB_SASH, c, K.cell++);
  kitFine(K, () => { sbQ(G, a - 0.1, z + 0.1, 0.055, u - 0.13, u, o.sill ?? K.trim); if (o.arch !== undefined) sbQ(G, a - 0.12, z + 0.12, 0.02, v, v + 0.22, o.arch); });
}

// ---- what several types share --------------------------------------------------------------------------
export const RVH_IRON = 0x23292b;
// The kit with this town's paint: dark iron, and pale window frames and trim.
export function rvhKit(...a: Parameters<typeof rvnStart>): FykKit { const K = rvnStart(...a); K.iron = RVH_IRON; K.line = K.frame = K.white; return K; }
// A flat band on the front and on an end that is a front too, clear of the entrance.
export function rvhBelt(K: FykKit, y0: number, y1: number, c: number, p0 = 0, p1 = K.w) {
  for (const [a, z] of houseLess(p0, p1, [fykKeep(K, 0.04)], y0, y1)) sbQ(K.F, a, z, 0.022, y0, y1, c); for (const e of [0, 1] as const) if (K.ends[e] === "street") sbQ(houseEnd(K, e), 0, K.d, 0.022, y0, y1, shade(c, 0.95));
}
// A window between two points of the front, storey floor to sill `u` up and `h` tall.
export const rvhWin = (K: FykKit, m: number, w: number, u: number, h: number, k = "w") => { if (m - w / 2 > 0.12 && m + w / 2 < K.w - 0.12) fykPane(K, K.F, 0, { a: m - w / 2, z: m + w / 2, u, v: u + h, k }, K.wall); };
// The fronts: the front between its corners, and each side on a side street, as stretches t0..t1 of a face.
export interface RvgFront { G: SbFace; t0: number; t1: number; main: boolean }
// Whether a..z of the front from the height u up is clear of the entrance.
export const rvgClear = (K: FykKit, W: RvgFront, a: number, z: number, u: number) => !W.main || u > K.ky || z < K.q0 - 0.12 || a > K.q1 + 0.12;

// ---- what the types share ------------------------------------------------------------------------------
// Windows of one picture in a row on a face: n of them over t0..t1, w wide, from u to v, without those that would touch a hole.
export function rvwWins(K: FykKit, G: SbFace, t0: number, t1: number, n: number, w: number, u: number, v: number, crop: SbCrop, c: number, H: readonly FykPane[] = [], o = 0.03) {
  for (let i = 0; i < n; i++) { const t = t0 + (t1 - t0) * (i + 0.5) / n; if (!H.some((h) => h.a < t + w / 2 + 0.15 && h.z > t - w / 2 - 0.15 && h.u < v && h.v > u)) sbPic(G, t - w / 2, t + w / 2, o, u, v, crop, c, K.cell++); }
}

// ---- the station -------------------------------------------------------------------------------------------
export interface RvwSpan { a: number; z: number; y: number; r: number; m: number }   // (its two feet, their height, its rise and how many flats its arch has)
export const rvwArc = (S: RvwSpan, i: number, k = 0): [number, number] => { const f = Math.PI * i / S.m, h = (S.z - S.a) / 2; return [(S.a + S.z) / 2 - Math.cos(f) * (h + k), S.y + Math.sin(f) * (S.r + k)]; };
