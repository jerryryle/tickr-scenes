// Building types: Saguaro Springs' bathhouses, inns, offices and halls (docs/long-day-histories.md). Each is a pile of soft masses of earth at many
// heights, and its model picks the pile, so two inns side by side step up and down in different places.
//
// They are put together with the kits of streetblocks.ts and streetearth.ts. This file adds a ground floor with a porch or an arcade (ertGround), a pile of
// masses whose windows stand only where no other mass hides them (ertPile), storeys of open decks (ertDecks), sloped glass (ertSlant) and carved ornament.
//
// What stays past Batch.fineFrom's distance is the masses, the windows' glass, the decks' edges, the domes and the towers.
import type { Batch } from "./geom.ts";
import type { Rand } from "./rng.ts";
import type { Building, BuildingType } from "./streetbuild.ts";
import type { SbCrop, SbDraw, SbFace, SbP3, SbRect } from "./streetblocks.ts";
import type { KerbDoor } from "./doors.ts";
import { lerpColor, shade } from "./colour.ts";
import { DOOR_BACK, lookDoor } from "./doors.ts";
import { FACADE } from "./facadetiles.ts";
import { ENTRY, drawEntry, entryOf } from "./streetdoors.ts";
import { ercBeams, ercBells, ercCurve, ercDome, ercGable, ercMass, ercPortal, ercSteps } from "./streetearth.ts";
import { oacPlant } from "./streetoasis.ts";
import {
  SB_G, SB_LOW, sbArch, sbBar, sbBlock, sbBody, sbCutWall, sbFace, sbFlat, sbFronts, sbGround, sbHip, sbLot, sbModel,
  sbOldShop, sbPic, sbPt, sbQ, sbRound, sbSlope, sbTiled, sbTri, sbVar, sbWall,
} from "./streetblocks.ts";

const ERT_SHINE = -6, ERT_CREAM = 0xe0c08c, ERT_DARK = 0x2c3a48, ERT_GLOW = 0xd9964e;   // the tag of a face that glows in its own colour after dark (facade.ts, aux.z), a ceiling, an unlit pane and lamplight on a wall
// (All glass is from the Victorian tiles, the only ones that facade.ts lights in warm lamplight alone.)
const ERT_DEEP: SbCrop = [FACADE.VICT_SASH, 51, 24, 63, 97], ERT_PANES: SbCrop = [sbVar(FACADE.VICT_GRAND, 1), 41, 38, 80, 104], ERT_SQUARE: SbCrop = [sbVar(FACADE.VICT_SHOPWIN, 3), 10, 26, 82, 62], ERT_WIDE: SbCrop = [sbVar(FACADE.VICT_SHOPWIN, 3), 10, 42, 82, 62];
const ERT_STEEL: SbCrop = [FACADE.VICT_MILL, 26, 50, 104, 97], ERT_CASE: SbCrop = [sbVar(FACADE.VICT_GRAND, 3), 43, 25, 89, 103], ERT_SASH: SbCrop = [sbVar(FACADE.VICT_GRAND, 3), 36, 0, 92, 128];   // small steel panes without the arch over them, a casement, and one with the wall round it

interface ErtKit {
  b: Building; s: Batch; M: (k: number) => number; Mi: (k: number, n: number) => number;
  R: SbRect; w: number; d: number; fr: number[]; cell: number;
  wood: number;    // its dark timber
  white: number;   // its pale trim
  paint: number;   // the paint of its frames
  roof: number;    // its flat roofs, of packed earth
  flip: boolean;   // whether a lopsided design is turned round
  wide: number;    // how much wider its bays are on a wide lot
}
const ertLight = (c: number) => (c >> 16 & 255) * 0.3 + (c >> 8 & 255) * 0.59 + (c & 255) * 0.11;
// (R stands 1.5 cm inside the lot at a neighbour's side, clear of their wall, and 4 cm at its back, for what is drawn on it. A corner's tall end is at the corner.)
function ertStart(b: Building, s: Batch, rnd: Rand): ErtKit {
  const { M, Mi } = sbModel(b), L = sbLot(b), R = { ...L, a0: L.a0 + (b.flank[0] === "street" ? 0 : 0.015), a1: L.a1 - (b.flank[1] === "street" ? 0 : 0.015), n1: L.n1 - 0.04 }, l = ertLight(b.trim);
  return { b, s, M, Mi, R, w: R.a1 - R.a0, d: b.d - 0.04, fr: sbFronts(b), cell: Math.floor(rnd() * 40), wood: l < 120 ? b.trim : lerpColor(shade(b.wall, 0.55), 0x4a2c1c, 0.7), white: l > 190 ? b.trim : lerpColor(b.wall, 0xfff2dc, 0.65), paint: b.accent, roof: lerpColor(b.roof, b.wall, 0.6), wide: Math.max(1, (R.a1 - R.a0) / 23), flip: b.flank[0] === "street" ? false : b.flank[1] === "street" ? true : M(98) < 0.5 };
}
const ertFine = (s: Batch, f: () => void) => { const m = s.mark(); f(); s.fineFrom(m); };
const ertTag = (on: unknown, tag: number) => (on ? tag : -1);

// ---- faces ------------------------------------------------------------------------------------------------
// Whether P stands against a neighbour's side of the lot at end k.
const ertFlush = (b: Building, P: SbRect, k: number) => b.flank[k] !== "street" && (k ? b.a1 - P.a1 : P.a0 - b.a0) < 1.1;
function ertFace({ b, s }: ErtKit, P: SbRect, q: number): SbFace { const F = sbFace(b, s, P, q); if (q % 3 === 0) { F.c0 = !ertFlush(b, P, 0); F.c1 = !ertFlush(b, P, 1); } return F; }
// A triangle or a sloped quad that carries a tag for the dark.
function ertTri(F: SbFace, p: SbP3, q: SbP3, r: SbP3, h: SbP3, c: number, tag = -1) {
  const P = sbPt(F, p[0], p[1]), Q = sbPt(F, q[0], q[1]), S = sbPt(F, r[0], r[1]), O = sbPt(F, 0, 0), H = sbPt(F, h[0], h[1]);
  F.s.aux.set(0, 0, tag); F.s.tri(P[0], p[2], P[1], Q[0], q[2], Q[1], S[0], r[2], S[1], c, [H[0] - O[0], h[2], H[1] - O[1]], true); F.s.aux.set(0, 0, -1);
}
const ertSlope = (F: SbFace, p: SbP3, q: SbP3, r: SbP3, v: SbP3, h: SbP3, c: number, tag = -1) => { ertTri(F, p, q, r, h, c, tag); ertTri(F, p, r, v, h, c, tag); };
// A ceiling seen from below, with a pool of lamplight on it every few metres. Afar only the middle pool stays, and with `near` none does.
function ertDown(F: SbFace, t0: number, t1: number, o0: number, o1: number, y: number, c: number, near = false) {
  sbFlat(F, t0, t1, o0, o1, y, c, -1); const w = t1 - t0, n = sbRound(w / 3.4, 1, 6), x = Math.min(1.3, w / n * 0.7) / 2, z = Math.min(1.4, (o1 - o0) * 0.55) / 2, m = (o0 + o1) / 2, v = y - 0.013;
  for (let i = 0; i < n; i++) { const t = t0 + w * (i + 0.5) / n, k = F.s.mark(); ertSlope(F, [t - x, m - z, v], [t + x, m - z, v], [t + x, m + z, v], [t - x, m + z, v], [0, 0, -1], ERT_GLOW, ERT_SHINE); if (near || i !== n >> 1) F.s.fineFrom(k); }
}
// sbBar, of which only the front stays afar.
function ertBar(F: SbFace, t0: number, t1: number, y0: number, y1: number, out: number, c: number, back = 0, parts = "fetu") {
  const m0 = F.s.mark(); if (parts.includes("f")) sbBar(F, t0, t1, y0, y1, out, c, back, "f"); const m = parts.includes("f") ? F.s.mark() : m0; sbBar(F, t0, t1, y0, y1, out, c, back, parts.replace("f", "")); if (back < 0) sbWall(F, t0, back, t1, back, 0, -1, y0, y1, shade(c, 0.88)); F.s.fineFrom(m);
}
// A box standing free on a face, over t0..t1 and o0..o1: its front and ends stay afar.
function ertBox(F: SbFace, t0: number, t1: number, y0: number, y1: number, o0: number, o1: number, c: number, back = false) {
  sbQ(F, t0, t1, o1, y0, y1, c); sbWall(F, t0, o0, t0, o1, -1, 0, y0, y1, shade(c, 0.95)); sbWall(F, t1, o0, t1, o1, 1, 0, y0, y1, shade(c, 0.95)); sbFlat(F, t0, t1, o0, o1, y1, shade(c, 1.05));
  ertFine(F.s, () => { sbFlat(F, t0, t1, o0, o1, y0, shade(c, 0.75), -1); if (back) sbWall(F, t0, o0, t1, o0, 0, -1, y0, y1, shade(c, 0.9)); });
}
// A low parapet along the front of a terrace, on the edge of what is below it.
const ertEdge = (F: SbFace, t0: number, t1: number, y: number, h: number, c: number) => { sbQ(F, t0, t1, 0, y, y + h, c); sbFlat(F, t0, t1, -0.34, 0, y + h, shade(c, 1.07)); ertFine(F.s, () => sbWall(F, t0, -0.34, t1, -0.34, 0, -1, y, y + h, shade(c, 0.9))); };

// ---- openings ------------------------------------------------------------------------------------------------
interface ErtWin { w: number; h: number; pitch: number; glass: SbCrop; sill?: number; fr?: number; lintel?: number; arch?: boolean; strip?: boolean; loose?: number }   // (`loose`: the share of places left as plain wall)
// One window deep in the wall, its middle at t and its foot on y. 2 triangles afar and about 8 near.
function ertHole(K: ErtKit, F: SbFace, t: number, y: number, w: number, h: number, W: ErtWin, c: number, cell: number, at = 0) {
  const a = t - w / 2, d = t + w / 2; sbPic(F, a, d, at + 0.03, y, y + h, W.glass, 0xffffff, K.cell + cell, Math.floor(y / 2.7));
  ertFine(F.s, () => {
    if (W.fr !== undefined) sbQ(F, a - 0.11, d + 0.11, at + 0.016, y - 0.11, y + h + 0.11, W.fr); if (W.lintel === undefined && !W.arch) sbQ(F, a, d, at + 0.045, y + h - 0.2, y + h, shade(c, 0.42));
    if (W.lintel !== undefined) sbQ(F, a - 0.3, d + 0.3, at + 0.05, y + h + 0.02, y + h + 0.27, W.lintel);
    if (W.arch) ertHalf(F, t, y + h, w / 2, at + 0.03, ERT_DARK, 3);
  });
}
// Half a disc standing on y, `r` in radius and `rise` tall.
function ertHalf(F: SbFace, t: number, y: number, r: number, o: number, c: number, n = 6, tag = -1, rise = r) {
  const p = (i: number): SbP3 => [t - Math.cos(Math.PI * i / n) * r, o, y + Math.sin(Math.PI * i / n) * rise]; for (let i = 1; i <= n; i++) ertTri(F, [t, o, y], p(i - 1), p(i), [0, 1, 0], c, tag);
}
// A great half-round window of glass under a band of its frame's colour, with spokes. The lights nearest its middle glow after dark.
function ertFan(F: SbFace, t: number, y: number, r: number, o: number, fr: number, glass = ERT_DARK) {
  ertHalf(F, t, y, r, o + 0.03, glass, 8); const r1 = Math.min(r * 0.5, 2.2), r0 = r1 * 0.25, e = 0.07; for (let k = 0; k < 6; k++) { const p = (a: number, q: number): SbP3 => { const g = Math.PI * (k + a) / 6; return [t + Math.cos(g) * q, o + 0.043, y + Math.sin(g) * q]; }; ertSlope(F, p(e, r0), p(1 - e, r0), p(1 - e, r1), p(e, r1), [0, 1, 0], ERT_GLOW, ERT_SHINE); }
  ertHalf(F, t, y, r * 1.16, o + 0.014, fr, 8);
  ertFine(F.s, () => { for (let i = 1; i < 6; i++) { const a = Math.PI * i / 6, x = Math.cos(a), z = Math.sin(a), e = 0.06; sbSlope(F, [t - z * e, o + 0.056, y + x * e], [t + z * e, o + 0.056, y - x * e], [t + z * e + x * r, o + 0.056, y - x * e + z * r], [t - z * e + x * r, o + 0.056, y + x * e + z * r], [0, 1, 0], fr); } sbQ(F, t - r, t + r, o + 0.07, y, y + 0.12, fr); });
}
// A ring of stones round an arch that sbArch draws in `n` straight pieces: one stone to a piece, in `c` and `c2` by turns, each against the next and on the opening's edge.
function ertWedges(F: SbFace, t: number, y: number, r: number, rise: number, th: number, o: number, c: number, c2: number, n = 7) {
  const p = (i: number, k: number): SbP3 => { const a = Math.PI * i / n; return [t - Math.cos(a) * (r + k), o, y + Math.sin(a) * (rise + k)]; }; for (let i = 0; i < n; i++) sbSlope(F, p(i, 0), p(i + 1, 0), p(i + 1, th), p(i, th), [0, 1, 0], i % 2 ? c2 : c);
}
// An arched opening, lamplit after dark. A large one is a dark niche with a lit doorway at its back, behind bars.
function ertArchHole(F: SbFace, t: number, y: number, w: number, h: number, o: number, c = ERT_GLOW) {
  const r = w / 2, big = w > 1.5 || h > 2, tag = big ? -1 : ERT_SHINE, k = big ? shade(c, 0.42) : c; sbQ(F, t - r, t + r, o, y, y + h - r, k, tag); ertHalf(F, t, y + h - r, r, o, k, 4, tag); if (!big) return;
  const x = Math.min(0.65, r * 0.6), v = Math.min(1.9, h - r * 0.6); sbQ(F, t - x, t + x, o + 0.013, y, y + v, c, ERT_SHINE); ertFine(F.s, () => { for (const u of [-0.5, 0.5]) sbQ(F, t + u * x - 0.05, t + u * x + 0.05, o + 0.026, y, y + v, shade(c, 0.35)); sbQ(F, t - x, t + x, o + 0.039, y + v * 0.6, y + v * 0.6 + 0.1, shade(c, 0.35)); });
}
// Lanterns either side of a door.
function ertLanterns(F: SbFace, ts: number[], y: number) { ertFine(F.s, () => { for (const t of ts) if (t > 0.2 && t < F.L - 0.2) { const o = Math.min(0.2, F.low - 0.02); sbQ(F, t - 0.13, t + 0.13, o, y, y + 0.42, 0xffb050, ERT_SHINE); for (const e of [-1, 1]) sbWall(F, t + e * 0.13, 0, t + e * 0.13, o, e, 0, y, y + 0.42, 0xffb050, ERT_SHINE); sbQ(F, t - 0.17, t + 0.17, o + 0.02, y + 0.42, y + 0.5, 0x2a2420); } }); }

// A tall opening of small steel panes, a stretch for every storey or so.
const ertTallPane = (K: ErtKit, F: SbFace, t0: number, t1: number, o: number, y0: number, y1: number, cell: number, glass = ERT_STEEL) => { const n = sbRound((y1 - y0) / 2.8, 1), h = (y1 - y0) / n; for (let i = 0; i < n; i++) sbPic(F, t0, t1, o, y0 + h * i, y0 + h * (i + 1), glass, 0xffffff, K.cell + cell, i); };

// ---- carving -----------------------------------------------------------------------------------------------
// A sun with rays, a stepped bird with its wings spread, and a row of zigzag.
function ertSun(F: SbFace, t: number, y: number, r: number, o: number, c: number, n = 8, hub = true) { for (let i = 0; i < n; i++) { const a = Math.PI * 2 * i / n, e = Math.PI / n * 0.62, p = (g: number, k: number): SbP3 => [t + Math.sin(g) * k, o, y + Math.cos(g) * k]; sbTri(F, p(a - e, r * 0.5), p(a + e, r * 0.5), p(a, r), [0, 1, 0], c); if (hub) sbTri(F, [t, o, y], p(a - Math.PI / n, r * 0.42), p(a + Math.PI / n, r * 0.42), [0, 1, 0], c); } }
function ertBird(F: SbFace, t: number, y: number, r: number, o: number, c: number) { sbQ(F, t - r * 0.16, t + r * 0.16, o, y - r * 0.55, y + r * 0.55, c); sbQ(F, t - r * 0.62, t + r * 0.62, o + 0.002, y + r * 0.02, y + r * 0.28, c); for (const e of [-1, 1]) { sbQ(F, t + (e > 0 ? r * 0.62 : -r), t + (e > 0 ? r : -r * 0.62), o, y + r * 0.2, y + r * 0.5, c); sbTri(F, [t, o + 0.001, y - r * 0.4], [t + e * r * 0.42, o + 0.001, y - r * 0.85], [t, o + 0.001, y - r * 0.85], [0, 1, 0], c); } }
function ertZig(F: SbFace, t0: number, t1: number, y: number, h: number, o: number, c: number, most = 14) { const n = sbRound((t1 - t0) / (h * 1.5), 2, most), p = (t1 - t0) / n; for (let i = 0; i < n; i++) sbTri(F, [t0 + p * i, o, y], [t0 + p * (i + 1), o, y], [t0 + p * (i + 0.5), o, y + h], [0, 1, 0], c); }
// Bands of rammed earth, each of its own tone.
function ertRammed(F: SbFace, y0: number, y1: number, c: number, seed: number, o = 0.014) { const n = sbRound((y1 - y0) / 1.5, 2, 9), h = (y1 - y0) / n; for (let i = 0; i < n; i++) { const m = F.s.mark(), k = (seed * 7 + i * 5) % 6; sbQ(F, 0.02, F.L - 0.02, o, y0 + h * (i + 0.08 * k / 2), y0 + h * (i + 0.42 + 0.07 * k), shade(c, [1.13, 0.86, 1.07, 0.9, 1.16, 0.93][k])); if (i % 2) F.s.fineFrom(m); } }
// A buttress leaning on a wall: `o0` proud at its foot and `o1` at its top.
function ertButtress(F: SbFace, t0: number, t1: number, y0: number, y1: number, o0: number, o1: number, c: number) {
  sbSlope(F, [t0, o0, y0], [t1, o0, y0], [t1 - 0.06, o1, y1], [t0 + 0.06, o1, y1], [0, 1, 0.1], c); for (const [t, e] of [[t0, -1], [t1, 1]] as const) sbSlope(F, [t, 0, y0], [t, o0, y0], [t - e * 0.06, o1, y1], [t - e * 0.06, 0, y1], [e, 0, 0], shade(c, 0.93)); sbFlat(F, t0 + 0.06, t1 - 0.06, 0, o1, y1, shade(c, 1.07));
}

// A coping of brick on a wall whose top is y: two courses, each prouder than the one under it, over teeth.
function ertBrick(F: SbFace, t0: number, t1: number, y: number, c: number) {
  for (let i = 0; i < 2; i++) sbQ(F, t0, t1, 0.13 - 0.05 * i, y - 0.2 * (i + 1), y - 0.2 * i, shade(c, i ? 0.86 : 1.04)); sbFlat(F, t0, t1, -0.3, 0.13, y, shade(c, 1.1));
  ertFine(F.s, () => { const n = sbRound((t1 - t0) / 0.7, 3, 22), w = (t1 - t0) / n; for (let i = 0; i < n; i++) sbQ(F, t0 + w * (i + 0.25), t0 + w * (i + 0.75), 0.03, y - 0.62, y - 0.4, c); for (const [t, e] of [[t0, -1], [t1, 1]] as const) sbWall(F, t, 0, t, 0.13, e, 0, y - 0.4, y, c); });
}

// Small windows on a side that faces a gap, in even rows up its `n` storeys from y0: two or three across, in places that shift from storey to storey.
function ertGap(K: ErtKit, F: SbFace, y0: number, n: number, fh: number, from = 0, open: (t: number, y: number) => boolean = () => true) {
  const H = n * fh + 0.3, m = H > 2.2 ? sbRound(H / 3.6, 1) : 0, L = F.L - from; if (L < 1.8) return; const k = sbRound(L / 5, 1, 4);
  for (let f = 0; f < m; f++) for (let i = 0; i < k; i++) { const t = from + L * (i + 0.5) / k + (L > 3.4 ? (f % 2 ? 0.45 : -0.45) : 0), y = y0 + H * (f + 0.5) / m - 0.6; if (open(t, y)) sbPic(F, t - 0.42, t + 0.42, 0.012, y, y + 1.3, ERT_DEEP, 0xffffff, K.cell + i * 3 + f); }
}
const ertOnGap = (b: Building, P: SbRect, q: number) => q % 3 !== 0 && b.flank[q - 1] === "gap" && ertFlush(b, P, q - 1);

// ---- masses ---------------------------------------------------------------------------------------------------
type ErtSkin = (F: SbFace, y0: number, n: number, fh: number) => void;
// `n` storeys over P from y0 under a parapet, with `skin` on each side that shows. It returns the level of its roof.
function ertTier(K: ErtKit, P: SbRect, y0: number, n: number, fh: number, skin: ErtSkin, o: { c?: number; ph?: number; r?: number; back?: boolean; plain?: boolean } = {}): number {
  const { b, s } = K, y1 = y0 + n * fh, ph = o.ph ?? 0.55, c = o.c ?? b.wall; if (P.a1 - P.a0 < 0.8 || P.n1 - P.n0 < 1.2) return y1;
  if (o.plain) sbBlock(b, s, P.a0, P.a1, P.n0, P.n1, y0, y1 + ph, c); else ercMass(b, s, P, y0, y1 + ph, c, K.roof, { ph, r: o.r }); for (const q of [0, 1, 2]) if (!q || !ertFlush(b, P, q - 1)) skin(ertFace(K, P, q), y0, n, fh); else if (ertOnGap(b, P, q)) ertGap(K, ertFace(K, P, q), y0, n, fh);
  if (o.back !== false && n >= 1) { const F = ertFace(K, P, 3); sbTiled(F, 0.3, F.L - 0.3, 0.02, y0, fh, Math.floor(n), ERT_SASH[0], shade(c, 1.05), sbRound(F.L / 4, 1), K.cell + 7); } return y1;
}
// One mass of a pile: from t0 to t1 along the front and from n0 to n1 behind it (m), its roof `f` storeys over the ground floor.
interface ErtBlock { t0: number; t1: number; n0: number; n1: number; f: number; c?: number; ph?: number; cols?: number; bare?: boolean | "all"; bald?: number; r?: number; plain?: boolean; free?: readonly [number, number] }   // (`free`: the stretch of the lot's front that its front windows keep to, clear of a drum before it. `bare`: its front has no windows, and with "all" its sides on a street have none either. `bald`: how many of its top storeys have no windows. `plain`: a sharp-edged block without a parapet, for what stands behind)
interface ErtPiled { P: SbRect; y: number; F: SbFace; k: number }   // (its rectangle, the level of its roof, its front, and how many windows that has across)
const ertCols = (K: ErtKit, F: SbFace, W: ErtWin, B: { cols?: number }) => F.which ? sbRound(F.L / W.pitch, 1) : B.cols || sbRound(F.L / (W.pitch * K.wide), 1);   // (how many windows a side has across)
// A pile of masses on y1, `fh` a storey. Each has its windows where no other mass stands before them.
function ertPile(K: ErtKit, y1: number, fh: number, list: readonly ErtBlock[], W: ErtWin): ErtPiled[] {
  const { b, s, R, w } = K, sunk = 0.3, edge = (t: number) => t < 0.02 || t > w - 0.02;
  // (Where two stand side by side, the one further back runs on into the other.)
  const Q = list.map((B, i): SbRect => {
    const on = (t: number, e: number) => list.some((C) => C !== B && Math.abs((e < 0 ? C.t1 : C.t0) - t) < 0.03 && C.n0 < B.n0 && C.n1 > B.n0), k = 0.005 * (i % 5);
    return { a0: R.a0 + B.t0 + (edge(B.t0) ? k : on(B.t0, -1) ? -sunk : 0), a1: R.a0 + B.t1 - (edge(B.t1) ? k : on(B.t1, 1) ? -sunk : 0), n0: R.n0 + B.n0, n1: Math.min(R.n1, R.n0 + B.n1) - (B.n1 > K.d - 0.02 ? k : 0) };
  }), top = list.map((B) => y1 + B.f * fh + (B.ph ?? 0.55));
  const beside = (t: number, B: ErtBlock) => list.some((C) => C !== B && C.n1 > K.d - 0.02 && C.t0 < t + 0.05 && C.t1 > t - 0.05);   // (whether another carries the back wall on past its corner at t)
  const side = b.side, hid = (F: SbFace, t: number, o: number, y: number, me: number) => { const a = F.a + F.da * t + F.oa * o, n = F.n + F.dn * t + F.on * o; return Q.some((P, i) => i !== me && y < top[i] && a > P.a0 && a < P.a1 && n > P.n0 && n < P.n1) || side < 0; };
  return list.map((B, i) => {
    const P = Q[i], c = B.c ?? b.wall, y = y1 + B.f * fh, faces = [0, 1, 2, 3].filter((q) => { const F = ertFace(K, P, q); return [0.03, 0.35, 0.65, 0.97].some((u) => [0.15, 0.6, 0.99].some((v) => !hid(F, F.L * u, 0.08, y1 + (top[i] - y1) * v, i))); });
    if (B.plain) sbBlock(b, s, P.a0, P.a1, P.n0, P.n1, y1, top[i], c); else ercMass(b, s, P, y1, top[i], c, K.roof, { ph: B.ph ?? 0.55, r: B.r ?? 0.3, faces, square: B.n1 > K.d - 0.02 ? [beside(B.t0, B), beside(B.t1, B)] : undefined });
    for (const q of faces) {
      if (ertOnGap(b, P, q)) { const G = ertFace(K, P, q); ertGap(K, G, y1, B.f, fh, 0, (t, y) => ![-0.5, 0.5].some((e) => [y - 0.1, y + 1.4].some((v) => hid(G, t + e, 0.1, v, i)))); continue; }
      if (B.bare && (B.bare === "all" || !q || !K.fr.includes(q))) continue;
      const F = ertFace(K, P, q), n = Math.floor(B.f + 0.01) || (q % 3 && B.f * fh + 0.3 > (W.sill ?? 0.9) + W.h ? 1 : 0); if (q === 3) { if (P.n1 > R.n1 - 0.2 && n) sbTiled(F, 0.4, F.L - 0.4, 0.02, y1, fh, n, ERT_SASH[0], shade(c, 1.05), sbRound(F.L / 4.2, 1), K.cell + i); continue; }
      if (q && ertFlush(b, P, q - 1)) continue;
      const [e0, e1] = !q && B.free ? [Math.max(0, B.free[0] + R.a0 - P.a0), Math.min(F.L, B.free[1] + R.a0 - P.a0)] : [0, F.L], k = B.free && !q ? ertCols(K, { ...F, L: e1 - e0 }, W, B) : ertCols(K, F, W, B), x = W.w / 2 + 0.2; if (e1 - e0 < W.w + 0.7) continue;
      for (let j = 0; j < k; j++) {
        const t = e0 + (e1 - e0) * (j + 0.5) / k, open = Array.from({ length: n }, (_, f) => { const v = y1 + f * fh + (W.sill ?? 0.9); return f < n - (B.bald ?? 0) && !(W.loose && !q && n * k > 3 && K.M(700 + i * 53 + j * 11 + f * 3 + q * 7) < W.loose) && ![-x, x].some((e) => [v - 0.25, v + W.h + 0.2].some((z) => hid(F, t + e, 0.12, z, i))); });
        for (let f = 0; f < n; f++) {
          if (!open[f]) continue; let g = f; while (g + 1 < n && open[g + 1]) g++; const cell = i * 5 + j + q * 9;
          if (W.strip && g - f >= 2) { const [tile, x0, , x1] = ERT_SASH, m = g - f + 1; sbQ(F, t - W.w * 0.62, t + W.w * 0.62, 0.03, y1 + f * fh, y1 + (g + 1) * fh, shade(c, 1.04), tile, K.cell + cell + x0 / 128, (x1 - x0) / 128, 0, m); if (W.lintel !== undefined) ertFine(s, () => { for (let z = f; z <= g; z++) sbQ(F, t - W.w / 2 - 0.28, t + W.w / 2 + 0.28, 0.05, y1 + (z + 1) * fh - fh * 0.12, y1 + (z + 1) * fh - fh * 0.12 + 0.24, W.lintel!); }); f = g; }
          else ertHole(K, F, t, y1 + f * fh + (W.sill ?? 0.9), W.w, W.h, W, c, cell + f * 3);
        }
      }
    }
    const F0 = ertFace(K, P, 0); return { P, y, F: F0, k: ertCols(K, F0, W, B) };
  });
}
// A porch of timber on a terrace, lamplit under its roof.
function ertPorch(K: ErtKit, F: SbFace, t0: number, t1: number, out: number, y0: number, h: number, bays: number, back = 0) { ercPortal(F, t0, t1, back, out, y0, y0 + h, bays, K.wood, K.roof); ertDown(F, t0 + 0.05, t1 - 0.05, back + 0.02, out - 0.03, y0 + h - 0.18, ERT_CREAM); }
// A balcony of timber: a floor on beams, a rail with posts, and on some a roof.
function ertBalcony(K: ErtKit, F: SbFace, t0: number, t1: number, y: number, out: number, roof = 0) {
  const { wood } = K; out = Math.min(out, F.high - 0.02); if (out < 0.3 || y < SB_LOW) return; sbQ(F, t0, t1, out, y - 0.16, y + 0.06, wood); sbQ(F, t0, t1, out - 0.02, y + 0.78, y + 0.94, wood);
  ertFine(F.s, () => {
    sbFlat(F, t0, t1, 0, out, y - 0.16, shade(wood, 0.7), -1); sbFlat(F, t0, t1, 0, out, y + 0.06, shade(wood, 1.15)); for (const [t, e] of [[t0, -1], [t1, 1]] as const) { sbWall(F, t, 0, t, out, e, 0, y - 0.16, y + 0.06, wood); sbWall(F, t, 0, t, out, e, 0, y + 0.78, y + 0.94, wood); }
    const n = sbRound((t1 - t0) / 0.42, 3, 12); for (let i = 0; i <= n; i++) { const t = t0 + 0.05 + (t1 - t0 - 0.1) * i / n; sbQ(F, t - 0.05, t + 0.05, out - 0.03, y + 0.06, y + (roof && (i === 0 || i === n) ? roof : 0.78), wood); }
  });
  if (roof) { sbSlope(F, [t0 - 0.1, out + 0.04, y + roof], [t1 + 0.1, out + 0.04, y + roof], [t1 + 0.1, 0.01, y + roof + 0.35], [t0 - 0.1, 0.01, y + roof + 0.35], [0, 0.4, 1], shade(wood, 1.25)); sbQ(F, t0 - 0.1, t1 + 0.1, out + 0.04, y + roof - 0.14, y + roof, wood); ertFine(F.s, () => { sbSlope(F, [t0 - 0.1, out + 0.04, y + roof - 0.02], [t1 + 0.1, out + 0.04, y + roof - 0.02], [t1 + 0.1, 0.01, y + roof + 0.33], [t0 - 0.1, 0.01, y + roof + 0.33], [0, -0.4, -1], shade(wood, 0.7)); }); }
}
// An open belfry on a tower's top: a lamplit arch on each side that shows, under a stepped cap, a dome or a wall of bells.
function ertBelfry(K: ErtKit, P: SbRect, y: number, h: number, cap: "step" | "dome" | "bells" | "hip", c: number, body = true) {
  const { b, s } = K, w = P.a1 - P.a0, d = P.n1 - P.n0; if (cap === "bells") { ercMass(b, s, P, y, y + 0.7, c, K.roof, { ph: 0.4, r: 0.12 }); ercBells(ertFace(K, P, 0), w * 0.08, w * 0.92, y + 0.7, h, w > 4.4 ? 2 : 1, -0.3, c); return; }
  if (!body) { /* the tower itself runs up to its dome */ } else if (cap === "dome") sbBlock(b, s, P.a0, P.a1, P.n0, P.n1, y, y + h, c); else ercMass(b, s, P, y, y + h, c, K.roof, { ph: 0.3, r: 0.16 }); for (const q of [0, 1, 2]) if (!q || !ertFlush(b, P, q - 1)) { const F = ertFace(K, P, q), n = F.L > 4.2 ? 2 : 1, m = s.mark(); for (let i = 0; i < n; i++) ertArchHole(F, F.L * (i + 0.5) / n, y + 0.5, Math.min(1.5, F.L / n * 0.56), h - 1.2, 0.02, 0xd9964e); if (q && !K.fr.includes(q)) s.fineFrom(m); ertBar(F, 0, F.L, y - 0.08, y + 0.14, 0.1, shade(c, 1.1), 0, "ft"); }
  if (cap === "step") { const e = Math.min(w, d) * 0.2; sbBlock(b, s, P.a0 + e, P.a1 - e, P.n0 + e, P.n1 - e, y + h - 0.35, y + h + 0.7, shade(c, 1.03)); }
  else if (cap === "hip") sbHip(b, s, { a0: P.a0 + 0.02, a1: P.a1 - 0.02, n0: P.n0 - 0.0, n1: P.n1 }, y + h + 0.01, w * 0.3, b.roof); else ercDome(b, s, (P.a0 + P.a1) / 2, (P.n0 + P.n1) / 2, y + h - 0.1, Math.min(w, d) * 0.44, w * 0.42, K.paint, K.white, 6);
}
// Agaves on a terrace, from t0 to t1 at `o`, and in some rows a cactus in the middle.
const ertPlants = (K: ErtKit, F: SbFace, t0: number, t1: number, o: number, y: number, n: number, h = 1.1) => ertFine(K.s, () => { for (let i = 0; i < n; i++) { const t = t0 + (t1 - t0) * (i + 0.5) / n, tall = i === n >> 1 && (K.b.model + Math.round(t0)) % 2 === 0, [x, z] = sbPt(F, t, o); if (tall) { const g = 0x5f8a58, v = h * 1.6; s4(x, z, 0.13, 0, v); s4(x + 0.32, z, 0.1, v * 0.4, v * 0.78); K.s.box(x + 0.16, y + v * 0.44, z, 0.3, 0.16, 0.16, g); } else oacPlant(K.b, K.s, F.a + F.da * t + F.oa * o, F.n + F.dn * t + F.on * o, y, h, 0, K.b.model + i); function s4(px: number, pz: number, r: number, a: number, e: number) { K.s.tubeSeg(px, y + (a + e) / 2, pz, r, e - a, 0x5f8a58, 4); } } });
// A closed plan of corners [t, o] in F's frame with walls of `n` storeys of a tile, and its flat top.
type ErtPlan = readonly (readonly [t: number, o: number])[];
const ertOct = (t: number, o: number, r: number, n = 8): ErtPlan => Array.from({ length: n }, (_, i) => { const a = (i + 0.5) * 2 * Math.PI / n; return [t + Math.sin(a) * r, o + Math.cos(a) * r] as const; });
function ertDrum(F: SbFace, P: ErtPlan, y0: number, y1: number, c: number, roof: number | null, tile = -1, n = 1, cell = 0) {
  const mt = P.reduce((a, p) => a + p[0], 0) / P.length, mo = P.reduce((a, p) => a + p[1], 0) / P.length;
  P.forEach(([t0, o0], i) => { const [t1, o1] = P[(i + 1) % P.length]; let ht = o1 - o0, ho = t0 - t1; if (ht * ((t0 + t1) / 2 - mt) + ho * ((o0 + o1) / 2 - mo) < 0) { ht = -ht; ho = -ho; } const l = Math.hypot(ht, ho); sbWall(F, t0, o0, t1, o1, ht / l, ho / l, y0, y1, c, tile, cell + i * 3, 1, 0, n); });
  if (roof !== null) for (let i = 1; i < P.length - 1; i++) sbTri(F, [P[0][0], P[0][1], y1], [P[i][0], P[i][1], y1], [P[i + 1][0], P[i + 1][1], y1], [0, 0, 1], roof);
}

// ---- ground floors ---------------------------------------------------------------------------------------------------
interface ErtGround { gh?: number; head?: number; c?: number; porch: "arch" | "timber" | "pier"; pitch: number; pw?: number; win: ErtWin; wedge?: number; fan?: boolean; side?: "arch" | "niche" }   // (`side`: how a side on a street is parted into niches; without it, it has plain openings)
// The ground floor of a whole lot. With a deep recessed entrance the wall stands back behind an arcade or a porch, and otherwise in the front's plane.
// It returns its top. The other fronts of a corner have windows.
function ertGround(K: ErtKit, A: ErtGround): number {
  const { b, s, R, fr, w } = K, E = entryOf(b), c = A.c ?? b.wall, y1 = SB_G + (A.gh ?? 4.4) + 0.6 * K.M(99), yh = SB_G + (A.head ?? 3.4), F0 = ertFace(K, R, 0), deep = !!E && E.kind === ENTRY.recess && E.n - b.n0 >= 1.5, g = deep ? E!.n - b.n0 : 0, D = b.door - R.a0;
  const k0 = (E ? E.keep[0] - R.a0 : D - 0.9) - 0.1, k1 = (E ? E.keep[1] - R.a0 : D + 0.9) + 0.1, W = A.win;
  const openings = (F: SbFace, segs: (readonly [number, number])[], at: number) => segs.forEach(([t0, t1], j) => {
    const len = t1 - t0; if (len < W.w + 0.5) return; const shop = b.shop > 0, k = sbRound(len / ((shop ? 4.4 : Math.max(3.2, W.pitch)) * (F.which ? 1 : K.wide)), 1, 7), p = len / k;
    for (let i = 0; i < k; i++) { const t = t0 + p * (i + 0.5); if (shop && (i + j) % 4 !== 3) { const x = Math.min(3.3, p - 0.7), v = b.shop + i + j; ertHole(K, F, t, SB_G + 0.45, x, yh - SB_G - 0.75, { ...W, glass: sbOldShop(v), arch: false }, c, i, at); } else ertHole(K, F, t, SB_G + 1, W.w, Math.min(W.h, yh - SB_G - 1.4), W, c, i + j * 5, at); }
  });
  // A side on a street, as a row of deep niches from corner to corner, with a window or a carved sun in each.
  const niches = (F: SbFace) => { const t0 = 0.55, k = sbRound((F.L - 1.05) / 3.7, 1, 6), p = (F.L - 1.05) / k, x = Math.min(p - 0.8, 3.1) / 2, r = A.side === "arch" ? Math.min(x, 1.15) : 0, top = yh + 0.1, dark = shade(c, 0.68), deeper = shade(c, 0.46);
    for (let i = 0; i < k; i++) { const m = t0 + p * (i + 0.5), v = top - r, shop = b.shop > 0 && i % 4 !== 3; sbQ(F, m - x, m + x, 0.012, SB_G, v, dark); if (r) ertHalf(F, m, v, x, 0.012, dark, 6, -1, r);
      ertFine(s, () => { sbQ(F, m - x, m - x + 0.2, 0.024, SB_G + 0.5, v, deeper); if (!r) sbQ(F, m - x + 0.2, m + x, 0.024, v - 0.28, v, deeper); sbQ(F, m - x, m + x, 0.024, SB_G, SB_G + 0.5, shade(c, 1.08)); });
      if (m - x > g + 0.1) ertHole(K, F, m + 0.1, SB_G + 0.7, 2 * x - 0.75, v - SB_G - (r ? 0.75 : 1.1), { ...W, glass: shop ? sbOldShop(b.shop + i) : W.glass, arch: false }, c, i * 7 + 2, 0.024); else ertFine(s, () => ertSun(F, m, SB_G + 1.85, Math.min(1, x * 0.7), 0.03, lerpColor(c, K.white, 0.6))); } };
  if (!deep) {
    sbGround(b, s, R, SB_G, y1, c, fr, 0.06); sbCutWall(b, F0, 0, w, SB_G, y1, c); openings(F0, [[0.4, k0 - 0.35], [k1 + 0.35, w - 0.4]], 0);
    if (E) drawEntry(s, b, { wood: K.paint, wall: shade(c, 0.75), stone: shade(c, 1.12), hood: !b.shop }); else sbPic(F0, D - 0.65, D + 0.65, 0.02, SB_G, SB_G + 2.4, [sbVar(FACADE.DOOR, 1), 40, 20, 88, 128], 0xffffff);
    if (b.shop === 0 && y1 - SB_LOW > 0.5) { const o = Math.min(0.8, F0.high), t0 = Math.max(0.1, k0 - 0.3), t1 = Math.min(w - 0.1, k1 + 0.3); ertBar(F0, t0, t1, SB_LOW + 0.02, SB_LOW + 0.24, o, K.wood); ertDown(F0, t0 + 0.05, t1 - 0.05, 0.02, o - 0.03, SB_LOW + 0.005, ERT_CREAM); ertFine(s, () => { for (const t of [t0 + 0.15, t1 - 0.15]) sbSlope(F0, [t - 0.08, 0.02, SB_LOW - 0.5], [t + 0.08, 0.02, SB_LOW - 0.5], [t + 0.08, 0.02, SB_LOW], [t - 0.08, 0.02, SB_LOW], [0, 1, 0], K.wood); }); }
    ertLanterns(F0, [k0 - 0.2, k1 + 0.2], SB_G + 1.9);
  } else {
    sbBody(b, s, { ...R, n0: R.n0 + g }, SB_G, y1, c, fr, 0.06); sbQ(F0, 0, w, -g, SB_G, yh, shade(c, 0.94)); openings(F0, [[0.6, k0 - 0.1], [k1 + 0.1, w - 0.6]], -g);
    lookDoor(s, { side: b.side, a: b.door, n: E!.n, half: E!.half, h: E!.h, look: E!.look, frame: K.paint, panel: b.accent } as KerbDoor, E!.sill, DOOR_BACK);
    sbFlat(F0, 0.01, w - 0.01, -g, -0.004, SB_G + 0.014, shade(lerpColor(c, 0xc8c0b0, 0.5), 0.82)); ertDown(F0, 0, w, -g, 0, yh + 0.015, ERT_CREAM); sbQ(F0, 0, w, 0, yh, y1, c);
    const lo = D - E!.lane - 0.13, hi = w - D - E!.lane - 0.13, c0 = Math.max(0, Math.min(0.75, lo)), c1 = w - Math.max(0, Math.min(0.75, hi));
    for (const k of [0, 1]) { const [p, q] = k ? [c1, w] : [0, c0]; if (q - p > 0.03) { sbQ(F0, p, q, 0, SB_G, yh, c); sbWall(F0, k ? p : q, -g, k ? p : q, 0, k ? -1 : 1, 0, SB_G, yh, shade(c, 0.82)); } if (!fr.includes(k + 1)) sbWall(F0, k ? w : 0, -g - 0.08, k ? w : 0, 0, k ? 1 : -1, 0, SB_G, y1, c); }
    ertFine(s, () => { for (const t of [k0 - 0.2, k1 + 0.2]) if (t > c0 + 0.2 && t < c1 - 0.2) sbQ(F0, t - 0.13, t + 0.13, 0.12 - g, SB_G + 1.9, SB_G + 2.35, 0xffb050, ERT_SHINE); });
    // The bays: the door's own, and those either side of it.
    const pw = A.pw ?? (A.porch === "timber" ? 0.3 : 0.75), pitch = A.pitch * K.wide, half = Math.max(E!.lane + 0.16, (pitch - pw) / 2), bays: [number, number][] = [], posts: [number, number][] = [];
    let d0 = D - half, d1 = D + half; if (d0 - c0 < pw + 1) d0 = d0 - c0 > pw + 0.2 && D - E!.lane - 0.14 - c0 > pw ? d0 : c0; if (c1 - d1 < pw + 1) d1 = c1 - d1 > pw + 0.2 ? d1 : c1;
    const run = (t0: number, t1: number, first: boolean, last: boolean) => { const len = t1 - t0; if (len < 0.2) return; const a = t0 + (first ? pw : 0), z = t1 - (last ? pw : 0); if (z - a < 0.7) { posts.push([t0, t1]); return; } if (first) posts.push([t0, a]); if (last) posts.push([z, t1]); const k = sbRound((z - a + pw) / pitch, 1, 7), p = (z - a + pw) / k; for (let i = 0; i < k; i++) { if (i) posts.push([a + p * i - pw, a + p * i]); bays.push([a + p * i, a + p * (i + 1) - pw]); } };
    bays.push([d0, d1]); if (d0 > c0) run(c0, d0, false, true); if (d1 < c1) run(d1, c1, true, false);
    const pd = Math.min(0.6, g * 0.3), pc = A.porch === "timber" ? K.wood : c;
    for (const [t0, t1] of posts) { sbQ(F0, t0, t1, 0, SB_G, yh, pc); ertFine(s, () => { sbWall(F0, t0, -pd, t0, 0, -1, 0, SB_G, yh, shade(pc, 0.88)); sbWall(F0, t1, -pd, t1, 0, 1, 0, SB_G, yh, shade(pc, 0.88)); }); }
    if (A.porch === "timber") {   // a beam on corbels
      sbQ(F0, 0.02, w - 0.02, 0.014, yh, yh + 0.34, K.wood); ertFine(s, () => { for (const [t0, t1] of posts) { const m = (t0 + t1) / 2, x = Math.min(0.75, half * 0.5), l = Math.max(m - x, m < D ? 0.02 : D + E!.lane + 0.14), r = Math.min(m + x, m < D ? D - E!.lane - 0.14 : w - 0.02); sbSlope(F0, [l, 0.012, yh], [r, 0.012, yh], [t1, 0.012, yh - 0.3], [t0, 0.012, yh - 0.3], [0, 1, 0], shade(K.wood, 1.15)); } });
    } else if (A.porch === "arch") for (const [t0, t1] of bays) {
      const mid = t0 < D && t1 > D, r = Math.min((t1 - t0) / 2, yh - (mid ? E!.top + 0.24 : SB_G + 1.9), 1.7); if (r < 0.15) continue; const seg = A.wedge === undefined ? 4 : 7, m = s.mark(); sbArch(F0, t0, t1, yh - r, r, yh, 0, c, seg); if (bays.length > (seg > 4 ? 4 : 6)) s.fineFrom(m);
      ertFine(s, () => { const at = (i: number, o: number): SbP3 => { const f = Math.PI * i / seg; return [(t0 + t1) / 2 - Math.cos(f) * (t1 - t0) / 2, o, yh - r + Math.sin(f) * r]; }; for (let i = 0; i < seg; i++) sbSlope(F0, at(i, 0), at(i + 1, 0), at(i + 1, -pd), at(i, -pd), [Math.cos(Math.PI * (i + 0.5) / seg), 0, -1], shade(c, 0.75)); const th = Math.min(0.42, pw / 2 - 0.01, t0 - 0.02, w - t1 - 0.02); if (A.wedge !== undefined && th > 0.12) ertWedges(F0, (t0 + t1) / 2, yh - r, (t1 - t0) / 2, r, th, 0.014, A.wedge, lerpColor(c, K.white, 0.7)); });
    }
  }
  for (const q of fr) if (q) { const F = ertFace(K, R, q); sbQ(F, 0, F.L, 0, SB_G, y1, c); if (A.side) niches(F); else openings(F, [[g + 0.8, F.L - 0.6]], 0); }
  for (const q of [1, 2]) if (b.flank[q - 1] === "gap") ertGap(K, ertFace(K, R, q), SB_G, 1, y1 - SB_G - 0.6, g);
  // The roof lies inside the walls: level with their tops, its edge would draw as a dashed line under the storey above. At the back and beside a neighbour a strip in the wall's shade
  // covers the few centimetres by which the storeys above stand back.
  sbFlat(F0, 0.004, w - 0.004, -K.d + 0.004, -0.004, y1 - 0.04, K.roof); const rim = shade(c, 0.8), z = 0.09; sbFlat(F0, 0, w, -K.d, z - K.d, y1 - 0.004, rim);
  for (const q of [1, 2]) if (!fr.includes(q)) sbFlat(F0, q === 1 ? 0 : w - z, q === 1 ? z : w, z - K.d, -g - 0.1, y1 - 0.004, rim); return y1;
}
// Pots of colour and a bench of earth before a front that stands back from the pavement, clear of the way in.
function ertYard(K: ErtKit) {
  const { b, s, w } = K; if (b.n0 < 1.2) return; const F = sbFace(b, s, K.R, 0), E = entryOf(b), D = b.door - K.R.a0, half = (E ? E.keep[1] - b.door : 1.2) + 0.6;
  ertFine(s, () => { for (const [p, q, e] of [[0.4, D - half, 0], [D + half, w - 0.4, 1]] as const) { if (q - p < 1.8) continue; const l = Math.min(q - p, 6), t0 = e ? p : q - l, o = Math.min(b.n0 - 0.25, 1.1); ertBox(F, t0, t0 + l, SB_G, SB_G + 0.5, o - 0.34, o, shade(b.wall, 0.95), true); ertPlants(K, F, t0, t0 + l, o - 0.7, SB_G, sbRound(l / 2, 1, 3)); } });
}

// ---- storeys of decks -----------------------------------------------------------------------------------------
// `n` storeys of rooms over P behind open decks `g` deep: posts or thick piers, k bays, a floor's edge and a rail at each storey.
interface ErtDecks { g: number; k: number; post: number; pw: number; rail: number; solid?: boolean; arch?: boolean; back: number; glass: SbCrop; ends?: number; roof?: number; c: number }
function ertDecks(K: ErtKit, P: SbRect, y0: number, n: number, fh: number, o: ErtDecks): number {
  const { s } = K, y1 = y0 + n * fh, F = ertFace(K, P, 0), L = F.L, e = o.ends ?? 0.35, p = (L - 2 * e) / o.k;
  ertTier(K, { ...P, n0: P.n0 + o.g }, y0, n, fh, (G, y, m, h) => { const k = G.which ? sbRound(G.L / 3.8, 1) : o.k, a = G.which ? 0.4 : e, q = (G.L - 2 * a) / k; for (let i = 0; i < k; i++) { const x = Math.min(q * 0.65, G.which ? 1.3 : 1.7); sbQ(G, a + q * (i + 0.5) - x / 2, a + q * (i + 0.5) + x / 2, 0.02, y, y + m * h, shade(o.back, 1.05), o.glass[0], K.cell + i * 3 + G.which + o.glass[1] / 128, (o.glass[3] - o.glass[1]) / 128, 0, m); } }, { c: o.back, plain: true, ph: 0.4 });
  for (const [t, z, h] of [[0.005, e, 1], [L - 0.005, L - e, -1]] as const) { sbQ(F, Math.min(t, z), Math.max(t, z), 0, y0, y1, o.c); sbWall(F, t, -o.g - 0.3, t, 0, -h, 0, y0, y1 + 0.3, o.c); ertFine(s, () => sbWall(F, z, -o.g, z, 0, h, 0, y0, y1, shade(o.c, 0.85))); }
  for (let f = 0; f <= n; f++) {
    const y = y0 + f * fh; sbQ(F, f && f < n ? e : 0.005, f && f < n ? L - e : L - 0.005, 0.02, y - (f ? 0.24 : 0), y + (f === n ? 0.3 : 0.08), f === n ? o.roof ?? o.c : o.c);
    if (f === n) { sbFlat(F, 0.005, L - 0.005, -o.g - 0.2, 0.02, y + 0.3, K.roof); ertDown(F, e, L - e, -o.g, 0, y - 0.24, ERT_CREAM, true); break; }
    if (f) ertDown(F, e, L - e, -o.g, 0, y - 0.24, ERT_CREAM, true); ertFine(s, () => sbFlat(F, e, L - e, -o.g, 0.02, y + 0.08, shade(o.back, 0.85)));
    if (o.solid) sbQ(F, e, L - e, -0.02, y + 0.08, y + 1, o.rail); else { sbQ(F, e, L - e, -0.03, y + 0.86, y + 1, o.rail); ertFine(s, () => { sbQ(F, e, L - e, -0.03, y + 0.3, y + 0.38, o.rail); sbQ(F, e, L - e, -0.03, y + 0.56, y + 0.64, o.rail); }); }
  }
  for (let i = 1; i < o.k; i++) { const t = e + p * i; sbQ(F, t - o.pw / 2, t + o.pw / 2, 0, y0 + 0.08, y1 - 0.24, o.post); ertFine(s, () => { for (const h of [-1, 1]) sbWall(F, t + h * o.pw / 2, o.pw > 0.5 ? -o.g : -0.25, t + h * o.pw / 2, 0, h, 0, y0 + 0.08, y1 - 0.24, shade(o.post, 0.88)); }); }
  if (o.arch) ertFine(s, () => { for (let f = 0; f < n; f++) for (let i = 0; i < o.k; i++) { const a = e + p * i + (i ? o.pw / 2 : 0), z = e + p * (i + 1) - (i < o.k - 1 ? o.pw / 2 : 0), yt = y0 + (f + 1) * fh - 0.24; sbArch(F, a, z, yt - 0.75, 0.75, yt, -0.006, o.post, o.k * n > 12 ? 2 : 4); } });
  return y1;
}
// Sloped glass over t0..t1, from (o0, y0) at its foot to (o1, y1) at its head: `cols` by `rows` panes, which bars divide into lights about 1.5 m wide. A few lights
// have a blind drawn, which a lamp behind it warms after dark.
function ertSlant(K: ErtKit, F: SbFace, t0: number, t1: number, o0: number, y0: number, o1: number, y1: number, cols: number, rows: number, frame: number) {
  const h: SbP3 = [0, y1 - y0, o0 - o1], at = (t: number, v: number, u = 0): SbP3 => [t, o0 + (o1 - o0) * v + u, y0 + (y1 - y0) * v], l = Math.hypot(...h); ertSlope(F, at(t0, 0), at(t1, 0), at(t1, 1), at(t0, 1), h, frame); const p = (t1 - t0) / cols, e = 0.07, x = e / l, up = 0.03;
  const patch = (a: number, z: number, v0: number, v1: number, u: number, c: number, tag = -1) => ertSlope(F, at(a, v0, u), at(z, v0, u), at(z, v1, u), at(a, v1, u), h, c, tag);
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) patch(t0 + p * i + e, t0 + p * (i + 1) - e, j / rows + x, (j + 1) / rows - x, up, [0x4f7387, 0x5d8598, 0x43657a, 0x6b95a6, 0x557b8e][Math.floor(K.M(300 + i * 11 + j) * 5)]);
  const m = sbRound(p / 1.5, 1), k = sbRound(l / rows / 1.9, 1), P = p / m, V = 1 / (rows * k), b = 0.045;
  for (let i = 0; i < cols * m; i++) for (let j = 0; j < rows * k; j++) { const q = K.M(340 + i * 13 + j * 5 + Math.round(y0) * 3 + Math.round(t0) * 17); if (q < 0.12) patch(t0 + P * i + 0.13, t0 + P * (i + 1) - 0.13, V * j + 0.13 / l, V * (j + 1) - 0.13 / l, up + 0.013, [0xb8803c, 0xa06c38, 0xc89450][Math.floor(q * 25)], ERT_SHINE); }
  ertFine(F.s, () => { for (let i = 1; i < cols * m; i++) if (i % m) patch(t0 + P * i - b, t0 + P * i + b, 0, 1, up + 0.026, frame); for (let j = 1; j < rows * k; j++) if (j % k) patch(t0, t1, V * j - b / l, V * j + b / l, up + 0.039, frame); });
}

// ---- 1881 to 1914: the bathing palaces --------------------------------------------------------------------------------
// Domes, striped arches and great half-round windows. Its model picks one great dome over low wings, twin domed towers either side of a curved gable, a
// row of domes over a striped wall, a minaret beside two storeys of arches, a tiled roof with a belvedere, one huge fan window between pylons, or an
// eight-sided hall.
export const ertBathhouse: SbDraw = (b, _g, s, rnd) => {
  const K = ertStart(b, s, rnd), { M, Mi, R, w, d, white, paint, flip } = K, kind = Mi(1, 7), up = b.floors - 1, fh = 3.7, wall = lerpColor(b.wall, white, 0.08), dome = M(2) < 0.6 ? paint : b.roof, band = M(3) < 0.5 ? paint : lerpColor(b.roof, b.wall, 0.3);
  const W: ErtWin = { w: 1.3, h: 1.9, pitch: 3.2, glass: ERT_PANES, fr: white, arch: true }, y1 = ertGround(K, { gh: 4.8, head: 4, c: wall, porch: "arch", pitch: [3, 3.6, 4.4][Mi(4, 3)], pw: 0.8, win: W, wedge: band }), H = up * fh, X = (p: number, q: number): [number, number] => (flip ? [w * (1 - q), w * (1 - p)] : [w * p, w * q]);
  const block = (p: number, q: number, n0: number, n1: number, f: number, o: Partial<ErtBlock> = {}): ErtBlock => { const [t0, t1] = X(p, q); return { t0, t1, n0, n1, f, c: wall, ph: 0.7, r: 0.12, ...o }; };
  const lines = (F: SbFace, ys: number[], t0 = 0.03, t1 = F.L - 0.03) => { for (const y of ys) sbQ(F, t0, t1, 0.013, y, y + 0.32, band); };
  const mid = (P: SbRect) => [(P.a0 + P.a1) / 2, (P.n0 + P.n1) / 2] as const;
  if (kind === 0) {
    const e = w > 22 ? 0.26 : 0.18, D = Math.min(d - 1, w * (1 - 2 * e)), L = ertPile(K, y1, fh, [block(0, e, 0.9, d, Math.max(0.35, up - 1)), block(1 - e, 1, 0.9, d, Math.max(0.35, up - 1)), block(e, 1 - e, 0, d, up, { bare: true })], W), C = L[2], r = Math.min(w * (0.5 - e) * 0.82, D * 0.42);
    for (const [i, q] of [[2, 0]] as const) { const F = L[i].F; ertFan(F, F.L / 2, y1 + 0.5, Math.min(F.L * 0.34, H - 0.6 > 1.2 ? H - 0.6 : 1.6), 0, white); lines(F, [y1 + 0.02, C.y - 0.1]); void q; }
    const [a, n] = [mid(C.P)[0], C.P.n0 + D * 0.5]; ercDome(b, s, a, n, C.y + 0.4, r, r * 0.95, dome, white, 10, 0.4); for (const S of L.slice(0, 2)) { const [x, z] = [mid(S.P)[0], S.P.n0 + Math.min(d * 0.3, w * e * 0.5) + 0.4], q = Math.min(w * e * 0.34, 1.9); ercDome(b, s, x, z, S.y + 0.5, q, q * 0.9, dome, white, 6, 0.5); }
    ertFinial(K, a, n, C.y + 0.7 + r * 0.95);
  } else if (kind === 1) {
    const t = Math.max(3.2, Math.min(5.6, w * 0.2)), e = t / w, L = ertPile(K, y1, fh, [block(e, 1 - e, 0.7, d, up, { cols: sbRound((w - 2 * t) / 3.9 / K.wide, 1) }), block(0, e, 0, t, up + 0.7, { cols: 1, plain: true, ph: 3.6 }), block(1 - e, 1, 0, t, up + 0.7, { cols: 1, plain: true, ph: 3.6 }), block(0, e, t - 0.4, d, Math.max(0.3, up - 0.5), { bare: true, plain: true }), block(1 - e, 1, t - 0.4, d, Math.max(0.3, up - 0.5), { bare: true, plain: true })], W), F = L[0].F;
    ercGable(F, ercCurve(F.L * 0.16, F.L * 0.84, L[0].y + 0.65, Math.min(3, w * 0.12)), L[0].y + 0.3, 0.02, wall); ertHalf(F, F.L / 2, L[0].y + 0.75, Math.min(0.75, w * 0.05), 0.04, ERT_GLOW, 6, ERT_SHINE); lines(F, [y1 + 0.05]);
    for (const T of L.slice(1, 3)) { lines(T.F, [y1 + fh * 0.98, T.y - 0.1]); ertBelfry(K, T.P, T.y + 0.7, 2.9, "dome", wall, false); }
  } else if (kind === 2) {
    const k = sbRound(w / 8, 2, 4), L = ertPile(K, y1, fh, [block(0, 1, 0, d, up, { bare: "all" })], W), F = L[0].F, p = w / k, yt = L[0].y + 0.7, n = sbRound((H + 0.4) / 0.95, 3, 9);
    for (const q of K.fr) { const G = ertFace(K, L[0].P, q); for (let i = 0; i < n; i++) { const m = s.mark(), h = (H + 0.3) / n; sbQ(G, 0.14, G.L - 0.14, 0.013, y1 + 0.1 + h * i, y1 + 0.1 + h * (i + 0.5), band); if (i % 2) s.fineFrom(m); } const j = q ? sbRound(G.L / 4, 1) : k * 2; for (let i = 0; i < j; i++) ertTall(K, G, G.L * (i + 0.5) / j, y1 + 0.8, Math.min(1.7, G.L / j * 0.5), Math.max(2.3, H - 1.3), white, i); }
    ertCrest(K, F, 0.2, F.L - 0.2, yt, 0.6, white); for (let i = 0; i < k; i++) { const r = Math.min(p * 0.36, d * 0.3, 3.2), big = k === 3 && i === 1 ? 1.25 : 1; ercDome(b, s, R.a0 + p * (i + 0.5), R.n0 + d * 0.34, yt - 0.35, r * big, r * big * 1.05, dome, white, 8); }
  } else if (kind === 3) {
    const t = Math.max(3, Math.min(4.6, w * 0.17)), e = t / w, L = ertPile(K, y1, fh, [block(0, e, 0, t, up + 1.4, { bare: true, ph: 0.2 }), block(e, 1, 1.8, d, up, { c: shade(wall, 0.84) }), block(0, e, t - 0.4, d, up - 0.4, { bare: true, plain: true })], W), T = L[0], B = L[1], F = { ...ertFace(K, { ...B.P, a0: R.a0 + (flip ? 0 : t), a1: R.a1 - (flip ? t : 0), n0: R.n0 }, 0) }, k = sbRound(F.L / 3.2 / K.wide, 2, 7), p = F.L / k;
    for (let f = 0; f < up; f++) { const y = y1 + f * fh, yt = y + fh - 0.55; ertEdge(F, 0, F.L, y, 0.8, wall); for (let i = 0; i <= k; i++) { const m = p * i; sbQ(F, Math.max(0, m - 0.2), Math.min(F.L, m + 0.2), 0, y + 0.8, yt, white); } sbQ(F, 0, F.L, 0, yt, y + fh + (f === up - 1 ? 0.7 : 0), wall); ertDown(F, 0, F.L, -1.8, 0, yt, ERT_CREAM); ertFine(s, () => { for (let i = 0; i < k; i++) { const a = p * i + (i ? 0.2 : 0.2), z = p * (i + 1) - 0.2; sbArch(F, a, z, yt - 1, 0.95, yt, -0.004, wall, 5); if (k < 6) ertWedges(F, (a + z) / 2, yt - 1, (z - a) / 2, 0.95, 0.19, 0.013, band, white, 5); } }); const o = flip ? 0 : F.L; sbWall(F, o, -1.9, o, 0, flip ? -1 : 1, 0, y, y + fh + (f === up - 1 ? 0.7 : 0), wall); const i0 = flip ? 0.02 : F.L - 0.02; sbWall(F, i0, -1.9, i0, 0, flip ? 1 : -1, 0, y, yt, shade(wall, 0.82)); }
    if (up) sbFlat(F, 0, F.L, -2, 0, B.y + 0.715, shade(wall, 1.06)); for (const q of K.fr) lines(ertFace(K, T.P, q), Array.from({ length: Math.max(1, Math.ceil((T.y - 1.5 - y1) / 1.4)) }, (_, i) => y1 + 0.9 + 1.4 * i), 0.14, ertFace(K, T.P, q).L - 0.14); ertBelfry(K, { a0: T.P.a0 + 0.35, a1: T.P.a1 - 0.35, n0: T.P.n0 + 0.35, n1: T.P.n1 - 0.35 }, T.y + 0.19, 3, "dome", wall);
    const r = Math.min(3.4, (w - t) * 0.2, d * 0.28); ercDome(b, s, (B.P.a0 + B.P.a1) / 2, B.P.n0 + d * 0.32, B.y + 0.35, r, r * 0.8, dome, white, 8, 0.35);
  } else if (kind === 4) {
    const L = ertPile(K, y1, fh, [block(0, 1, 0, d, up, { ph: 0.15, cols: sbRound(w / 3.4 / K.wide, 2) })], W), F = L[0].F, y = L[0].y + 0.15, over = Math.min(0.7, F.high), Q = { a0: R.a0 - (K.fr.includes(1) ? over : 0), a1: R.a1 + (K.fr.includes(2) ? over : 0), n0: R.n0 - over, n1: R.n1 + 0.035 }, h = Math.min(3.2, d * 0.16), G = sbFace(b, s, Q, 0), tile = 0xb4553a;
    for (const q of [0, 1, 2, 3]) { const Z = sbFace(b, s, Q, q); sbQ(Z, 0, Z.L, 0, y, y + 0.2, K.wood); } sbFlat(G, 0, G.L, -(Q.n1 - Q.n0), 0, y, shade(white, 0.85), -1); sbHip(b, s, Q, y + 0.2, h, tile, 0.42); lines(F, [y - 0.8]); ercBeams(F, 0.2, F.L - 0.2, y - 0.14, 0.55, K.wood, Math.max(1.3, F.L / 8));
    const x = Math.min(2.4, w * 0.13), c = w / 2 + (M(6) < 0.5 ? 0 : (flip ? -1 : 1) * w * 0.22), T = { a0: R.a0 + c - x, a1: R.a0 + c + x, n0: R.n0 + d * 0.3, n1: R.n0 + d * 0.3 + 2 * x }; ertBelfry(K, T, y + 0.4, h + 2.6, "hip", wall);
  } else if (kind === 5) {
    const t = Math.max(1.8, w * 0.13), e = t / w, r = Math.min(w * (0.5 - e) - 0.7, H + 1.6), L = ertPile(K, y1, fh, [block(0, e, 0, 3, up + 0.9, { bare: true }), block(1 - e, 1, 0, 3, up + 0.9, { bare: true }), block(e, 1 - e, 0.6, d, up, { bare: true }), block(0, e, 2.6, d, up - 0.5, { bare: true, plain: true }), block(1 - e, 1, 2.6, d, up - 0.5, { bare: true, plain: true })], W), F = L[2].F, y = L[2].y + 0.7, top = Math.max(y + 0.4, y1 + 0.7 + r * 1.16 + 0.7), line = ercSteps(0.32, F.L - 0.32, y + 0.02, top - y, 3, 0.36);
    ercGable(F, line, y - 0.5, 0.012, wall); ertFan(F, F.L / 2, y1 + 0.6, r, 0.014, band); lines(F, [y1 + 0.05]);
    for (const T of L.slice(0, 2)) { lines(T.F, [y1 + 0.5, T.y - 0.4], 0.14, T.F.L - 0.14); const [a, n] = mid(T.P), q = Math.min(t * 0.42, 1.25); ercDome(b, s, a, n, T.y + 0.5, q, q * 1.3, dome, white, 6, 0.5); ertTall(K, T.F, T.F.L / 2, y1 + 1.4, 0.8, Math.max(1.8, H - 0.6), band, 3); }
  } else {
    const r = Math.min(w * 0.3, d * 0.36, 6), c = w > 24 ? (flip ? w - r - 1.2 : r + 1.2) : w / 2, L = ertPile(K, y1, fh, [block(0, 1, 0, d, Math.max(0.3, up - 1))], W), F = L[0].F, P = ertOct(c, -r - 0.8, r), y = L[0].y, h = (up > 1 ? 1 : 0.6) * fh + 1.6;
    ertDrum(F, P, y, y + h, wall, null); for (const i of [6, 7, 0, 1]) { const [p, q] = [P[i], P[(i + 1) % 8]], G: SbFace = { ...F, a: F.a + p[0], n: F.n - p[1], da: (q[0] - p[0]), dn: -(q[1] - p[1]), oa: 0, on: 0, L: 1 }, len = Math.hypot(q[0] - p[0], q[1] - p[1]); G.da /= len; G.dn /= len; G.oa = G.dn; G.on = -G.da; if (G.oa * ((p[0] + q[0]) / 2 - c) - G.on * ((p[1] + q[1]) / 2 + r + 0.8) < 0) { G.oa = -G.oa; G.on = -G.on; } G.L = len; ertFan(G, len / 2, y + 1.2, Math.min(len * 0.36, h - 1.9), 0, white); }
    ertDrum(F, ertOct(c, -r - 0.8, r + 0.25), y + h - 0.35, y + h, band, shade(wall, 1.05)); const [a, n] = [R.a0 + c, R.n0 + r + 0.8]; ercDome(b, s, a, n, y + h - 0.02, r * 0.92, r * 0.75, dome, white, 8); ertFinial(K, a, n, y + h + 0.3 + r * 0.75); ertCrest(K, F, 0.2, F.L - 0.2, y + 0.7, 0.5, white); if (w > 24) { const [q0, q1] = flip ? [w * 0.1, w * 0.4] : [w * 0.6, w * 0.9]; ertPorch(K, { ...F, high: 0 }, q0, q1, -1, y + 0.02, 2.9, 3, -4); }
  }
  ertYard(K);
};
// A tall arched window from y up `h`, in a painted frame.
function ertTall(K: ErtKit, F: SbFace, t: number, y: number, w: number, h: number, fr: number, cell: number) { const r = w / 2; sbPic(F, t - r, t + r, 0.032, y, y + h - r, ERT_PANES, 0xffffff, K.cell + cell); ertHalf(F, t, y + h - r, r, 0.032, ERT_DARK, 5); ertFine(F.s, () => { sbQ(F, t - r - 0.13, t + r + 0.13, 0.02, y - 0.13, y + h - r, fr); ertHalf(F, t, y + h - r, r + 0.13, 0.02, fr, 5); }); }
// A ball and a spike on a dome.
const ertFinial = (K: ErtKit, a: number, n: number, y: number) => ertFine(K.s, () => { const F = sbFace(K.b, K.s, K.R, 0), [x, z] = sbPt(F, a - K.R.a0, K.R.n0 - n); K.s.cone(x, y + 0.7, z, 0.22, 1.5, 0xd8a848, 4); });
// A row of stepped teeth along a parapet.
const ertCrest = (K: ErtKit, F: SbFace, t0: number, t1: number, y: number, h: number, c: number) => ertFine(K.s, () => { const n = sbRound((t1 - t0) / 1.5, 3, 16), p = (t1 - t0) / n; for (let i = 0; i < n; i++) { const t = t0 + p * (i + 0.5); for (const k of [1, -1]) { sbWall(F, t - 0.42, k > 0 ? -0.26 : -0.5, t + 0.42, k > 0 ? -0.26 : -0.5, 0, k, y - 0.05, y + h * 0.5, c); sbTri(F, [t - 0.42, k > 0 ? -0.26 : -0.5, y + h * 0.5], [t + 0.42, k > 0 ? -0.26 : -0.5, y + h * 0.5], [t, k > 0 ? -0.26 : -0.5, y + h * 1.15], [0, k, 0], c); } } });

// ---- 1892 to 1930: the sanatoria ------------------------------------------------------------------------------------------
// Tiers of open porches where the sick slept in the dry air. Its model picks white timber either side of a gabled middle, arches between two solid ends, a
// tower at one end, porches that step back storey by storey, two hipped pavilions, or a high middle with low wings.
export const ertSanatorium: SbDraw = (b, _g, s, rnd) => {
  const K = ertStart(b, s, rnd), { M, Mi, R, w, d, white, paint, flip, wood } = K, kind = Mi(1, 6), up = b.floors - 1, fh = 3.3, wall = b.wall, timber = M(2) < 0.7 ? white : lerpColor(paint, white, 0.35), W: ErtWin = { w: 1.05, h: 1.75, pitch: 3, glass: ERT_CASE, fr: timber, strip: true };
  const y1 = ertGround(K, { gh: 4.3, porch: kind === 1 || kind === 5 ? "arch" : "pier", pitch: 3.6, pw: 0.65, win: W }), at = (p: number, q: number): SbRect => (flip ? { ...R, a0: R.a1 - q, a1: R.a1 - p } : { ...R, a0: R.a0 + p, a1: R.a0 + q });
  const skin = (n = 0, c = wall): ErtSkin => (F, y, m, h) => { if (m < 1) return; const k = n && !F.which ? n : sbRound(F.L / W.pitch, 1), p = F.L / k; for (let i = 0; i < k; i++) for (let f = 0; f < m; f++) ertHole(K, F, p * (i + 0.5), y + f * h + 0.9, W.w, W.h, W, c, i + f * 5); };
  const decks = (P: SbRect, n: number, y = y1, arch = false): number => { const l = P.a1 - P.a0; return n < 1 ? y : ertDecks(K, P, y, n, fh, { g: 1.9, k: sbRound(l / (arch ? 3 : 2.7) / K.wide, 1, 7), post: arch ? wall : timber, pw: arch ? 0.5 : 0.17, rail: timber, arch, back: arch ? shade(wall, 0.92) : wall, glass: ERT_SASH, c: arch ? wall : timber, ends: arch ? 0.5 : 0.16, roof: arch ? wall : timber }); };
  if (kind === 0) {
    const cw = Math.max(4.4, w * 0.26), a = (w - cw) / 2, C = { ...at(a, a + cw), n1: R.n0 + d * 0.8 }; decks({ ...at(0, a), n0: R.n0 + 0.5 }, up); decks({ ...at(a + cw, w), n0: R.n0 + 0.5 }, up); const y = ertTier(K, C, y1, up, fh, skin(2), { ph: 0.5 }), F = ertFace(K, C, 0);
    ercGable(F, M(3) < 0.5 ? ercCurve(0.05, cw - 0.05, y + 0.52, cw * 0.36) : ercSteps(0.05, cw - 0.05, y + 0.52, cw * 0.34, 3, 0.34), y + 0.1, 0.014, wall); ertArchHole(F, cw / 2, y + 0.45, 1, 1.4, 0.04, 0xd9964e);
  } else if (kind === 1) {
    const e = Math.max(3.2, w * 0.17), y = decks({ ...at(e, w - e), n0: R.n0 + 0.4 }, up, y1, true); for (const [i, P] of [at(0, e), at(w - e, w)].entries()) { const yt = ertTier(K, P, y1, up, fh, skin(1), { ph: 1.2 }), F = ertFace(K, P, 0); ertFine(s, () => ertSun(F, e / 2, yt + 0.62, 0.42, 0.02, paint)); void i; } const F = ertFace(K, at(e, w - e), 0); sbBlock(b, s, R.a0 + w * 0.4, R.a0 + w * 0.6, R.n0 + 4, R.n0 + 8, y, y + 2.6, shade(wall, 1.05)); void F;
  } else if (kind === 2) {
    const e = Math.max(3.6, Math.min(5.4, w * 0.22)), T = { ...at(0, e), n1: R.n0 + e }, own = skin(1), y = ertTier(K, T, y1, up + 1, fh, (F, y0, m, h) => (F.which === (flip ? 1 : 2) ? own(F, y0 + up * h, m - up, h) : own(F, y0, m, h)), { ph: 0.4 }); decks({ ...at(e, w), n0: R.n0 + 0.5 }, up); if (e < d - 2) ertTier(K, { ...at(0, e), n0: R.n0 + e - 0.4 }, y1, up, fh, (F, y, m, h) => { if (!K.fr.includes(F.which)) return; const k = sbRound(F.L / 3.6, 1); for (let i = 0; i < k; i++) for (let f = 0; f < m; f++) ertHole(K, F, F.L * (i + 0.5) / k, y + f * h + 0.85, W.w, W.h, W, wall, i + f * 5); }, { plain: true, ph: 0.4 }); ertBelfry(K, { a0: T.a0 + 0.3, a1: T.a1 - 0.3, n0: T.n0 + 0.3, n1: T.n1 - 0.3 }, y + 0.4, 2.8, M(3) < 0.5 ? "hip" : "step", wall);
  } else if (kind === 3) {
    let y = y1; const st = Math.min(1.83, (d - 6) / Math.max(1, up)); for (let f = 0; f < up; f++) { const e = f * Math.min(1.6, w * 0.05), P = { ...at(e, w - e), n0: R.n0 + 0.3 + st * f }; y = decks(P, 1, y1 + f * fh); } const x = Math.min(5, w * 0.3), P = { ...at(w / 2 - x / 2, w / 2 + x / 2), n0: R.n0 + Math.min(d - 4, st * up + 2.4) }, z = ertTier(K, P, y, 1, 2.8, skin(1)); ertPorch(K, ertFace(K, P, 0), 0, x, 1.6, y + 0.02, 2.5, 2); void z;
  } else if (kind === 4) {
    const e = Math.max(4, w * 0.24); decks({ ...at(e, w - e), n0: R.n0 + 1.2 }, up); const own = skin(e > 6 ? 2 : 1); /* The ends have no windows on their inner sides, which stand against the galleries. */ for (const [i, P] of [at(0, e), at(w - e, w)].entries()) { const y = ertTier(K, P, y1, up, fh, (F, y0, m, h) => { if (F.which !== ((i === 0) !== flip ? 2 : 1)) own(F, y0, m, h); }, { ph: 0.1 }), F = ertFace(K, P, 0), o = Math.min(0.6, F.high), Q = { a0: P.a0 - (ertFlush(b, P, 0) ? 0 : 0.5), a1: P.a1 + (ertFlush(b, P, 1) ? 0 : 0.5), n0: P.n0 - o, n1: P.n1 + 0.035 }, G = sbFace(b, s, Q, 0); for (const q of [0, 1, 2, 3]) { const Z = sbFace(b, s, Q, q); sbQ(Z, 0, Z.L, 0, y + 0.1, y + 0.32, timber); } sbFlat(G, 0, G.L, -(Q.n1 - Q.n0), 0, y + 0.1, shade(timber, 0.85), -1); sbHip(b, s, Q, y + 0.32, e * 0.42, lerpColor(b.roof, 0x8c4632, 0.65), 0.1); }
  } else {
    const e = w * 0.3, hi = Math.max(1, up), lo = Math.max(1, up - 1); decks({ ...at(0, e), n0: R.n0 + 1 }, lo); decks({ ...at(w - e, w), n0: R.n0 + 1 }, lo); const P = at(e, w - e), y = up ? decks(P, hi, y1, true) : y1; if (up) { ercBells(ertFace(K, { ...P, n0: P.n0 + 0.5 }, 0), (w - 2 * e) * 0.3, (w - 2 * e) * 0.7, y + 0.3, 2.6, 2, 0, wall); }
  }
  void wood; ertYard(K);
};

// ---- 1914 to 1946: the revival inns ------------------------------------------------------------------------------------------
// Earth piled in uneven steps, with timber porches on its terraces. Its model picks the pile out of eleven.
export const ertStepInn: SbDraw = (b, _g, s, rnd) => {
  const K = ertStart(b, s, rnd), { M, Mi, w, d, wood, paint, flip } = K, kind = Mi(1, 11), up = b.floors - 1, fh = 3.15, wall = b.wall, tone = (i: number) => shade(wall, [1, 1.05, 0.95, 1.02, 0.97][(i + b.model) % 5]);
  const W: ErtWin = { w: [0.95, 1.15, 1.35][Mi(2, 3)], h: [1.6, 1.35, 1.75][Mi(2, 3)], pitch: [2.9, 3.4, 3.9][Mi(3, 3)], glass: [ERT_DEEP, ERT_PANES, ERT_CASE][Mi(4, 3)], fr: M(5) < 0.65 ? paint : undefined, lintel: M(6) < 0.6 ? wood : undefined, strip: up > 3, loose: 0.17 };
  const y1 = ertGround(K, { porch: kind === 9 || M(7) < 0.3 ? "pier" : M(7) < 0.45 ? "arch" : "timber", pitch: [3.4, 4, 4.8][Mi(8, 3)], win: { ...W, strip: false } }), h = (k: number) => Math.max(1, Math.round(up * k)), X = (p: number, q: number): [number, number] => (flip ? [w * (1 - q), w * (1 - p)] : [w * p, w * q]);
  let z = 0; const B = (p: number, q: number, n0: number, n1: number, f: number, o: Partial<ErtBlock> = {}): ErtBlock => { const [t0, t1] = X(p, q); return { t0, t1, n0, n1: Math.max(n0 + 1.6, n1), f, c: tone(z++), ph: 0.5 + 0.4 * M(20 + z), ...o }; };
  const beams = (P: ErtPiled, out = 0.4) => ercBeams(P.F, 0.4, P.F.L - 0.4, P.y - 0.12, out, wood, Math.max(1.2, P.F.L / 6)), pile = (...l: ErtBlock[]) => ertPile(K, y1, fh, l, W), s1 = Math.min(2.4, d * 0.15), s2 = Math.min(5, d * 0.32), wide = w > 23;
  const porch = (P: ErtPiled, u0: number, u1: number, y: number, out: number) => ertPorch(K, P.F, P.F.L * u0, P.F.L * u1, out, y + 0.02, 2.75, sbRound(P.F.L * (u1 - u0) / 2.8, 1, 5));
  const balcony = (P: ErtPiled, u: number, f: number, l = 3) => { l = Math.min(l, P.F.L * 0.7); const t = P.F.L * (Math.min(P.k - 1, Math.floor(P.k * u)) + 0.5) / P.k; l = Math.min(l, P.F.L / P.k * 0.92); if (l > 1.6 && P.F.high > 0.4) ertBalcony(K, P.F, Math.max(0.2, t - l / 2), Math.min(P.F.L - 0.2, t + l / 2), y1 + f * fh + 0.1, 0.8, M(9) < 0.5 ? 2.5 : 0); };
  if (kind === 0) {   // a hill with its top in the middle
    const e = wide ? 0.16 : 0, m = wide ? 0.34 : 0.27, L = pile(B(m, 1 - m, s2, d, up), B(e, m, s1, d, h(0.66)), B(1 - m, 1, s1, d, wide ? h(0.66) : h(0.45)), B(m, 1 - m, 0, s2 + 0.4, h(0.35)), ...(wide ? [B(0, e, 0, d, h(0.3))] : [])); if (up > h(0.35)) porch(L[0], 0.08, 0.92, L[3].y, s2 * 0.62); beams(L[0]); beams(L[3]); if (up > 2) balcony(L[1], 0.5, 1);
  } else if (kind === 1) {   // steps down from a bell tower at one end
    const t = Math.max(4, Math.min(6.4, w * 0.24)) / w, L = pile(B(0, t, 0, w * t, up + 0.6, { cols: 1 }), B(t, t + (1 - t) * 0.4, s1 * 0.6, d, h(0.8)), B(t + (1 - t) * 0.4, t + (1 - t) * 0.75, 0, d, h(0.55)), B(t + (1 - t) * 0.75, 1, s1, d, h(0.3)), B(0, t, w * t - 0.4, d, h(0.6), { bare: true, plain: true })); ertBelfry(K, { a0: L[0].P.a0 + 0.35, a1: L[0].P.a1 - 0.35, n0: L[0].P.n0 + 0.35, n1: L[0].P.n1 - 0.35 }, L[0].y + 0.5, 3, M(10) < 0.5 ? "step" : "bells", tone(0)); beams(L[1]); beams(L[2]); balcony(L[2], 0.5, 0, 3.4);
  } else if (kind === 2) {   // a mission's two towers with a deep porch between them
    const t = Math.max(3.2, Math.min(5.4, w * 0.2)) / w, L = pile(B(0, t, 0, w * t + 1, up + 0.3, { cols: 1 }), B(1 - t, 1, 0.2, w * t + 1, up - (up > 2 ? 0.7 : 0), { cols: 1 }), B(t, 1 - t, s2, d, up), B(t, 1 - t, 0.9, s2 + 0.4, h(0.4)), B(0, t, w * t + 0.6, d, h(0.7), { bare: true, plain: true }), B(1 - t, 1, w * t + 0.6, d, h(0.6), { bare: true, plain: true })); if (up > h(0.4)) porch(L[2], 0.1, 0.9, L[3].y, s2 * 0.6); ercBells(L[2].F, L[2].F.L * 0.3, L[2].F.L * 0.7, L[2].y + 0.5, 2.7, w > 20 ? 3 : 2, -0.1, wall); for (const T of L.slice(0, 2)) beams(T); sbBlock(b, s, L[0].P.a0 + 0.7, L[0].P.a1 - 0.7, L[0].P.n0 + 0.7, L[0].P.n1 - 0.7, L[0].y, L[0].y + 1.5, tone(1));
  } else if (kind === 3) {   // two wings round a court on the terrace
    const q = 0.3, c = Math.min(d - 5, 5.6), L = pile(B(0, q, 0, d, h(0.8)), B(1 - q, 1, 0.3, d, h(0.55)), B(q, 1 - q, c, d, up)); ertEdge(ertFace(K, K.R, 0), Math.min(...X(q, 1 - q)), Math.max(...X(q, 1 - q)), y1, 0.7, wall); porch(L[2], 0.12, 0.88, y1, c * 0.55); beams(L[0]); beams(L[1]); beams(L[2]); balcony(L[0], 0.5, Math.min(1, h(0.8) - 1)); ertPlants(K, ertFace(K, K.R, 0), w * 0.34, w * 0.66, -1.1, y1, 2, 1.3);
  } else if (kind === 4) {   // a hill town: many small masses
    const cut = [0, 0.18, 0.41, 0.58, 0.8, 1], use = wide ? cut : [0, 0.3, 0.62, 1], hs = [0.35, 0.85, 0.6, 1, 0.5], L = pile(...use.slice(1).map((q, i) => B(use[i], q, [0, s1, 0.5, s2, 0.9][i], d, h(hs[i]))), B(use[wide ? 3 : 1], use[wide ? 4 : 2], wide ? 0.2 : 0, wide ? s2 + 0.4 : s1 + 0.4, h(0.3))); L.slice(0, 3).forEach((P) => beams(P)); sbBlock(b, s, L[1].P.a0 + 1, L[1].P.a0 + 3, L[1].P.n0 + 3, L[1].P.n0 + 5, L[1].y, L[1].y + 2, tone(2)); if (wide) porch(L[3], 0.1, 0.9, L[5].y, s2 * 0.55);
  } else if (kind === 5) {   // a long mass with a gallery of timber under its roof
    const e = 0.72, L = pile(B(0, e, 0.5, d, h(0.8)), B(e, 1, 0, Math.min(d, w * 0.3 + 2), up + 0.5, { cols: 1 })), F = L[0].F, y = L[0].y - fh; if (h(0.8) > 0) { const o = Math.min(0.84, F.high - 0.02); if (y + 0.1 > SB_LOW) { ertBalcony(K, F, 0.5, F.L - 0.5, y + 0.1, o, 0); ercPortal(F, 0.4, F.L - 0.4, 0, o, y + 0.16, y + 2.9, sbRound(F.L / 2.6, 2, 7), wood, K.roof); ertDown(F, 0.45, F.L - 0.45, 0.02, o - 0.03, y + 2.72, ERT_CREAM); } } beams(L[1]); sbBlock(b, s, L[1].P.a0 + 0.8, L[1].P.a1 - 0.8, L[1].P.n0 + 0.8, L[1].P.n1 - 0.8, L[1].y, L[1].y + 1.4, tone(2)); sbBlock(b, s, L[0].P.a0 + 1.4, L[0].P.a0 + 2.4, L[0].P.n0 + 4, L[0].P.n0 + 5, L[0].y, L[0].y + 2.4, tone(1));
  } else if (kind === 6) {   // each storey further back, and a tower through them all
    const n = Math.min(4, up), st = Math.min(2.3, (d - 5) / n), f = (i: number) => Math.max(i + 1, Math.round(up * (i + 1) / n)), t = Math.max(3.4, w * 0.18) / w, L = pile(...Array.from({ length: n }, (_, i) => B(t, 1 - 0.05 * i, st * i, i === n - 1 ? d : st * (i + 1) + 0.4, f(i))), B(0, t, 0.4, d * 0.6, up + 0.9, { cols: 1 })); for (let i = 1; i < n; i++) if (f(i) > f(i - 1)) porch(L[i], i % 2 ? 0.08 : 0.4, i % 2 ? 0.6 : 0.92, L[i - 1].y, st * 0.72); beams(L[0]); beams(L[n]);
  } else if (kind === 7) {   // a curved bell gable on a high middle
    const m = 0.3, L = pile(B(m, 1 - m, 0, d, up), B(0, m, s1, d, h(0.6)), B(1 - m, 1, s1 * 0.6, d, h(0.75))), F = L[0].F, r = Math.min(3.6, F.L * 0.34); ercGable(F, ercCurve(0.32, F.L - 0.32, L[0].y + 0.4, r), L[0].y + 0.2, 0.013, tone(0)); ertArchHole(F, F.L / 2, L[0].y + 0.35 + r * 0.2, Math.min(1.2, F.L * 0.14), r * 0.52, 0.03, 0xd9964e); beams(L[1]); beams(L[2]); balcony(L[0], 0.5, 0, 3.6); if (up > 3) balcony(L[0], 0.5, 2, 2.4);
  } else if (kind === 8) {   // a round tower beside its steps
    const r = Math.min(3.6, w * 0.15), e = 2 * r / w, L = pile(B(e * 0.8, 0.66, s1 + 0.5, d, h(0.8)), B(0.66, 1, 0, d, h(0.5)), B(e, 0.66, 0.3, s1 + 0.9, h(0.35)), B(0, e * 0.8, r + 0.6, d, h(0.6), { bare: true, plain: true })), F = ertFace(K, K.R, 0), c = flip ? w - r - 0.03 : r + 0.03, P = ertOct(c, -r - 0.02, r * 1.0), top = y1 + (up + 0.3) * fh; ertDrum(F, P, y1, top, tone(1), K.roof); ertDrum(F, ertOct(c, -r - 0.02, r * 0.82), top, top + 1, tone(2), K.roof);
    for (const i of [7]) { const [p, q] = [P[i], P[0]], G: SbFace = { ...F, a: F.a + Math.min(p[0], q[0]), n: F.n - p[1], L: Math.abs(q[0] - p[0]) }; for (let f = 0; f < up; f++) ertHole(K, G, G.L / 2, y1 + f * fh + 1, Math.min(W.w, G.L * 0.6), W.h, W, wall, f); ercBeams({ ...G, high: 0.45 }, 0.1, G.L - 0.1, top - 0.4, 0.4, wood, 0.8); } beams(L[0]); beams(L[1]); if (h(0.8) > h(0.35)) porch(L[0], 0.35, 0.95, L[2].y, s1 * 0.8);
  } else if (kind === 9) {   // a fort: leaning buttresses and a loggia cut in its top storey
    const L = pile(B(0.12, 0.88, 0.7, d, up, { bald: 1 }), B(0, 0.12 + 0.06, 0, d * 0.7, h(0.7)), B(0.82, 1, 0, d * 0.7, h(0.45))), F = L[0].F, y = L[0].y - fh + 0.35, k = sbRound(F.L / 3.1, 2, 6), p = (F.L - 1) / k; for (let i = 0; i < k; i++) { ertArchHole(F, 0.5 + p * (i + 0.5), y, p * 0.72, fh - 0.75, 0.06, 0x8a5a34); } for (let i = 0; i <= k; i += 2) ertButtress(F, Math.max(0.35, 0.5 + p * i - 0.5), Math.min(F.L - 0.35, 0.5 + p * i + 0.5), y1, y - 0.3, 0.68, 0.2, tone(2)); beams({ ...L[0] }, 0.5);
  } else {   // two high masses of unlike height with a low one between
    const L = pile(B(0, 0.36, 0.4, d, up), B(0.64, 1, 0, d, h(0.72)), B(0.36, 0.64, s2, d, h(0.5)), B(0.36, 0.64, 0.8, s2 + 0.4, 0.05, { ph: 0.75, bare: true })); porch(L[2], 0.02, 0.98, y1, s2 * 0.7); ercGable(L[0].F, ercSteps(0.32, L[0].F.L - 0.32, L[0].y + 0.5, 1.5, 2, 0.4), L[0].y + 0.2, 0.013, tone(0)); beams(L[0]); beams(L[1]); balcony(L[1], 0.5, 0, 4); if (up > 2) balcony(L[0], 0.5, 1, 2.6);
  }
  ertYard(K);
};

// ---- 1914 to 1958: offices and banks under the Earth Law -------------------------------------------------------------------------
// Leaning piers with carved panels between them. Its model picks piers under a stepped crown, two pylons and a deep middle, square windows under a brick
// coping, a tower on a base, a bank's stepped portal, or a pylon at one end.
export const ertLawOffice: SbDraw = (b, _g, s, rnd) => {
  const K = ertStart(b, s, rnd), { M, Mi, R, w, d, white, paint, flip } = K, kind = Mi(1, 6), up = b.floors - 1, fh = 3.4, wall = b.wall, pale = lerpColor(wall, white, 0.45), carve = M(2) < 0.5 ? paint : shade(wall, 0.62), brick = lerpColor(0xa4583c, b.roof, 0.3), glyph = Mi(3, 3), W: ErtWin = { w: 1.25, h: 1.9, pitch: 3.3, glass: [ERT_STEEL, ERT_CASE, ERT_PANES][Mi(4, 3)], fr: M(5) < 0.5 ? paint : undefined };
  const y1 = ertGround(K, { gh: 4.6, head: 3.5, porch: M(6) < 0.4 ? "arch" : "pier", pitch: 3.8, pw: 0.95, win: W }), at = (p: number, q: number): SbRect => (flip ? { ...R, a0: R.a1 - q, a1: R.a1 - p } : { ...R, a0: R.a0 + p, a1: R.a0 + q });
  const mark = (F: SbFace, t: number, y: number, r: number, o: number, c = carve) => (glyph === 0 ? ertSun(F, t, y, r, o, c, r < 0.5 ? 6 : 8, r >= 0.5) : glyph === 1 ? ertBird(F, t, y + r * 0.15, r, o, c) : (ertZig(F, t - r, t + r, y - r * 0.1, r * 0.7, o, c), sbQ(F, t - r, t + r, o, y - r * 0.5, y - r * 0.25, c)));
  // Bays of tall windows between leaning piers that rise over the parapet.
  const piers = (k0 = 0, tall = 0.9): ErtSkin => (F, y, m, h) => {
    const k = k0 && !F.which ? k0 : sbRound(F.L / 3.4 / K.wide, 1, 8), p = F.L / k, pw = Math.min(1.05, p * 0.32), top = y + m * h; if (m < 1) return;
    for (let i = 0; i < k; i++) { const a = p * i + pw / 2, z = p * (i + 1) - pw / 2; for (let f = 0; f < m; f++) { sbPic(F, a, z, 0.03, y + f * h + 0.75, y + (f + 1) * h - 0.12, W.glass, 0xffffff, K.cell + i + F.which * 5, f); } ertFine(s, () => { sbQ(F, a, z, 0.016, y, top - 0.02, pale); if (k * m < 22 || m < 3) for (let f = 1; f < m; f += k * m > 10 ? 2 : 1) mark(F, (a + z) / 2, y + f * h + 0.3, 0.32, 0.028); }); }
    for (let i = 0; i <= k; i++) { const a = Math.max(0.03, p * i - pw / 2), z = Math.min(F.L - 0.03, p * i + pw / 2), o = Math.min(0.5, F.high), yt = top + (tall + (i % 2 ? 0 : 0.45)) * (tall ? 1 : 0); sbSlope(F, [a, o, y], [z, o, y], [z - 0.05, 0.16, yt], [a + 0.05, 0.16, yt], [0, 1, 0.1], wall); ertFine(s, () => { for (const [t, e] of [[a, -1], [z, 1]] as const) sbSlope(F, [t, 0, y], [t, o, y], [t - e * 0.05, 0.16, yt], [t - e * 0.05, 0, yt], [e, 0, 0], shade(wall, 0.9)); sbFlat(F, a + 0.05, z - 0.05, tall ? -0.35 : 0, 0.16, yt, shade(wall, 1.08)); if (tall) sbWall(F, a + 0.05, -0.35, z - 0.05, -0.35, 0, -1, top + 0.4, yt, shade(wall, 0.9)); sbFlat(F, a, z, 0, o, y, shade(wall, 0.7), -1); }); }
  };
  const holes = (n = 0, pair = false): ErtSkin => (F, y, m, h) => { if (m < 1) return; const k = n && !F.which ? n : sbRound(F.L / (pair ? 4.8 : 3.9) / K.wide, 1), p = F.L / k; for (let i = 0; i < k; i++) for (let f = 0; f < m; f++) for (const e of pair ? [-0.72, 0.72] : [0]) ertHole(K, F, p * (i + 0.5) + e, y + f * h + 0.85, W.w * (pair ? 0.85 : 1.15), W.h, W, wall, i * 2 + f * 5 + (e > 0 ? 1 : 0)); };
  const frieze = (F: SbFace, y: number, h = 0.6, t0 = 0.3, t1 = F.L - 0.3) => { sbQ(F, t0, t1, 0.014, y, y + h, pale); ertFine(s, () => ertZig(F, t0 + 0.1, t1 - 0.1, y + 0.08, h - 0.16, 0.03, carve)); };
  if (kind === 0) { const y = ertTier(K, R, y1, up, fh, piers(), { ph: 0.6, r: 0.14 }), F = ertFace(K, R, 0), l = Math.min(w * 0.5, 11), t = w / 2; ercGable(F, ercSteps(t - l / 2, t + l / 2, y + 0.55, 1.9, 3, 0.4), y + 0.3, -0.05, wall); mark(F, t, y + 1.5, 0.75, 0.0); }
  else if (kind === 1) {
    const e = Math.max(2.4, w * 0.2), C = { ...at(e, w - e), n0: R.n0 + 0.8 }; const seen = (k: ErtSkin): ErtSkin => (F, y, m, h) => { if (!F.which || K.fr.includes(F.which)) k(F, y, m, h); };   // (their other sides stand against each other)
    ertTier(K, C, y1, up, fh, (F, y, m, h) => { if (!F.which) piers(0, 0)(F, y, m, h); }, { ph: 0.6, r: 0.14 }); for (const P of [at(0, e), at(w - e, w)]) { const Q = { ...P, n1: R.n0 + Math.min(d, 6) }, y = ertTier(K, Q, y1, up + 0.35, fh, seen((F, y0, m, h) => { const x = Math.min(0.9, e * 0.3); ertTallPane(K, F, F.L / 2 - x / 2, F.L / 2 + x / 2, 0.03, y0 + 0.9, y0 + Math.floor(m) * h - 0.6, 0, ERT_DEEP); }), { ph: 0.6, back: false, plain: true }), F = ertFace(K, Q, 0); mark(F, e / 2, y - 0.1, Math.min(0.8, e * 0.3), 0.02); sbBlock(b, s, Q.a0 + 0.5, Q.a1 - 0.5, Q.n0 + 0.5, Q.n1 - 0.5, y, y + 1.3, wall); if (Q.n1 < R.n1 - 1) ertTier(K, { ...P, n0: Q.n1 - 0.4 }, y1, up, fh, seen(holes()), { plain: true }); }
    frieze(ertFace(K, C, 0), y1 + up * fh - 0.12, 0.6);
  } else if (kind === 2) {
    const two = w > 15, L = two ? w * (0.6 + 0.1 * M(8)) : w, y = ertTier(K, at(0, L), y1, up, fh, holes(0, M(7) < 0.5), { ph: 0.9, r: 0.05 }), P = at(0, L); for (const q of [0, 1, 2]) if (!q || !ertFlush(b, P, q - 1)) { const F = ertFace(K, P, q); ertBrick(F, 0.02, F.L - 0.02, y + 0.92, brick); ercBeams(F, 0.5, F.L - 0.5, y - 0.05, 0.45, K.wood, Math.max(1.2, F.L / 6)); }
    if (two) { const Q = { ...at(L, w), n0: R.n0 + 1.3 }, z = ertTier(K, Q, y1, Math.max(0.3, up - 1), fh, holes(), { ph: 0.8, r: 0.05 }), F = ertFace(K, Q, 0); ertBrick(F, 0.02, F.L - 0.02, z + 0.82, brick); ertEdge(ertFace(K, at(L, w), 0), 0.02, w - L - 0.02, y1, 0.6, wall); }
  } else if (kind === 3) {
    const lo = up > 2 ? 1 : 0, y = lo ? ertTier(K, R, y1, lo, fh, piers(0, 0), { ph: 0.7, r: 0.14 }) : y1; if (!lo) ertEdge(ertFace(K, R, 0), 0, w, y1, 0.7, wall); const x = Math.max(1.4, w * 0.16), T = { a0: R.a0 + x, a1: R.a1 - x, n0: R.n0 + 1.8, n1: R.n1 - 1 }, yt = ertTier(K, T, y, Math.max(1, up - lo), fh, piers(0, 0.8), { ph: 0.6 }), S = { a0: T.a0 + x, a1: T.a1 - x, n0: T.n0 + 1.6, n1: T.n1 - 1.6 }; if (S.a1 - S.a0 > 2) { ercMass(b, s, S, yt, yt + 2.8, pale, K.roof, { ph: 0.3 }); mark(ertFace(K, S, 0), (S.a1 - S.a0) / 2, yt + 1.7, 0.8, 0.02); }
  } else if (kind === 4) {
    const y = ertTier(K, R, y1, up, fh, (F, y0, m, h) => { if (F.which) { holes()(F, y0, m, h); return; } const k = sbRound(F.L * 0.2 / 2.6, 1), c = Math.min(5.4, F.L * 0.5); for (const e of [0, 1]) for (let i = 0; i < k; i++) for (let f = 0; f < m; f++) { const l = (F.L - c) / 2, t = (e ? F.L - l : 0) + l * (i + 0.5) / k; if (l > 1.9) ertHole(K, F, t, y0 + f * h + 0.85, Math.min(W.w, l * 0.5), W.h, W, wall, i + f * 3 + e * 7); } }, { ph: 1.1, r: 0.2 }), F = ertFace(K, R, 0), l = Math.min(5.4, w * 0.5), t = w / 2, H = up * fh;
    // (A tall opening that narrows in steps, with glass far back.)
    for (let i = 0; i < 3; i++) { const e = l / 2 * (1 - i * 0.24), g = Math.max(1.2, H - 0.5 - (2 - i) * 0.75); sbQ(F, t - e, t + e, 0.016 + i * 0.013, y1 + 0.02, y1 + g - (0), i % 2 ? pale : carve); } ertTallPane(K, F, t - l * 0.235, t + l * 0.235, 0.06, y1 + 0.1, y1 + Math.max(1, H - 0.75), 2); ercGable(F, ercSteps(t - l * 0.8, t + l * 0.8, y + 1.05, 1.2, 2, 0.5), y + 0.7, 0.012, wall); mark(F, t, y + 0.95, 0.7, 0.03); frieze(F, y + 0.2, 0.6, 0.35, Math.max(0.6, t - l * 0.8)); frieze(F, y + 0.2, 0.6, Math.min(F.L - 0.6, t + l * 0.8), F.L - 0.35);
  } else {
    const e = Math.max(3.4, Math.min(5.4, w * 0.25)), T = { ...at(0, e), n1: R.n0 + Math.min(d, e + 1.5) }, P = { ...at(e, w), n0: R.n0 + 0.7 }, y = ertTier(K, P, y1, up, fh, holes(0, true), { ph: 0.8 }), F = ertFace(K, P, 0), yt = ertTier(K, T, y1, up + 0.8, fh, (G, y0, m, h) => { const x = Math.min(1.1, G.L * 0.3); ertTallPane(K, G, G.L / 2 - x / 2, G.L / 2 + x / 2, 0.03, y0 + 0.6, y0 + Math.floor(m) * h - 0.2, G.which); mark(G, G.L / 2, y0 + m * h - 0.9, Math.min(1.1, G.L * 0.3), 0.02); }, { ph: 0.5 }); for (let i = 0; i < 2; i++) { const g = 0.6 * (i + 1); sbBlock(b, s, T.a0 + g, T.a1 - g, T.n0 + g, T.n1 - g, yt + 0.9 * i, yt + 0.9 * (i + 1), shade(wall, 1.04)); } for (let f = 0; f < up; f++) frieze(F, y1 + f * fh + 0.12, 0.5); ertBrick(F, 0.35, F.L - 0.02, y + 0.82, brick); if (T.n1 < R.n1 - 1) ertTier(K, { ...at(0, e), n0: T.n1 - 0.4 }, y1, up, fh, holes(), { plain: true });
  }
};

// ---- 1930 to 1975: halls, schools and libraries ------------------------------------------------------------------------------------
// Large plain masses with one deep opening. Its model picks a loggia beside a tower, a round reading room, a long wall of slots, a great drum in the middle,
// buttressed walls in a row, or two wings of classrooms and a bell.
export const ertPuebloCivic: SbDraw = (b, _g, s, rnd) => {
  const K = ertStart(b, s, rnd), { M, Mi, R, w, d, wood, white, paint, flip } = K, kind = Mi(1, 6), up = b.floors - 1, fh = 3.7, wall = lerpColor(b.wall, white, 0.12), H = Math.max(1.6, up * fh), W: ErtWin = { w: 1.5, h: 1.8, pitch: 4.2, glass: b.year > 1950 ? ERT_SQUARE : ERT_STEEL, fr: M(2) < 0.5 ? paint : undefined, lintel: M(3) < 0.4 ? wood : undefined }, f1 = H / fh;
  const y1 = ertGround(K, { gh: 4.6, head: 3.7, c: wall, porch: M(4) < 0.45 ? "timber" : "pier", pitch: 3.8 + M(5), pw: M(4) < 0.45 ? 0.34 : 0.8, win: W }), X = (p: number, q: number): [number, number] => (flip ? [w * (1 - q), w * (1 - p)] : [w * p, w * q]), B = (p: number, q: number, n0: number, n1: number, f: number, o: Partial<ErtBlock> = {}): ErtBlock => { const [t0, t1] = X(p, q); return { t0, t1, n0, n1, f, c: wall, ph: 0.7, r: 0.3, ...o }; };
  const slots = (F: SbFace, t0: number, t1: number, y0: number, y2: number, n: number, x = 0.55) => { for (let i = 0; i < n; i++) { const t = t0 + (t1 - t0) * (i + 0.5) / n; sbPic(F, t - x / 2, t + x / 2, 0.03, y0, y2, ERT_DEEP, 0xffffff, K.cell + i); ertFine(s, () => { sbQ(F, t - x / 2 - 0.16, t - x / 2, 0.02, y0, y2, shade(wall, 0.6)); }); } };
  if (kind === 0) {
    const e = Math.max(3.6, Math.min(5.6, w * 0.2)) / w, L = ertPile(K, y1, fh, [B(0, e, 0, w * e, f1 + 1.3, { bare: true, bald: 1 }), B(e, 0.8, 2.4, d, f1, { bare: up < 1 }), B(0.8, 1, 0.4, d, f1 + 0.35, { bare: true }), B(0, e, w * e - 0.4, d, f1 * 0.8, { bare: true, plain: true })], W), T = L[0], F = L[1].F; if (up) ertPorch(K, F, 0.31, F.L - 0.31, 1.9, y1 + 0.02, Math.min(H, 4), sbRound(F.L / 3, 2, 6)); else ertEdge(ertFace(K, R, 0), ...X(e, 0.8), y1, 0.7, wall);
    ertArchHole(T.F, T.F.L / 2, T.y - 2.6, T.F.L * 0.42, 2.6, 0.03, 0xd9964e); for (const q of [1, 2]) if (!ertFlush(b, T.P, q - 1)) { const G = ertFace(K, T.P, q); ertArchHole(G, G.L / 2, T.y - 2.6, G.L * 0.42, 2.6, 0.03, 0xd9964e); } ercBeams(T.F, 0.3, T.F.L - 0.3, T.y + 0.3, 0.45, wood, 0.9); ercBeams(L[2].F, 0.3, L[2].F.L - 0.3, L[2].y, 0.45, wood, 1.1); slots(L[2].F, 0.4, L[2].F.L - 0.4, y1 + 0.5, L[2].y - 0.8, 2);
  } else if (kind === 1 || kind === 3) {
    const mid = kind === 3, r = Math.min(w * (mid ? 0.24 : 0.22), d * 0.42, 6.5), c = mid ? w / 2 : flip ? w - r - 0.6 : r + 0.6, half = (n0: number) => Math.sqrt(Math.max(0, r * r - Math.max(0, r + 0.05 - n0) ** 2)) + 0.15, left: [number, number] = [0, c - half(mid ? 1.2 : 1.6)], right: [number, number] = [c + half(mid ? 1.2 : 1.6), w], L = ertPile(K, y1, fh, mid ? [B(0, 0.5, 1.2, d, Math.max(0.3, f1 - 0.35), { free: flip ? right : left }), B(0.5, 1, 1.21, d, Math.max(0.3, f1 - 0.6), { free: flip ? left : right })] : [B(2 * r / w * 0.7, 1, 1.6, d, f1, { free: flip ? left : right }), B(0, 2 * r / w * 0.7, r * 1.3, d, f1 * 0.7, { bare: true, plain: true })], W), F = ertFace(K, R, 0), P = ertOct(c, -r - 0.05, r, 10), top = y1 + H + 1.6;
    ertDrum(F, P, y1, top, shade(wall, 1.03), shade(wall, 1.08)); ertDrum(F, ertOct(c, -r - 0.05, r * 0.94, 10), top, top + 0.03, wall, K.roof); for (const i of [7, 8, 9, 0, 1]) { const [p, q] = [P[i], P[(i + 1) % 10]], len = Math.hypot(q[0] - p[0], q[1] - p[1]), u = [(q[0] - p[0]) / len, (q[1] - p[1]) / len], mt = (p[0] + q[0]) / 2, mo = (p[1] + q[1]) / 2, k = Math.sign(-u[1] * (mt - c) + u[0] * (mo + r + 0.05)), G: SbFace = { ...F, a: F.a + p[0], n: F.n - p[1], da: u[0], dn: -u[1], oa: -u[1] * k, on: -u[0] * k, L: len }; if (mid && i === 9) { ertTallPane(K, G, len * 0.1, len * 0.9, 0.03, y1 + 0.3, top - 1.1, 3); ertFine(s, () => sbQ(G, len * 0.1 - 0.12, len * 0.9 + 0.12, 0.018, y1 + 0.18, top - 0.98, paint)); } else slots(G, 0.2, len - 0.2, y1 + 0.8, top - 1.3, len > 2.4 ? 2 : 1, 0.45); }
    ertDrum(F, ertOct(c, -r - 0.05, r * 0.5), top, top + 1, wall, K.roof); ertEdge(F, mid ? 0 : flip ? 0 : 2 * r + 0.7, mid ? c - r : flip ? w - 2 * r - 0.7 : w, y1, 0.6, wall); if (mid) ertEdge(F, c + r, w, y1, 0.6, wall); ercBeams(L[0].F, 0.4, L[0].F.L - 0.4, L[0].y, 0.45, wood, Math.max(1, L[0].F.L / 9));
  } else if (kind === 2) {
    const e = 0.3, L = ertPile(K, y1, fh, [B(e, 1, 0.5, d, f1, { bare: "all" }), B(0, e, 0, d, f1 + 0.7, { bare: "all" }), B(0.05, e - 0.05, 1.4, d * 0.6, f1 + 1.2, { bare: "all" })], W), F = L[0].F, G = L[1].F; slots(F, 0.8, F.L - 0.6, y1 + 0.5, L[0].y - 0.4, sbRound(F.L / 1.7, 3, 12)); { const q = G.L * 0.23, v = L[1].y - 0.4 - q; sbQ(G, G.L / 2 - q, G.L / 2 + q, 0.03, y1 + 0.5, v, shade(wall, 0.5)); ertHalf(G, G.L / 2, v, q, 0.03, shade(wall, 0.5)); } ertTallPane(K, G, G.L * 0.38, G.L * 0.62, 0.045, y1 + 0.5, L[1].y - 0.4 - G.L * 0.23, 5); ertFine(s, () => ertSun(G, G.L / 2, L[1].y + 0.05, 0.5, 0.03, paint)); for (const q of [1, 2]) if (!ertFlush(b, L[q === 1 ? (flip ? 0 : 1) : flip ? 1 : 0].P, q - 1)) { const Z = ertFace(K, L[q === 1 ? (flip ? 0 : 1) : flip ? 1 : 0].P, q); slots(Z, 1, Z.L - 1, y1 + 0.5, y1 + H - 0.4, sbRound(Z.L / 2.4, 2, 7)); }
  } else if (kind === 4) {
    const k = sbRound(w / 6.5, 2, 5), L = ertPile(K, y1, fh, Array.from({ length: k }, (_, i) => B(i / k, (i + 1) / k, 0.4 + 0.6 * ((i + (flip ? 1 : 0)) % 2), d, f1 + 0.55 * ((i * 2 + 1) % 3), { bare: "all" })), W); L.forEach(({ F, y }, i) => { const a = 0.45, z = F.L - 0.45; sbPic(F, a + 0.7, z - 0.7, 0.03, y - 1.5, y - 0.35, ERT_STEEL, 0xffffff, K.cell + i); ertFine(s, () => sbQ(F, a + 0.6, z - 0.6, 0.018, y - 1.6, y - 0.25, paint)); for (const t of [a, z - 0.8]) ertButtress(F, t, t + 0.8, y1, y - 0.5, Math.min(0.85, F.high), 0.15, shade(wall, 1.04)); }); for (const q of K.fr) if (q) { const Z = ertFace(K, L[(q === 1) === !flip ? 0 : k - 1].P, q); slots(Z, 1, Z.L - 1, y1 + 0.5, y1 + H - 0.4, sbRound(Z.L / 2.6, 2, 6)); }
  } else {
    const m = 0.36, L = ertPile(K, y1, fh, [B(m, 1 - m, 0, d, f1 + 0.6, { bare: "all" }), B(0, m, 1.5, d, f1, { bare: "all" }), B(1 - m, 1, 1.5, d, f1, { bare: "all" })], W), C = L[0]; for (const P of L.slice(1)) { const n = Math.max(1, up); for (let f = 0; f < n; f++) { const y = y1 + f * fh; if (up) { sbPic(P.F, 0.9, P.F.L - 0.9, 0.03, y + 0.9, y + 2.9, ERT_STEEL, 0xffffff, K.cell + f); ertFine(s, () => { sbQ(P.F, 0.78, P.F.L - 0.78, 0.018, y + 0.78, y + 3.02, paint); for (let i = 1; i < 4; i++) { const t = 0.9 + (P.F.L - 1.8) * i / 4; sbQ(P.F, t - 0.12, t + 0.12, 0.05, y + 0.9, y + 2.9, wall); } }); } } ercBeams(P.F, 0.4, P.F.L - 0.4, P.y + 0.1, 0.45, wood, 1.2); }
    ertEdge(ertFace(K, R, 0), ...X(0, m), y1, 0.6, wall); ertEdge(ertFace(K, R, 0), ...X(1 - m, 1), y1, 0.6, wall); const F = C.F; ercGable(F, ercSteps(0.32, F.L - 0.32, C.y + 0.6, 1.3, 2, 0.46), C.y + 0.3, 0.013, wall); ercBells(F, F.L / 2 - 1.1, F.L / 2 + 1.1, C.y + 1.88, 2.1, 1, 0, wall); slots(F, F.L * 0.2, F.L * 0.8, y1 + 0.5, C.y - 0.6, 3, 0.8);
    for (const q of K.fr) if (q) { const Z = ertFace(K, L[(q === 1) === !flip ? 1 : 2].P, q); slots(Z, 1, Z.L - 1, y1 + 0.8, y1 + H - 0.6, sbRound(Z.L / 3, 2, 5), 1); }
  }
  ertYard(K);
};

// ---- 1958 to 1988: hotels of decks ------------------------------------------------------------------------------------------------
// Rooms behind deep decks. Its model picks storeys that lean back between sloped walls, a stair of decks down one side, a comb of deep round-topped
// openings, two staggered slabs with a round stair, or decks that stand out and back in turn.
export const ertTerraceHotel: SbDraw = (b, _g, s, rnd) => {
  const K = ertStart(b, s, rnd), { M, Mi, R, w, d, white, paint, flip } = K, kind = Mi(1, 5), up = b.floors - 1, fh = 3.05, wall = b.wall, pale = lerpColor(wall, white, 0.35), glass = ERT_SASH, y1 = ertGround(K, { gh: 4.5, porch: M(2) < 0.35 ? "arch" : "pier", pitch: 4.4, pw: 0.8, side: "arch", win: { w: 1.8, h: 1.7, pitch: 4, glass: ERT_SQUARE } }), top = y1 + up * fh;
  const at = (p: number, q: number): SbRect => (flip ? { ...R, a0: R.a1 - q, a1: R.a1 - p } : { ...R, a0: R.a0 + p, a1: R.a0 + q }), rail = M(3) < 0.5 ? pale : lerpColor(paint, wall, 0.35), base = { g: 1.5, post: wall, rail, solid: true, back: shade(wall, 0.9), glass, c: wall }, side: ErtSkin = (F, y, m, h) => { const k = sbRound(F.L / 4.5, 1); for (let i = 0; i < k; i++) ertTallPane(K, F, F.L * (i + 0.5) / k - 0.5, F.L * (i + 0.5) / k + 0.5, 0.03, y + 0.8, y + m * h - 0.4, i, ERT_DEEP); };
  if (kind === 0) {
    const st = Math.min(1.25, (d - 7) / up), k = sbRound((w - 1.4) / 4, 2, 8), F = ertFace(K, R, 0), L = w; ertTier(K, { ...R, n0: R.n0 + st * up + 1.2 }, y1, up, fh, side, { c: base.back });
    for (let f = 0; f < up; f++) { const y = y1 + f * fh, o = -st * f, g = st * (up - f) + 1.25; sbQ(F, 0.6, L - 0.6, o, y - (f ? 0.2 : 0), y + 0.95, f % 2 ? rail : pale); ertFine(s, () => sbFlat(F, 0.6, L - 0.6, o - 0.2, o, y + 0.95, shade(pale, 1.05))); { const q = (L - 1.2) / k; for (let i = 0; i < k; i++) sbPic(F, 0.6 + q * i, 0.6 + q * (i + 1), o - 1.5, y, y + fh - 0.2, ERT_SQUARE, 0xffffff, K.cell + f * 3 + i); } if (f) { ertDown(F, 0.6, L - 0.6, o - 0.7, o, y - 0.2, ERT_CREAM); sbFlat(F, 0.6, L - 0.6, o - 1.5, o - 0.02, y + 0.013, shade(wall, 0.95)); } void g; }
    sbQ(F, 0.6, L - 0.6, -st * up, top - 0.2, top + 0.6, wall); sbFlat(F, 0.6, L - 0.6, -st * up - 1.3, -st * up, top + 0.6, K.roof); for (const [t, z, e] of [[0.02, 0.6, 1], [L - 0.02, L - 0.6, -1], ...Array.from({ length: sbRound(w / 7, 2, 5) - 1 }, (_, i, n = sbRound(w / 7, 2, 5)) => [L * (i + 1) / n - 0.28, L * (i + 1) / n + 0.28, 1] as const)] as const) { const a = Math.min(t, z), q = Math.max(t, z), o1 = -st * up; sbSlope(F, [a, 0.06, y1], [q, 0.06, y1], [q, o1 + 0.06, top + 0.9], [a, o1 + 0.06, top + 0.9], [0, 1, 0.3], shade(wall, 1.05)); for (const u of [a, q]) sbSlope(F, [u, 0.06, y1], [u, o1 + 0.06, top + 0.9], [u, o1 - 1.6, top + 0.9], [u, o1 - 1.6, y1], [u === a ? -1 : 1, 0, 0], shade(wall, u === t ? 1 : 0.85)); sbFlat(F, a, q, o1 - 1.6, o1 + 0.06, top + 0.9, shade(wall, 1.08)); void e; }
    for (const q of [1, 2]) if (b.flank[q - 1] !== "party") { const G = ertFace(K, R, q); for (let f = 0; f < up; f++) for (const u of [st * f + 1.7, st * f + 5]) if (u < st * up + 0.8) sbPic(G, u - 0.4, u + 0.4, 0.012, y1 + f * fh + 0.8, y1 + (f + 1) * fh - 0.5, ERT_DEEP, 0xffffff, K.cell + f); }
  } else if (kind === 1) {
    const n = Math.min(4, up, Math.floor(w / 5)), p = w / n; for (let i = 0; i < n; i++) { const f = Math.max(1, Math.round(up * (1 - i * 0.24))), P = { ...at(p * i, p * (i + 1)), n0: R.n0 + 0.35 * (i % 2) + 0.02 }; const y = ertDecks(K, P, y1, f, fh, { ...base, k: sbRound(p / 4.2, 1, 3), pw: 0.5, ends: 0.45, rail: i % 2 ? rail : pale }); ertPlants(K, ertFace(K, P, 0), 0.6, p - 0.6, -2.4, y + 0.3, p > 7 ? 2 : 1); } const T = { ...at(0.03, Math.min(4, p * 0.7)), n0: R.n0 + 3 }; ertTier(K, { ...T, n1: Math.min(R.n1, T.n0 + 5) }, top, 1, 2.8, () => {});
  } else if (kind === 2) {
    const tw = Math.min(4.4, w * 0.22), P = { ...at(tw, w), n0: R.n0 + 0.02 }, y = ertDecks(K, P, y1, up, fh, { ...base, g: 1.4, k: sbRound((w - tw) / 3.2, 2, 8), pw: 0.75, ends: 0.6, arch: true, c: pale, post: pale }), F = ertFace(K, R, 0), r = tw / 2 - 0.05, c = flip ? w - tw / 2 : tw / 2, D = ertOct(c, -r - 0.05, r * 1.02); ertDrum(F, D, y1, y + 2.4, wall, K.roof); const t0 = Math.min(D[7][0], D[0][0]), l = Math.abs(D[7][0] - D[0][0]); ertTallPane(K, { ...F, a: F.a + t0, n: F.n - D[0][1] }, l * 0.25, l * 0.75, 0.03, y1 + 0.6, y + 1.4, 3); ertTier(K, { ...at(0, tw), n0: R.n0 + tw }, y1, up, fh, side, { plain: true });
  } else if (kind === 3) {
    const e = 0.46, r = Math.min(2.2, w * 0.09), lo = Math.max(2, up - 2), A = at(0, w * e), C = { ...at(w * e, w), n0: R.n0 + 2.4 }; ertDecks(K, A, y1, up, fh, { ...base, k: sbRound(w * e / 3.8, 1, 5), pw: 0.4 }); ertDecks(K, C, y1, lo, fh, { ...base, k: sbRound(w * (1 - e) / 3.8, 1, 5), pw: 0.4, rail: pale }); const F = ertFace(K, R, 0), c = flip ? w * (1 - e) - r - 0.02 : w * e + r + 0.02; ertDrum(F, ertOct(c, -r - 0.1, r), y1, top + 1.6, pale, K.roof); ertEdge(F, Math.min(...[flip ? 0 : w * e + 2 * r, flip ? w * (1 - e) - 2 * r : w]), flip ? w * (1 - e) - 2 * r : w, y1, 0.7, wall);
  } else {
    const k = sbRound(w / 6, 2, 5), p = w / k, F = ertFace(K, { ...R, n0: R.n0 + 1.5 }, 0); ertTier(K, { ...R, n0: R.n0 + 1.5 }, y1, up, fh, (G, y, m, h) => { if (G.which) side(G, y, m, h); else { const q = G.L / k / 2; for (let i = 0; i < k * 2; i++) sbQ(G, q * (i + 0.5) - q * 0.32, q * (i + 0.5) + q * 0.32, 0.02, y, y + m * h, shade(base.back, 1.05), glass[0], K.cell + i + glass[1] / 128, (glass[3] - glass[1]) / 128, 0, m); } }, { c: base.back, ph: 0.9 });
    for (let f = 0; f < up; f++) for (let i = 0; i < k; i++) { const on = (i + f) % 2 === 0, y = y1 + f * fh, a = p * i + (on ? 0.04 : 0), z = p * (i + 1) - (on ? 0.04 : 0); if (on) { sbQ(F, a, z, 1.48, y - 0.05, y + 1.1, i % 2 ? rail : pale); sbWall(F, a, 0, a, 1.48, -1, 0, y - 0.05, y + 1.1, wall); sbWall(F, z, 0, z, 1.48, 1, 0, y - 0.05, y + 1.1, wall); if (f) ertDown(F, a, z, 0, 1.48, y - 0.05, ERT_CREAM); ertFine(s, () => { sbFlat(F, a, z, 0.02, 1.48, y + 0.95, shade(wall, 0.8)); }); } } for (let i = 1; i < k; i++) { const t = p * i; sbQ(F, t - 0.3, t + 0.3, 1.2, y1, top + 1, wall); ertFine(s, () => { for (const e of [-1, 1]) sbWall(F, t + e * 0.3, 0, t + e * 0.3, 1.2, e, 0, y1, top + 1, shade(wall, 0.88)); }); sbFlat(F, t - 0.3, t + 0.3, -0.35, 1.2, top + 1, shade(wall, 1.06)); }
  }
};

// ---- 1974 to 1994: the sun builders' offices -------------------------------------------------------------------------------------------
// Tilted glass and fat buttresses. Its model picks one slope of glass between buttresses, a saw of slopes a storey each, a glass court between two solid
// masses, a round corner with scoops of light on its roof, or fins that shade tall slots.
export const ertSunOffice: SbDraw = (b, _g, s, rnd) => {
  const K = ertStart(b, s, rnd), { M, Mi, R, w, d, white, paint, flip, wood } = K, kind = Mi(1, 5), up = b.floors - 1, fh = 3.35, wall = b.wall, pale = lerpColor(wall, white, 0.3), frame = M(2) < 0.5 ? wood : lerpColor(paint, 0x403830, 0.4), W: ErtWin = { w: 1.9, h: 1.3, pitch: 4, glass: ERT_SQUARE }, y1 = ertGround(K, { gh: 4.4, porch: "pier", pitch: 4.6, pw: 0.9, win: W, side: "niche" }), top = y1 + up * fh;
  const at = (p: number, q: number): SbRect => (flip ? { ...R, a0: R.a1 - q, a1: R.a1 - p } : { ...R, a0: R.a0 + p, a1: R.a0 + q }), holes: ErtSkin = (F, y, m, h) => { const k = sbRound(F.L / 4, 1), p = F.L / k; for (let i = 0; i < k; i++) for (let f = 0; f < Math.floor(m); f++) ertHole(K, F, p * (i + 0.5), y + f * h + 1.1, Math.min(1.9, p * 0.6), 1.3, W, wall, i + f * 3); }, not0 = (k: ErtSkin): ErtSkin => (F, y, m, h) => { if (F.which) k(F, y, m, h); };
  const scoops = (P: SbRect, y: number, n: number) => { const F = ertFace(K, P, 0), p = F.L / n; for (let i = 0; i < n; i++) { const a = p * (i + 0.18), z = p * (i + 0.82), o = -2; sbSlope(F, [a, o, y], [z, o, y], [z, o - 1.5, y + 1.8], [a, o - 1.5, y + 1.8], [0, 1, 0.8], 0x6b95a6); for (const [t, e] of [[a, -1], [z, 1]] as const) { sbTri(F, [t, o, y], [t, o - 2.4, y], [t, o - 1.5, y + 1.8], [e, 0, 0], pale); sbTri(F, [t, o - 2.4, y], [t, o - 2.4, y + 1.2], [t, o - 1.5, y + 1.8], [e, 0, 0], pale); } sbSlope(F, [a, o - 1.5, y + 1.8], [z, o - 1.5, y + 1.8], [z, o - 2.4, y + 1.2], [a, o - 2.4, y + 1.2], [0, -0.5, 1], pale); ertFine(s, () => sbWall(F, a, o - 2.4, z, o - 2.4, 0, -1, y, y + 1.2, wall)); } };
  const flank = (F: SbFace, line: [number, number][], y0: number, back: number, t: number, e: number, c: number) => { for (let i = 1; i < line.length; i++) sbSlope(F, [t, back, line[i - 1][1]], [t, line[i - 1][0], line[i - 1][1]], [t, line[i][0], line[i][1]], [t, back, line[i][1]], [e, 0, 0], c); void y0; };
  if (kind === 0) {
    const g = Math.min(4.6, d * 0.32, up * 1.2), F = ertFace(K, R, 0), k = sbRound(w / 6.5, 2, 5), pw = 1.05, p = (w - pw) / k; ertTier(K, { ...R, n0: R.n0 + g }, y1, up, fh, not0(holes), { ph: 0.9 });
    for (let i = 0; i < k; i++) ertSlant(K, F, p * i + pw, p * (i + 1), -0.25, y1, -g + 0.02, top + 0.2, 2, up > 4 ? 4 : 3, frame); for (let i = 0; i <= k; i++) { const a = Math.max(0.02, p * i), z = Math.min(w - 0.02, p * i + pw), yt = top + 1; sbSlope(F, [a, 0, y1], [z, 0, y1], [z, -g * 0.62, yt], [a, -g * 0.62, yt], [0, 1, 0.3], shade(wall, 1.05)); for (const [t, e] of [[a, -1], [z, 1]] as const) sbSlope(F, [t, 0, y1], [t, -g * 0.62, yt], [t, -g - 0.4, yt], [t, -g - 0.4, y1], [e, 0, 0], shade(wall, 0.92)); sbFlat(F, a, z, -g - 0.4, -g * 0.62, yt, shade(wall, 1.1)); }
  } else if (kind === 1) {
    const x = 1.1, g = 1.3, e = Math.min(3.4, w * 0.2); ertTier(K, { ...at(e - 0.3, w), n0: R.n0 + g }, y1, up, fh, not0(holes), { ph: 0.8 }); ertTier(K, { ...at(0.013, e - 0.03), n0: R.n0 + 5.6 }, y1, up, fh, holes, { ph: 0.7, plain: true }); const P = { ...at(0, e), n1: R.n0 + Math.min(d, 6) }; ertTier(K, P, y1, up + 0.5, fh, (F, y, m, h) => ertTallPane(K, F, F.L / 2 - 0.4, F.L / 2 + 0.4, 0.03, y + 0.8, y + m * h - 1, 1, ERT_DEEP), { c: pale }); const F = ertFace(K, at(e, w), 0), L = F.L;
    for (let f = 0; f < up; f++) { const y = y1 + f * fh, k = sbRound(L / 5, 1, 6); sbQ(F, 0.01, L - 0.01, 0, y, y + 1, f % 2 ? wall : pale); ertSlant(K, F, 0.01, L - 0.01, 0, y + 1, -x, y + fh - 0.02, k, 1, frame); for (const [t, h] of [[0.01, -1], [L - 0.01, 1]] as const) flank(F, [[0, y], [0, y + 1], [-x, y + fh]], y, -g - 0.1, t, h, wall); sbFlat(F, 0.01, L - 0.01, -g, 0, y, shade(wall, 0.75), -1); } sbFlat(F, 0.01, L - 0.01, -g - 0.1, -x, top - 0.01, K.roof);
  } else if (kind === 2) {
    const e = 0.33 + 0.06 * M(3), A = at(0, w * e), B = { ...at(w * (1 - e * 0.85), w), n0: R.n0 + 0.4 }, C = { ...at(w * e, w * (1 - e * 0.85)), n0: R.n0 + 4 }, lo = Math.max(1, up - 1), g = Math.min(3.4, up * 1.2); ertTier(K, A, y1, up, fh, holes, { ph: 0.8, r: 0.6 }); ertTier(K, B, y1, lo, fh, holes, { ph: 0.8, r: 0.6 }); ertTier(K, C, y1, lo, fh, () => {}); const F = ertFace(K, { ...C, n0: R.n0 }, 0), h = lo * fh; ertSlant(K, F, 0.01, F.L - 0.01, -0.7, y1, -g - 0.7, y1 + h + 0.3, sbRound(F.L / 2.2, 2, 5), 4, frame); ertEdge(F, 0, F.L, y1, 0.5, wall); scoops(A, y1 + up * fh, 2);
  } else if (kind === 3) {
    const r = Math.min(4.5, w * 0.2, d * 0.4), F = ertFace(K, R, 0), sg = flip ? -1 : 1, x = (t: number) => (flip ? w - t : t), arc = Array.from({ length: 6 }, (_, i): [number, number] => { const a = Math.PI / 2 * i / 5; return [x(r - Math.sin(a) * r + 0.02), -r + Math.cos(a) * r]; }), P: ErtPlan = [[x(w - 0.02), 0], ...arc, [x(0.02), -d + 0.05], [x(w - 0.02), -d + 0.05]];
    for (let f = 0; f < up; f++) { const y = y1 + f * fh, m = f === up - 1 ? 0.9 : 0; ertDrum(F, P, y, y + 1.25, f % 2 ? pale : wall, null); ertDrum(F, P, y + fh - 0.45, y + fh + m, f % 2 ? pale : wall, m ? K.roof : null); const Q = P.map(([t, o], i): [number, number] => (i === 0 ? [t, o - 0.25] : i > 6 ? [t + (i === 7 ? sg * 0.25 : 0), o] : [t + sg * 0.25 * (i - 1) / 5, o - 0.25 * (1 - (i - 1) / 5)])); for (let i = 0; i < 7; i++) { const [p, q] = [Q[i], Q[i + 1]], l = Math.hypot(q[0] - p[0], q[1] - p[1]); { const n = sbRound(l / 4.4, 1), at = (v: number) => [p[0] + (q[0] - p[0]) * v / n, p[1] + (q[1] - p[1]) * v / n], [z, x0, a, x1, e] = ERT_WIDE; for (let j = 0; j < n; j++) { const [u, v] = [at(j), at(j + 1)]; sbWall(F, u[0], u[1], v[0], v[1], i > 3 ? -sg : 0, i > 5 ? 0 : 1, y + 0.85, y + fh - 0.05, 0xffffff, z, K.cell + f * 5 + i + j + x0 / 128, (x1 - x0) / 128, 1 - e / 128, (e - a) / 128); } } } if (f) ertFine(s, () => sbFlat(F, Math.min(P[0][0], P[1][0]), Math.max(P[0][0], P[1][0]), -0.25, 0, y - 0.45, shade(wall, 0.7), -1)); sbFlat(F, Math.min(P[0][0], P[1][0]), Math.max(P[0][0], P[1][0]), -0.25, 0, y + 1.25, shade(wall, 1.08)); }
    // (The back and the straight end have no windows between their bands, but one plain wall behind them.)
    sbWall(F, 0.03, -d + 0.07, w - 0.03, -d + 0.07, 0, -1, y1, top, shade(wall, 0.9)); sbWall(F, x(w - 0.04), -0.02, x(w - 0.04), -d + 0.06, sg, 0, y1, top, shade(wall, 0.9));
    scoops({ ...R, a0: R.a0 + 1, a1: R.a1 - 1, n0: R.n0 + 1.5 }, top + 0.9, sbRound(w / 7, 1, 4));
  } else {
    const F = ertFace(K, { ...R, n0: R.n0 + 1.1 }, 0), k = sbRound(w / 3.2, 3, 11), p = w / k, hi = (i: number) => top + 0.9 + 1.5 * Math.abs(Math.sin((i / k + M(4)) * Math.PI * 1.5)); ertTier(K, { ...R, n0: R.n0 + 1.1 }, y1, up, fh, (G, y, m, h) => { if (G.which) { holes(G, y, m, h); return; } for (let i = 0; i < k; i++) { ertTallPane(K, G, p * i + 0.55, p * (i + 1) - 0.2, 0.03, y + 0.3, y + m * h - 0.3, i, ERT_SQUARE); ertFine(s, () => { for (let f = 1; f < m; f++) sbQ(G, p * i + 0.55, p * (i + 1) - 0.2, 0.045, y + f * h - 0.3, y + f * h + 0.25, i % 2 ? pale : wall); }); } }, { ph: 0.7 });
    for (let i = 0; i <= k; i++) { const t = Math.max(0.3, Math.min(w - 0.3, p * i + 0.18)), a = t - 0.26, z = t + 0.26, y = hi(i); sbSlope(F, [a, 1.08, y1], [z, 1.08, y1], [z, 0.4, y], [a, 0.4, y], [0, 1, 0.1], shade(wall, 1.05)); for (const [u, e] of [[a, -1], [z, 1]] as const) sbSlope(F, [u, 0, y1], [u, 1.08, y1], [u, 0.4, y], [u, -0.3, y], [e, 0, 0], shade(wall, 0.92)); ertFine(s, () => { sbFlat(F, a, z, -0.3, 0.4, y, shade(wall, 1.1)); sbWall(F, a, -0.3, z, -0.3, 0, -1, top + 0.6, y, shade(wall, 0.9)); }); }
  }
};

// ---- 1996 to 2023: rammed earth under the Springs Board ----------------------------------------------------------------------------------
// Banded earth in cubes that shift over each other. Its model picks shifted cubes, a core of earth beside a screened box, two slabs with a slot of light,
// planted steps, or a deep grid of unlike openings.
export const ertEarthTower: SbDraw = (b, _g, s, rnd) => {
  const K = ertStart(b, s, rnd), { M, Mi, R, w, d, white, paint, flip, wood } = K, kind = Mi(1, 5), up = b.floors - 1, fh = 3.2, wall = b.wall, pale = lerpColor(wall, white, 0.5), rust = lerpColor(0x8a4526, paint, 0.15), W: ErtWin = { w: 2.1, h: 2, pitch: 5, glass: ERT_SQUARE, sill: 0.6, fr: rust }, y1 = ertGround(K, { gh: 4.6, head: 3.7, porch: "pier", pitch: 5, pw: 0.6, win: W });
  const at = (p: number, q: number): SbRect => (flip ? { ...R, a0: R.a1 - q, a1: R.a1 - p } : { ...R, a0: R.a0 + p, a1: R.a0 + q }), ram = (c: number, k: number, then?: ErtSkin): ErtSkin => (F, y, m, h) => { ertRammed(F, y, y + m * h, c, k); then?.(F, y, m, h); };
  // Openings that shift from storey to storey, one of them the size of two.
  const loose = (seed: number, c = wall, most = 7): ErtSkin => (F, y, m, h) => { const k = sbRound(F.L / 5 / (F.which ? 1 : K.wide), 1, most), p = F.L / k; for (let f = 0; f < Math.floor(m); f++) for (let i = 0; i < k; i++) { const v = M(400 + seed * 31 + f * 7 + i + F.which * 3); if (v < 0.2 && k > 1 && !F.which) continue; const x = Math.min(p * (v > 0.75 ? 0.8 : 0.52), 3.6), t = p * (i + 0.5) + (p - x - 0.5) * 0.45 * (v * 2 - 1); ertHole(K, F, Math.max(x / 2 + 0.35, Math.min(F.L - x / 2 - 0.35, t)), y + f * h + (v > 0.5 ? 0.35 : 0.8), x, v > 0.5 ? h - 0.85 : h - 1.5, W, c, i + f * 5, 0.012); } };
  const screen = (F: SbFace, y0: number, ya: number, o: number, c: number) => { const n = sbRound(F.L / 0.55, 6, 30); ertFine(s, () => { for (let i = 0; i < n; i++) { const t = 0.1 + (F.L - 0.2) * (i + 0.5) / n; sbQ(F, t - 0.09, t + 0.09, o, y0, ya, shade(c, 0.92 + 0.05 * ((i * 7) % 4))); } }); };
  if (kind === 0) {
    const n = Math.max(2, Math.min(4, Math.round(up / 2))), x = Math.min(2.6, w * 0.12); let y = y1, left = up; for (let i = 0; i < n; i++) { const m = i === n - 1 ? left : Math.max(1, Math.round(up / n)), e = (i % 2 === 0) !== flip, P = { a0: R.a0 + (e ? 0 : x) + (i > 1 ? x * 0.4 : 0), a1: R.a1 - (e ? x : 0) - (i > 1 ? x * 0.4 : 0), n0: R.n0 + [0.6, 0, 1.6, 0.8][i], n1: R.n1 - (i % 2) }, c = [wall, pale, shade(wall, 0.88), wall][i], F = ertFace(K, P, 0); ertTier(K, P, y, m, fh, i % 2 ? loose(i, c) : ram(c, i, loose(i, c)), { c, ph: i === n - 1 ? 0.8 : 0.02, r: 0.03 }); if (i) sbFlat(F, 0, F.L, P.n0 - P.n1, 0, y, shade(c, 0.7), -1); if (i % 2 === 0 && i < n - 1) ertPlants(K, ertFace(K, P, 0), e ? P.a1 - P.a0 - 2 : 0.3, e ? P.a1 - P.a0 - 0.3 : 2, -0.8, y + m * fh + 0.03, 0); y += m * fh; left -= m; }
  } else if (kind === 1) {
    const e = Math.max(3.6, w * 0.3), C = at(0, e), P = { ...at(e, w), n0: R.n0 + 0.9 }; ertTier(K, C, y1, up + 0.8, fh, ram(wall, 2, (F, y, m, h) => { for (const u of F.which ? [0.27, 0.7] : [0.62]) ertTallPane(K, F, F.L * u, F.L * u + 0.8, 0.03, y + 0.4, y + m * h - 0.5, 2 + F.which + Math.round(u * 5), ERT_DEEP); }), { ph: 0.5, r: 0.03 }); ertTier(K, P, y1, up, fh, (F, y, m, h) => { loose(4, pale)(F, y, m, h); }, { r: 0.03, c: pale }); const F = ertFace(K, P, 0), k = sbRound(F.L / 4, 1, 6), q = F.L / k;
    for (let i = 0; i < k; i++) { const a = Math.floor(M(500 + i) * Math.max(1, up - 1)), z = Math.min(up, a + 2 + Math.floor(M(520 + i) * 2)), t0 = q * i + 0.06, t1 = q * (i + 1) - 0.06, y0 = y1 + a * fh + 0.1, ya = y1 + z * fh - 0.1, G: SbFace = { ...F, a: F.a + t0, L: t1 - t0 }; ertFine(s, () => { sbQ(G, 0, G.L, 0.76, ya - 0.14, ya, wood); sbQ(G, 0, G.L, 0.76, y0, y0 + 0.14, wood); for (const [t, h] of [[0, -1], [G.L, 1]] as const) sbWall(G, t, 0.03, t, 0.76, h, 0, y0, ya, shade(wood, 0.8)); sbFlat(G, 0, G.L, 0.03, 0.76, y0, shade(wood, 0.6), -1); sbFlat(G, 0.01, G.L - 0.01, 0.03, 0.74, y0 + 0.013, shade(wood, 0.9)); for (const [t, h] of [[0.013, 1], [G.L - 0.013, -1]] as const) sbWall(G, t, 0.03, t, 0.74, h, 0, y0, ya, shade(wood, 0.72)); }); screen(G, y0, ya, 0.75, lerpColor(wood, wall, 0.35)); }
  } else if (kind === 2) {
    const e = 0.4 + 0.1 * M(3), g = Math.max(1.1, w * 0.06), lo = Math.max(2, up - 2), A = at(0, w * e), C = { ...at(w * e + g, w), n0: R.n0 + 1.2 }, S = { ...at(w * e, w * e + g), n0: R.n0 + 2.2 }; ertTier(K, S, y1, up, fh, (F, y, m, h) => { if (!F.which) ertTallPane(K, F, 0.02, F.L - 0.02, 0.02, y, y + h * m, 3, ERT_SQUARE); }, { ph: 0.1, r: 0.01, c: rust }); ertTier(K, A, y1, up, fh, ram(wall, 1, loose(3, wall, 3)), { ph: 0.9, r: 0.03 }); ertTier(K, C, y1, lo, fh, loose(5, pale), { ph: 0.9, r: 0.03, c: pale }); const F = ertFace(K, C, 0); ertPorch(K, { ...F }, F.L * 0.1, F.L * 0.9, -0.9, y1 + lo * fh + 0.02, 2.6, 3, -4.2); ertEdge(ertFace(K, { ...C, n0: R.n0 }, 0), 0, F.L, y1, 0.8, wall);
  } else if (kind === 3) {
    const n = Math.min(4, up), st = Math.min(2.4, (d - 6) / n); let y = y1, left = up; for (let i = 0; i < n; i++) { const m = i === n - 1 ? left : Math.max(1, Math.round(up / n)), x = i * w * 0.1, P = { ...at(x * (M(4) < 0.5 ? 1 : 0.3), w - x * (M(4) < 0.5 ? 0.2 : 0.7)), n0: R.n0 + st * i, n1: R.n1 - 0.45 * i }, c = i % 2 ? pale : wall; ertTier(K, P, y, m, fh, i % 2 ? loose(i, c) : ram(c, i, loose(i, c)), { c, ph: 0.7, r: 0.03, back: i === n - 1 }); y += m * fh; left -= m; const F = ertFace(K, P, 0); if (i < n - 1) ertPlants(K, F, 0.6, F.L - 0.6, -st * 0.45, y + 0.05, sbRound(F.L / 8, 1, 2), 1.4); }
  } else {
    const k = sbRound(w / 5, 2, 7), p = w / k, g = 1.2, F = ertFace(K, R, 0), c = wall, h = fh * up; ertTier(K, { ...R, n0: R.n0 + g }, y1, up, fh, (G, y, m, q) => { if (G.which) ram(c, 1, loose(2))(G, y, m, q); else for (let i = 0; i < k; i++) ertTallPane(K, G, G.L * i / k, G.L * (i + 1) / k, 0.02, y, y + q * m, i * 3, ERT_SQUARE); }, { r: 0.03, c }); for (let i = 0; i <= k; i++) { const x = 0.32 + 0.3 * M(600 + i), t = Math.max(x, Math.min(w - x, p * i)); sbQ(F, t - x, t + x, 0, y1, y1 + h + 0.7, c); ertFine(s, () => { for (const e of [-1, 1]) if (i !== (e < 0 ? 0 : k)) sbWall(F, t + e * x, -g, t + e * x, 0, e, 0, y1, y1 + h + 0.6, shade(c, 0.86)); }); }
    for (let f = 0; f <= up; f++) for (let i = 0; i < k; i++) { if (f && f < up && M(620 + f * 9 + i) < 0.3) continue; const y = y1 + f * fh; sbQ(F, p * i, p * (i + 1), -0.013, y - (f ? 0.35 : 0), y + (f === up ? 0.7 : 0.5), f % 2 ? shade(c, 1.1) : shade(c, 0.94)); if (f) ertDown(F, p * i, p * (i + 1), -g, -0.013, y - 0.35, ERT_CREAM); if (f < up && f && M(660 + f * 5 + i) < 0.26) { sbQ(F, p * i, p * (i + 1), -0.4, y + 0.5, y + fh - 0.35, shade(c, 0.9)); ertFine(s, () => sbPic(F, p * (i + 0.5) - 0.3, p * (i + 0.5) + 0.3, -0.37, y + 0.8, y + fh - 0.6, ERT_DEEP, 0xffffff, K.cell + i)); } if (f === up) sbFlat(F, p * i, p * (i + 1), -g - 0.1, -0.013, y + 0.7, shade(c, 1.06)); } for (const [t, e] of [[0, -1], [w, 1]] as const) sbWall(F, t, -g, t, 0, e, 0, y1, y1 + h + 0.7, c);
  }
};

// An entrance in a porch's back wall is a recess as deep as the porch (ertGround).
const ertDeep = (look: number, w: number, d: number[] = [2.2, 1.8]): NonNullable<BuildingType["entries"]> => d.map((q, i) => ({ e: [ENTRY.recess, look, 0, q], w: w * (i ? 0.7 : 1) }));
const ERT_OLD: BuildingType["entries"] = [...ertDeep(5, 5), ...ertDeep(2, 2), { e: [ENTRY.flush, 5], w: 2.5 }, { e: [ENTRY.recess, 5, 0, 0.9], w: 1.2 }];
const ERT_MID: BuildingType["entries"] = [...ertDeep(4, 5), { e: [ENTRY.flush, 4], w: 3 }, { e: [ENTRY.recess, 4, 0, 1], w: 1.5 }];
const ertType = (draw: SbDraw, years: [number, number], width: [number, number], floors: [number, number], mats: BuildingType["mats"], entries: BuildingType["entries"], depth: [number, number] = [13, 20]): BuildingType => ({ draw, years, width, depth, floors, mats, shop: "may", corner: "may", mid: true, entries, done: [] });
export const EARTHTOWER_TYPES: Record<string, BuildingType> = {
  bathhouse: ertType(ertBathhouse, [1881, 1914], [12, 42], [2, 4], ["stucco", "tile", "stone"], [...ertDeep(5, 6), { e: [ENTRY.flush, 5], w: 1.5 }], [12, 20]),
  sanatorium: ertType(ertSanatorium, [1892, 1930], [14, 42], [2, 5], ["stucco", "stone"], ERT_OLD, [12, 20]),
  stepinn: ertType(ertStepInn, [1914, 1946], [14, 42], [3, 8], ["stucco"], ERT_OLD, [12, 20]),
  lawoffice: ertType(ertLawOffice, [1914, 1958], [10, 42], [2, 6], ["stucco", "stone"], [...ertDeep(5, 2), { e: [ENTRY.flush, 5], w: 3 }, { e: [ENTRY.recess, 5, 0, 1], w: 2 }, { e: [ENTRY.flush, 4], w: 1, y: [1935, 1958] }], [12, 20]),
  pueblocivic: ertType(ertPuebloCivic, [1930, 1975], [12, 42], [1, 4], ["stucco", "stone"], [...ertDeep(5, 3, [2.6, 2]), ...ertDeep(4, 3, [2.6, 2]), { e: [ENTRY.flush, 5], w: 1 }]),
  terracehotel: ertType(ertTerraceHotel, [1958, 1988], [14, 42], [4, 9], ["stucco", "concrete"], ERT_MID),
  sunoffice: ertType(ertSunOffice, [1974, 1994], [12, 42], [3, 7], ["concrete", "stucco"], ERT_MID),
  earthtower: ertType(ertEarthTower, [1996, 2023], [14, 42], [4, 9], ["stone", "stucco", "metal"], ERT_MID),
};
