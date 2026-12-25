// Building types: Saguaro Springs' shops, halls, motels and workshops (docs/long-day-histories.md), all of earth or looking like it.
//
// They are put together with the kits of streetblocks.ts and streetearth.ts. A front is a **row** of blocks side by side (ersRow), each with its own height and its
// own depth back from the front line, so that a building reads as a pile of clay. A block has a **base** (ersBase), a storey of openings cut in a thick wall, and
// a soft mass over it. A **cover** (ersCover) shades the blocks that stand back: a porch of timber, of white posts, of iron, or of thick piers.
//
// A type's model picks one of its designs and then varies its measures. A building whose entrance is a recess of 1.4 m or more has a porch as deep as that
// recess, and its front door is in the wall behind.
import type { Batch } from "./geom.ts";
import type { Rand } from "./rng.ts";
import type { KerbDoor } from "./doors.ts";
import type { Building, BuildingType } from "./streetbuild.ts";
import type { Entry } from "./streetdoors.ts";
import type { SbCrop, SbDraw, SbFace, SbP3, SbRect } from "./streetblocks.ts";
import { frontRect } from "./citykit.ts";
import { lerpColor, shade } from "./colour.ts";
import { DC } from "./decor.ts";
import { DOOR_BACK, lookDoor } from "./doors.ts";
import { FACADE } from "./facadetiles.ts";
import { frontPt } from "./shapes.ts";
import { drawEntry, ENTRY, entryCut, entryOf } from "./streetdoors.ts";
import { ercBeams, ercBells, ercBrick, ercCurve, ercDome, ercGable, ercMass, ercPortal, ercSteps, ercWindow } from "./streetearth.ts";
import { oacPlant } from "./streetoasis.ts";
import { SB_ARCHED, SB_G, SB_LOW, SB_SASH, SB_STEEL, sbArch, sbBay, sbBody, sbBrackets, sbCornice, sbEntry, sbFace, sbFlat, sbFronts, sbGround, sbLot, sbModel, sbOldShop, sbPic, sbQ, sbRoofTop, sbRound, sbSeam, sbSlope, sbTri, sbVar, sbWall } from "./streetblocks.ts";

const ERS_LAMP = -2, ERS_GAS = -5, ERS_GLOW = 0xffd9a0, ERS_BRICK = 0xb0583c, ERS_RUST = 0x9c5230, ERS_TIMBER = 0x7a4c2e, ERS_WHITE = 0xfbf5e6, ERS_IRON = 0x3c4844;
// (Every pane is cut from the old shop windows' glass, over the goods: three lights with a transom. That kind of tile is lit only in warm lamplight after dark.)
const ersPanes = (n: number): SbCrop => [sbVar(FACADE.VICT_SHOPWIN, 3), 6, 26, 6 + Math.round(116 * n / 3), 70], ERS_PANE = ersPanes(2);
type ErsLine = [number, number][];   // [along a face, height] from left to right
interface ErsKit {
  b: Building; s: Batch; rnd: Rand; M: (k: number) => number; Mi: (k: number, n: number) => number;
  R: SbRect; F: SbFace; L: number; fr: number[]; E: Entry | null; cell: number;
  t: number; hw: number;   // the door's middle on the front, and the half width of what its bay keeps clear
  D: number;               // how deep the porch before the door is, or 0
  right: boolean;          // whether the longer stretch of front lies to the right of the door
  c: number; hi: number; wood: number; paint: number; lid: number;   // the colours of its walls, its pale trim, its timber, its painted frames and its roof
  holes: ErsLine;          // the openings of its front's base, along the front
}
const ersLum = (c: number) => (c >> 16 & 255) * 0.3 + (c >> 8 & 255) * 0.59 + (c & 255) * 0.11;
function ersStart(b: Building, s: Batch, rnd: Rand): ErsKit {
  const { M, Mi } = sbModel(b), R = sbLot(b), F = sbFace(b, s, R, 0), E = entryOf(b), deep = E && E.kind === ENTRY.recess ? E.n - b.n0 : 0, t = b.door - b.a0, pale = ersLum(b.trim) > 165, brown = (b.trim >> 16) > (b.trim & 255) + 30;
  return { b, s, rnd, M, Mi, R, F, L: F.L, fr: sbFronts(b), E, cell: Math.floor(rnd() * 40), t, hw: E ? E.keep[1] - b.door + 0.06 : 0.85, D: deep >= 1.4 ? deep : 0, right: t < F.L / 2, c: b.wall,
    hi: pale ? b.trim : ERS_WHITE, wood: pale || !brown ? ERS_TIMBER : b.trim, paint: pale || brown ? b.accent : b.trim, lid: b.roof, holes: [] };
}

// ---- pieces --------------------------------------------------------------------------------------------
const ersFine = (F: SbFace, f: () => void) => { const m = F.s.mark(); f(); F.s.fineFrom(m); };
// What fn draws in plain colour is a warm lamp after dark. (The kits' triangles do not carry the batch's own tag, so the vertices are tagged once they are written.)
function ersLit(s: Batch, fn: () => void) { const m = s.mark(); fn(); const A = s.view().aux; if (A) for (let i = m; i < s.mark(); i++) if (A[i * 3 + 2] === -1) A[i * 3 + 2] = ERS_LAMP; }
// A lantern on a wall at `o`, its middle at y. Its amber glass stays afar.
const ersLamp = (F: SbFace, t: number, y: number, o: number) => { if (t > 0.2 && t < F.L - 0.2) { ersFine(F, () => sbQ(F, t - 0.18, t + 0.18, o + 0.012, y - 0.28, y + 0.32, 0x4a3426)); sbQ(F, t - 0.13, t + 0.13, o + 0.026, y - 0.21, y + 0.21, 0xffd890, ERS_GAS); } };
// How far a piece at height y may stand out of a face, at most `want`.
const ersOut = (F: SbFace, y: number, want: number) => Math.min(want, y >= SB_LOW ? F.high - 0.02 : Math.max(0.03, F.low - 0.04));
// A box on a face, from o0 out to o1. Its front, ends and top stay afar when it is `far`.
function ersBox(F: SbFace, t0: number, t1: number, y0: number, y1: number, o0: number, o1: number, c: number, far = false, under = false) {
  if (t1 - t0 < 0.02 || o1 - o0 < 0.01) return; const m = F.s.mark(), rest = () => { for (const [t, k] of [[t0, -1], [t1, 1]] as const) sbWall(F, t, o0, t, o1, k, 0, y0, y1, shade(c, 0.92)); sbFlat(F, t0, t1, o0, o1, y1, shade(c, 1.06)); };
  sbQ(F, t0, t1, o1, y0, y1, c); if (far) rest(); const n = far ? F.s.mark() : m; if (!far) rest(); if (under) sbFlat(F, t0, t1, o0, o1, y0, shade(c, 0.7), -1); F.s.fineFrom(n);
}
// A sloping buttress against a wall, `out` proud at its foot y0 and level with the wall at y1.
function ersButtress(F: SbFace, t: number, w: number, y0: number, y1: number, out: number, c: number) {
  out = ersOut(F, y0, out); if (out < 0.12) return; const a = Math.max(0.015, t - w / 2), z = Math.min(F.L - 0.015, t + w / 2);
  sbSlope(F, [a, out, y0], [z, out, y0], [z, 0, y1], [a, 0, y1], [0, 1, 0.3], shade(c, 1.03)); for (const [q, k] of [[a, -1], [z, 1]] as const) sbTri(F, [q, 0, y0], [q, out, y0], [q, 0, y1], [k, 0, 0], shade(c, 0.9));
}
// Buttresses on the solid stretches between the openings of a front's base.
function ersButtresses(K: ErsKit, F: SbFace, w: number, y1: number, out: number, c: number) {
  const gaps = [...K.holes, [K.t - K.hw - 0.25, K.t + K.hw + 0.25], [K.L, K.L]].sort((p, q) => p[0] - q[0]); let at = 0; for (const [a, z] of gaps) { if (a - at > 0.55) ersButtress(F, (a + at) / 2, Math.min(w, a - at - 0.12), SB_G, y1, out, c); at = Math.max(at, z); }
}
// Beam ends under a roof, spaced so that a front has no more than about a dozen.
const ersBeams = (K: ErsKit, F: SbFace, t0: number, t1: number, y: number, out: number, c: number, every: number) => ercBeams(F, t0, t1, y, out, c, Math.max(every, K.L / 13));
// A ladder leaning on a wall from y0 to y1.
function ersLadder(K: ErsKit, F: SbFace, t: number, y0: number, y1: number, c: number, from = 0.75) {
  const o = Math.min(from, F.low - 0.05); if (o < 0.15 || Math.abs(F.a - K.R.a0 + t - K.t) < K.hw + 0.45) return; const at = (k: number): [number, number] => [0.05 + (o - 0.05) * (1 - k), y0 + (y1 - y0) * k], [p, q] = [at(0), at(1)];
  ersFine(F, () => { for (const e of [-0.24, 0.24]) sbSlope(F, [t + e - 0.045, p[0], p[1]], [t + e + 0.045, p[0], p[1]], [t + e + 0.045, q[0], q[1]], [t + e - 0.045, q[0], q[1]], [0, 1, 0.3], c); const n = Math.round((y1 - y0) / 0.5); for (let i = 1; i < n; i++) { const [u, y] = at(i / n); sbQ(F, t - 0.24, t + 0.24, u + 0.01, y - 0.035, y + 0.035, c); } });
}
// A painted zigzag band along a wall, and a painted sun.
function ersZigzag(F: SbFace, t0: number, t1: number, y: number, h: number, o: number, c: number) { const n = sbRound((t1 - t0) / (h * 1.5), 2, 16), w = (t1 - t0) / n; ersFine(F, () => { for (let i = 0; i < n; i++) sbTri(F, [t0 + w * i, o, y], [t0 + w * (i + 1), o, y], [t0 + w * (i + 0.5), o, y + h], [0, 1, 0], c); }); }
function ersSun(F: SbFace, t: number, y: number, r: number, o: number, c: number) {
  const P = (a: number, k: number): SbP3 => [t + Math.cos(a) * k, o, y + Math.sin(a) * k];
  ersFine(F, () => { for (let i = 0; i < 6; i++) { const a = Math.PI * 2 * i / 6; sbTri(F, P(a, r * 0.55), P(a + Math.PI / 3, r * 0.55), [t, o, y], [0, 1, 0], c); } for (let i = 0; i < 4; i++) { const a = Math.PI / 2 * i + Math.PI / 2; sbTri(F, P(a - 0.3, r * 0.64), P(a + 0.3, r * 0.64), P(a, r * 1.25), [0, 1, 0], c); } });
}
// A rail along a roof's edge or a gallery: a top bar, a foot bar and balusters.
function ersRail(F: SbFace, t0: number, t1: number, o: number, y: number, h: number, c: number, every = 0.42) {
  sbQ(F, t0, t1, o, y + h - 0.12, y + h, c); ersFine(F, () => { sbWall(F, t0, o - 0.05, t1, o - 0.05, 0, -1, y + h - 0.12, y + h, c); sbQ(F, t0, t1, o, y + 0.08, y + 0.16, c); const n = sbRound((t1 - t0) / every, 2, 22), w = (t1 - t0) / n; for (let i = 0; i <= n; i++) sbQ(F, Math.min(t1 - 0.06, Math.max(t0, t0 + w * i - 0.03)), Math.min(t1, Math.max(t0, t0 + w * i - 0.03) + 0.06), o - 0.004, y, y + h - 0.12, c); });
}
// A round tower or drum of `r` m about (t, o) on a face, from y0 to y1, its top drawn in by `k`, in `n` flat sides.
function ersDrum(K: ErsKit, t: number, o: number, r: number, y0: number, y1: number, c: number, k = 1, n = 10, lid = K.lid) {
  const [x, z] = frontPt(K.b.side, K.R.a0 + t, K.R.n0 - o), P = (i: number, q: number) => { const a = (i + 0.5) / n * Math.PI * 2; return [x + Math.cos(a) * r * q, z + Math.sin(a) * r * q]; };
  for (let i = 0; i < n; i++) {
    const [p, q, u, v] = [P(i, 1), P(i + 1, 1), P(i, k), P(i + 1, k)], a = (i + 1) / n * Math.PI * 2, h: [number, number, number] = [Math.cos(a), 0.1, Math.sin(a)];
    K.s.tri(p[0], y0, p[1], q[0], y0, q[1], v[0], y1, v[1], c, h); K.s.tri(p[0], y0, p[1], v[0], y1, v[1], u[0], y1, u[1], c, h); K.s.tri(x, y1, z, u[0], y1, u[1], v[0], y1, v[1], lid, [0, 1, 0]);
  }
}
// The bands of a rammed-earth wall: 7 to 12 uneven ones up to `top`, from straw through ochre and rose to terracotta. Each edge wavers with the place on the building's plan, so the
// bands meet at every corner.
const ERS_EARTHS = [0xf2dcb0, 0xe6bc7c, 0xd99a72, 0xc87858, 0xeccb98, 0xb86a4a, 0xe2a884, 0xd8a860];
function ersEdges(K: ErsKit, top: number): number[] { const n = Math.min(K.L > 20 ? 10 : 12, Math.max(7, Math.round(top / 0.62))), w = Array.from({ length: n }, (_, i) => 0.55 + 0.9 * K.M(130 + i)), sum = w.reduce((a, q) => a + q, 0); let y = 0; return [0, ...w.map((q) => (y += q / sum * top))]; }
const ersWaver = (K: ErsKit, i: number, a: number, n: number) => 0.075 * Math.sin((a - K.b.a0) * 0.62 + n * 0.71 + i * 2.1 + K.M(150) * 6) + 0.04 * Math.sin((a - K.b.a0) * 1.37 - n * 1.1 + i * 1.3);
type ErsSkin = (F: SbFace, t0: number, t1: number, y0: number, y1: number, c: number) => void;
const ersPlain = (K: ErsKit): ErsSkin => (F, t0, t1, y0, y1, c) => { if (t1 - t0 < 0.01 || y1 - y0 < 0.01) return; if (K.b.mat === "stone") sbQ(F, t0, t1, 0, y0, y1, c, sbVar(FACADE.VICT_PLAIN, 2), t0 / 3.4, (t1 - t0) / 3.4, y0 / 3.4, (y1 - y0) / 3.4); else sbQ(F, t0, t1, 0, y0, y1, c); };
const ersRammed = (K: ErsKit, top: number): ErsSkin => {
  const Y = ersEdges(K, top), n = Y.length - 1, base = lerpColor(0xdca074, K.c, 0.3);   // (Every third band is the bare wall, a hair behind the others, and another third stays afar.)
  return (F, t0, t1, y0, y1) => {
    if (t1 - t0 < 0.01 || y1 - y0 < 0.01) return; const m = Math.max(1, Math.round((t1 - t0) / Math.max(F.which && K.b.flank[F.which - 1] !== "street" ? 6 : 3, K.L / 6))), at = (i: number, t: number) => i === 0 ? -9 : i === n ? 99 : Y[i] + ersWaver(K, i, F.a + F.da * t, F.n + F.dn * t), cut = (y: number) => Math.max(y0, Math.min(y1, y)), o = 0;
    sbQ(F, t0, t1, -0.012, y0, y1, base);
    for (const far of [true, false]) { const f = F.s.mark(); for (let i = 0; i < n; i++) { if (i % 3 === 2 || (i % 3 === 1) !== far) continue; const c = lerpColor(ERS_EARTHS[(i * 3 + K.b.model) % 8], K.c, 0.2); for (let j = 0; j < m; j++) {
      const a = t0 + (t1 - t0) * j / m, z = t0 + (t1 - t0) * (j + 1) / m, [p, q, u, v] = [cut(at(i, a)), cut(at(i, z)), cut(at(i + 1, a)), cut(at(i + 1, z))];
      if (v - q > 0.004) sbTri(F, [a, o, p], [z, o, q], [z, o, v], [0, 1, 0], c); if (u - p > 0.004) sbTri(F, [a, o, p], [z, o, v], [a, o, u], [0, 1, 0], c);
    } } if (!far || t1 - t0 < 1.5 || (F.which && K.b.flank[F.which - 1] !== "street")) F.s.fineFrom(f); }
  };
};

// ---- the base ------------------------------------------------------------------------------------------
// What fills an opening: plate glass, an old shop window, one sheet of glass, small steel panes, a door that rolls up or a pair of timber gates. "deep" is a small window in a
// solid stretch, and "wall" a solid stretch.
type ErsFill = "shop" | "old" | "glass" | "steel" | "roll" | "gate" | "deep" | "wall";
interface ErsBase { y1: number; head: number; pitch: number; pier: number; rec: number; c: number; fill: ErsFill | ((i: number, n: number, seg: number) => ErsFill); sill?: number; frame?: number; lintel?: number; arch?: boolean; most?: number; skin?: ErsSkin; covered?: boolean }   // (`covered`: a porch or a brow stands over its front)
function ersFilled(K: ErsKit, F: SbFace, fill: ErsFill, t0: number, t1: number, y0: number, y1: number, o: number, i: number) {
  const { b, cell, hi } = K, m = (t0 + t1) / 2;
  if (fill === "shop") sbPic(F, t0, t1, o, y0, y1, [sbOldShop(b.shop + (i >> 1))[0], 6, 26, 122, 106], 0xffffff, cell + i);
  else if (fill === "old") sbPic(F, t0, t1, o, y0, y1, sbOldShop(b.shop + i), b.year < 1913 ? lerpColor(hi, b.accent, 0.12) : lerpColor(K.paint, hi, 0.2), cell + i);
  else if (fill === "glass") { const w = t1 - t0, n = Math.ceil(w / 4.4), p = w / n; for (let j = 0; j < n; j++) sbPic(F, t0 + p * j, t0 + p * (j + 1), o, y0, y1, ersPanes(Math.min(3, Math.ceil(p / 1.5))), 0xffffff, cell + i); }
  else if (fill === "steel") sbPic(F, t0, t1, o, y0, y1, SB_STEEL, 0xffffff, cell + i);
  else {
    const roll = fill === "roll", c = roll ? lerpColor(b.accent, hi, i % 2 ? 0.5 : 0.12) : i % 2 ? shade(K.paint, 0.9) : K.paint, d = shade(c, 0.72); sbQ(F, t0, t1, o, y0, y1, c);
    ersFine(F, () => { if (roll) for (let y = y0 + 0.45; y < y1 - 0.2; y += 0.5) sbQ(F, t0, t1, o + 0.013, y, y + 0.08, d); else { for (const t of [m, (t0 + m) / 2, (m + t1) / 2]) sbQ(F, t - 0.035, t + 0.035, o + 0.013, y0, y1, d); for (const y of [y0 + 0.4, y1 - 0.6]) sbQ(F, t0 + 0.05, t1 - 0.05, o + 0.026, y, y + 0.14, shade(ERS_TIMBER, 0.7)); } });
  }
}
// The spandrels of an arch from t0 to t1 whose crown is at yh. Afar it is two cut corners.
function ersArched(F: SbFace, t0: number, t1: number, yh: number, rise: number, c: number, o: number, n = 6) {
  const w = t1 - t0; for (const [t, d] of [[t0, 1], [t1, -1]]) sbTri(F, [t, o - 0.03, yh - rise * 0.62], [t, o - 0.03, yh], [t + d * w * 0.27, o - 0.03, yh], [0, 1, 0], c); ersFine(F, () => sbArch(F, t0, t1, yh - rise, rise, yh, o, c, n));
}
// A storey from the ground to y1 on a face: a thick wall with its openings laid out from each end to the door's bay. It wants a body `rec` + 0.06 back.
function ersBase(K: ErsKit, F: SbFace, o: ErsBase) {
  const { b, s, E } = K, L = F.L, yh = SB_G + o.head, e = -o.rec, u = b.door - F.a, ys = SB_G + (o.sill ?? 0), skin = o.skin ?? ersPlain(K), here = F.which === 0 && u > 0 && u < L && Math.abs(F.n - b.n0 - K.D) < 0.05;
  const segs: ErsLine = [], holes: [number, number, ErsFill, number][] = [], frame = o.frame ?? shade(o.c, 0.74); let d0 = L, d1 = L;
  if (!here) segs.push([0, L]);
  else {
    d0 = Math.max(0, u - K.hw - 0.4); d1 = Math.min(L, u + K.hw + 0.4); if (d0 < 1.3) d0 = 0; if (L - d1 < 1.3) d1 = L; if (d0 > 0) segs.push([0, d0]); if (d1 < L) segs.push([d1, L]);
    if (K.D) { skin(F, d0, d1, SB_G, yh, o.c); ersFine(F, () => lookDoor(s, { side: b.side, a: b.door, n: E!.n, half: E!.half, h: E!.h, look: E!.look, frame: K.paint === b.accent ? K.hi : K.paint, panel: b.accent } as KerbDoor, E!.sill, DOOR_BACK)); }
    else { const C = entryCut(b); if (C) { const p = C.a0 + 0.01 - F.a, z = C.a1 - 0.01 - F.a; skin(F, d0, p, SB_G, yh, o.c); skin(F, z, d1, SB_G, yh, o.c); skin(F, p, z, C.y1 - 0.01, yh, o.c); } else skin(F, d0, d1, SB_G, yh, o.c); ersFine(F, () => { if (E) drawEntry(s, b, { wood: K.paint === b.accent ? K.hi : K.paint, wall: shade(o.c, 0.8), stone: lerpColor(o.c, 0xd8c0a0, 0.6) }); else sbEntry(b, F, u, "plain", yh); }); }
    for (const [k, room] of [[1, d1 - u], [-1, u - d0]]) if (room - K.hw > 0.36) ersLamp(F, u + k * (K.hw + 0.2), SB_G + 2.05, 0);
  }
  segs.forEach(([s0, s1], si) => {
    const by0 = s0 > 0, by1 = s1 < L, len = s1 - s0, n = sbRound(len / (F.which ? Math.min(4.6, o.pitch * 1.35) : o.pitch), 1, o.most ?? 6), p = len / n, pw = Math.min(o.pier, p * 0.42);
    for (let i = 0; i < n; i++) { const f0 = typeof o.fill === "function" ? o.fill(i, n, si) : o.fill, f = F.which && f0 === "wall" ? "deep" : f0; if (f !== "wall") holes.push([s0 + p * i + (i ? pw / 2 : by0 ? 0.08 : pw), s0 + p * (i + 1) - (i < n - 1 ? pw / 2 : by1 ? 0.08 : pw), F.which && f !== "deep" && i % 2 ? "deep" : f, i + si * 5]); }
  });
  holes.sort((p, q) => p[0] - q[0]); const spans = holes.map(([p, q, f]): [number, number] => { const m = (p + q) / 2, h = f === "deep" ? Math.min(0.8, q - p - 0.2) / 2 + 0.3 : (q - p) / 2; return [m - h, m + h]; }); if (!F.which) K.holes.push(...spans.map(([p, q]): [number, number] => [F.a - K.R.a0 + p, F.a - K.R.a0 + q]));
  // (A lantern hangs on every other pier between two openings.)
  for (let i = K.b.model % 2; i + 1 < spans.length; i += 2) { const p = spans[i][1], q = spans[i + 1][0], m = (p + q) / 2; if (q - p > 0.5 && !(here && m > d0 - 0.2 && m < d1 + 0.2)) ersLamp(F, m, SB_G + 2.35, 0); }
  let at = here && d0 === 0 ? d1 : 0; skin(F, 0, L, yh, o.y1, o.c);
  const solid = (t: number) => { if (here && at < d0 - 0.001 && t > d0) { skin(F, at, d0, SB_G, yh, o.c); at = d1; } if (t - at > 0.01) skin(F, at, t, SB_G, yh, o.c); };
  for (const [t0, t1, f, i] of holes) {
    if (f === "deep") {   // (Its lintel lies over the top of an ordinary kerb door, which the city may set on a street side.)
      ercWindow(F, (t0 + t1) / 2, SB_G + 1.17, Math.min(0.8, t1 - t0 - 0.2), 1.15, ERS_PANE, K.cell + i, o.c, K.paint, { lintel: o.lintel }); continue; }
    const y0 = f === "roll" || f === "gate" ? SB_G : ys; solid(t0); at = t1; if (y0 > SB_G) { skin(F, t0, t1, SB_G, y0, o.c); sbFlat(F, t0, t1, e, 0, y0, shade(o.c, 1.05)); }
    ersFilled(K, F, f, t0, t1, y0, yh, e, i); sbWall(F, t0, e, t0, 0, 1, 0, y0, yh, frame); sbWall(F, t1, e, t1, 0, -1, 0, y0, yh, frame);
    if (o.arch) ersArched(F, t0, t1, yh, Math.min((t1 - t0) / 2, o.head * 0.4), o.c, 0, 6);
    ersFine(F, () => { sbFlat(F, t0, t1, e, 0, yh, shade(frame, 0.7), -1); if (o.lintel !== undefined && !o.arch) { sbQ(F, t0 - 0.22, t1 + 0.22 > L ? L - 0.015 : t1 + 0.22, 0.05, yh, yh + 0.26, o.lintel); sbFlat(F, Math.max(0.015, t0 - 0.22), Math.min(L - 0.015, t1 + 0.22), 0, 0.05, yh + 0.26, shade(o.lintel, 1.15)); } });
    if (b.done.includes("awning") && (f === "shop" || f === "old") && !o.arch && !(o.covered && !F.which)) { const y = Math.max(SB_LOW, yh), w = ersOut(F, y, 1.1); for (const [h, k] of [[0.75, 1], [0.72, -1]]) sbSlope(F, [t0 + 0.05, w, y], [t1 - 0.05, w, y], [t1 - 0.05, 0.06, y + h], [t0 + 0.05, 0.06, y + h], [0, k, k], k > 0 ? (i % 2 ? shade(b.accent, 1.15) : b.accent) : shade(b.accent, 0.55)); }
  }
  if (at < L - 0.001) solid(L);
}

// ---- the row -------------------------------------------------------------------------------------------
// One block of a front: from t0 to t1, `set` m back from the front line, its top, and what stands on it.
interface ErsBlock { t0: number; t1: number; set: number; top: number; c?: number; n1?: number; base?: Partial<ErsBase>; line?: ErsLine; crisp?: boolean; r?: number; skin?: ErsSkin }
// The front cut in blocks near the fractions `at`, with no cut in the door's bay and no block under `least` m.
function ersCuts(K: ErsKit, at: number[], least = 1.7): ErsLine {
  const { L } = K, a = K.t - K.hw - 0.16, z = K.t + K.hw + 0.16, cuts = [0]; const ok = (t: number) => t - cuts[cuts.length - 1] >= least && L - t >= least;
  for (const f of at) { const t = f * L, q = t > a && t < z ? (t - a < z - t ? [a, z] : [z, a]) : [t]; const g = q.find(ok); if (g !== undefined) cuts.push(g); }
  cuts.push(L); return cuts.slice(1).map((t, i) => [cuts[i], t]);
}
const ersHolds = (K: ErsKit, B: { t0: number; t1: number }) => K.t > B.t0 && K.t < B.t1;
// Draws the blocks and returns their front faces. Each has the base `o`, changed by its own.
function ersRow(K: ErsKit, blocks: ErsBlock[], o: ErsBase): SbFace[] {
  const { b, s, R } = K, n = blocks.length;
  // (A block runs on into the worn corner of a neighbour that stands forward of it, or level with it and higher, with its front and back 4 mm behind that one's.)
  const reach = (i: number) => [i - 1, i + 1].map((j) => { const B = blocks[i], N = blocks[j]; return N && !N.line && !N.crisp && !N.skin && (N.set < B.set - 0.01 ? B.set - N.set < 0.4 : N.set < B.set + 0.01 && N.top > B.top + 0.01) ? 0.4 : 0; });
  const behind = (i: number): number => Math.max(0, ...reach(i).map((r, e) => (r ? 0.004 + behind(e ? i + 1 : i - 1) : 0)));
  return blocks.map((B, i) => {
    const P: SbRect = { a0: R.a0 + B.t0, a1: R.a0 + B.t1, n0: R.n0 + B.set, n1: B.n1 ?? R.n1 }, ends = [i === 0, i === n - 1], q: ErsBase = { ...o, c: B.c ?? o.c, covered: B.set >= 1 || !blocks.some((N) => N.set >= 1), ...B.base }, c = q.c, y1 = Math.min(q.y1, B.top - 0.3), rec = q.rec + 0.06, clad = q.skin ? [1, 2].filter((k) => ends[k - 1] && b.flank[k - 1] === "gap") : [];
    const fronts = [0, ...[1, 2].filter((k) => ends[k - 1] && b.flank[k - 1] === "street")], bared = [1, 2].filter((k) => { const N = blocks[k === 1 ? i - 1 : i + 1]; return !N || N.top < B.top - 0.01 || N.set > B.set + 0.01; });
    if (ersHolds(K, B) && !B.set) sbGround(b, s, P, SB_G, y1, c, [...fronts, ...clad], rec); else sbBody(b, s, P, SB_G, y1, c, [...fronts, ...clad], rec); for (const k of clad) { const G = sbFace(b, s, P, k); q.skin!(G, 0, G.L, SB_G, y1, c); }
    for (const k of [0, 1, 2, 3]) if (k % 3 === 0 || ends[k - 1]) { const G = sbFace(b, s, P, k); sbSeam(G, 0, 0, G.L, 0, 0, 1, y1, 0.03); }   // (The joint between the ground storey and the walls above would let light through.)
    const face = (k: number) => { const G = sbFace(b, s, P, k); if (!k) { G.c0 = G.c0 && ends[0]; G.c1 = G.c1 && ends[1]; } return G; }, F = face(0);
    // (The wall under a porch is in its shade.)
    const under = b.mat === "stucco" && !q.skin && ((B.set >= 1.4 && B.set < 3) || (!B.set && n === 1 && b.n0 >= 1.45 && (b.type === "tradingpost" || b.type === "wagonstore"))), dim: ErsSkin = (G, t0, t1, ya, yb, col) => { if (t1 - t0 > 0.01 && yb - ya > 0.01) sbQ(G, t0, t1, 0, ya, yb, shade(col, 0.84)); };
    for (const k of fronts) ersBase(K, face(k), { ...q, y1, ...(under && !k ? { skin: dim } : {}) });

    ersFine(F, () => { for (const k of [1, 2]) if (!fronts.includes(k) && !clad.includes(k) && (ends[k - 1] || bared.includes(k))) sbWall(F, k === 1 ? 0 : F.L, -rec, k === 1 ? 0 : F.L, 0, k === 1 ? -1 : 1, 0, SB_G, y1, shade(c, 0.95)); });
    const into = reach(i), hair = behind(i);
    if (B.line || B.crisp || B.skin) ersCrisp(K, P, y1, B.top, c, [0, 3, ...bared], B.skin ?? q.skin ?? ersPlain(K), B.line);
    else {
      ercMass(b, s, hair ? { ...P, a0: P.a0 - into[0], a1: P.a1 + into[1], n0: P.n0 + hair, n1: P.n1 - hair } : P, y1, B.top, c, K.lid, { faces: [0, 3, ...bared], r: B.r ?? 0.26, ph: 0.5, square: [!ends[0], !ends[1]], butt: [!bared.includes(1), !bared.includes(2)] });
      ersFine(F, () => { for (const [k, t] of [[0, 0], [1, F.L]]) if (!ends[k] || b.flank[k] !== "party") for (const o of [0, P.n0 - P.n1 + 0.42]) sbFlat(F, t ? t - 0.42 : 0.02, t ? t - 0.02 : 0.42, o - 0.4, o - (o ? 0 : 0.02), y1 + 0.002, shade(c, 1.04)); });
    }
    ersGapside(K, P, SB_G, B.top, c, ends); if (F.L > 5) DC.roofs.push({ r: frontRect(b.side, P.a0, P.a1, P.n0, P.n1), top: B.top - 0.5 }); return F;
  });
}
// The small deep windows of a wall on a gap: two or three a storey, or two wide ones. `on` says which ends of P are the building's own.
const ERS_GAPS: Record<string, [number, number, number]> = { wagonstore: [0.9, 1.6, 0], railstore: [0.9, 1.7, 0], woolhouse: [0.95, 0.7, 1.1], mudworks: [1.2, 0.8, 0.8], rammedshops: [0.6, 1.7, 0], chapelhall: [0.7, 1.4, 0.3] };   // [width, height, how much higher than 1 m over the floor the ground storey's stand]
function ersGapside(K: ErsKit, P: SbRect, y0: number, y1: number, c: number, on: boolean[] = [P.a0 < K.R.a0 + 0.5, P.a1 > K.R.a1 - 0.5]) {
  const { b, s, M } = K, [w0, h, up] = ERS_GAPS[b.type] ?? [0.8, 1.15, 0]; for (const k of [1, 2]) {
    if (b.flank[k - 1] !== "gap" || !on[k - 1]) continue; const F = sbFace(b, s, P, k), wide = M(160 + k) < 0.25 && b.type !== "rammedshops", n = wide || F.L < 9 ? 2 : 3, w = Math.min(wide ? w0 * 1.9 : w0, F.L / n - 0.7); if (w < 0.4) continue;
    for (let f = 0; f < 6; f++) { const y = f ? 4.85 + 3.25 * (f - 1) : SB_G + 1 + up; if (y < y0 + 0.25 || y + h > y1 - 0.55) continue; for (let i = 0; i < n; i++) ercWindow(F, F.L * (i + 0.42 + 0.16 * M(170 + i + k * 3)) / n, y, w, h, up && b.type !== "chapelhall" ? SB_STEEL : ERS_PANE, K.cell + i * 3 + k, c, K.paint, b.type === "chapelhall" ? { arch: true } : M(165) < 0.5 && b.type !== "railstore" ? { lintel: K.wood } : {}); }
  }
}
// A mass with sharp edges over P from y0 to y1, with a flat lid, or with a gable of outline `line` standing up from its front.
function ersCrisp(K: ErsKit, P: SbRect, y0: number, y1: number, c: number, faces: number[], skin: ErsSkin = ersPlain(K), line?: ErsLine) {
  const { b, s } = K, F = sbFace(b, s, P, 0), D = P.n1 - P.n0; for (const q of faces) { const G = sbFace(b, s, P, q); if (q === 3) sbQ(G, 0, G.L, 0, y0, y1, shade(c, 0.95)); else skin(G, 0, G.L, y0, y1, c); }
  if (!line) sbFlat(F, 0, F.L, -D, 0, y1, shade(c, 1.07)); const e0 = line ? (faces.includes(1) ? 0.004 : 0) : 0.32, e1 = line ? (faces.includes(2) ? 0.004 : 0) : 0.32; sbFlat(F, e0, F.L - e1, (line ? 0.004 : 0.32) - D, line ? 0 : -0.32, y1 + (line ? -0.04 : 0.014), K.lid);
  if (line) { ercGable(F, line, y1, 0, c, 0.36); ersFine(F, () => { for (const [[t, y], k] of [[line[0], -1], [line[line.length - 1], 1]] as const) if (y > y1 + 0.02) sbWall(F, t, -0.36, t, 0, k, 0, y1, y, shade(c, 0.94)); }); }
}
// A skin with a row of deep openings in it on the front: each [from, to, foot, head], its glass `rec` back in a frame of `frame`. `lintel` is a slim bar over each.
function ersPunched(K: ErsKit, skin: ErsSkin, holes: [number, number, number, number][], rec: number, frame: number, o: { fill?: ErsFill; lintel?: number; on?: number[] } = {}): ErsSkin {
  return (F, t0, t1, y0, y1, c) => {
    if (!(o.on ?? [0]).includes(F.which)) { skin(F, t0, t1, y0, y1, c); return; } let at = t0;
    holes.forEach(([a, z, p, head], i) => {
      if (z > t1 - 0.1 || a < at) return; const q = head > y1 - 0.02 ? y1 - 0.3 : head; skin(F, at, a, y0, y1, c); at = z; skin(F, a, z, y0, p, c); skin(F, a, z, q, y1, c); ersFilled(K, F, o.fill ?? "glass", a, z, p, q, -rec, i + 9); if (q - p > 2.8 && z - a > 0.8) sbQ(F, a, z, -rec + 0.02, (p + q) / 2 - 0.3, (p + q) / 2 + 0.3, frame);
      sbWall(F, a, -rec, a, 0, 1, 0, p, q, frame); sbWall(F, z, -rec, z, 0, -1, 0, p, q, frame); ersFine(F, () => { sbFlat(F, a, z, -rec, 0, p, shade(frame, 1.15)); sbFlat(F, a, z, -rec, 0, q, shade(frame, 0.7), -1); if (o.lintel !== undefined) ersBox(F, Math.max(0.02, a - 0.3), Math.min(F.L - 0.02, z + 0.3), q, q + 0.16, 0, 0.05, o.lintel); });
    });
    skin(F, at, t1, y0, y1, c);
  };
}
// n openings of w by h with their feet on y, evenly from t0 to t1.
const ersEven = (t0: number, t1: number, n: number, w: number, y: number, h: number): [number, number, number, number][] => Array.from({ length: n }, (_, i) => { const m = t0 + (t1 - t0) * (i + 0.5) / n, k = Math.min(w, (t1 - t0) / n - 0.4) / 2; return [m - k, m + k, y, y + h]; });
// A further mass standing on the row, `set` back from the front line. It returns its front face.
function ersPile(K: ErsKit, t0: number, t1: number, set: number, y0: number, y1: number, c = K.c, depth = 99, skin?: ErsSkin): SbFace {
  const { b, s, R } = K, P: SbRect = { a0: R.a0 + t0, a1: R.a0 + t1, n0: R.n0 + set, n1: Math.min(R.n1 - 0.4, R.n0 + set + depth) };
  if (skin) ersCrisp(K, P, y0, y1, c, [0, 1, 2, 3], skin); else ercMass(b, s, P, y0, y1, c, K.lid, { r: 0.26, ph: 0.4 }); ersGapside(K, P, y0, y1, c); return sbFace(b, s, P, 0);
}
// A row of small deep windows from t0 to t1 with their feet on y, about `every` m apart.
function ersWindows(K: ErsKit, F: SbFace, t0: number, t1: number, y: number, w: number, h: number, every = 2.4, o: { lintel?: number; arch?: boolean } = {}, wall = K.c, crop = ERS_PANE) {
  const n = Math.floor((t1 - t0) / every + 0.35); for (let i = 0; i < n; i++) ercWindow(F, t0 + (t1 - t0) * (i + 0.5) / n, y, Math.min(w, (t1 - t0) / n - 0.4), h, crop, K.cell + i * 3, wall, K.paint, o);
}
// Windows high on the street sides, where the block at that end is tall enough for them.
function ersSides(K: ErsKit, blocks: ErsBlock[], y: number, w: number, h: number) { for (const q of K.fr) if (q) { const B = blocks[q === 1 ? 0 : blocks.length - 1]; if (B.top < y + h + 0.7) continue; const F = sbFace(K.b, K.s, { ...K.R, n0: K.R.n0 + B.set }, q); ersWindows(K, F, 0.8, F.L - 0.8, y, w, h, 3.4); } }

// ---- covers --------------------------------------------------------------------------------------------
type ErsCover = "timber" | "white" | "iron" | "piers" | "arches";
// A porch from t0 to t1 of the front, from the wall at `back` out to `out`, its roof at about y.
function ersPorch(K: ErsKit, t0: number, t1: number, back: number, out: number, y: number, kind: ErsCover, y0 = SB_G, F = K.F) {
  const { hi, wood, M } = K, W = t1 - t0, low = y0 < SB_G + 0.1, skip = [K.t - K.hw, K.t + K.hw] as const, lane = low && skip[1] > t0 && skip[0] < t1; if (W < 1.2) return;
  if (kind === "timber") ercPortal(F, t0, t1, back, out, y0, y, sbRound(W / 2.9, 1, 7), wood, shade(K.c, 1.04), lane ? skip : undefined);
  else if (kind === "white" || kind === "iron") {   // posts under a roof that falls to the street
    const c = kind === "white" ? hi : ERS_IRON, r = kind === "white" ? 0.1 : 0.06, u = y - 0.4, n = sbRound(W / 2.7, 1, 7), yb = y + Math.min(0.55, (out - back) * 0.28), top = kind === "white" ? shade(K.lid, 0.95) : lerpColor(K.lid, 0x8fa39a, 0.35);
    sbQ(F, t0, t1, out, u, y, c); sbSlope(F, [t0, out, y], [t1, out, y], [t1, back, yb], [t0, back, yb], [0, 0.4, 1], top); for (const [t, k] of [[t0, -1], [t1, 1]] as const) sbSlope(F, [t, out, u], [t, out, y], [t, back, yb], [t, back, u], [k, 0, 0], shade(c, 0.95)); ersFine(F, () => sbFlat(F, t0, t1, back, out, u, shade(c, 0.75), -1));
    for (let i = 0; i <= n; i++) {
      const t = t0 + r + 0.05 + (W - 2 * r - 0.1) * i / n; if (lane && t > skip[0] - r && t < skip[1] + r) continue; const o = out - 0.04; sbQ(F, t - r, t + r, o, y0, u, c);
      ersFine(F, () => { for (const k of [-1, 1]) sbWall(F, t + k * r, o - 2 * r, t + k * r, o, k, 0, y0, u, shade(c, 0.88)); if (kind === "white") { sbQ(F, t - r - 0.05, t + r + 0.05, o + 0.02, u - 0.16, u, c); sbQ(F, t - r - 0.05, t + r + 0.05, o + 0.02, y0, y0 + 0.22, c); } else for (const k of [-1, 1]) if (t + k * 0.5 > t0 && t + k * 0.5 < t1 && (!lane || t + k * 0.6 < skip[0] || t + k * 0.6 > skip[1])) sbTri(F, [t + k * r, o - 0.01, u], [t + k * 0.55, o - 0.01, u], [t + k * r, o - 0.01, u - 0.5], [0, 1, 0], c); });
    }
  } else {   // thick piers of earth
    const c = shade(K.c, 1.03), pw = 0.5 + M(120) * 0.3, head = y - 0.55, holes = ersGaps(t0, t1, 2.6 + M(121), pw, lane ? skip : null), ends = [t0, t1]; let at = t0;
    sbQ(F, t0, t1, out, head, y, c); sbFlat(F, t0, t1, back, out, y, shade(c, 1.05)); for (const k of [0, 1]) sbWall(F, ends[k], back, ends[k], out, k ? 1 : -1, 0, head, y, shade(c, 0.93));
    ersFine(F, () => { sbFlat(F, t0, t1, back, out, head, shade(c, 0.68), -1); });
    for (const [a, z] of [...holes, [t1, t1]]) {
      if (a - at > 0.12) { sbQ(F, at, a, out, y0, head, c); if (low && a - at > 0.42) ersLamp({ ...F, n: F.n - out }, (at + a) / 2, y0 + 2.3, 0); for (const [q, k] of [[a, 1], [at, -1]] as const) sbWall(F, q, out - 0.45, q, out, k, 0, y0, head, shade(c, 0.86)); ersFine(F, () => sbWall(F, at, out - 0.45, a, out - 0.45, 0, -1, y0, head, shade(c, 0.8))); }
      if (kind === "arches" && z > a) { const E = K.E, over = lane && a < skip[1] && z > skip[0] ? Math.max(0.12, head - (E ? E.top : 2.5) - (out > 0 ? 0.57 : 0.2)) : 9; ersArched(F, a, z, head, Math.min((z - a) / 2, 1.1, over), c, out, 6); } at = z;
    }
  }
  // (A lantern hangs in the middle of each bay but the door's.)
  if (low && kind !== "piers" && kind !== "arches") { const n = sbRound(W / 2.9, 1, 7), o = out - 0.12, u = y - 0.4; for (let i = 0; i < n; i++) { const t = t0 + W * (i + 0.5) / n; if (lane && t > skip[0] - 0.25 && t < skip[1] + 0.25) continue; sbQ(F, t - 0.13, t + 0.13, o, u - 0.52, u - 0.16, 0xffd890, ERS_GAS); ersFine(F, () => { sbQ(F, t - 0.17, t + 0.17, o + 0.012, u - 0.16, u - 0.06, 0x4a3426); sbQ(F, t - 0.02, t + 0.02, o, u - 0.06, u + 0.1, 0x4a3426); }); } }
  if (low) ersFine(F, () => { sbFlat(F, t0 + 0.02, t1 - 0.02, back, out - 0.02, SB_G + 0.013, lerpColor(K.c, 0xb07850, 0.4)); ersLit(K.s, () => { const n = sbRound(W / 4, 1, 4); for (let i = 0; i < n; i++) { const t = t0 + W * (i + 0.5) / n; sbFlat(F, t - 0.5, t + 0.5, (back + out) / 2 - 0.35, (back + out) / 2 + 0.35, y - (kind === "timber" ? 0.17 : kind === "white" || kind === "iron" ? 0.42 : 0.57), ERS_GLOW, -1); } }); });
}
// The openings between thick piers from t0 to t1, one of them round the lane to the door.
function ersGaps(t0: number, t1: number, pitch: number, pw: number, skip: readonly [number, number] | null): ErsLine {
  const run = (a: number, z: number): ErsLine => { const n = sbRound((z - a + pw) / pitch, 1, 7), p = (z - a + pw) / n; return z - a < 0.7 ? [] : Array.from({ length: n }, (_, i): [number, number] => [a + p * i, a + p * (i + 1) - pw]); }, e0 = t0 + pw, e1 = t1 - pw;
  if (!skip) return run(e0, e1); const even = run(e0, e1); if (even.some(([a, z]) => a <= skip[0] && z >= skip[1])) return even;
  let [d0, d1] = [skip[0] - 0.05, skip[1] + 0.05]; if (d0 - e0 < pw + 0.8) d0 = Math.min(e0, d0); if (e1 - d1 < pw + 0.8) d1 = Math.max(e1, d1); d0 = Math.max(t0 + 0.06, d0); d1 = Math.min(t1 - 0.06, d1); return [...run(e0, d0 - pw), [d0, d1], ...run(d1 + pw, e1)];
}
// The cover of a row: a porch over each run of blocks that stand back, or else one in the forecourt, or a brow of boards on beams where the pavement is near.
// `span` is the stretch of front it takes when no block stands back.
function ersCover(K: ErsKit, blocks: ErsBlock[], kind: ErsCover, y: number, span: [number, number] = [0, K.L], brow = true) {
  const { F, b, L } = K; let got = false;
  for (let i = 0; i < blocks.length; i++) { if (blocks[i].set < 1) continue; let j = i; while (j + 1 < blocks.length && Math.abs(blocks[j + 1].set - blocks[i].set) < 0.05) j++; ersPorch(K, blocks[i].t0 + 0.018, blocks[j].t1 - 0.018, -blocks[i].set, -0.02, y, kind); got = true; i = j; }
  if (got) return; const [t0, t1] = [Math.max(0.015, span[0]), Math.min(L - 0.015, span[1])];
  if (b.n0 >= 1.45) ersPorch(K, t0, t1, 0, b.n0 - 0.12, y, kind); else if (brow) ersBrow(K, F, t0, t1, Math.max(y, SB_LOW + 0.06), K.wood);
}
function ersBrow(K: ErsKit, F: SbFace, t0: number, t1: number, y: number, c: number, want = 1.2) {
  y = Math.max(y, SB_LOW + 0.2); const out = ersOut(F, y, want); ersBox(F, t0, t1, y, y + 0.14, 0, out, c, true, true); ersGlowLine(F, t0, t1, y); if (out > 0.3) ersBeams(K, F, t0 + 0.1, t1 - 0.1, y - 0.1, out - 0.06, c, 1.1);
}
// Pots, a bench and a few plants between a front and the pavement, clear of the way to the door and of the stretch `off`.
function ersYard(K: ErsKit, off: [number, number] | null = null) {
  const { b, s, L, M, Mi, F } = K; if (b.n0 < 0.75) return;
  ersFine(F, () => { const n = Math.min(3, Math.max(1, Math.round(L / 5.5))); for (let i = 0; i < n; i++) {
    const t = 0.7 + (L - 1.4) * (i + 0.2 + 0.6 * M(60 + i)) / n, o = Math.min(b.n0 - 0.45, 0.5), k = Mi(80 + i, 4); if ((t > K.t - K.hw - 0.9 && t < K.t + K.hw + 0.9) || (off && t > off[0] - 0.5 && t < off[1] + 0.5)) continue;
    if (k < 2) { ersDrum(K, t, o, 0.27, SB_G, SB_G + 0.55, k ? K.paint : shade(ERS_BRICK, 1.15), 0.8, 6, 0x6a4a34); oacPlant(b, s, K.R.a0 + t, K.R.n0 - o, SB_G + 0.5, 0.6, k ? 0 : 3, b.model + i); } else if (k === 2) ersBox(F, t - 0.8, t + 0.8, SB_G, SB_G + 0.45, 0.06, 0.5, K.paint); else oacPlant(b, s, K.R.a0 + t, K.R.n0 - o, SB_G, 0.7, 0, b.model + i);
  } });
}
const ersTop = (K: ErsKit, y: number, units = 1) => sbRoofTop(K.b, K.s, K.R, y, K.rnd, { units });

// ---- the types -----------------------------------------------------------------------------------------
const ersBlocks = (cuts: ErsLine, f: (i: number, n: number, w: number) => Omit<ErsBlock, "t0" | "t1">): ErsBlock[] => cuts.map(([t0, t1], i) => ({ t0, t1, ...f(i, cuts.length, t1 - t0) }));
// Traders' stores: thick earth walls under a deep porch on corbelled posts, with a stepped, curved or lopsided top.
const ersTradingpost: SbDraw = (b, _g, s, rnd) => {
  const K = ersStart(b, s, rnd), { M, Mi, L, D, wood, c } = K, k = Mi(1, 7), two = b.floors > 1, y1 = 3.95, lo = 4.7 + M(2) * 0.4, hi = two ? 7.3 + M(2) * 0.4 : lo + 0.7 + M(3) * 0.4, far = K.right ? 1 : 0;
  const o: ErsBase = { y1, head: 2.75, pitch: 2.9 + M(4), pier: 0.8, rec: 0.36, c, fill: (i) => (M(5) < 0.5 || i % 2 === 0 ? "old" : "deep"), lintel: wood, sill: M(6) < 0.5 ? 0.45 : 0, frame: K.paint }, whole: ErsLine = [[0, L]], base = two ? 7 : 4.5; let blocks: ErsBlock[], span: [number, number] = [0, L];
  const tall = (i: number, n: number) => i === (far ? n - 1 : 0);
  if (k === 0) blocks = ersBlocks(whole, () => ({ set: D, top: base, line: ercSteps(0, L, base + 0.3, 1.5, L > 9 ? 3 : 2, 0.34) }));
  else if (k === 1) blocks = ersBlocks(whole, () => ({ set: D, top: base, line: ercCurve(0, L, base + 0.35, 1.8) }));
  else if (k === 2) blocks = ersBlocks(ersCuts(K, [far ? 0.62 : 0.38]), (i, n) => ({ set: D, top: tall(i, n) ? hi + 0.5 : lo, c: i ? shade(c, 0.95) : c }));
  else if (k === 3) blocks = ersBlocks(whole, () => ({ set: D, top: two ? hi : lo + 0.3, r: 0.45 }));
  else if (k === 4) { blocks = ersBlocks(ersCuts(K, [far ? 0.66 : 0.34]), (i, n) => { const q = tall(i, n) && n > 1 && !(far ? K.t > L * 0.7 : K.t < L * 0.3); return { set: q ? 0 : D, top: tall(i, n) ? hi + 0.7 : lo, base: q ? { fill: "deep" } : {} }; }); for (const B of blocks) if (ersHolds(K, B)) { if (B.set !== D) B.set = D; span = [B.t0, B.t1]; } }
  else if (k === 5) { blocks = ersBlocks(ersCuts(K, [0.24, 0.76], 1.5), (i, n) => ({ set: n > 2 && i !== 1 ? 0 : D, top: i === 1 || n < 2 ? (two ? hi : lo) : (two ? hi : lo) + 0.75, base: n > 2 && i !== 1 ? { fill: "deep" } : {} })); for (const B of blocks) if (ersHolds(K, B)) B.set = D; }
  else blocks = ersBlocks(ersCuts(K, [0.5]), (i) => ({ set: D, top: i === far ? lo + 0.35 : lo }));
  const fs = ersRow(K, blocks, o); if (two && k === 6) { const w = L * 0.62, a = far ? L - w : 0, P = ersPile(K, a, a + w, D + 1.6, 4.2, 7.5); ersWindows(K, P, 0.3, w - 0.3, 5.2, 0.75, 1.1, 2.4, { lintel: wood }); }
  blocks.forEach((B, i) => { const G = fs[i]; if (B.top > 6.5) ersWindows(K, G, 0.4, G.L - 0.4, 4.95, 0.8, 1.2, 2.5, { lintel: wood }); if (k !== 1) ersBeams(K, G, 0.35, G.L - 0.35, B.line ? B.top - 0.35 : B.top - 0.75, 0.42, wood, 1); else ercWindow(G, G.L / 2, B.top + 0.4, 0.6, 0.6, ERS_PANE, K.cell, c, K.paint, { arch: true }); });
  ersSides(K, blocks, 4.95, 0.7, 1.1);
  ersCover(K, blocks, "timber", 3.92, span); if ((k === 2 || k === 4) && !D && b.n0 < 1.4 && b.n0 > 0.3 && blocks.length > 1) { const i = far ? 0 : blocks.length - 1; ersLadder(K, fs[i], far ? 0.5 : fs[i].L - 0.5, SB_G, blocks[i].top + 0.4, wood); } ersYard(K, b.n0 >= 1.45 ? span : null);
};
// Tall windows with painted shutters, each under a head of white timber.
function ersShuttered(K: ErsKit, F: SbFace, t0: number, t1: number, y: number, h: number, every: number, v = 0) {
  const n = Math.max(1, Math.round((t1 - t0) / every)), p = (t1 - t0) / n, w = Math.min(0.95, p - 1), sh = Math.min(0.42, (p - w) / 2 - 0.08), kind = K.Mi(110, 3), c = K.paint;
  for (let i = 0; i < n; i++) {
    const t = t0 + p * (i + 0.5); sbPic(F, t - w / 2, t + w / 2, 0.03, y, y + h, SB_SASH, 0xffffff, K.cell + i + v * 5); if (sh > 0.2) for (const d of [-1, 1]) { const a = t + d * (w / 2 + 0.05 + sh / 2); sbQ(F, a - sh / 2, a + sh / 2, 0.035, y, y + h, c); }
    ersFine(F, () => { sbQ(F, t - w / 2 - 0.05, t + w / 2 + 0.05, 0.015, y - 0.08, y + h, K.hi); if (kind === 0) sbTri(F, [t - w / 2 - 0.2, 0.05, y + h], [t + w / 2 + 0.2, 0.05, y + h], [t, 0.05, y + h + 0.42], [0, 1, 0], K.hi); else ersBox(F, t - w / 2 - 0.15, t + w / 2 + 0.15, y + h, y + h + 0.2, 0, 0.08, K.hi); });
  }
}
// Merchants' stores of the wagon road: a flat earth front under a brick coping, a shopfront of white timber, tall windows with shutters and a white gallery.
const ersWagonstore: SbDraw = (b, _g, s, rnd) => {
  const K = ersStart(b, s, rnd), { M, Mi, F, L, D, hi, c, R } = K, k = Mi(1, 6), two = b.floors > 1, y1 = 3.95, h = two ? 7.4 + M(2) * 0.5 : 5 + M(2) * 0.5, far = K.right ? 1 : 0, brick = lerpColor(ERS_BRICK, c, M(3) * 0.25), rows = 3 + Mi(4, 2), a = 0.015, z = L - 0.015;
  const o: ErsBase = { y1, head: 2.95, pitch: 2.5 + M(5) * 0.9, pier: 0.3 + M(6) * 0.4, rec: 0.26, c, fill: () => "old", frame: hi }, back = two && (k === 0 || k === 4) ? 1.7 : 0;
  // (The outline of its coping, block by block, and the height of each stretch.)
  const steps: [number, number, number][] = k === 1 ? [[0, L * 0.28, h], [L * 0.28, L * 0.72, h + 0.7], [L * 0.72, L, h]] : k === 5 ? [[0, 0.8, h + 0.55], [0.8, L - 0.8, h], [L - 0.8, L, h + 0.55]] : [[0, L, h]], outline = steps.flatMap(([p, q, y]): ErsLine => [[p, y], [q, y]]);
  const blocks: ErsBlock[] = k === 2 ? ersBlocks(ersCuts(K, [far ? 0.58 : 0.42]), (i, _n, w) => { const top = i === far ? h : h - 0.4; return { set: D, top: top - 0.5, line: [[0, top], [w, top]], c: i ? lerpColor(c, 0xfff0d8, 0.3) : c }; })
    : ersBlocks([[0, L]], () => ({ set: D, top: back ? 4.25 : h - 0.5, crisp: true, line: back ? undefined : k === 3 ? [[0, h], [L * 0.2, h], [L / 2, h + 1.3], [L * 0.8, h], [L, h]] : outline }));
  const fs = ersRow(K, blocks, o), P: SbRect = { ...R, n0: R.n0 + D + back }, U = back ? [sbFace(b, s, P, 0)] : fs; if (back) { ersCrisp(K, P, 4.25, h - 0.5, c, [0, 1, 2, 3], ersPlain(K), outline); ersGapside(K, P, 4.25, h, c); }
  // (The windows upstairs, from y up to `most` m tall, end with their heads under the teeth of a coping whose top is at `to`.)
  const tall = (y: number, to: number, most: number) => Math.min(most, to - rows * 0.13 - 0.5 - y);
  U.forEach((G, i) => {
    if (k === 2) ercBrick(G, a, G.L - a, blocks[i].top + 0.515, brick, rows); else if (k === 3) { for (const d of [0, 1]) { const p = d ? L * 0.8 : L * 0.2; sbSlope(G, [p, 0.05, h - 0.02], [p, 0.05, h + 0.2], [L / 2, 0.05, h + 1.45], [L / 2, 0.05, h + 1.15], [0, 1, 0], hi); ersFine(G, () => sbSlope(G, [p, -0.3, h + 0.2], [p, 0.05, h + 0.2], [L / 2, 0.05, h + 1.45], [L / 2, -0.3, h + 1.45], [d ? 1 : -1, 0, 1], hi)); } ercBrick(G, a, z, h - 0.02, brick, rows); } else for (const [p, q, y] of steps) ercBrick(G, Math.max(a, p), Math.min(z, q), y + 0.015, brick, rows);
    if (two) ersShuttered(K, G, 0.35, G.L - 0.35, back ? 4.3 : 4.5, tall(back ? 4.3 : 4.5, k === 2 ? blocks[i].top + 0.5 : h, back ? 2 : 1.7), back ? 2.3 : 2.5, i);
  });
  for (const q of K.fr) if (q) { const G = sbFace(b, s, P, q), y = k === 2 && fs.length > 1 ? blocks[q === 1 ? 0 : fs.length - 1].top : h - 0.5; if (two) ersShuttered(K, G, 0.6, G.L - 0.6, 4.5, tall(4.5, y, 1.6), 3.8, 1); ercBrick(G, 0.02, G.L, y + 0.015, brick, rows); }
  if (back) { ersPorch(K, a, z, -D - back, -D - 0.06, 6.5, "white", 4.26); ersRail(F, 0.05, L - 0.05, -D - 0.06, 4.26, 0.9, hi); }
  ersCover(K, blocks, "white", 3.8, [0, L], !back); ersYard(K, b.n0 >= 1.45 ? [0, L] : null);
};

// The station street's stores: two or three storeys under a cornice of pressed metal, on iron posts, with arched windows, all painted in clay colours.
const ersRailstore: SbDraw = (b, _g, s, rnd) => {
  const K = ersStart(b, s, rnd), { M, Mi, F, L, D, hi, c, R } = K, k = Mi(1, 6), up = b.floors - 1, y1 = 4.15, fh = 3.3, top = y1 + up * fh + 0.35, metal = M(2) < 0.5 ? K.paint : lerpColor(K.lid, hi, 0.25), skin = ersPlain(K), m = L / 2, arch = k === 1 || k === 5 || (k !== 2 && M(4) < 0.5), n = Math.max(2, sbRound((L - 0.6) / (k === 1 ? 2.1 : 2.5), 2, 6));
  const line: ErsLine | undefined = k === 5 ? ercCurve(0, L, top + 0.35, 1.7) : undefined;
  ersRow(K, [{ t0: 0, t1: L, set: 0, top, crisp: true, line }].map((B) => (D ? { ...B, set: D, top: 4.15, line: undefined } : B)), { y1: D ? 3.85 : y1, head: 3.15, pitch: 2.7 + M(5) * 0.6, pier: 0.18, rec: 0.3, c: lerpColor(c, metal, 0.12), fill: () => (M(6) < 0.6 ? "old" : "shop"), frame: metal });
  if (D) { ersCrisp(K, R, y1, top, c, [0, 1, 2, 3], skin, line); ersGapside(K, R, y1, top, c); ersPorch(K, 0.035, L - 0.035, -D, -0.02, y1 - 0.02, "iron"); ersFine(F, () => sbFlat(F, 0.02, L - 0.02, -D, 0, y1 - 0.001, shade(c, 0.7), -1)); }
  for (const q of K.fr) {
    const W = sbFace(b, s, R, q), w = W.L, e = q ? sbRound(w / 3.4, 2, 5) : n, bay = k === 2 && !q ? Math.min(3.2, L * 0.45) : 0, bt = K.right ? L - bay / 2 - 0.5 : bay / 2 + 0.5;
    for (let f = 0; f < up; f++) for (let i = 0; i < e; i++) {
      const t = 0.3 + (w - 0.6) * (i + 0.5) / e, y = y1 + 0.75 + fh * f, hw = Math.min(0.55, (w - 0.6) / e / 2 - 0.25); if (bay && Math.abs(t - bt) < bay / 2 + hw + 0.15) continue;
      sbPic(W, t - hw, t + hw, 0.024, y, y + 2, arch ? SB_ARCHED : SB_SASH, 0xffffff, K.cell + i, f); ersFine(W, () => { sbQ(W, t - hw - 0.12, t + hw + 0.12, 0.012, y - 0.12, y + 2 + (arch ? 0 : 0.14), hi); if (arch) { const r = hw + 0.12; for (let j = 0; j < 4; j++) { const [a, z] = [Math.PI * j / 4, Math.PI * (j + 1) / 4]; sbTri(W, [t, 0.012, y + 2], [t + Math.cos(a) * r, 0.012, y + 2 + Math.sin(a) * r * 0.7], [t + Math.cos(z) * r, 0.012, y + 2 + Math.sin(z) * r * 0.7], [0, 1, 0], hi); } } else ersBox(W, t - hw - 0.2, t + hw + 0.2, y + 2.14, y + 2.32, 0, 0.12, metal); });
    }
    if (bay) sbBay(W, bt, bay, y1 + 0.3, fh, up, lerpColor(c, hi, 0.4), metal, [sbVar(FACADE.VICT_SASH, 2), 34, 94, 1.6], K.cell);
    if (k === 1) for (let i = 0; i <= e; i++) { const t = Math.min(w - 0.2, Math.max(0.2, 0.3 + (w - 0.6) * i / e)); ersBox(W, t - 0.16, t + 0.16, y1 + 0.2, top - 0.4, 0, 0.12, lerpColor(c, hi, 0.45)); }
    sbCornice(W, y1 + 0.16, 0.36, 0.22, metal); if (!line || q) { sbCornice(W, top + 0.5, k === 0 || k === 3 ? 1.05 : 0.75, k === 0 ? 0.75 : 0.5, metal); sbWall(W, 0, 0, w, 0, 0, -1, top, top + 0.5, shade(metal, 0.8)); if (!q) sbBrackets(W, top + 0.02, 0.42, 0.34, sbRound(w / 1.5, 3, 9), shade(metal, 1.12)); }
  }
  const y = top + 0.5; if (k === 0) { const w = Math.min(2.6, L * 0.3); sbTri(F, [m - w, 0.4, y], [m + w, 0.4, y], [m, 0.4, y + 1.1], [0, 1, 0], metal); for (const d of [-1, 1]) sbSlope(F, [m + d * w, -0.1, y], [m + d * w, 0.4, y], [m, 0.4, y + 1.1], [m, -0.1, y + 1.1], [d, 0, 1], shade(metal, 1.15)); ersFine(F, () => { sbTri(F, [m - w, -0.1, y], [m + w, -0.1, y], [m, -0.1, y + 1.1], [0, -1, 0], shade(metal, 0.8)); ersSun(F, m, y + 0.4, 0.26, 0.415, hi); }); }
  if (k === 1) for (const [w, h] of [[0.34, 0.75], [0.17, 1.35]]) { const o = -0.4 + w * 0.2, col = w > 0.3 ? metal : shade(metal, 1.12); ersBox(F, m - L * w, m + L * w, top, y + h, o, 0.25 - w * 0.3, col, true); sbWall(F, m - L * w, o, m + L * w, o, 0, -1, top, y + h, shade(col, 0.8)); }
  if (k === 3 && up) { const o = ersOut(F, y1, 1.1); ersBox(F, 0.05, L - 0.05, y1 + 0.17, y1 + 0.3, 0, o, ERS_IRON, true, true); ersRail(F, 0.06, L - 0.06, o - 0.03, y1 + 0.3, 0.95, ERS_IRON, 0.35); }
  if (k === 4) { const r = Math.min(1.1, F.high - 0.05), a = K.right ? L - r - 0.14 : r + 0.14, [x, z] = frontPt(b.side, R.a0 + a, R.n0); ersDrum(K, a, 0, r, y1 + 0.3, top + 0.7, lerpColor(c, hi, 0.35), 1, 8, metal); s.cone(x, top + 1.5, z, r + 0.1, 1.6, metal, 8); ersFine(F, () => { for (let f = 0; f < up; f++) sbPic(F, a - r * 0.36, a + r * 0.36, r * 0.93 + 0.03, y1 + 0.85 + fh * f, y1 + 2.6 + fh * f, SB_SASH, 0xffffff, K.cell + 3, f); }); }
  if (!D) ersCover(K, [], "iron", 3.95, [0.035, L - 0.035], false); ersTop(K, top); ersYard(K);
};
// Shops of the Earth Law: porches across them or between their masses, towers, stepped tops, bell walls, buttresses and painted bands.
const ersPorchshops: SbDraw = (b, _g, s, rnd) => {
  const K = ersStart(b, s, rnd), { M, Mi, F, L, D, wood, c, paint, hi: pale } = K, k = Mi(1, 10), two = b.floors > 1, y1 = 3.95, lo = 4.75 + M(2) * 0.45, hi = two ? 7.3 + M(2) * 0.4 : lo + 0.8, far = K.right ? 1 : 0, set = D || 1.7, y = 3.92;
  const o: ErsBase = { y1, head: 2.85, pitch: 3 + M(4) * 0.9, pier: k === 7 ? 1 : 0.55 + M(5) * 0.4, rec: 0.38, c, fill: (i, n) => (n > 2 && i === 1 && M(6) < 0.4 ? "deep" : M(7) < 0.55 ? "shop" : "old"), lintel: wood, sill: M(8) < 0.6 ? 0.42 : 0, frame: paint, arch: k === 9, most: 4 }, tone = (i: number) => [c, shade(c, 0.95), lerpColor(c, 0xfff0d8, 0.25), shade(c, 1.03)][(i + b.model) % 4];
  // (A block other than the door's may stand forward or back of it. The door's own stands on the front line, or behind the porch its entrance gives.)
  const own = (B: ErsBlock[]) => { for (const q of B) if (ersHolds(K, q)) q.set = D; return B; }, small: Partial<ErsBase> = { fill: "deep" };
  let blocks: ErsBlock[], kind: ErsCover = "timber", span: [number, number] = [0, L];
  if (k === 0) blocks = own(ersBlocks(ersCuts(K, [far ? 1 - Math.min(0.42, 3.2 / L) : Math.min(0.42, 3.2 / L)]), (i, n) => { const q = n > 1 && i === (far ? n - 1 : 0); return { set: q ? 0 : D, top: q ? hi + 1.9 : lo, base: q ? small : {}, c: q ? tone(1) : c }; }));
  else if (k === 1) blocks = own(ersBlocks(ersCuts(K, [0.2, 0.4, 0.62, 0.82], 1.6), (i, n) => { const e = Math.min(i, n - 1 - i); return { set: D, top: Math.min(hi + 0.9, lo + e * (two ? 1.7 : 0.75) + (n < 3 && i ? 0.8 : 0)), c: tone(e) }; }));
  else if (k === 2) blocks = ersBlocks([[0, L]], () => ({ set: D, top: two ? hi : lo, r: 0.34 }));
  else if (k === 3) blocks = own(ersBlocks(ersCuts(K, [0.3, 0.7]), (i, n) => ({ set: n > 2 ? (i === 1 ? set : 0) : i === far ? set : 0, top: n > 2 ? [hi + 0.35, lo, lo + 0.75][far ? 2 - i : i] : i === far ? lo : hi, base: (n > 2 ? i !== 1 : i !== far) ? small : {}, c: tone(i) })));
  else if (k === 4) blocks = ersBlocks([[0, L]], () => ({ set: D, top: two ? 4.55 : lo }));
  else if (k === 5) { kind = "piers"; blocks = ersBlocks([[0, L]], () => ({ set: D, top: two ? hi : lo + 0.5 })); }
  else if (k === 6) blocks = ersBlocks([[0, L]], () => ({ set: D, top: two ? 7 : 4.6, line: ercSteps(0, L, (two ? 7 : 4.6) + 0.35, 1.7, L > 11 ? 4 : 3, 0.24) }));
  else if (k === 7) blocks = own(ersBlocks(ersCuts(K, [far ? 0.7 : 0.3]), (i, n) => ({ set: D, top: n > 1 && i === (far ? 1 : 0) ? hi + 0.3 : two ? hi - 0.6 : lo, c: tone(i), r: 0.36 })));
  else if (k === 8) blocks = own(ersBlocks(ersCuts(K, [0.25, 0.5, 0.75], 1.6), (i, n) => { const j = far ? i : n - 1 - i; return { set: j === n - 1 && n > 1 ? 0 : D, top: lo - 0.15 + j * ((hi + 1.3 - lo) / Math.max(1, n - 1)), c: tone(j), base: j === n - 1 && n > 2 ? small : {} }; }));
  else { kind = "arches"; blocks = ersBlocks([[0, L]], () => ({ set: D, top: two ? 7 : 4.6, line: ercCurve(0, L, (two ? 7 : 4.6) + 0.35, 1.9) })); }
  const fs = ersRow(K, blocks, o);
  blocks.forEach((B, i) => {
    const G = fs[i], w = G.L; if (B.top > 6.5) ersWindows(K, G, 0.35, w - 0.35, 5, 0.85, 1.25, 2.5, { lintel: wood }, B.c ?? c);
    if (k === 0 && blocks.length > 1 && B.top > lo + 0.5) { ersWindows(K, G, 0.3, w - 0.3, B.top - 1.75, 0.6, 0.8, 1.6, {}, B.c); ersZigzag(G, 0.3, w - 0.3, B.top - 0.75, 0.3, 0.012, paint); }
    else if (k !== 5 && k !== 9) ersBeams(K, G, 0.35, w - 0.35, (B.line ? B.top + 0.05 : B.top - 0.72), 0.45, wood, 0.95 + M(9) * 0.4);
  });
  if (k === 7) ersButtresses(K, { ...F, n: F.n + D }, 0.95, lo - 0.5, 0.8, c);
  if (k === 2) { const w = Math.min(3.6, L * 0.4), a = Math.max(0.3, Math.min(L - w - 0.3, L * [0.5, 0.25, 0.75][Mi(10, 3)] - w / 2)), h = two ? hi : lo; ercBells({ ...F, n: F.n + D }, a, a + w, h - 0.02, 1.5 + M(11) * 0.4, w > 2.6 ? 2 : 1, -0.3, tone(2)); }
  if (k === 6) ersSun({ ...F, n: F.n + D }, L / 2, (two ? 7 : 4.6) + 0.95, 0.42, 0.014, paint); if (k === 5) { const G = fs[0], h = two ? hi : lo + 0.5; ersFine(G, () => sbQ(G, 0.02, L - 0.02, 0.008, h - 1, h - 0.45, lerpColor(c, pale, 0.5))); ersZigzag(G, 0.05, L - 0.05, h - 0.98, 0.5, 0.02, paint); }
  if (k === 9) ercWindow(fs[0], L / 2, (two ? 7 : 4.6) + 0.55, 0.7, 0.6, ERS_PANE, K.cell, c, paint, { arch: true });
  if (k === 4) {   // a second floor behind a gallery, or a shade of poles on the roof
    if (two) { const G = ersPile(K, 0, L, D + 1.8, 4.05, 7.4); ersWindows(K, G, 0.3, L - 0.3, 4.3, 0.95, 2, 2.6, {}, c); ercPortal(F, 0.12, L - 0.12, -D - 1.8, -D - 0.36, 4.05, 6.7, sbRound(L / 2.8, 2, 7), wood, shade(c, 1.04)); }
    else { const w = Math.min(L * 0.55, 8), a = far ? L - w - 0.3 : 0.3; ercPortal(F, a, a + w, -D - 4, -D - 0.5, lo - 0.5, lo + 2.1, sbRound(w / 2.8, 1, 3), wood, lerpColor(wood, c, 0.5)); ersPile(K, a, a + w, D + 4, lo - 0.5, lo + 2.3, shade(c, 0.95), 3.5); }
  }
  ersSides(K, blocks, 5, 0.8, 1.2);
  if ((k === 7 || (k === 2 && M(12) < 0.5)) && !D) ersCover(K, blocks, kind, y, [Math.max(0, K.t - K.hw - 1.2), Math.min(L, K.t + K.hw + 1.2)]); else { if (!D && b.n0 >= 1.45 && (k === 0 || k === 8)) { const q = blocks[far ? 0 : blocks.length - 1]; span = [q.t0, q.t1]; } ersCover(K, blocks, kind, y, span, k !== 5 && k !== 9); }
  ersYard(K, b.n0 >= 1.45 ? span : null);
};
// Chapels, lodges and picture houses: a tall plain front with a shaped gable, bells and one tower or two.
const ersChapelhall: SbDraw = (b, _g, s, rnd) => {
  const K = ersStart(b, s, rnd), { M, Mi, F, L, D, wood, c, paint, hi } = K, k = Mi(1, 7), H = 5.4 + (b.floors - 1) * 1.9 + M(2) * 0.6, y1 = 3.95, far = K.right ? 1 : 0, shop = b.shop > 0, white = lerpColor(c, 0xfff2dc, 0.4), W = { ...F, n: F.n + D };
  const o: ErsBase = { y1, head: 2.95, pitch: shop ? 3.2 : 3.6, pier: 0.9, rec: 0.4, c, fill: (i, n) => (shop ? "old" : n > 1 && i % 2 ? "wall" : "deep"), frame: paint, arch: shop && k !== 3, most: 3 }, full: ErsLine = [[0, L]], small: Partial<ErsBase> = { fill: "deep" };
  const tower = (B: ErsBlock, G: SbFace) => { const w = G.L; ercBells(G, 0.02, w - 0.02, B.top - 0.02, 1.9, 1, -0.02, white, 0xb0823c, Math.min(w, 2.2)); ersFine(G, () => sbQ(G, 0.3, w - 0.3, 0.012, B.top - 1, B.top - 0.7, paint)); if (M(3) < 0.6) ercDome(b, s, K.R.a0 + B.t0 + w / 2, K.R.n0 + B.set + 1.1, B.top + 1.86, Math.min(1, w * 0.42), 0.9, M(4) < 0.5 ? paint : white, white); };
  let blocks: ErsBlock[], bell: (() => void) | null = null;
  if (k === 0) { blocks = ersBlocks(full, () => ({ set: D, top: H, line: ercCurve(0, L, H + 0.3, 2.4) })); }
  else if (k === 1) blocks = ersBlocks(ersCuts(K, [0.22, 0.78], 2), (i, n) => (i === 1 && n > 2 ? { set: D, top: H, line: ercCurve(0, 1, H + 0.3, 1.8) } : { set: 0, top: H + 0.9, base: small, c: white, crisp: true }));
  else if (k === 2) blocks = ersBlocks(ersCuts(K, [far ? 1 - Math.min(0.36, 3.4 / L) : Math.min(0.36, 3.4 / L)], 2), (i, n) => (n > 1 && i === (far ? 1 : 0) ? { set: 0, top: H + 1.5, base: small, c: white, crisp: true } : { set: D, top: H - 0.6 }));
  else if (k === 3) blocks = ersBlocks(full, () => ({ set: D, top: H, line: ercSteps(0, L, H + 0.35, 2.2, L > 13 ? 4 : 3, 0.26) }));
  else if (k === 4) blocks = ersBlocks(ersCuts(K, [0.27, 0.73], 2), (i, n) => ({ set: D, top: i === 1 || n < 2 ? H + 1.1 : H - 0.4, c: i === 1 ? c : shade(c, 0.96), r: 0.4 }));
  else if (k === 5) { blocks = ersBlocks(full, () => ({ set: D, top: H - 0.3, r: 0.36 })); bell = () => { const w = Math.min(5, L * 0.42); ercBells(W, L / 2 - w / 2, L / 2 + w / 2, H - 0.32, 2.1, 3, -0.3, white); }; }
  else { blocks = ersBlocks(full, () => ({ set: D, top: H - 0.5 })); bell = () => { const w = Math.min(6, L * 0.52), a = L / 2 - w / 2; const G = ersPile(K, a, a + w, D + 0.5, H - 0.9, H + 1.1, white, w); ersWindows(K, G, 0.3, w - 0.3, H - 0.1, 0.55, 0.75, 1.5, {}, white); ersPile(K, a + w * 0.2, a + w * 0.8, D + 1, H + 0.6, H + 2.2, c, w * 0.6); ercDome(b, s, K.R.a0 + L / 2, K.R.n0 + D + 1 + w * 0.3, H + 1.75, w * 0.26, 1.2, paint, white); }; }
  for (const B of blocks) { if (ersHolds(K, B)) B.set = D; if (B.line && k === 1) B.line = ercCurve(0, B.t1 - B.t0, H + 0.3, 1.8); }
  const fs = ersRow(K, blocks, o); bell?.();
  // (`put` draws an upstairs window and keeps the buttresses off the wall under it.)
  const put = (G: SbFace, t: number, y: number, w: number, h: number, crop: SbCrop, cell: number) => { ercWindow(G, t, y, w, h, crop, cell, c, paint, { arch: true }); const at = G.a - K.R.a0 + t; K.holes.push([at - w / 2 - 0.12, at + w / 2 + 0.12]); };
  blocks.forEach((B, i) => { const G = fs[i], w = G.L; if (B.crisp && !B.line) { tower(B, G); ercWindow(G, w / 2, 4.5, 0.6, 1, ERS_PANE, K.cell + i, white, paint, { arch: true }); return; }
    if (w > 4) { const n = k === 3 ? 0 : k === 0 || k === 1 ? 1 : sbRound(w / 3.6, 1, 4); for (let j = 0; j < n; j++) put(G, w * (j + 0.5) / n, 4.35, n === 1 ? 1.3 : 0.8, H - 5.35 + (B.line ? 0.7 : 0), n === 1 ? SB_STEEL : ERS_PANE, K.cell + j); if (!B.line && k !== 6) ersBeams(K, G, 0.4, w - 0.4, B.top - 0.7, 0.42, wood, 1.1); }
  });
  if (k === 0) { const y = H + 0.75; ersFine(W, () => { sbQ(W, L / 2 - 0.42, L / 2 + 0.42, 0.014, y, y + 0.7, 0x5a3c2c); sbArch(W, L / 2 - 0.42, L / 2 + 0.42, y + 0.4, 0.3, y + 0.7, 0.026, c, 4); sbQ(W, L / 2 - 0.2, L / 2 + 0.2, 0.026, y + 0.05, y + 0.42, 0xc8943c); }); }
  if (k === 3) { const w = Math.min(L * 0.5, 7), o1 = ersOut(F, SB_LOW + 0.05, 1.4), a = Math.max(0.2, Math.min(L - w - 0.2, K.t - w / 2)); if (!D) { ersBox(F, a, a + w, SB_LOW + 0.05, SB_LOW + 0.5, 0, o1, paint, true, true); ersFine(F, () => { sbQ(F, a, a + w, o1 + 0.012, SB_LOW + 0.13, SB_LOW + 0.2, 0xffe0a0, ERS_LAMP); }); } ersFine(W, () => sbQ(W, L * 0.1, L * 0.9, 0.012, H - 0.35, H + 0.25, lerpColor(c, hi, 0.5))); ersZigzag(W, L * 0.1, L * 0.9, H - 0.32, 0.52, 0.026, paint); if (H > 6) for (const d of [-1, 0, 1]) { const x = L / 2 + d * Math.min(1.8, L * 0.14); sbQ(W, x - 0.35, x + 0.35, 0.014, 4.7, H - 0.7, d ? paint : lerpColor(paint, hi, 0.4)); } }
  if (k === 4) { ersButtresses(K, W, 1.1, H - 1, 0.9, c); ersSun(W, L / 2, H + 0.05, 0.5, 0.014, paint); }
  ersSides(K, blocks, 4.4, 0.7, H - 5.6 > 0.7 ? 1.4 : 1); if (D) ersCover(K, blocks, k === 0 || k === 5 ? "arches" : "timber", 3.92); else if (k === 5 || k === 2 || k === 6) ersCover(K, [], k === 5 ? "arches" : "timber", 3.92, [Math.max(0, K.t - 2.6), Math.min(L, K.t + 2.6)], k !== 5); ersYard(K, b.n0 >= 1.45 ? [K.t - 2.6, K.t + 2.6] : null);
};
// Wool, hide and chilli stores and bottling works: long thick walls with small high windows, buttresses, a dock under a timber porch and a working roof.
const ersWoolhouse: SbDraw = (b, _g, s, rnd) => {
  const K = ersStart(b, s, rnd), { M, Mi, F, L, D, wood, c, paint } = K, k = Mi(1, 6), two = b.floors > 1, H = (two ? 6.9 : 5.1) + M(2) * 0.5, y1 = 3.95, far = K.right ? 1 : 0, W = { ...F, n: F.n + D }, tin = lerpColor(K.lid, 0x9aa8a0, 0.3), full: ErsLine = [[0, L]];
  const o: ErsBase = { y1, head: 2.95, pitch: 3.6 + M(3), pier: 1, rec: 0.36, c, fill: (i, n) => (i === (n >> 1) || (i + b.model) % 3 === 0 ? "gate" : (i + b.model) % 3 === 1 && b.shop ? "old" : "deep"), lintel: wood, frame: shade(c, 0.72), most: 5 };
  let blocks: ErsBlock[], own = (B: ErsBlock[]) => { for (const q of B) if (ersHolds(K, q)) q.set = D; return B; };
  if (k === 1) blocks = ersBlocks(full, () => ({ set: D, top: H, line: [[0, H + 0.05], [L / 2, H + 0.05 + L * 0.12], [L, H + 0.05]] }));
  else if (k === 3) blocks = own(ersBlocks(ersCuts(K, L > 19 ? [0.33, 0.67] : [0.5], 3), (_i, _n, w) => ({ set: D, top: H - 0.4, line: ercSteps(0, w, H - 0.1, 1.2, 2, 0.4) })));
  else if (k === 4) blocks = own(ersBlocks(ersCuts(K, [far ? 1 - 4 / L : 4 / L], 2.6), (i, n) => { const q = n > 1 && i === (far ? 1 : 0); return { set: q ? 0 : D, top: q ? H + 2.4 : H - 0.4, base: q ? { fill: "gate" } : {}, c: q ? shade(c, 0.96) : c }; }));
  else if (k === 5) blocks = own(ersBlocks(ersCuts(K, [0.36, 0.7], 2.6), (i) => ({ set: D, top: H + [0, -0.8, 0.7][far ? 2 - i : i], c: shade(c, [1, 0.95, 1.04][i % 3]) })));
  else blocks = ersBlocks(full, () => ({ set: D, top: H, r: 0.4 }));
  const fs = ersRow(K, blocks, o);
  blocks.forEach((B, i) => { const G = fs[i], w = G.L, y = B.top - (B.line ? 0.75 : 1.65); if (k === 4 && B.top > H) { sbQ(G, w * 0.2, w * 0.8, 0.014, B.top - 2.7, B.top - 0.9, 0x5a4030); ersFine(G, () => { for (let j = 0; j < 7; j++) sbQ(G, w * 0.2, w * 0.8, 0.03, B.top - 2.65 + j * 0.26, B.top - 2.51 + j * 0.26, wood); }); if (two) ercWindow(G, w / 2, 4.6, 0.7, 0.8, ERS_PANE, K.cell, c, paint); } else { ersWindows(K, G, 0.5, w - 0.5, y, 0.8, 0.62, 2.7, { lintel: wood }, c, SB_STEEL); } });
  if (k === 0) ersButtresses(K, W, 1, H - 1.75, 1, shade(c, 1.02));
  if (k === 1) for (const d of [0, 1]) { const y = H + 0.02; sbSlope(W, [d * L, -0.37, y], [L / 2, -0.37, y + L * 0.12], [L / 2, -b.d + D, y + L * 0.12], [d * L, -b.d + D, y], [d ? 1 : -1, 0, 3], tin); sbTri(W, [d * L, -b.d + D, H], [L / 2, -b.d + D, H], [L / 2, -b.d + D, y + L * 0.12], [0, -1, 0], shade(c, 0.9)); }
  if (k === 2 || k === 1) { const w = Math.min(L * 0.36, 6), a = L / 2 - w / 2, y0 = k === 1 ? H + L * 0.12 * 0.7 : H - 0.5, G = ersPile(K, a, a + w, D + 1.4, y0, y0 + 1.8, lerpColor(c, wood, 0.25), 99, ersPlain(K)); sbPic(G, 0.3, w - 0.3, 0.02, y0 + 0.75, y0 + 1.6, SB_STEEL, 0xffffff, K.cell); const Q = b.d - D - 1.4; for (const d of [0, 1]) sbSlope(G, [d ? w + 0.3 : -0.3, 0.3, y0 + 1.75], [w / 2, 0.3, y0 + 2.35], [w / 2, -Q + 0.4, y0 + 2.35], [d ? w + 0.3 : -0.3, -Q + 0.4, y0 + 1.75], [d ? 1 : -1, 0, 2], tin); sbTri(G, [0, 0.005, y0 + 1.8], [w, 0.005, y0 + 1.8], [w / 2, 0.005, y0 + 2.33], [0, 1, 0], c); ersFine(G, () => sbTri(G, [0, -Q + 0.41, y0 + 1.8], [w, -Q + 0.41, y0 + 1.8], [w / 2, -Q + 0.41, y0 + 2.33], [0, -1, 0], c)); }
  if (k === 5) ersBeams(K, fs[0], 0.4, fs[0].L - 0.4, blocks[0].top - 0.7, 0.4, wood, 1.1);
  for (const q of K.fr) if (q) { const G = sbFace(b, s, { ...K.R, n0: K.R.n0 + D }, q); ersWindows(K, G, 0.8, G.L - 0.8, H - (k === 3 ? 1.55 : k === 1 ? 1.1 : 2.4), 0.8, 0.62, 3.4, { lintel: wood }, c, SB_STEEL); }
  if (k !== 0 || D) ersCover(K, blocks, M(5) < 0.6 ? "timber" : "white", 3.86, k === 2 || k === 1 ? [L * 0.12, L * 0.88] : [0, L]); if (b.shop) ersTop(K, k === 1 || k === 2 ? 0 : H - 0.5, 0);
};
// Galleries: large plain masses with one great opening, a niche for a sculpture, a round wall or a gate to a court.
const ersGallerycourt: SbDraw = (b, _g, s, rnd) => {
  const K = ersStart(b, s, rnd), { M, Mi, F, L, D, wood, c, paint } = K, k = Mi(1, 7), two = b.floors > 1, lo = 4.6 + M(2) * 0.5, hi = two ? 7.2 + M(3) * 0.6 : lo + 1, y1 = 4.05, far = K.right ? 1 : 0, W = { ...F, n: F.n + D }, pale = lerpColor(c, 0xfff2dc, 0.35), small: Partial<ErsBase> = { fill: "wall" };
  const o: ErsBase = { y1, head: 3.05, pitch: 4.6 + M(4) * 1.4, pier: 1.1, rec: 0.5, c, fill: () => "glass", frame: M(5) < 0.5 ? paint : shade(c, 0.7), lintel: M(6) < 0.5 ? wood : undefined, most: 3 }, own = (B: ErsBlock[]) => { for (const q of B) if (ersHolds(K, q)) { q.set = D; if (q.base?.fill === "wall" && B.length < 2) q.base = {}; } return B; };
  let blocks: ErsBlock[], court: ErsBlock | null = null;
  if (k === 0) blocks = own(ersBlocks(ersCuts(K, [far ? 0.36 : 0.64], 2.4), (i, n) => { const q = n < 2 || i === far; return { set: D, top: q ? hi + 0.3 : lo, c: q ? pale : c, r: 0.3 }; }));
  else if (k === 1) blocks = own(ersBlocks(ersCuts(K, [far ? 1 - 3.4 / L : 3.4 / L], 2.2), (i, n) => { const q = n > 1 && i === far; return { set: D, top: q ? hi + 0.9 : lo + 0.2, c: q ? pale : c, base: q ? small : {} }; }));
  else if (k === 2) { blocks = own(ersBlocks(ersCuts(K, [far ? 0.55 : 0.45], 3), (i, n) => { const q = n > 1 && i === far; return { set: q ? 5.2 : D, top: q ? hi : lo + 0.4, c: q ? pale : c }; })); court = blocks.find((B) => B.set > 5) ?? null; }
  else if (k === 3) blocks = own(ersBlocks(ersCuts(K, [far ? 1 - 4.4 / L : 4.4 / L], 3), (i, n) => { const q = n > 1 && i === far; return { set: q ? 1.9 : D, top: q ? hi - 0.7 : lo, base: q ? small : {} }; }));
  else if (k === 4) blocks = own(ersBlocks(ersCuts(K, [0.44, 0.56], 1.5), (i, n) => ({ set: n > 2 && i === 1 ? 1.2 : D, top: n > 2 && i === 1 ? lo - 0.3 : i === (far ? n - 1 : 0) ? hi + 0.2 : hi - 0.7, c: i ? pale : c, r: 0.5, base: n > 2 && i === 1 ? { head: 3.3, frame: paint } : {} })));
  else if (k === 5) blocks = own(ersBlocks(ersCuts(K, [0.34, 0.67], 2.2), (i, n) => { const j = far ? i : n - 1 - i; return { set: D + (D ? 0 : j === 1 ? 0.8 : 0), top: lo + j * ((hi - lo) / Math.max(1, n - 1) + 0.25), c: j % 2 ? pale : c, r: 0.16 }; }));
  else blocks = ersBlocks([[0, L]], () => ({ set: D, top: 4.6, line: Array.from({ length: 9 }, (_, i): [number, number] => { const u = i / 8, v = far ? u : 1 - u; return [L * u, 4.8 + (hi - 4) * (0.5 - 0.5 * Math.cos(Math.PI * v)) ** 1.3]; }) }));
  const fs = ersRow(K, blocks, { ...o });
  blocks.forEach((B, i) => {
    const G = fs[i], w = G.L; if (B.base?.fill === "wall" && k === 1) {   // a niche with a figure of stone in it
      const n = Math.min(1.5, w * 0.5), a = w / 2 - n / 2, y = 1.1, h = 2.6; sbQ(G, a, a + n, 0.012, y, y + h, shade(paint, 0.85)); ersFine(G, () => { sbArch(G, a, a + n, y + h - n / 2, n / 2, y + h, 0.024, B.c!, 6); sbQ(G, a, a + 0.16, 0.024, y, y + h - 0.6, shade(B.c!, 0.6)); ersBox(G, a - 0.1, a + n + 0.1, y - 0.14, y, 0, 0.16, B.c!); sbTri(G, [w / 2 - 0.3, 0.05, y], [w / 2 + 0.3, 0.05, y], [w / 2 + 0.05, 0.05, y + 1.6], [0, 1, 0], 0xf4e6cc); ersSun(G, w / 2 + 0.04, y + 1.6, 0.26, 0.055, 0xf4e6cc); });
    }
    if (B.top > 6.3 && k !== 4) { const n = sbRound(w / 5, 1, 2); for (let j = 0; j < n; j++) ercWindow(G, w * (j + 0.5) / n, 4.7, 1.3, 1.3, ERS_PANE, K.cell + j, B.c ?? c, k === 5 ? paint : shade(c, 0.7)); } if (k === 0 && B.c === pale && !two) ersBeams(K, G, 0.5, w - 0.5, B.top - 0.75, 0.4, wood, 1.2);
  });
  if (k === 3 && blocks.length > 1) { const B = blocks.find((q) => q.set > 1.5); if (B && !ersHolds(K, B)) { const r = Math.min(1.98, (B.t1 - B.t0) / 2 - 0.02), m = (B.t0 + B.t1) / 2; ersDrum(K, m, -r - 0.02, r, SB_G, hi, pale, 1, 14); ersFine(F, () => { for (let i = 0; i < 3; i++) sbQ(F, m - 0.16, m + 0.16, 0.0, 1.4 + i * 1, 1.9 + i * 1, paint); }); } }
  if (court) {   // a low wall with a timber gate before the court
    const { t0, t1 } = court, G = F, m = (t0 + t1) / 2, h = 2.1, q = 0.75, w = 0.35; for (const [a, z] of [[t0, m - q], [m + q, t1]]) { ersBox(G, a, z, SB_G, SB_G + h, -w, 0, c, true); ersFine(G, () => sbWall(G, a, -w, z, -w, 0, -1, SB_G, SB_G + h, shade(c, 0.9))); } ersBox(G, m - q - 0.45, m + q + 0.45, SB_G + h, SB_G + h + 0.7, -w, 0, c, true, true); sbQ(G, m - q, m + q, -0.2, SB_G, SB_G + h, paint); ersFine(G, () => { for (const x of [-0.4, 0, 0.4]) sbQ(G, m + x - 0.03, m + x + 0.03, -0.187, SB_G, SB_G + h, shade(paint, 0.7)); }); sbFlat(G, t0, t1, -5.2, -w, SB_G + 0.013, 0xd8b48c); ersFine(G, () => { oacPlant(b, s, K.R.a0 + t0 + (t1 - t0) * 0.25, K.R.n0 + 2.4, SB_G, 2.9, 2, b.model); });
  }
  if (k === 6) { const n = sbRound(L / 4, 1, 4); for (let i = 0; i < n; i++) { const t = L * (i + 0.5) / n; ersBeams(K, W, t - 0.8, t + 0.8, 4.4, 0.4, wood, 0.6); } }
  if (k !== 4 && k !== 6 && !court) { if (D) ersCover(K, blocks.map((B) => ({ ...B, set: B.set === D ? D : 0 })), M(7) < 0.6 ? "timber" : "piers", 3.92); else ersCover(K, [], "timber", 3.92, [Math.max(0, K.t - 2.4), Math.min(L, K.t + 2.4)], M(8) < 0.6); } else if (D) ersCover(K, blocks.map((B) => ({ ...B, set: B.set === D ? D : 0 })), "piers", 3.92);
  ersSides(K, blocks, 5, 0.9, 1.2); ersYard(K, court ? [court.t0, court.t1] : null);
};
// Motels of stepped earth: rooms in a row at uneven heights, each with a door of its own colour, and an office under a tower.
const ERS_DOORS = [0x2a7fb0, 0x1fa39a, 0xd8602c, 0xe8a820, 0xc8402c, 0x7a4a8a];
const ersMotorlodge: SbDraw = (b, _g, s, rnd) => {
  const K = ersStart(b, s, rnd), { M, Mi, F, L, D, wood, c, paint, lid } = K, k = Mi(1, 6), two = b.floors > 1, y1 = 3.6, lo = 4.3 + M(2) * 0.3, hi = two ? 7 + M(3) * 0.4 : lo + 0.8, far = K.right ? 1 : 0, n = sbRound(L / 5.4, 3, 6), pale = lerpColor(c, 0xfff2dc, 0.35), tw = Math.min(3.6, L * 0.2);
  const o: ErsBase = { y1, head: 2.95, pitch: 9, pier: 1, rec: 0.12, c, fill: "wall" }, own = (B: ErsBlock[]) => { for (const q of B) if (ersHolds(K, q)) q.set = D; return B; }, even = Array.from({ length: n - 1 }, (_, i) => (i + 1) / n);
  let blocks: ErsBlock[], tower = -1;
  if (k === 0) blocks = own(ersBlocks(ersCuts(K, even, 2.8), (i) => ({ set: i % 2 ? 1.7 : 0, top: i % 2 ? lo : hi, c: i % 2 ? c : pale })));
  else if (k === 1) blocks = ersBlocks([[0, L]], () => ({ set: D, top: two ? 4 : lo + 0.2 }));
  else if (k === 2) blocks = own(ersBlocks(ersCuts(K, [0.24, 0.76], 4), (i, m) => ({ set: m > 2 && i === 1 ? 5.5 : m < 3 && i === far ? 5.5 : 0, top: i === (far ? 0 : m - 1) ? hi : lo + 0.1, c: i === 1 ? pale : c })));
  else if (k === 3) blocks = own(ersBlocks(ersCuts(K, [far ? 1 - tw / L : tw / L], 2.4), (i, m) => ({ set: m > 1 && i === far ? 0 : D || 1.8, top: m > 1 && i === far ? hi + 1.7 : two ? hi : lo, c: m > 1 && i === far ? pale : c })));
  else if (k === 4) blocks = own(ersBlocks(ersCuts(K, even.filter((_, i) => i < 4), 2.8), (i, m) => { const j = far ? i : m - 1 - i; return { set: D, top: lo - 0.3 + (hi + 1 - lo) * (j / Math.max(1, m - 1)) ** 1.4, c: j % 2 ? pale : c }; }));
  else blocks = own(ersBlocks(ersCuts(K, even, 2.8), (i) => ({ set: i % 2 ? 5 : 0, top: i % 2 ? lo - 0.35 : i % 4 ? hi : lo + 0.45, c: i % 2 ? shade(c, 0.93) : c })));
  const fs = ersRow(K, blocks, o); if (k === 3 && blocks.length > 1) tower = far;
  const rooms = (G: SbFace, y: number, off: number, v: number) => { const w = G.L, m = sbRound(w / 3.7, 1, 9), p = w / m, u = y < 1 && G.which === 0 && Math.abs(G.n - b.n0 - D) < 0.05 ? b.door - G.a : -9; for (let i = 0; i < m; i++) { const d = p * i + p * 0.3, x = p * i + p * 0.7; if (Math.abs(d - u) > K.hw + 0.98) { sbQ(G, d - 0.46, d + 0.46, off + 0.03, y, y + 2.15, ERS_DOORS[(i + v + b.model) % 6]); ersFine(G, () => { sbQ(G, d - 0.56, d + 0.56, off + 0.015, y, y + 2.25, wood); }); if (i % 2 === 0 && Math.abs(d - 0.76 - u) > K.hw + 0.5) ersLamp(G, d - 0.76, y + 1.95, off); } if (Math.abs(x - u) > K.hw + 1 && p > 2.4) ercWindow(G, x, y + 0.95, 1, 1.1, ERS_PANE, K.cell + i + v, c, K.paint, { at: off }); } };
  blocks.forEach((B, i) => { const G = fs[i], w = G.L; if (i !== tower) rooms(G, SB_G, 0, i * 2); if (B.top > 5.7 && i !== tower) { ersWindows(K, G, 0.4, w - 0.4, 4.6, 0.95, 1.15, 2.8, { lintel: wood }, B.c); } if (i !== tower && (k === 0 ? !(i % 2) : k !== 5 || !(i % 2))) ersBeams(K, G, 0.4, w - 0.4, B.top - 0.7, 0.4, wood, 1.15); });
  if (tower >= 0) { const G = fs[tower], w = G.L, h = blocks[tower].top; sbQ(G, w / 2 - 0.55, w / 2 + 0.55, 0.012, h - 2.4, h - 0.9, shade(paint, 0.9)); ersFine(G, () => { sbArch(G, w / 2 - 0.55, w / 2 + 0.55, h - 1.45, 0.55, h - 0.9, 0.026, pale, 6); ersSun(G, w / 2, h - 1.7, 0.3, 0.026, 0xffe0a0); }); if (Math.abs(K.t - (blocks[tower].t0 + w / 2)) > K.hw + w / 2) ercWindow(G, w / 2, SB_G + 0.8, Math.min(1.8, w - 0.8), 1.5, ERS_PANE, K.cell, pale, paint, { lintel: wood }); }
  if (k === 1) { if (two) { const G = ersPile(K, 0, L, D + 1.8, 3.5, 6.9); rooms(G, 3.51, 0, 3); ercPortal(F, 0.1, L - 0.1, -D - 1.8, -D - 0.36, 3.51, 6.3, sbRound(L / 3.6, 3, 9), wood, shade(c, 1.04)); } else { const w = Math.min(5, L * 0.28), a = far ? L - w - 0.4 : 0.4, G = ersPile(K, a, a + w, D + 0.9, lo - 0.4, lo + 1.9, pale, 5); ersWindows(K, G, 0.3, w - 0.3, lo + 0.35, 0.7, 0.8, 1.8, {}, pale); } }
  if (k === 5) blocks.forEach((B) => { if (B.set < 3) return; const { t0, t1 } = B; ercPortal(F, t0 + 0.01, t1 - 0.01, -5, -0.3, SB_G, 3.9, 1, wood, shade(lid, 0.95)); sbFlat(F, t0, t1, -5, 0, SB_G + 0.013, 0xb89878); });
  if (k === 2) blocks.forEach((B) => { if (B.set < 3) return; const { t0, t1 } = B, w = t1 - t0; ersPorch(K, t0 + 0.01, t1 - 0.01, -5.5, -3.9, 3.9, "timber"); sbFlat(F, t0, t1, -3.9, 0, SB_G + 0.013, 0xd8b48c); ersBox(F, t0, t0 + w * 0.3, SB_G, SB_G + 0.95, -0.35, 0, pale, true); ersBox(F, t1 - w * 0.3, t1, SB_G, SB_G + 0.95, -0.35, 0, pale, true); ersFine(F, () => oacPlant(b, s, K.R.a0 + t0 + w * 0.2, K.R.n0 + 1.6, SB_G, 2.6, 2, b.model)); });
  else if (k !== 5) ersCover(K, blocks, "timber", 3.92, [0, L], false);
  ersSides(K, blocks, 4.6, 0.8, 1); ersYard(K);
};
// Garages, potteries and workshops: wide doors in thick walls, a kiln, a chimney or a row of earth vaults.
const ersMudworks: SbDraw = (b, _g, s, rnd) => {
  const K = ersStart(b, s, rnd), { M, Mi, F, L, D, wood, c, paint, hi: pale } = K, k = Mi(1, 6), two = b.floors > 1, H = (two ? 6.8 : 4.9) + M(2) * 0.4, y1 = 3.95, far = K.right ? 1 : 0, W = { ...F, n: F.n + D }, roll = M(3) < 0.6 ? "roll" : "gate";
  const o: ErsBase = { y1, head: 3.1, pitch: 4 + M(4) * 0.8, pier: 0.9, rec: 0.4, c, fill: (i, n) => (n > 1 && (i + b.model) % 3 === 2 ? (b.shop ? "shop" : "steel") : roll), frame: shade(c, 0.74), most: 4, lintel: k === 1 ? wood : undefined }, own = (B: ErsBlock[]) => { for (const q of B) if (ersHolds(K, q)) q.set = D; return B; };
  let blocks: ErsBlock[]; const kw = Math.min(4.2, L * 0.4), kiln = k === 1 || k === 2;
  if (kiln) blocks = own(ersBlocks(ersCuts(K, [far ? 1 - kw / L : kw / L], 2.4), (i, n) => { const q = n > 1 && i === far; return { set: q ? (k === 1 ? 4.4 : D) : D, top: q ? (k === 1 ? 4.4 : H + 0.6) : H, base: q ? { fill: k === 1 ? "wall" : roll } : {}, c: q ? shade(c, 0.95) : c }; }));
  else if (k === 3) blocks = own(ersBlocks(ersCuts(K, L > 17 ? [0.25, 0.5, 0.75] : [0.33, 0.67], 2.8), (_i, _n, w) => ({ set: D, top: H - 0.4, line: Array.from({ length: 9 }, (_, i): [number, number] => { const u = i / 4 - 1; return [w * i / 8, H - 0.35 + 1.35 * Math.sqrt(Math.max(0, 1 - u * u))]; }) })));
  else if (k === 5) blocks = own(ersBlocks(ersCuts(K, [far ? 0.4 : 0.6], 3), (i) => ({ set: D, top: i === far ? H + 0.9 : H - 0.5, c: i ? shade(c, 0.94) : c })));
  else blocks = ersBlocks([[0, L]], () => ({ set: D, top: H, r: 0.34 }));
  const fs = ersRow(K, blocks, o);
  if (k === 0) ersButtresses(K, W, 1.1, two ? 4.7 : H - 0.7, 1, shade(c, 1.03));
  if (k === 1) { const B = blocks.find((q) => q.set > 3); if (B) { const w = B.t1 - B.t0, r = Math.min(1.9, w / 2 - 0.1), m = (B.t0 + B.t1) / 2, u = shade(ERS_BRICK, 1.1); ersDrum(K, m, -2.2, r, SB_G, 2.7, u, 0.97, 10, u); ersDrum(K, m, -2.2, r * 0.97, 2.7, 6.4, shade(u, 1.06), 0.34, 10, 0x4a3426); sbFlat(F, B.t0, B.t1, -4.4, 0, SB_G + 0.013, 0xcaa27c); const e = -2.2 + r * 0.96; ersFine(F, () => { sbQ(F, m - 0.5, m + 0.5, e, SB_G, 1.5, 0x3a261c); sbQ(F, m - 0.3, m + 0.3, e + 0.02, SB_G + 0.1, 0.8, 0xffa040, ERS_LAMP); }); ersBox(F, B.t0, B.t0 + w * 0.36, SB_G, SB_G + 0.8, -0.35, 0, c, true); } }
  if (k === 2 || k === 5) { const a = far ? L - 1.5 : 1.5, G = { ...F, n: F.n + 3 + D }, y = blocks[far ? blocks.length - 1 : 0].top - 0.5; if (k === 2) { ersDrum(K, a, -D - 3, 0.75, y, y + 4.4, shade(ERS_BRICK, 1.12), 0.68, 8, 0x3a2a22); ersDrum(K, a, -D - 3, 0.62, y + 4.1, y + 4.55, pale, 1, 8, 0x3a2a22); } else { ersBox(G, a - 0.6, a + 0.6, y, y + 2.4, -1.2, 0, c, true); sbWall(G, a - 0.6, -1.2, a + 0.6, -1.2, 0, -1, y, y + 2.4, shade(c, 0.9)); } }
  blocks.forEach((B, i) => { const G = fs[i], w = G.L; if (k === 3) { ersFine(G, () => sbQ(G, w / 2 - 0.7, w / 2 + 0.7, 0.014, B.top - 0.2, B.top + 0.5, shade(c, 0.6))); sbPic(G, w / 2 - 0.6, w / 2 + 0.6, 0.03, B.top - 0.1, B.top + 0.4, SB_STEEL, 0xffffff, K.cell + i); } else if (two && B.set < 3) ersWindows(K, G, 0.5, w - 0.5, 4.8, 1.3, 0.9, 3, {}, B.c ?? c, SB_STEEL); });
  if (k === 4) { const o1 = ersOut(F, SB_LOW + 0.3, 1.2), y = SB_LOW + 0.1; if (!D) { sbSlope(F, [0.02, o1, y], [L - 0.02, o1, y], [L - 0.02, 0.01, y + 0.55], [0.02, 0.01, y + 0.55], [0, 0.4, 1], lerpColor(K.lid, 0x9aa8a0, 0.35)); ersFine(F, () => { sbSlope(F, [0.02, o1, y - 0.01], [L - 0.02, o1, y - 0.01], [L - 0.02, 0.01, y + 0.5], [0.02, 0.01, y + 0.5], [0, -0.4, -1], 0x7a5a44); sbQ(F, 0.02, L - 0.02, o1 + 0.01, y - 0.08, y + 0.02, wood); }); } ersFine(W, () => sbQ(W, 0.02, L - 0.02, 0.013, H - 0.95, H - 0.5, paint)); }
  if (D) ersCover(K, blocks.map((B) => ({ ...B, set: B.set === D ? D : 0 })), "timber", 3.92); ersSides(K, blocks, 4.8, 1.2, 0.9);
};
// Shops of rammed earth: wavering bands of straw, ochre, rose and terracotta with sharp corners, deep plates of glass, thin rusted lintels and brows of timber slats.
const ersRammedshops: SbDraw = (b, _g, s, rnd) => {
  const K = ersStart(b, s, rnd), { M, Mi, F, L, D, c, R } = K, k = Mi(1, 7), up = b.floors - 1, y1 = 4.1, lo = 4.75 + M(2) * 0.4, far = K.right ? 1 : 0, H = lo + up * 3.1 + 0.3, earth = ersRammed(K, Math.max(H + 1.2, 6)), wood = lerpColor(ERS_TIMBER, 0xb07a48, 0.5), rust = b.mat === "metal" ? lerpColor(b.wall, ERS_RUST, 0.6) : ERS_RUST, plain = b.mat === "metal" ? rust : b.mat === "stucco" ? lerpColor(c, 0xfff0dc, 0.45) : c, other: ErsSkin = b.mat === "stone" ? earth : (G, t0, t1, y0, yz) => { if (t1 - t0 > 0.01 && yz - y0 > 0.01) sbQ(G, t0, t1, 0, y0, yz, plain); };
  const o: ErsBase = { y1, head: 3.15, pitch: 3.6 + M(3) * 1.2, pier: 0.8 + M(4) * 0.4, rec: 0.45, c, fill: "glass", frame: rust, lintel: rust, skin: earth, most: 4 }, own = (B: ErsBlock[]) => { for (const q of B) if (ersHolds(K, q)) q.set = D; return B; };
  const glass = (w: number, n: number, y: number, h: number, wide = 1.9) => ersPunched(K, earth, up ? ersEven(0.5, w - 0.5, n, wide, y, h + 3.1 * (up - 1)) : [], 0.45, rust, { lintel: rust }); let blocks: ErsBlock[];
  if (k === 0) blocks = own(ersBlocks(ersCuts(K, [far ? 0.38 : 0.62], 2.2), (i, n, w) => (n < 2 || i === far ? { set: D, top: H + 0.4, skin: glass(w, 1, 5.1, 1.9, 2.6) } : { set: D, top: lo - 0.1, crisp: true })));
  else if (k === 1) blocks = own(ersBlocks(ersCuts(K, [far ? 0.66 : 0.34], 2.2), (i, n, w) => (n > 1 && i === far ? { set: 0, top: H + 0.9, base: { fill: "wall" }, skin: glass(w, 1, 5.2, 1.5, 1.5) } : { set: D, top: up ? H - 0.8 : lo - 0.2, skin: up ? glass(w, sbRound(w / 3.4, 1, 3), 5, 1.6) : earth })));
  else if (k === 2) blocks = ersBlocks([[0, L]], () => ({ set: D, top: lo - 0.3, crisp: true }));
  else if (k === 3) blocks = ersBlocks([[0, L]], (_i, _n, w) => ({ set: D, top: H, skin: ersPunched(K, earth, ersEven(0.4, w - 0.4, sbRound(w / 1.7, 3, 9), 0.55, 4.35, H - 5), 0.4, rust), base: { pitch: 1.9, pier: 0.85, most: 7 } }));
  else if (k === 4) blocks = ersBlocks([[0, L]], () => ({ set: D, top: up ? 4.45 : lo, crisp: true, base: { pier: 0.45 } }));
  else if (k === 5) blocks = own(ersBlocks(ersCuts(K, L > 18 ? [0.2, 0.45, 0.7] : [0.3, 0.66], 2), (i, n, w) => { const j = far ? i : n - 1 - i, top = lo - 0.4 + (H + 1 - lo) * j / Math.max(1, n - 1); return { set: D + (D ? 0 : j % 2 ? 0.5 : 0), top, skin: top > 6.9 ? glass(w, sbRound(w / 3.2, 1, 2), 5, 1.35, 1.35) : earth }; }));
  else blocks = ersBlocks([[0, L]], (_i, _n, w) => ({ set: D, top: H + 0.2, line: [[0, H + 0.9], [far ? w * 0.6 : w * 0.4, H + 0.9], [far ? w * 0.45 : w * 0.55, H + 0.25], [w, H + 0.25]].map(([t, y]): [number, number] => [t, far ? H + 1.15 - (y - H) : y]), skin: glass(w, sbRound(w / 4, 1, 3), 5, 1.7) }));
  for (const B of blocks) if (B.set !== D && ersHolds(K, B)) B.set = D; ersRow(K, blocks, o);
  if (k === 2) { const w = L * 0.6, a = far ? L - w - 0.3 : 0.3, y0 = lo - 0.32, h = up ? H + 0.4 : lo + 1.2, n = sbRound(w / 2.6, 1, 5); ersPile(K, a, a + w, D + 1.6, y0, h, plain, 99, ersPunched(K, other, up ? ersEven(0.4, w - 0.4, n, 1.9, y0 + 0.55, h - y0 - 1.15) : ersEven(0.2, w - 0.2, n, 9, y0 + 0.35, 0.75), 0.3, rust)); }
  if (k === 4) {   // a box over the street on the walls of earth, clad in slats
    const y0 = up ? 4.46 : lo + 0.01, h = up ? H : lo + 0.9, e = 0.5, P: SbRect = { a0: R.a0 + (far ? L * 0.14 : 0.02), a1: R.a1 - (far ? 0.02 : L * 0.14), n0: R.n0 - e, n1: R.n1 - 1 }, q = sbFace(b, s, P, 0); ersCrisp(K, P, y0, h, wood, [0, 1, 2, 3], up ? ersPunched(K, (Q, t0, t1, a, z) => { if (t1 - t0 > 0.01 && z - a > 0.01) sbQ(Q, t0, t1, 0, a, z, Q.which === 3 ? c : b.mat === "metal" ? rust : wood); }, ersEven(0.4, q.L - 0.4, sbRound(q.L / 3.6, 1, 4), 2.2, y0 + 0.7, h - y0 - 1.5), 0.3, rust) : (Q, t0, t1, a, z) => sbQ(Q, t0, t1, 0, a, z, wood)); ersGapside(K, P, y0, h + 0.2, wood);
    ersFine(q, () => { sbFlat(q, 0, q.L, -e - D - 0.01, 0, y0, shade(wood, 0.6), -1); for (let y = y0 + 0.2; y < h - 0.1; y += 0.3) { if (up && y > y0 + 0.65 && y < h - 0.75) continue; sbQ(q, 0.02, q.L - 0.02, 0.013, y, y + 0.08, shade(wood, 0.62)); } });
  }
  if (k !== 4) { if (D) ersCover(K, blocks, k === 3 ? "piers" : "timber", 3.95); else if (k !== 3) { const [a, z] = k === 0 && blocks.length > 1 ? [blocks[far].t0, blocks[far].t1] : k === 1 && blocks.length > 1 ? [blocks[1 - far].t0, blocks[1 - far].t1] : [0, L]; ersSlats(K, F, a + 0.02, z - 0.02, 3.98, k === 6 ? rust : wood, k === 6); } } else if (D) ersPorch(K, 0.02, L - 0.02, -D, -0.02, 3.95, "iron");
  ersYard(K);
};
// A thin line of light on a wall, under a brow at y.
const ersGlowLine = (F: SbFace, t0: number, t1: number, y: number) => sbQ(F, t0 + 0.1, t1 - 0.1, 0.06, y - 0.13, y - 0.03, 0xffd890, ERS_GAS);
// A brow of slats over a front, or one thin plate of steel.
function ersSlats(K: ErsKit, F: SbFace, t0: number, t1: number, y: number, c: number, plate = false) {
  const out = ersOut(F, y, 1.3); if (out < 0.25) return; ersBox(F, t0, t1, y, y + (plate ? 0.1 : 0.2), out - (plate ? out : 0.1), out, c, true, true); ersGlowLine(F, t0, t1, y); if (plate) return; sbFlat(F, t0, t1, 0, out - 0.1, y + 0.1, lerpColor(c, K.c, 0.35)); ersFine(F, () => { sbFlat(F, t0, t1, 0, out - 0.1, y + 0.09, shade(c, 0.6), -1); const n = sbRound((t1 - t0) / 0.5, 3, 26), w = (t1 - t0) / n; for (let i = 0; i < n; i++) sbFlat(F, t0 + w * (i + 0.2), t0 + w * (i + 0.75), 0, out - 0.1, y + 0.13, c); });
}

const ERS_WAY = (looks: number[], depths: number[], w: number) => looks.flatMap((l) => depths.map((d) => ({ e: [ENTRY.recess, l, 0, d], w })));
const ERS_OLD = [{ e: [ENTRY.flush, 2], w: 2.5 }, { e: [ENTRY.flush, 5], w: 2 }, { e: [ENTRY.flush, 0], w: 1.5 }], ERS_NEW = [{ e: [ENTRY.flush, 1], w: 2.5 }, { e: [ENTRY.flush, 4], w: 2.5 }, { e: [ENTRY.recess, 4, 0, 0.8], w: 1 }], ERS_WORK = [{ e: [ENTRY.flush, 0], w: 3 }, { e: [ENTRY.flush, 5], w: 2 }, { e: [ENTRY.flush, 3], w: 1.5 }];
export const EARTHSHOP_TYPES: Record<string, BuildingType> = {
  tradingpost: { draw: ersTradingpost, years: [1800, 1912], width: [6, 18], depth: [10, 16], floors: [1, 2], mats: ["stucco"], shop: "always", entries: [...ERS_OLD, ...ERS_WAY([2, 5], [1.8, 2.2], 1.4)] },
  wagonstore: { draw: ersWagonstore, years: [1848, 1908], width: [6, 18], depth: [10, 16], floors: [1, 2], mats: ["stucco"], shop: "always", entries: [...ERS_OLD, ...ERS_WAY([2, 5], [1.6, 2], 0.9)] },
  railstore: { draw: ersRailstore, years: [1880, 1913], width: [6, 16], depth: [10, 16], floors: [2, 3], mats: ["stucco", "stone", "metal"], shop: "always", entries: [...ERS_OLD, { e: [ENTRY.recess, 5, 0, 0.8], w: 1.5 }, ...ERS_WAY([5], [1.6], 0.8)] },
  porchshops: { draw: ersPorchshops, years: [1913, 1950], width: [7, 30], depth: [11, 16], floors: [1, 2], mats: ["stucco"], shop: "always", entries: [...ERS_OLD, { e: [ENTRY.flush, 1], w: 1 }, ...ERS_WAY([2, 5, 1], [1.8, 2.2], 1.3)], done: ["awning"] },
  chapelhall: { draw: ersChapelhall, years: [1905, 1948], width: [9, 24], depth: [12, 16], floors: [1, 2], mats: ["stucco"], shop: "may", mid: true, entries: [{ e: [ENTRY.flush, 5], w: 4 }, { e: [ENTRY.recess, 5, 0, 0.8], w: 2 }, ...ERS_WAY([5], [1.8, 2.2], 1)] },
  woolhouse: { draw: ersWoolhouse, years: [1885, 1940], width: [10, 30], depth: [12, 16], floors: [1, 2], mats: ["stucco", "stone", "wood"], shop: "may", entries: [...ERS_WORK, ...ERS_WAY([5], [1.8, 2.2], 1)] },
  gallerycourt: { draw: ersGallerycourt, years: [1947, 1989], width: [8, 34], depth: [11, 16], floors: [1, 2], mats: ["stucco"], shop: "always", entries: [...ERS_NEW, { e: [ENTRY.flush, 5], w: 1.5 }, ...ERS_WAY([4, 1], [1.8, 2.2], 0.9)] },
  motorlodge: { draw: ersMotorlodge, years: [1935, 1969], width: [16, 42], depth: [12, 15], floors: [1, 2], mats: ["stucco"], entries: [{ e: [ENTRY.flush, 1], w: 3 }, { e: [ENTRY.flush, 2], w: 2 }, ...ERS_WAY([1, 2], [1.8], 1)] },
  mudworks: { draw: ersMudworks, years: [1946, 1988], width: [8, 24], depth: [11, 16], floors: [1, 2], mats: ["stucco", "concrete", "metal"], shop: "may", entries: [...ERS_WORK, { e: [ENTRY.flush, 1], w: 1.5 }, ...ERS_WAY([0], [1.8], 0.5)] },
  rammedshops: { draw: ersRammedshops, years: [1990, 2023], width: [8, 34], depth: [12, 16], floors: [1, 3], mats: ["stone", "stucco", "metal"], shop: "always", entries: [...ERS_NEW, ...ERS_WAY([4, 1], [1.6, 2.2], 0.8)], done: ["solar"] },
};
