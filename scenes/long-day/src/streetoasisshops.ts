// Building types: Palm Vista's shops, coffee shops, motels and workshops (docs/long-day-histories.md), low buildings whose roofs are their signs.
//
// They are put together with the kits of streetblocks.ts and streetoasis.ts. This file adds a **shell** (oasShell), the solid body behind a front and the
// lid on it; a **base** (oasBase), a storey of openings between piers with the entrance's bay; a **way** (oasWay), a storey whose wall stands back behind posts
// or arches; and **roofs** bent from a line along the front (oasRoof).
//
// A type's model picks one of its designs, a roof, a canopy and a front that belong together, and then varies their measures. A building has a covered way
// when its entrance is a recess of 1.4 m or more, and the way is as deep as that recess.
import type { Batch } from "./geom.ts";
import type { Rand } from "./rng.ts";
import type { KerbDoor } from "./doors.ts";
import type { Building, BuildingType } from "./streetbuild.ts";
import type { Entry } from "./streetdoors.ts";
import type { SbDraw, SbFace, SbP3, SbRect } from "./streetblocks.ts";
import { DC } from "./decor.ts";
import { frontRect } from "./citykit.ts";
import { lerpColor, shade } from "./colour.ts";
import { DOOR_BACK, lookDoor } from "./doors.ts";
import { FACADE } from "./facadetiles.ts";
import { drawEntry, ENTRY, entryOf } from "./streetdoors.ts";
import { oacArc, oacBreeze, oacFolds, oacPlant, oacPlate, oacStone, oacUnder } from "./streetoasis.ts";
import {
  SB_CASE, SB_G, SB_GLASS, SB_LOW, SB_OVER, SB_TILE, SB_TWO, sbArch, sbBody, sbCutWall, sbEntry, sbFace, sbFlat, sbFronts, sbGround, sbHip, sbLot, sbModel, sbOldShop, sbPic, sbQ,
  sbRoofTop, sbRound, sbShopGlass, sbSlope, sbTri, sbVar, sbWall,
} from "./streetblocks.ts";

const OAS_WHITE = 0xfaf6ea, OAS_PANE = 0x3d6474, OAS_RUST = 0xa8583a, OAS_GOLD = 0xe2b04a, OAS_CREAM = 0xffe2b0;
// The boom's roofs are lit after dark: the edge of a roof or a canopy shines in one clear colour, and lamps under it wash the front.
const OAS_BOOM = ["starcafe", "canopyshops", "motorcourt", "starlounge", "wingservice", "goldbank"], OAS_NEON = [0xf2583c, 0x10a3a6, 0xf8c42c, 0xff7f9f, 0x4fb4ea];
const OAS_SHINE = -6, OAS_LAMP = -2;   // (facade.ts, aux.z: a face that shines in its own colour after dark, and one that is a warm lamp)
type OasLine = [number, number][];   // [along the front, height] from left to right
interface OasKit {
  b: Building; s: Batch; rnd: Rand; M: (k: number) => number; Mi: (k: number, n: number) => number;
  R: SbRect; F: SbFace; L: number; d: number; fr: number[]; E: Entry | null; cell: number;
  t: number;       // the door's middle on the front
  k0: number; k1: number;   // the stretch of the front the entrance takes
  D: number;       // how deep the covered way is, or 0
  right: boolean;  // whether the longer stretch of front lies to the right of the door
  line: number | null;   // the colour its roof's edge shines in after dark, or null
  glow: boolean;         // whether lamps wash the underside of its roof or canopy
  hi: number; wood: number; stone: number; tile: number; lid: number;   // the pale trim, and the colours of its timber, its rough stone, its roof tiles and its flat roofs
}
const oasLum = (c: number) => (c >> 16 & 255) * 0.3 + (c >> 8 & 255) * 0.59 + (c & 255) * 0.11;
function oasStart(b: Building, s: Batch, rnd: Rand): OasKit {
  const red = (b.roof >> 16) - (b.roof & 255) > 50, { M, Mi } = sbModel(b), R = sbLot(b), F = sbFace(b, s, R, 0), E = entryOf(b), deep = E && E.kind === ENTRY.recess ? E.n - b.n0 : 0, pale = oasLum(b.trim) > 165, t = b.door - b.a0, cafe = b.type === "starcafe", line = OAS_BOOM.includes(b.type) && (cafe || M(101) < 0.6) ? (M(103) < 0.5 && oasLum(b.accent) > 80 ? b.accent : OAS_NEON[Mi(104, 5)]) : null;
  return { b, s, rnd, M, Mi, R, F, L: F.L, d: b.d, fr: sbFronts(b), E, cell: Math.floor(rnd() * 40), t, k0: E ? E.keep[0] - b.a0 : t - 0.8, k1: E ? E.keep[1] - b.a0 : t + 0.8, D: deep >= 1.4 ? deep : 0, right: t < F.L / 2, line, glow: cafe || (b.type === "canopyshops" && M(102) < 0.5),
    hi: pale ? b.trim : lerpColor(b.wall, OAS_WHITE, 0.8), wood: pale ? lerpColor(b.trim, 0x7d4e30, 0.8) : b.trim, stone: b.mat === "stone" ? b.wall : lerpColor(b.wall, 0xb9815a, 0.7), tile: red ? b.roof : SB_TILE, lid: red ? lerpColor(b.roof, 0xd8c8b0, 0.75) : b.roof };
}

// ---- pieces --------------------------------------------------------------------------------------------
// What fn draws in plain colour shines after dark (`tag`), all but its first `skip` vertices, or stays as it is without a tag. (The kits' triangles
// do not carry the batch's own tag, so the vertices are tagged once they are written.)
function oasLit(s: Batch, tag: number | null, fn: () => void, skip = 0) {
  const m = s.mark() + skip; fn(); const A = tag === null ? null : s.view().aux; if (A) for (let i = m; i < s.mark(); i++) if (A[i * 3 + 2] === -1) A[i * 3 + 2] = tag!;
}
const oasFine = (F: SbFace, f: () => void) => { const m = F.s.mark(); f(); F.s.fineFrom(m); };
// Lanterns on a wall or on its posts at `ts`, their middles at y.
const oasLamps = (F: SbFace, ts: number[], y: number, o: number) => oasFine(F, () => { for (const t of ts) if (t > 0.2 && t < F.L - 0.2) sbQ(F, t - 0.11, t + 0.11, o, y - 0.17, y + 0.17, OAS_CREAM, OAS_LAMP); });
// How far a piece at height y may stand out of the front, at most `want`.
const oasOut = (F: SbFace, y: number, want: number) => Math.min(want, y >= SB_LOW ? F.high - 0.02 : Math.max(0.03, F.low - 0.04));
// A bar `out` proud of `back`, of which only the front and the top stay afar. `rear` draws its back, for one that rises over the roof behind it. It turns a street corner, and its ends stay inside the lot elsewhere.
function oasBar(F: SbFace, t0: number, t1: number, y0: number, y1: number, out: number, c: number, back = 0, far = true, line: number | null = null, glow = false, rear = back < 0, other?: number) {
  const m = F.s.mark(); out = oasOut(F, y0, out); if (out - back < 0.01) return;
  // (Round a corner the front's bar stops a hair short of the side's front, which covers its end, and the side's has no end there.)
  // (`other` is how far the bar round the corner stands out, where that differs. A front's bar hangs no further over the side street than anything else.)
  const past = F.which ? Math.max(out, other ?? 0) : out, turn = Math.min(other ?? out, SB_OVER - 0.02) - 0.014, e0 = !(F.which && F.c0 && t0 < 0.02), e1 = !(F.which && F.c1 && t1 > F.L - 0.02);
  if (t0 < 0.02) t0 = F.c0 ? (F.which ? -past : -turn) : 0.015; if (t1 > F.L - 0.02) t1 = F.c1 ? F.L + (F.which ? past : turn) : F.L - 0.015;
  sbQ(F, t0, t1, out, y0, y1, line ?? c, line === null ? -1 : OAS_SHINE); if (out - back > 0.5) sbFlat(F, t0, t1, back, out, y1, shade(c, 0.98)); if (glow) oasLit(F.s, OAS_LAMP, () => sbFlat(F, t0, t1, back, out, y0, OAS_CREAM, -1)); const n = far ? F.s.mark() : m;
  if (out - back <= 0.5) sbFlat(F, t0, t1, back, out, y1, shade(c, 1.02)); if (!glow) sbFlat(F, t0, t1, back, out, y0, shade(c, 0.74), -1);
  if (e0) sbWall(F, t0, back, t0, out, -1, 0, y0, y1, shade(c, 0.95)); if (e1) sbWall(F, t1, back, t1, out, 1, 0, y0, y1, shade(c, 0.95)); if (rear) sbWall(F, t0, back, t1, back, 0, -1, y0, y1, shade(c, 0.9)); F.s.fineFrom(n);
}
// A box standing free on a face, from o0 out to o1.
function oasBlock(F: SbFace, t0: number, t1: number, y0: number, y1: number, o0: number, o1: number, c: number, far = true, under = false) {
  const m = F.s.mark(); sbQ(F, t0, t1, o1, y0, y1, c); if (far) { sbWall(F, t0, o0, t0, o1, -1, 0, y0, y1, shade(c, 0.94)); sbWall(F, t1, o0, t1, o1, 1, 0, y0, y1, shade(c, 0.94)); } const n = far ? F.s.mark() : m;
  if (!far) { sbWall(F, t0, o0, t0, o1, -1, 0, y0, y1, shade(c, 0.94)); sbWall(F, t1, o0, t1, o1, 1, 0, y0, y1, shade(c, 0.94)); } sbFlat(F, t0, t1, o0, o1, y1, shade(c, 1.05)); sbWall(F, t0, o0, t1, o0, 0, -1, y0, y1, shade(c, 0.9)); if (under) sbFlat(F, t0, t1, o0, o1, y0, shade(c, 0.74), -1); F.s.fineFrom(n);
}
// A skin of boards or of stone.
const oasBoards = (F: SbFace, t0: number, t1: number, y0: number, y1: number, o: number, c: number) => sbQ(F, t0, t1, o, y0, y1, c, sbVar(FACADE.SIDING, 2), 0.05, 0.14, y0 / 2.4, (y1 - y0) / 2.4);
const oasRock = (F: SbFace, t0: number, t1: number, y0: number, y1: number, o: number, c: number) => { const n = Math.ceil((t1 - t0) / 4.8), w = (t1 - t0) / n; for (let i = 0; i < n; i++) sbQ(F, t0 + w * i, t0 + w * (i + 1), o, y0, y1, c, sbVar(FACADE.VICT_PLAIN, 2), 0.06, 0.86, y0 / 3.4, (y1 - y0) / 3.4); };
function oasSkin(K: OasKit, F: SbFace, t0: number, t1: number, y0: number, y1: number, c: number, o = 0) {
  if (t1 - t0 < 0.02 || y1 - y0 < 0.02) return;
  if (K.b.mat === "wood") oasBoards(F, t0, t1, y0, y1, o, c); else if (K.b.mat === "stone") oasRock(F, t0, t1, y0, y1, o, c); else sbQ(F, t0, t1, o, y0, y1, c);
}
// One sheet of glass, its lights about `every` m wide.
const oasGlass = (F: SbFace, t0: number, t1: number, y0: number, y1: number, o: number, cell: number, every = 2.2) => sbQ(F, t0, t1, o, y0, y1, 0xffffff, SB_GLASS[0], cell, Math.max(1, Math.round((t1 - t0) / every)), 1 - 104 / 128, 104 / 128);
// The rim of a flat roof over F's box, `D` deep: a little inside the walls' planes and under their tops, so that no edge of it shows along a wall.
const oasRim = (F: SbFace, D: number, top: number, c: number) => { sbFlat(F, 0, F.L, -D, 0, top - 0.004, c); };   // (a hair under the walls' tops, so that its edge draws no line along them)
// The solid body over R from the ground to `top`, `rec` behind its fronts' skins, and the lid on both: a rim in `c` round a flat roof.
// Under a cornice or a canopy at the front (`near`) the roof has no rim there.
function oasShell(K: OasKit, R: SbRect, top: number, c: number, rec: number, o: { lid?: boolean; skins?: number[]; y0?: number; rim?: number; near?: boolean } = {}) {
  const { b, s } = K, skins = o.skins ?? K.fr, F = sbFace(b, s, R, 0), D = R.n1 - R.n0, y0 = o.y0 ?? SB_G;
  if (y0 === SB_G && R.n0 < b.n0 + 0.1) sbGround(b, s, R, y0, top, c, skins, rec + 0.06); else sbBody(b, s, R, y0, top, c, skins, rec + 0.06);
  oasRim(F, D, top, o.rim ?? shade(c, 1.03));
  if (o.lid ?? true) { sbFlat(F, 0.3, F.L - 0.3, 0.3 - D, o.near ? -0.004 : -0.3, top - 0.01, K.lid); DC.roofs.push({ r: frontRect(b.side, R.a0, R.a1, R.n0, R.n1), top }); }
  oasFine(F, () => { for (const [k, t, d] of [[1, 0, -1], [2, F.L, 1]]) if (!skins.includes(k)) sbWall(F, t, -rec - 0.06, t, 0, d, 0, y0, top, c); });
}

// ---- roofs -----------------------------------------------------------------------------------------------
type OasShape = "flat" | "tilt" | "butterfly" | "gable" | "folds" | "vaults" | "arc" | "swoop" | "wave" | "wings" | "tent" | "saw";
// The line of a roof from t0 to t1 between y and y + rise: `n` folds, vaults, waves or teeth.
function oasShape(kind: OasShape, t0: number, t1: number, y: number, rise: number, n = 1, flip = false, at = 0.5): OasLine {
  const W = t1 - t0, run = (m: number, f: (u: number) => number): OasLine => Array.from({ length: m + 1 }, (_, i) => { const u = i / m; return [t0 + W * u, y + rise * f(flip ? 1 - u : u)]; }), knee = flip ? 1 - at : at;
  switch (kind) {
    case "flat": return [[t0, y], [t1, y]];
    case "tilt": return run(1, (u) => u);
    case "butterfly": return [[t0, y + rise * (flip ? 0.6 : 1)], [t0 + W * knee, y], [t1, y + rise * (flip ? 1 : 0.6)]];
    case "gable": return [[t0, y], [t0 + W * knee, y + rise], [t1, y]];
    case "folds": return oacFolds(t0, t1, y, rise, n);
    case "vaults": return Array.from({ length: n }, (_, i) => oacArc(t0 + W * i / n, t0 + W * (i + 1) / n, y, rise, n > 3 ? 4 : 6).slice(i ? 1 : 0)).flat();
    case "arc": return oacArc(t0, t1, y, rise, 8);
    case "swoop": return run(7, (u) => u ** 2.4);
    case "wave": return run(n * 6, (u) => 0.5 - 0.5 * Math.cos(u * n * 2 * Math.PI + 0.5));
    case "wings": return run(8, (u) => Math.abs(u - knee) ** 1.7 / Math.max(knee, 1 - knee) ** 1.7);
    case "tent": return run(8, (u) => (1 - Math.abs(2 * u - 1)) ** 1.7);
    case "saw": return Array.from({ length: n }, (_, i): OasLine => { const a = t0 + W * i / n, z = t0 + W * (i + 1) / n - 0.03; return flip ? [[a, y + rise], [z, y]] : [[a, y], [z, y + rise]]; }).flat();
  }
}
const oasClip = (line: OasLine, a: number, z: number): OasLine => {
  const at = (t: number) => { for (let i = 1; i < line.length; i++) if (t <= line[i][0]) { const [p, q] = [line[i - 1], line[i]]; return p[1] + (q[1] - p[1]) * (t - p[0]) / (q[0] - p[0]); } return line[line.length - 1][1]; };
  return [[a, at(a)], ...line.filter(([t]) => t > a + 0.01 && t < z - 0.01), [z, at(z)]];
};
interface OasRoof {
  kind: OasShape; y: number; rise: number; over: number;   // its underside's lowest point, how much higher it goes, and how far it floats out over the front
  n?: number; flip?: boolean; at?: number; th?: number; t0?: number; t1?: number;
  base?: number;     // the top of the wall under it, up from which the gap to it is filled in `fill`
  fill?: number; set?: number; c?: number; edge?: number; under?: number; depth?: number; back?: number;
}
// A thin roof over the body, and the wall or the glass that fills the space under it. It hangs over a street at the side too.
function oasRoof(K: OasKit, o: OasRoof, F = K.F): OasLine {
  const { hi } = K, over = oasOut(F, o.y, o.over), side = Math.min(over, SB_OVER - 0.04), D = o.depth ?? K.d, th = Math.max(o.th ?? 0.2, K.line === null ? 0 : 0.24), back = o.back ?? -D + 0.004, edge = o.edge ?? hi;
  const a = o.t0 ?? (F.c0 ? -side : 0.004), z = o.t1 ?? (F.c1 ? F.L + side : F.L - 0.004), line = oasShape(o.kind, a, z, o.y, o.rise, o.n, o.flip, o.at), under = K.glow ? OAS_CREAM : o.under ?? shade(edge, 1.15);
  if (K.line === null) oacPlate(F, line, back, over, th, o.c ?? shade(hi, 0.97), edge);
  else {   // (The same plate as oacPlate's, whose front edge alone shines.)
    for (let i = 1; i < line.length; i++) { const [p, h] = line[i - 1], [q, k] = line[i]; sbSlope(F, [p, back, h + th], [q, back, k + th], [q, over, k + th], [p, over, h + th], [-(k - h) / (q - p), 0, 1], o.c ?? shade(hi, 0.97)); }
    oasLit(K.s, OAS_SHINE, () => { for (let i = 1; i < line.length; i++) { const [p, h] = line[i - 1], [q, k] = line[i]; sbSlope(F, [p, over, h], [q, over, k], [q, over, k + th], [p, over, h + th], [0, 1, 0], K.line!); } });
    for (const [d, [q, h]] of [[-1, line[0]], [1, line[line.length - 1]]] as const) sbWall(F, q, back, q, over, d, 0, h, h + th, edge);
  }
  if (o.base !== undefined) {
    // (It starts a little under the walls' top, and a hair inside their planes.)
    const w = oasClip(line, Math.max(0.008, a), Math.min(F.L - 0.008, z)), y0 = o.base - 0.04, c = o.fill ?? OAS_PANE, e = -(o.set ?? 0.006);
    oasLit(K.s, c === OAS_PANE && K.line !== null ? OAS_SHINE : null, () => oacUnder(F, w, y0, e, c)); for (const [[t, y], d] of [[w[0], -1], [w[w.length - 1], 1]] as const) if (y > y0 + 0.03) sbWall(F, t, back + 0.004, t, e, d, 0, y0, y, c === OAS_PANE && y < y0 + 0.3 ? edge : c);   // (A gap too low for glass is closed in the roof's own edge.)
    oasFine(F, () => { for (let i = 1; i < w.length; i++) { const [p, h] = w[i - 1], [q, k] = w[i]; if (Math.max(h, k) > y0 + 0.02) sbSlope(F, [p, back + 0.004, y0], [q, back + 0.004, y0], [q, back + 0.004, Math.max(k, y0)], [p, back + 0.004, Math.max(h, y0)], [0, -1, 0], c); } });
  }
  if (K.glow) oasLit(K.s, OAS_LAMP, () => { for (let i = 1; i < line.length; i++) { const [p, h] = line[i - 1], [q, k] = line[i]; sbSlope(F, [p, back, h], [q, back, k], [q, over, k], [p, over, h], [(k - h) / (q - p), 0, -1], under); } });   // (A lit underside is seen from afar.)
  oasFine(F, () => { for (let i = 1; i < line.length; i++) { const [p, h] = line[i - 1], [q, k] = line[i]; if (!K.glow) sbSlope(F, [p, back, h], [q, back, k], [q, over, k], [p, over, h], [(k - h) / (q - p), 0, -1], under); sbSlope(F, [p, back, h], [q, back, k], [q, back, k + th], [p, back, h + th], [0, -1, 0], edge); } });
  return line;
}
// A roof plate that rises to the street: from yb at `back` to yf at its front edge, whose fascia is `th` tall.
function oasVisor(F: SbFace, t0: number, t1: number, yb: number, yf: number, back: number, out: number, th: number, c: number, edge: number, glow = false) {
  sbSlope(F, [t0, back, yb + 0.1], [t1, back, yb + 0.1], [t1, out, yf + th], [t0, out, yf + th], [0, 0, 1], c); sbQ(F, t0, t1, out, yf, yf + th, edge);
  for (const [t, d] of [[t0, -1], [t1, 1]]) sbSlope(F, [t, back, yb], [t, out, yf], [t, out, yf + th], [t, back, yb + 0.1], [d, 0, 0], edge);
  oasFine(F, () => { oasLit(F.s, glow ? OAS_LAMP : null, () => sbSlope(F, [t0, back, yb], [t1, back, yb], [t1, out, yf], [t0, out, yf], [0, 0, -1], glow ? OAS_CREAM : shade(edge, 1.15))); sbQ({ ...F, oa: -F.oa, on: -F.on }, t0, t1, -back, yb, yb + 0.1, edge); });
}
// A round or a star-shaped roof about (t, o): its rim at y, its middle `rise` higher, and every second point of a star drawn in and up.
function oasDisc(F: SbFace, t: number, o: number, rx: number, ro: number, y: number, rise: number, th: number, c: number, edge: number, n = 14, star = 0, line: number | null = null, glow = false) {
  const P = (i: number, h: number): SbP3 => { const f = 2 * Math.PI * (i + 0.5) / n, k = star && i % 2 ? 0.7 : 1; return [t + Math.cos(f) * rx * k, o + Math.sin(f) * ro * k, y + h + (star && i % 2 ? star : 0)]; }, out = (i: number): SbP3 => { const f = 2 * Math.PI * (i + 1) / n; return [Math.cos(f), Math.sin(f), 0]; };
  for (let i = 0; i < n; i++) { sbTri(F, P(i, th), P(i + 1, th), [t, o, y + rise + th], [0, 0, 1], star && i % 2 ? shade(c, 0.93) : c); if (Math.sin(2 * Math.PI * (i + 1) / n) > -0.3) oasLit(F.s, line === null ? null : OAS_SHINE, () => sbSlope(F, P(i, 0), P(i + 1, 0), P(i + 1, th), P(i, th), out(i), line ?? edge)); }
  oasFine(F, () => { for (let i = 0; i < n; i++) { if (Math.sin(2 * Math.PI * (i + 1) / n) <= -0.3) sbSlope(F, P(i, 0), P(i + 1, 0), P(i + 1, th), P(i, th), out(i), edge); oasLit(F.s, glow ? OAS_LAMP : null, () => sbTri(F, P(i, 0), P(i + 1, 0), [t, o, y - (star ? -rise * 0.4 : rise * 0.5)], [0, 0, -1], glow ? OAS_CREAM : shade(edge, 0.8))); } });
}
// A shaped head on a wall's top at yb, under the outline `pts`, with its back and its cope.
function oasHead(F: SbFace, pts: OasLine, yb: number, c: number, cope: number, o = 0, th = 0.32) {
  const S = pts.slice(1).map((q, i) => [pts[i], q] as const);
  for (const [[t0, h0], [t1, h1]] of S) if (t1 - t0 > 0.02 && Math.max(h0, h1) > yb + 0.02) sbSlope(F, [t0, o, yb], [t1, o, yb], [t1, o, Math.max(yb, h1)], [t0, o, Math.max(yb, h0)], [0, 1, 0], c);
  oasFine(F, () => {
    for (const [[t0, h0], [t1, h1]] of S) {
      if (t1 - t0 < 0.02) { if (Math.abs(h1 - h0) > 0.02) sbWall(F, t0, o - th, t0, o, h1 > h0 ? -1 : 1, 0, Math.max(yb, Math.min(h0, h1)), Math.max(h0, h1), cope); continue; }
      if (Math.max(h0, h1) < yb + 0.02) continue;
      sbSlope(F, [t0, o - th, yb], [t1, o - th, yb], [t1, o - th, h1], [t0, o - th, h0], [0, -1, 0], shade(c, 0.88)); sbSlope(F, [t0, o - th, h0], [t1, o - th, h1], [t1, o, h1], [t0, o, h0], [0, 0, 1], cope);
    }
    for (const [[t, h], d] of [[pts[0], -1], [pts[pts.length - 1], 1]] as const) if (h > yb + 0.05) sbWall(F, t, o - th, t, o, d, 0, yb, h, shade(c, 0.94));
  });
}
// A tiled roof over R whose ridge runs along the street, its eave out over the front.
function oasEave(K: OasKit, R: SbRect, y: number, h: number, over: number, gable = K.b.wall) {
  const F = sbFace(K.b, K.s, R, 0), D = R.n1 - R.n0, c = K.tile, o = oasOut(F, y - 0.2, over), k = h / (D / 2), ye = Math.max(y - o * k, y - 0.4), a = R.a0 === K.R.a0 && F.c0 ? -0.5 : 0.004, z = R.a1 === K.R.a1 && F.c1 ? F.L + 0.5 : F.L - 0.004;
  const yo = y >= SB_LOW ? Math.max(ye, SB_LOW + 0.001) : ye;
  sbSlope(F, [a, o, yo + 0.14], [z, o, yo + 0.14], [z, -D / 2, y + h], [a, -D / 2, y + h], [0, k, 1], c); sbSlope(F, [a, -D, y], [z, -D, y], [z, -D / 2, y + h], [a, -D / 2, y + h], [0, -k, 1], shade(c, 0.92));
  sbQ(F, a, z, o, yo, yo + 0.14, shade(c, 0.8)); for (const [t, d] of [[0.008, -1], [F.L - 0.008, 1]]) { sbTri(F, [t, 0, y], [t, -D, y], [t, -D / 2, y + h - 0.02], [d, 0, 0], gable); sbWall(F, t, -D, t, 0, d, 0, y - 0.05, y, gable); }
  oasFine(F, () => {   // (Its verges, and its underside where it hangs over a street at the side.)
    const yw = yo + 0.14 + (y + h - yo - 0.14) * o / (o + D / 2), q = shade(c, 0.8); for (const [t, w, d] of [[a, 0.015, -1], [z, F.L - 0.015, 1]]) { sbSlope(F, [t, o, yo], [t, 0, y], [t, 0, yw], [t, o, yo + 0.14], [d, 0, 0], q); sbSlope(F, [t, 0, y], [t, -D / 2, y + h - 0.02], [t, -D / 2, y + h], [t, 0, yw], [d, 0, 0], q); if (Math.abs(t - w) > 0.1) for (const e of [0, -D]) sbSlope(F, [t, e, y - 0.01], [w, e, y - 0.01], [w, -D / 2, y + h - 0.02], [t, -D / 2, y + h - 0.02], [0, 0, -1], shade(K.wood, 0.7)); }
    sbSlope(F, [a, o, yo], [z, o, yo], [z, 0, y], [a, 0, y], [0, 0, -1], shade(K.wood, 0.7)); oasPans(F, a, z, [o + 0.01, yo + 0.16], [-D / 2, y + h + 0.02], c); });
}
// The rows of a tiled slope between its foot and its head ([o, y]): dark lines down it.
function oasPans(F: SbFace, a: number, z: number, p: readonly [number, number], q: readonly [number, number], c: number, every = 1.1) {
  const n = Math.min(14, Math.max(2, Math.round((z - a) / every))), w = (z - a) / n; for (let i = 0; i < n; i++) { const t = a + w * (i + 0.5); sbSlope(F, [t - 0.13, p[0], p[1]], [t + 0.13, p[0], p[1]], [t + 0.13, q[0], q[1]], [t - 0.13, q[0], q[1]], [0, 1, 1], shade(c, 0.84)); }
}
// A sloped brow of tiles or shingles along a wall: from y at `out` proud up to y + h at `back` behind it, closed under and at its ends, and behind where it
// rises over the roof (`rear`). At a street corner it meets the side's brow (`turns`) or ends in a face of its own.
function oasBrow(K: OasKit, F: SbFace, t0: number, t1: number, y: number, h: number, out: number, c: number, back = 0, turns = false, rear = back > 0) {
  out = oasOut(F, y, out); const a = t0 < 0.02 ? (F.c0 ? -out : 0.022) : t0, z = t1 > F.L - 0.02 ? (F.c1 ? F.L + out : F.L - 0.022) : t1, i0 = a < 0 ? back : a, i1 = z > F.L ? F.L - back : z;
  sbSlope(F, [a, out, y + 0.12], [z, out, y + 0.12], [i1, -back, y + h], [i0, -back, y + h], [0, h, out + back], c); sbQ(F, a, z, out, y, y + 0.12, shade(c, 0.78));
  if (a >= 0) sbTri(F, [a, out, y], [a, -back, y], [a, -back, y + h], [-1, 0, 0], shade(c, 0.85)); if (z <= F.L) sbTri(F, [z, out, y], [z, -back, y], [z, -back, y + h], [1, 0, 0], shade(c, 0.85));
  oasFine(F, () => {
    sbSlope(F, [a, out, y], [z, out, y], [Math.min(z, F.L), 0, y], [Math.max(a, 0), 0, y], [0, 0, -1], shade(K.wood, 0.7)); if (rear) sbWall(F, i0, -back, i1, -back, 0, -1, y, y + h, shade(c, 0.85));
    if (!turns) for (const [t, i, d] of [[a, i0, -1], [z, i1, 1]]) if (Math.abs(t - i) > 0.01) sbSlope(F, [t, out, y], [i, -back, y], [i, -back, y + h], [t, out, y + 0.12], [d, -1, 0], shade(c, 0.85));
    oasPans(F, Math.max(0, a), Math.min(F.L, z), [out + 0.012, y + 0.13], [0.012 - back, y + h + 0.005], c);
  });
}

// ---- storeys -----------------------------------------------------------------------------------------------
type OasFill = "shop" | "old" | "glass" | "window" | "deep" | "roll" | "slide" | "wall";
interface OasBase { y1: number; head: number; pitch: number; pier: number; rec: number; c: number; fill: OasFill | ((i: number, n: number, seg: number) => OasFill); pc?: number; most?: number; arch?: boolean; bay?: number; near?: boolean }
function oasFill(K: OasKit, F: SbFace, fill: OasFill, t0: number, t1: number, y0: number, yh: number, o: number, c: number, i: number) {
  const { b, cell, hi } = K, m = (t0 + t1) / 2, w = t1 - t0;
  if (fill === "shop") sbPic(F, t0, t1, o, y0, yh, sbShopGlass(b.shop + (i >> 1)), 0xffffff, cell + i);
  else if (fill === "old") sbPic(F, t0, t1, o, y0, yh, sbOldShop(b.shop + i), lerpColor(hi, b.accent, 0.25), cell + i);
  else if (fill === "glass") oasGlass(F, t0, t1, y0, yh, o, cell + i);
  else if (fill === "slide" || fill === "roll") {   // a big door of boards on a rail, or one that rolls up
    sbQ(F, t0, t1, o, y0, yh, fill === "slide" ? (i % 2 ? shade(b.accent, 0.9) : b.accent) : lerpColor(b.accent, hi, i % 2 ? 0.55 : 0.15));
    oasFine(F, () => { const C = shade(b.accent, 0.72); if (fill === "roll") for (let y = y0 + 0.5; y < yh - 0.2; y += 0.55) sbQ(F, t0, t1, o + 0.012, y, y + 0.07, lerpColor(C, hi, 0.2)); else { sbQ(F, m - 0.04, m + 0.04, o + 0.012, y0, yh, C); for (const [a, z] of [[t0, m], [m, t1]]) sbSlope(F, [a + 0.05, o + 0.012, y0 + 0.1], [a + 0.2, o + 0.012, y0 + 0.1], [z - 0.05, o + 0.012, yh - 0.1], [z - 0.2, o + 0.012, yh - 0.1], [0, 1, 0], C); } });
  } else {
    sbQ(F, t0, t1, o, y0, yh, c); if (fill === "wall" || w < 0.9) return;
    const h = Math.min(w / 2 - 0.15, fill === "deep" ? 0.62 : 1.3), a = y0 + (fill === "deep" ? 1.05 : 0.85), z = Math.min(yh - 0.2, y0 + 2.6);
    sbQ(F, m - h - 0.12, m + h + 0.12, o + 0.012, a - 0.12, z + 0.12, fill === "deep" ? b.accent : hi); sbPic(F, m - h, m + h, o + 0.024, a, z, fill === "deep" ? SB_CASE : SB_TWO, 0xffffff, cell + i);
  }
}
// The front door in its bay from d0 to d1, on a wall in c up to y1.
function oasDoor(K: OasKit, F: SbFace, d0: number, d1: number, y1: number, c: number) {
  const { b, s, E } = K; sbCutWall(b, F, d0, d1, SB_G, y1, c);
  oasFine(F, () => { if (E) drawEntry(s, b, { wood: K.hi, wall: shade(c, 0.78), stone: lerpColor(c, 0xd8c8ac, 0.6) }); else sbEntry(b, F, K.t, "plain", y1); });
}
// A storey at the front line from the ground to y1: piers and openings laid out from each end to the door's bay. It wants a body `rec` + 0.06 back. It
// returns its openings.
function oasBase(K: OasKit, F: SbFace, o: OasBase, r0 = 0, r1 = F.L): OasLine {
  const { b, s } = K, yh = SB_G + o.head, e = -o.rec, segs: OasLine = [], all: OasLine = [], pc = o.pc ?? o.c;
  if (F.which || K.t < r0 || K.t > r1) segs.push([r0, r1]);
  else {
    let d0 = Math.max(r0, K.k0 - 0.1 - (o.bay ?? 0)), d1 = Math.min(r1, K.k1 + 0.1 + (o.bay ?? 0)); if (d0 - r0 < 1.3) d0 = r0; if (r1 - d1 < 1.3) d1 = r1;
    if (d0 > r0) segs.push([r0, d0]); if (d1 < r1) segs.push([d1, r1]); oasDoor(K, F, d0, d1, o.y1, o.c);
    oasFine(F, () => { if (d0 > r0) sbWall(F, d0, e, d0, 0, -1, 0, SB_G, yh, o.c); if (d1 < r1) sbWall(F, d1, e, d1, 0, 1, 0, SB_G, yh, o.c); });
  }
  segs.forEach(([s0, s1], si) => {
    const by0 = s0 > r0, by1 = s1 < r1, len = s1 - s0, n = sbRound(len / (F.which ? o.pitch * 1.5 : o.pitch), 1, o.most ?? 5), p = len / n, pw = Math.min(o.pier, p * 0.4);
    oasSkin(K, F, s0, s1, yh, o.y1, o.c);
    for (let i = 0; i <= n; i++) {
      if ((!i && by0) || (i === n && by1)) continue;
      const m = s0 + p * i, t0 = i ? m - (i === n ? pw : pw / 2) : s0, t1 = i === n ? s1 : m + (i ? pw / 2 : pw), f = s.mark(); sbQ(F, t0, t1, 0, SB_G, yh, pc); const g = pw < 0.3 && !o.arch ? f : s.mark();
      if (i) sbWall(F, t0, e, t0, 0, -1, 0, SB_G, yh, pc); if (i < n) sbWall(F, t1, e, t1, 0, 1, 0, SB_G, yh, pc); s.fineFrom(g);
    }
    for (let i = 0; i < n; i++) {
      const t0 = s0 + p * i + (i ? pw / 2 : by0 ? 0 : pw), t1 = s0 + p * (i + 1) - (i === n - 1 ? (by1 ? 0 : pw) : pw / 2), fill = typeof o.fill === "function" ? o.fill(i, n, si) : o.fill;
      oasFill(K, F, fill, t0, t1, SB_G, yh, e, shade(o.c, 0.94), i + si * 5); all.push([t0, t1]);
      if (o.arch) oasArched(F, t0, t1, yh, Math.min((t1 - t0) / 2, o.head * 0.42), o.c, 0, F.which || F.L > 16 ? 4 : 6);
      if (b.done.includes("awning") && !o.arch && fill !== "roll" && fill !== "slide") {
        const y = Math.max(SB_LOW, yh), w = oasOut(F, y, 1.1); for (const [h, k] of [[0.75, 1], [0.72, -1]]) sbSlope(F, [t0 + 0.05, w, y], [t1 - 0.05, w, y], [t1 - 0.05, 0.03, y + h], [t0 + 0.05, 0.03, y + h], [0, k, k], k > 0 ? (i % 2 ? shade(b.accent, 1.15) : b.accent) : shade(b.accent, 0.55));
      }
    }
    oasFine(F, () => sbFlat(F, s0, s1, e, 0, yh, shade(o.c, 0.6), -1));
  });
  return all;
}
// The spandrels of an arch from t0 to t1 whose crown is at yh, with their back (`rear`) for one that stands free. Afar it is two cut corners.
function oasArched(F: SbFace, t0: number, t1: number, yh: number, rise: number, c: number, o: number, n = 6, deep = 0, rear = false) {
  const w = t1 - t0; for (const [t, d] of [[t0, 1], [t1, -1]]) sbTri(F, [t, o - 0.03, yh - rise * 0.62], [t, o - 0.03, yh], [t + d * w * 0.27, o - 0.03, yh], [0, 1, 0], c);
  oasFine(F, () => {
    sbArch(F, t0, t1, yh - rise, rise, yh, o, c, n);
    const P = (j: number, e: number): SbP3 => [(t0 + t1) / 2 - Math.cos(Math.PI * j / n) * w / 2, e, yh - rise + Math.sin(Math.PI * j / n) * rise], e = o - Math.max(deep, 0.045);
    if (rear) for (let j = 0; j < n; j++) { const p = P(j, e), q = P(j + 1, e); sbSlope(F, p, q, [q[0], e, yh], [p[0], e, yh], [0, -1, 0], shade(c, 0.85)); }
    if (deep) { for (let j = 0; j < n; j++) { const a = Math.PI * (j + 0.5) / n; sbSlope(F, P(j, o), P(j + 1, o), P(j + 1, o - deep), P(j, o - deep), [Math.cos(a), 0, -Math.sin(a)], shade(c, 0.76)); } }
  });
}
// The openings of a row of posts along a face, clear of the entrance.
function oasHoles(K: OasKit, F: SbFace, pitch: number, pw: number, door: boolean, end: number): OasLine {
  const L = F.L, k0 = door ? K.k0 + 0.02 : 9e9, k1 = door ? K.k1 - 0.02 : -9e9, e0 = Math.max(0.06, Math.min(end, k0 - 0.02)), e1 = L - Math.max(0.06, Math.min(end, L - k1 - 0.02));
  const run = (a: number, z: number): OasLine => { const n = sbRound((z - a + pw) / pitch, 1, 7), p = (z - a + pw) / n; return Array.from({ length: n }, (_, i) => [a + p * i, a + p * (i + 1) - pw]); }, even = run(e0, e1);
  if (!door || even.some(([a, z]) => a <= k0 && z >= k1)) return even;
  let d0 = k0 - 0.04, d1 = k1 + 0.04; if (d0 - pw - e0 < 0.9) d0 = e0; if (e1 - d1 - pw < 0.9) d1 = e1;
  return [...(d0 > e0 ? run(e0, d0 - pw) : []), [d0, d1], ...(d1 < e1 ? run(d1 + pw, e1) : [])];
}
type OasPost = "pier" | "timber" | "slim" | "flare" | "round";
// A post under a beam or an arch, from y0 to y1 with its front at `o`.
function oasPost(F: SbFace, t: number, w: number, y0: number, y1: number, kind: OasPost, c: number, o = 0) {
  if (kind === "flare") {   // a stem that opens to a wide head
    const P = [[0.3, 0], [0.22, 0.4], [0.42, 0.75], [1, 1]] as const, h = y1 - y0;
    for (let i = 1; i < 4; i++) { const [a, p] = P[i - 1], [b, q] = P[i]; sbSlope(F, [t - w * a, o, y0 + h * p], [t + w * a, o, y0 + h * p], [t + w * b, o, y0 + h * q], [t - w * b, o, y0 + h * q], [0, 1, 0], c); oasFine(F, () => { for (const d of [-1, 1]) sbSlope(F, [t + d * w * a, o, y0 + h * p], [t + d * w * b, o, y0 + h * q], [t + d * w * b, o - 0.3, y0 + h * q], [t + d * w * a, o - 0.3, y0 + h * p], [d, 0, -0.5], shade(c, 0.86)); sbSlope(F, [t - w * a, o - 0.3, y0 + h * p], [t + w * a, o - 0.3, y0 + h * p], [t + w * b, o - 0.3, y0 + h * q], [t - w * b, o - 0.3, y0 + h * q], [0, -1, 0], shade(c, 0.8)); }); }
    return;
  }
  const h = w / 2, deep = kind === "pier" ? 0.36 : w; sbQ(F, t - h, t + h, o, y0, y1, c);
  oasFine(F, () => { sbWall(F, t - h, o - deep, t - h, o, -1, 0, y0, y1, shade(c, 0.92)); sbWall(F, t + h, o - deep, t + h, o, 1, 0, y0, y1, shade(c, 0.92)); sbWall(F, t - h, o - deep, t + h, o - deep, 0, -1, y0, y1, shade(c, 0.86)); if (kind === "timber") { const e = Math.min(0.55, w * 2.6); sbQ(F, t - e, t + e, o + 0.012, y1 - 0.2, y1, shade(c, 0.9)); } });
}
interface OasWay { y1: number; head: number; pitch: number; pw: number; post: OasPost; c: number; back: OasFill; arch?: boolean; pc?: number; bc?: number; deep?: number; y0?: number; end?: number; most?: number }
// A storey whose wall stands back behind a row of posts or arches on the front line. (Its door is in the back wall, drawn here.)
function oasWay(K: OasKit, o: OasWay): OasLine {
  const { b, s, R, fr } = K, D = o.deep ?? K.D, y0 = o.y0 ?? SB_G, ground = y0 === SB_G, yh = y0 + o.head, bc = shade(o.bc ?? b.wall, 0.86), pc = o.pc ?? o.c; let front: OasLine = [];
  const I: SbRect = { a0: R.a0 + (fr.includes(1) ? D : 0), a1: R.a1 - (fr.includes(2) ? D : 0), n0: R.n0 + D, n1: R.n1 }; sbBody(b, s, I, y0, o.y1, o.bc ?? b.wall, fr);
  for (const q of fr) {
    const G = sbFace(b, s, I, q), F = sbFace(b, s, R, q), door = ground && !q, off = q === 0 ? I.a0 - R.a0 : 0; sbQ(G, 0, G.L, 0, y0, yh, bc);
    const segs = door ? [[0.25, K.k0 - off - 0.1], [K.k1 - off + 0.1, G.L - 0.25]] : [[0.25, G.L - 0.25]];
    segs.forEach(([a, z], si) => { if (z - a < 0.8) return; const n = sbRound((z - a) / (q ? 5 : 3.4), 1, 4), p = (z - a) / n; for (let i = 0; i < n; i++) if (o.back !== "wall") { const t0 = a + p * i + 0.12, t1 = a + p * (i + 1) - 0.12; if (o.back === "deep" || o.back === "window") { const m = (t0 + t1) / 2, h = Math.min(0.75, (t1 - t0) / 2); sbPic(G, m - h, m + h, 0.02, y0 + 0.1, y0 + 2.5, SB_CASE, 0xffffff, K.cell + i, si); } else oasFill(K, G, o.back, t0, t1, y0 + 0.02, yh - 0.25, 0.02, bc, i + si * 4); } });
    if (door) oasFine(F, () => { const E = K.E; if (E) lookDoor(s, { side: b.side, a: b.door, n: E.n, half: E.half, h: E.h, look: E.look, frame: K.hi, panel: b.accent } as KerbDoor, E.sill, DOOR_BACK); });
    const holes = oasHoles(K, F, q ? o.pitch * 1.4 : o.pitch, o.pw, door, o.end ?? Math.max(o.pw, 0.3)), e0 = holes[0][0], e1 = holes[holes.length - 1][1]; if (!q) front = holes;
    oasSkin(K, F, 0, F.L, yh, o.y1, o.c); sbQ(F, 0, e0, 0, y0, yh, pc); sbQ(F, e1, F.L, 0, y0, yh, pc);
    const from = q ? D : 0; oasFine(F, () => { sbFlat(F, from, F.L, -D, -0.02, yh + 0.012, shade(o.c, 0.72), -1); sbFlat(F, from, F.L, -D, 0, y0 + 0.014, 0xcdbb9c); });
    for (const [k, t] of [[0, 0], [1, F.L]]) { if (!(k ? F.c1 : F.c0)) sbWall(F, t, -D - 0.065, t, 0, k ? 1 : -1, 0, y0, o.y1, o.bc ?? b.wall); oasFine(F, () => sbWall(F, k ? e1 : e0, (k ? F.c1 : F.c0) ? -0.36 : -D, k ? e1 : e0, 0, k ? -1 : 1, 0, y0, yh, shade(pc, 0.82))); }
    holes.forEach(([t0, t1], i) => { if (i) { const p = holes[i - 1][1]; oasPost(F, (p + t0) / 2, o.post === "flare" ? Math.min(1.5, o.pitch * 0.4) : t0 - p, y0, yh, o.post, pc); } if (o.arch) {   // (The arch before the door is flatter, to clear the way in.)
      const doors = door && K.E && t0 < K.k1 && t1 > K.k0, rise = Math.min((t1 - t0) / 2, o.head * 0.42, doors ? yh - K.E!.top - 0.24 : 9), few = holes.length < 6 && !q; oasArched(F, t0, t1, yh, rise, o.c, 0, few && t1 - t0 > 1.4 ? 6 : 4, few ? 0.3 : 0, true); } });
  }
  return front;
}
// The ground floor: a covered way when the entrance gives one, or else openings at the front line under a shell that goes up to `top`. `pier` is the
// stretch of the front that a pylon takes, where there are no openings.
function oasGround(K: OasKit, top: number, o: OasBase, way: Partial<OasWay> = {}, pier: [number, number] | null = null): OasLine {
  const rec = o.rec;
  if (K.D) { const h = oasWay(K, { y1: o.y1, head: o.head + 0.15, pitch: o.pitch, pw: Math.max(0.16, o.pier), post: o.pier < 0.3 ? "slim" : "pier", c: o.c, pc: o.pc, back: typeof o.fill === "function" ? "shop" : o.fill, arch: o.arch, ...way }); if (top > o.y1 + 0.02) oasShell(K, K.R, top, o.c, 0.05, { y0: o.y1, near: o.near }); else { oasRim(K.F, K.d, top, shade(o.c, 1.03)); sbFlat(K.F, 0.3, K.L - 0.3, 0.3 - K.d, -0.3, top - 0.01, K.lid); } return h; }
  oasShell(K, K.R, top, o.c, rec, { near: o.near }); let front: OasLine = []; for (const q of K.fr) {
    const G = sbFace(K.b, K.s, K.R, q); if (q || !pier) { const h = oasBase(K, G, o); if (!q) front = h; continue; }
    for (const [r0, r1] of [[0, pier[0]], [pier[1], K.L]]) if (r1 - r0 > 1 || (K.t > r0 && K.t < r1)) front.push(...oasBase(K, G, o, r0, r1)); else if (r1 - r0 > 0.03) sbQ(G, r0, r1, 0, SB_G, o.y1, o.c);
  }
  return front;
}
// Lanterns on every second pier between the openings of a front, clear of its entrance.
function oasPierLamps(K: OasKit, holes: OasLine, y: number) {
  const ts = holes.slice(1).map(([a], i) => [holes[i][1], a]).filter(([p, q]) => q - p < 1.6).map(([p, q]) => (p + q) / 2); oasLamps(K.F, ts.filter((t, i) => i % 2 === 0 && (t < K.k0 - 0.15 || t > K.k1 + 0.15)), y, 0.05);
}
const oasFaces = (K: OasKit) => K.fr.map((q) => sbFace(K.b, K.s, K.R, q));

// ---- what stands on a front --------------------------------------------------------------------------------
type OasPanel = "bare" | "boards" | "pierced" | "fins" | "stone" | "mosaic" | "stripes" | "glass";
// A panel from t0 to t1 and y0 to y1 on a front's wall at `o`.
function oasPanel(K: OasKit, F: SbFace, t0: number, t1: number, y0: number, y1: number, kind: OasPanel, c: number, o = 0, lamp = false) {
  const { b, s, hi } = K, W = t1 - t0, H = y1 - y0; if (W < 0.1 || H < 0.1) return;
  if (kind === "boards") oasBoards(F, t0, t1, y0, y1, o, c); else if (kind === "stone") oasRock(F, t0, t1, y0, y1, o, K.stone); else if (kind === "glass") oasGlass(F, t0, t1, y0, y1, o, K.cell + 9);
  else if (kind === "pierced") { const m = s.mark(); oasLit(s, lamp ? OAS_LAMP : null, () => oacBreeze(F, t0, t1, y0, y1, o, c, shade(c, 0.55), K.Mi(40, 3), Math.max(H / Math.max(1, Math.round(H / 0.8)), Math.sqrt(W * H / 26))), 6); s.fineFrom(m + 6); }
  else sbQ(F, t0, t1, o, y0, y1, c);
  oasFine(F, () => {
    if (kind === "fins") { const n = sbRound(W / 0.9, 3, 14), p = W / n; for (let i = 0; i < n; i++) { const t = t0 + p * (i + 0.5); sbQ(F, t - 0.09, t + 0.09, o + 0.22, y0, y1, hi); sbWall(F, t - 0.09, o, t - 0.09, o + 0.22, -1, 0, y0, y1, shade(hi, 0.85)); sbWall(F, t + 0.09, o, t + 0.09, o + 0.22, 1, 0, y0, y1, shade(hi, 0.85)); } }
    if (kind === "stripes") { const n = sbRound(W / 1.1, 3, 14), p = W / n; for (let i = 0; i < n; i += 2) sbQ(F, t0 + p * i, t0 + p * (i + 1), o + 0.012, y0, y1, i % 4 ? hi : lerpColor(b.accent, c, 0.25)); }
  });
  if (kind === "mosaic") { const n = sbRound(W / 1.5, 2, 9), p = W / n; for (let i = 0; i < n; i++) { const up = (i + K.Mi(41, 2)) % 2; sbQ(F, t0 + p * i + 0.06, t0 + p * (i + 1) - 0.06, o + 0.012, up ? y0 + H * 0.5 : y0 + 0.06, up ? y1 - 0.06 : y0 + H * 0.5, i % 3 ? lerpColor(b.accent, c, 0.2) : hi); } }
}
// The stretch of the front that oasPylon takes.
function oasPylonAt(K: OasKit, w: number, by = false): [number, number] | null {
  const { L } = K, room = K.right ? L - K.k1 - 0.2 : K.k0 - 0.2; w = Math.min(w, room - 0.1); if (w < 0.5) return null;
  const at = by ? (K.right ? K.k1 + 0.2 : K.k0 - 0.2 - w) : K.right ? L - w - 0.02 : 0.02; return [at, at + w];
}
// A pier that stands before the front and goes up through its roof, clear of the entrance: at the end of the front with more room, or beside the door.
function oasPylon(K: OasKit, w: number, top: number, kind: "stone" | "tile" | "pierced", o: { by?: boolean; out?: number; deep?: number } = {}): [number, number] | null {
  const { F } = K, out = oasOut(F, 0, o.out ?? 0.5), P = oasPylonAt(K, w, o.by); if (!P) return null; const [at, z] = P, back = -(o.deep ?? 0.9); w = z - at;
  if (kind === "stone") { oacStone(F, at, z, SB_G, top, out, back, K.stone); oasFine(F, () => sbWall(F, at, back, z, back, 0, -1, SB_G, top, shade(K.stone, 0.9))); }
  else { oasBlock(F, at, z, SB_G, top, back, out, kind === "tile" ? K.b.accent : K.hi); if (kind === "tile") oasFine(F, () => { for (let y = SB_G + 0.6; y < top - 0.3; y += 0.9) sbQ(F, at, z, out + 0.012, y, y + 0.3, lerpColor(K.b.accent, K.hi, 0.55)); }); else { const m = K.s.mark(); oacBreeze(F, at + 0.1, z - 0.1, SB_G + 0.2, top - 0.15, out + 0.012, K.hi, shade(K.b.accent, 0.8), K.Mi(40, 3), Math.max(0.75, Math.sqrt(w * top / 16))); K.s.fineFrom(m); } }
  return [at, z];
}
// A slab of canopy along a front.
const oasCanopy = (K: OasKit, F: SbFace, y: number, out: number, c = K.hi, th = 0.2, line = K.line, other?: number) => oasBar(F, 0, F.L, y, y + th, out, c, 0, true, line, K.glow, false, other);
// The dry garden between a front and the pavement, clear of the way to the door and of the stretch `off`.
function oasYard(K: OasKit, off: [number, number] | null = null, most = 4) {
  const { b, s, L, M } = K; if (b.n0 < 1.3) return;
  oasFine(K.F, () => {
    const n = Math.min(most, Math.max(1, Math.round(L / 5)));
    for (let i = 0; i < n; i++) {
      const t = 0.9 + (L - 1.8) * (i + 0.2 + 0.6 * M(60 + i)) / n, o = Math.max(0.65, Math.min(b.n0 - 0.65, b.n0 * (0.35 + 0.4 * M(70 + i)))); if ((t > K.k0 - 0.75 && t < K.k1 + 0.75) || (off && t > off[0] - 0.6 && t < off[1] + 0.6 && b.n0 - o < 1.5)) continue;
      const kind = [0, 4, 2, 1, 0, 3][K.Mi(80 + i, 6)]; oacPlant(b, s, b.a0 + t, o, SB_G, [0.68, 0.75, 2.5, 0.8, 0.6][kind], kind, b.model + i * 7);
    }
  });
}
// The storeys over the ground floor, from y0 to y0 + fh * n: ribbons of glass under brows, square windows with coloured panels, or a gallery. They leave
// out `pier`, the stretch of the front that a pylon takes.
type OasUpper = "ribbon" | "squares" | "screen" | "deep";
function oasUpper(K: OasKit, F: SbFace, y0: number, fh: number, n: number, kind: OasUpper, c: number, pier: [number, number] | null = null) {
  const { b, hi } = K; oasSkin(K, F, 0, F.L, y0, y0 + fh * n, c);
  for (const [r0, r1] of pier && !F.which ? [[0, pier[0]], [pier[1], F.L]] : [[0, F.L]]) if (r1 - r0 > 1.5) for (let f = 0; f < n; f++) {
    const y = y0 + fh * f, L = r1 - r0;
    if (kind === "ribbon") { oasGlass(F, r0 + 0.5, r1 - 0.5, y + 0.95, y + 2.35, 0.02, K.cell + f * 3, 1.8); oasBar(F, r0 + 0.3, r1 - 0.3, y + 2.38, y + 2.52, 0.6, hi, 0, false); }
    else if (kind === "screen") { oasGlass(F, r0 + 0.3, r1 - 0.3, y + 0.5, y + 2.7, 0.02, K.cell + f * 3); const m = sbRound(L / 2.4, 2, 7), p = (L - 0.6) / m; for (let i = 0; i < m; i++) if ((i + f + b.model) % 3) oasPanel(K, F, r0 + 0.3 + p * i, r0 + 0.3 + p * (i + 1) - 0.05, y + 0.45, y + 2.75, "pierced", hi, 0.16); }
    else { const m = sbRound(L / (F.which ? 4.5 : 3.1), 1, 6), p = L / m, w = Math.min(kind === "deep" ? 0.55 : 0.85, p / 2 - 0.2); for (let i = 0; i < m; i++) { const t = r0 + p * (i + 0.5); if (kind === "squares") sbQ(F, t - w - Math.min(0.7, p / 2 - w - 0.05), t - w, 0.012, y + 0.9, y + 2.3, i % 2 ? hi : b.accent); else oasFine(F, () => sbQ(F, t - w - 0.12, t + w + 0.12, 0.012, y + 0.78, y + 2.42, b.accent)); sbPic(F, t - w, t + w, 0.024, y + 0.9, y + 2.3, kind === "deep" ? SB_CASE : SB_TWO, 0xffffff, K.cell + i, f); } }
  }
}
// What owners have put on a flat roof.
const oasTop = (K: OasKit, y: number, units = 1) => sbRoofTop(K.b, K.s, K.R, y, K.rnd, { units });

// ---- before the boom -------------------------------------------------------------------------------------------
// Beam ends in a row under a parapet.
const oasBeams = (F: SbFace, t0: number, t1: number, y: number, c: number, out = 0.45) => oasFine(F, () => { const n = sbRound((t1 - t0) / 1.25, 2, 12); for (let i = 0; i < n; i++) { const t = t0 + (t1 - t0) * (i + 0.5) / n; if (oasOut(F, y - 0.1, out) < 0.1) return; const o = oasOut(F, y - 0.1, out); sbQ(F, t - 0.09, t + 0.09, o, y - 0.1, y + 0.1, c); sbFlat(F, t - 0.09, t + 0.09, 0, o, y + 0.1, shade(c, 1.1)); sbWall(F, t - 0.09, 0, t - 0.09, o, -1, 0, y - 0.1, y + 0.1, shade(c, 0.8)); sbWall(F, t + 0.09, 0, t + 0.09, o, 1, 0, y - 0.1, y + 0.1, shade(c, 0.8)); } });
// A timber porch that stands in the forecourt, up to the pavement line: posts, a beam, and a roof that falls to the street.
function oasPortal(K: OasKit, t0: number, t1: number, y: number, c: number, roof: number, over = 0) {
  const { F, b } = K, o = b.n0 - 0.18; if (o < 1) return false; const yh = Math.min(y, SB_G + 3.05), W = t1 - t0, n = sbRound(W / 3, 1, 6), hw = 0.11;
  for (let i = 0; i <= n; i++) { let t = Math.min(t1 - hw, Math.max(t0 + hw, t0 + W * i / n)); if (t > K.k0 - 0.2 && t < K.k1 + 0.2) t = t - K.k0 < K.k1 - t ? K.k0 - 0.3 : K.k1 + 0.3; if (t > t0 && t < t1) oasPost(F, t, hw * 2, SB_G, yh, i && i < n && (t < K.k0 - 0.6 || t > K.k1 + 0.6) ? "timber" : "slim", c, o); }
  sbQ(F, t0, t1, o + 0.03, yh, yh + 0.28, c); sbSlope(F, [t0, o + 0.03, yh + 0.28], [t1, o + 0.03, yh + 0.28], [t1, over, yh + 0.75], [t0, over, yh + 0.75], [0, 1, 2], roof);
  oasFine(F, () => { sbSlope(F, [t0, o + 0.03, yh], [t1, o + 0.03, yh], [t1, 0, yh + 0.4], [t0, 0, yh + 0.4], [0, 0, -1], shade(c, 0.8)); for (const [t, d] of [[t0, -1], [t1, 1]]) sbSlope(F, [t, 0, yh + 0.4], [t, o + 0.03, yh], [t, o + 0.03, yh + 0.28], [t, over, yh + 0.75], [d, 0, 0], shade(c, 0.9)); });
  return true;
}
// Traders' stores of adobe: thick walls with soft parapets, beam ends, small deep windows and a timber porch.
const oasAdobestore: SbDraw = (b, _g, s, rnd) => {
  const K = oasStart(b, s, rnd), { M, Mi, F, L, R, wood } = K, k = Mi(1, 7), two = b.floors > 1, c = b.wall, y1 = SB_G + 3.7, set = two && k !== 2 && k !== 5, top = y1 + (two && !set ? 3.1 : 0.55 + M(2) * 0.4), m = L / 2, flip = M(3) < 0.5;
  oasPierLamps(K, oasGround(K, top, { y1, head: 2.75, pitch: 3 + M(4) * 1.2, pier: 0.9 + M(5) * 0.5, rec: 0.34, c, fill: (i, n) => (M(6) < 0.55 || (i + n) % 2 ? "old" : "deep") }, { post: "timber", pw: 0.24, pc: wood, head: 2.85, back: "old", end: k === 1 || k === 4 ? 1.1 : 0.3, pitch: 2.6 + M(7) }), SB_G + 2.50);
  for (const G of oasFaces(K)) { if (two && !set) { sbQ(G, 0, G.L, 0, y1, top, c); const n = sbRound(G.L / 3.2, 1, 5); for (let i = 0; i < n; i++) { const t = G.L * (i + 0.5) / n; sbQ(G, t - 0.62, t + 0.62, 0.012, y1 + 0.72, y1 + 2.2, b.accent); sbPic(G, t - 0.5, t + 0.5, 0.024, y1 + 0.82, y1 + 2.1, SB_CASE, 0xffffff, K.cell + i); } } else sbQ(G, 0, G.L, 0, y1, top, c); oasBeams(G, 0.4, G.L - 0.4, top - 0.35, wood); }
  const e = 0.3, up = 0.55 + M(8) * 0.5, soft = (a: number, z: number, h: number): OasLine => [[a, h - e], [a + e, h], [z - e, h], [z, h - e]], a = 0.015, z = L - 0.015;
  const pts: OasLine = k === 0 ? [[a, top + 0.02], [L * 0.2, top + 0.02], [L * 0.2, top + up * 0.6], [L * 0.33, top + up * 0.6], [L * 0.33, top + up * 1.25], [L * 0.67, top + up * 1.25], [L * 0.67, top + up * 0.6], [L * 0.8, top + up * 0.6], [L * 0.8, top + 0.02], [z, top + 0.02]]   // steps up to the middle
    : k === 1 ? [...soft(a, L * 0.2, top + up * 1.3), ...soft(L * 0.2 + 0.01, L * 0.8 - 0.01, top + 0.3), ...soft(L * 0.8, z, top + up * 1.3)]   // two blunt towers
    : k === 2 ? soft(a, z, top + 0.35)
    : k === 3 ? [[a, top + 0.05], [m - L * 0.3, top + 0.1], [m - L * 0.16, top + up], [m - L * 0.07, top + up * 1.5], [m + L * 0.07, top + up * 1.5], [m + L * 0.16, top + up], [m + L * 0.3, top + 0.1], [z, top + 0.05]]   // a soft hump
    : k === 4 ? (flip ? [...soft(a, L * 0.38, top + up * 1.7), [L * 0.38 + 0.01, top + 0.25], [z - e, top + 0.25], [z, top]] : [[a, top], [a + e, top + 0.25], [L * 0.62 - 0.01, top + 0.25], ...soft(L * 0.62, z, top + up * 1.7)])
    : k === 5 ? [[a, top + up * 1.1], [L * 0.12, top + up * 0.35], [L * 0.88, top + up * 0.35], [z, top + up * 1.1]]   // horns at its corners
    : [[a, top + 0.05], [a + 0.2, top + up * 1.3], [z - 0.2, top + up * 1.3], [z, top + 0.05]];
  oasHead(F, pts, top, c, shade(c, 1.06));
  if (k === 6) { oasBoards(F, 0.5, L - 0.5, y1 + 0.5, top + up * 1.3 - 0.25, 0.024, lerpColor(wood, b.accent, 0.35)); }   // a painted board front
  if (set) {   // an upper storey that stands back over a terrace, reached by a ladder
    const left = flip !== (k === 4), w = Math.max(3.4, L * (0.42 + M(9) * 0.14)), at = left ? 0 : L - w, T: SbRect = { a0: R.a0 + at, a1: R.a0 + at + w, n0: R.n0 + 2.6 + M(10), n1: R.n1 - 1 }, ty = top + 2.9, G = sbFace(b, s, T, 0), sk = K.fr.filter((q) => !q || (q === 1) === left); oasShell(K, T, ty, c, 0.02, { y0: top, skins: sk });
    for (const q of sk) { const H = sbFace(b, s, T, q); sbQ(H, 0, H.L, 0, top, ty, c); const n = sbRound(H.L / 3, 1, 4); for (let i = 0; i < n; i++) { const t = H.L * (i + 0.5) / n; sbQ(H, t - 0.55, t + 0.55, 0.012, top + 0.3, top + 2.2, b.accent); sbPic(H, t - 0.44, t + 0.44, 0.024, top + 0.35, top + 2.1, SB_CASE, 0xffffff, K.cell + i); } }
    oasHead(G, soft(0.015, w - 0.015, ty + 0.3), ty, c, shade(c, 1.06)); oasBeams({ ...G, high: 0.6 }, 0.3, w - 0.3, ty - 0.35, wood);
    oasFine(G, () => {   // (It leans on the parapet, near the storey's inner end.)
      const t = left ? w - 0.4 : 0.4, o0 = 0.9, yt = ty + 0.75; for (const d of [-0.22, 0.22]) sbSlope(G, [t + d - 0.04, o0, top], [t + d + 0.04, o0, top], [t + d + 0.04, 0.06, yt], [t + d - 0.04, 0.06, yt], [0, 1, 0], wood);
      for (let i = 1; i < 7; i++) { const f = i / 7; sbQ(G, t - 0.2, t + 0.2, o0 + (0.06 - o0) * f + 0.01, top + (yt - top) * f, top + (yt - top) * f + 0.07, wood); }
    });
  }
  if (!K.D && k !== 5) oasPortal(K, k === 4 ? (flip ? 0.02 : L * 0.1) : L * 0.08, k === 4 ? (flip ? L * 0.9 : L - 0.02) : L * 0.92, SB_G + 3.05, wood, lerpColor(wood, c, 0.35)); else oasYard(K);
};
// Shops of the Spanish years: white walls with arches, tiled roofs at two heights, a tower or a shaped gable.
const oasMissionarcade: SbDraw = (b, _g, s, rnd) => {
  const K = oasStart(b, s, rnd), { M, Mi, F, L, R, tile, wood, hi } = K, k = Mi(1, 7), up = b.floors - 1, c = b.wall, y1 = SB_G + 4.1, top = y1 + up * 3.2 + (up ? 0 : 0.3), flip = K.right, wide = L > 17, a = 0.015;
  oasPierLamps(K, oasGround(K, top, { y1, head: 3.1, pitch: 2.9 + M(2) * 0.9, pier: 0.5 + M(3) * 0.3, rec: 0.34, c, fill: "shop", arch: true }, { back: "shop", pw: 0.42 + M(3) * 0.25, end: 0.6 }), SB_G + 2.85);
  for (const G of oasFaces(K)) {
    sbQ(G, 0, G.L, 0, y1, top, c);
    if (up) { const n = sbRound(G.L / (G.which ? 4.6 : 3.2), 1, 6), p = G.L / n, arch = M(4) < 0.4; for (let i = 0; i < n; i++) { const t = p * (i + 0.5); if (!arch) sbQ(G, t - 1.05, t + 1.05, 0.012, y1 + 0.62, y1 + 2.2, M(5) < 0.5 ? b.accent : wood); sbPic(G, t - 0.55, t + 0.55, 0.024, y1 + (arch ? 0.35 : 0.62), y1 + 2.2, SB_CASE, 0xffffff, K.cell + i); if (arch) { oasArched({ ...G }, t - 0.55, t + 0.55, y1 + 2.2, 0.5, c, 0.07, 4); } } }
  }
  const T = Math.min(4.2, Math.max(3, L * 0.22)), at = flip ? L - T : 0, tower = k === 0 || k === 4 || (wide && k === 6), off = tower ? (flip ? [0, at] : [T, L]) : [0, L], S: SbRect = { ...R, a0: R.a0 + off[0], a1: R.a0 + off[1] };
  if (tower) {   // a square tower under a pyramid of tiles, with an opening on each side
    const Q: SbRect = { a0: R.a0 + at, a1: R.a0 + at + T, n0: R.n0, n1: R.n0 + T }, ty = top + 2.4 + M(6) * 1.4, sk = [0, 1, 2, 3], G = sbFace(b, s, Q, 0); sbBody(b, s, Q, top, ty, c, [0]); sbQ(G, 0, T, 0, top, ty, c);
    for (const q of sk) { if (q === 3 || (q && b.flank[q - 1] !== "street" && (q === 1) !== flip)) continue; const H = sbFace(b, s, Q, q), w = T * 0.2, y = ty - 1.9; sbQ(H, T / 2 - w, T / 2 + w, 0.012, y, y + 1.2, 0x4a4038); oasFine(H, () => sbArch(H, T / 2 - w, T / 2 + w, y + 0.75, 0.45, y + 1.2, 0.024, c, 4)); oasFine(H, () => sbQ(H, T / 2 - w - 0.15, T / 2 + w + 0.15, 0.03, y - 0.14, y, tile)); }
    const X = { a0: Q.a0 + (flip ? -0.35 : K.F.c0 ? -0.35 : 0.015), a1: Q.a1 + (flip ? (K.F.c1 ? 0.35 : -0.015) : 0.35), n0: Q.n0 - Math.min(0.35, F.high), n1: Q.n1 + 0.35 }, X0 = sbFace(b, s, X, 0); oasFine(X0, () => sbFlat(X0, 0, X0.L, X.n0 - X.n1, 0, ty, shade(c, 0.7), -1)); sbHip(b, s, X, ty, 1.2 + M(7) * 0.7, tile);
  }
  const G = sbFace(b, s, S, 0), W = G.L; G.c0 = F.c0 && !off[0]; G.c1 = F.c1 && off[1] === L;
  if (k === 0 || k === 5) oasEave(K, S, top, 1.7 + M(8) * 0.5, 0.75);
  else if (k === 1 || k === 3) {   // a gable with shoulders and a curved top, and tiles either side of it
    const w = Math.min(W * 0.36, 4.2), g = Math.max(w + 0.1, Math.min(W - w - 0.1, k === 1 ? W / 2 : flip ? W - w - 0.1 : w + 0.1)), h = 1.5 + M(9) * 0.7, P = (u: number, v: number): [number, number] => [g + u * w, top + 0.02 + v * h];
    oasHead(G, [P(-1, 0), P(-1, 0.3), P(-0.8, 0.36), P(-0.62, 0.62), P(-0.45, 0.68), P(-0.3, 0.9), P(0, 1), P(0.3, 0.9), P(0.45, 0.68), P(0.62, 0.62), P(0.8, 0.36), P(1, 0.3), P(1, 0)], top, c, tile, 0.05); sbQ(G, g - 0.4, g + 0.4, 0.07, top + 0.05, top + h * 0.55, 0x4a4038); oasFine(G, () => sbArch(G, g - 0.4, g + 0.4, top + h * 0.3, h * 0.25, top + h * 0.55, 0.08, c, 4));
    for (const [p, q] of [[0, g - w], [g + w, W]]) if (q - p > 0.8) oasBrow(K, G, p, q, top - 0.1, 0.75, 0.6, tile, 0.3);
  } else if (k === 4) { oasBrow(K, G, 0, W, top - 0.15, 0.85, 0.7, tile, 0.3); oasHead(G, [[a, top + 0.65], [W - a, top + 0.65]], top, c, tile, -0.31); }
  else if (k === 2) {   // two roofs at two heights
    const p = W * (flip ? 0.4 : 0.6), hi2 = { ...S, a0: S.a0 + (flip ? p : 0), a1: flip ? S.a1 : S.a0 + p, n1: R.n1 }, lo = { ...S, a0: flip ? S.a0 : S.a0 + p, a1: flip ? S.a0 + p : S.a1 }; oasShell(K, hi2, top + 1.3, c, 0.02, { y0: top, lid: false, skins: K.fr.filter((q) => !q || (q === 1) !== flip) }); const H = sbFace(b, s, hi2, 0); sbQ(H, 0, H.L, 0, top, top + 1.3, c); for (const q of K.fr) if (q && (q === 1) !== flip) { const J = sbFace(b, s, hi2, q); sbQ(J, 0, J.L, 0, top, top + 1.3, c); }
    oasEave(K, hi2, top + 1.3, 1.5, 0.7); oasEave(K, lo, top, 1.4, 0.7); oasFine(H, () => { const t = H.L / 2; for (const d of [-0.6, 0, 0.6]) sbQ(H, t + d - 0.13, t + d + 0.13, 0.02, top + 0.35, top + 0.9, shade(c, 0.55)); });
  } else { oasHead(G, [[a, top + 0.6], [W * 0.28, top + 0.6], [W * 0.34, top + 1.25], [W * 0.66, top + 1.25], [W * 0.72, top + 0.6], [W - a, top + 0.6]], top, c, tile); oasBrow(K, G, 0, W, top - 0.2, 0.5, 0.5, tile, 0, false, true); }
  if (up && k !== 6) { const w = Math.min(4.4, L * 0.4), t = Math.max(w / 2 + 0.3, Math.min(L - w / 2 - 0.3, flip ? L * 0.3 : L * 0.7)); oasBar(F, t - w / 2, t + w / 2, y1 + 0.02, y1 + 0.16, 0.8, wood); oasBar(F, t - w / 2, t + w / 2, y1 + 0.95, y1 + 1.06, 0.8, wood, 0.7, false); oasFine(F, () => { const n = sbRound(w / 0.4, 4, 12), o = oasOut(F, y1, 0.78); for (let i = 0; i <= n; i++) sbQ(F, t - w / 2 + (w - 0.06) * i / n, t - w / 2 + (w - 0.06) * i / n + 0.06, o, y1 + 0.16, y1 + 0.95, wood); }); }
  if (wide && k !== 5) for (const u of [0.35, 0.65]) oasFine(F, () => sbQ(F, L * u - 0.05, L * u + 0.05, 0.02, y1 + 0.02, y1 + 0.2, hi));
  oasYard(K);
};
// Date packing houses, ice plants and stores by the railway: boards or plaster, sliding doors, and a working roof.
const oasPackhouse: SbDraw = (b, _g, s, rnd) => {
  const K = oasStart(b, s, rnd), { M, Mi, F, L, R, d, hi, wood } = K, k = Mi(1, 7), up = b.floors - 1, c = b.wall, y1 = SB_G + 4.1, top = y1 + up * 3 + 0.4 + (up ? 0 : M(2) * 0.6), roof = b.roof, flip = M(3) < 0.5, trim = b.mat === "wood" ? hi : shade(c, 0.86), many = L > 17;
  oasPierLamps(K, oasGround(K, top, { y1, head: 3.15, pitch: 4 + M(4), pier: 1, rec: 0.14, c, fill: (i, n) => ((i + (flip ? 1 : 0)) % 2 || n === 1 ? "slide" : b.shop || M(5) < 0.3 ? "old" : "window"), most: 4 }, { post: "timber", pw: 0.3, pc: wood, back: "slide" }), SB_G + 2.90);
  for (const G of oasFaces(K)) { oasSkin(K, G, 0, G.L, y1, top, c); if (up) { const n = sbRound(G.L / 4, 2, 5); for (let i = 0; i < n; i++) { const t = G.L * (i + 0.5) / n; sbQ(G, t - 0.95, t + 0.95, 0.012, y1 + 0.65, y1 + 2.15, trim); sbPic(G, t - 0.83, t + 0.83, 0.024, y1 + 0.77, y1 + 2.03, SB_TWO, 0xffffff, K.cell + i); } } oasBar(G, 0, G.L, y1 - 0.05, y1 + 0.13, 0.08, trim, 0, false); }
  const gable = (t0: number, t1: number, h: number, kind: OasShape, mon = 0) => {
    oasRoof(K, { kind, y: top, rise: h, over: 0.45, t0: t0 < 0.02 && F.c0 ? -0.45 : t0, t1: t1 > L - 0.02 && F.c1 ? L + 0.45 : t1, base: top, fill: c, th: 0.16, c: roof, edge: trim }); const m = (t0 + t1) / 2;
    oasFine(F, () => { const w = Math.min(0.9, (t1 - t0) * 0.1), y = top + h * 0.22; sbQ(F, m - w - 0.1, m + w + 0.1, 0.014, y - 0.1, y + 1, trim); sbQ(F, m - w, m + w, 0.028, y, y + 0.9, shade(c, 0.45)); for (let i = 1; i < 4; i++) sbQ(F, m - w, m + w, 0.042, y + i * 0.22, y + i * 0.22 + 0.08, trim); });
    if (mon) { const w = (t1 - t0) * 0.16, y = top + h * (1 - 0.32) + 0.1, Q: SbRect = { a0: R.a0 + m - w, a1: R.a0 + m + w, n0: R.n0 + 1.2, n1: R.n1 - 1.2 }; sbBody(b, s, Q, y, y + mon, shade(c, 0.6), []); const G = sbFace(b, s, Q, 0); G.high = 1; oacPlate(G, [[-0.3, y + mon], [w, y + mon + w * 0.45], [2 * w + 0.3, y + mon]], Q.n0 - Q.n1 - 0.3, 0.3, 0.14, roof, trim, shade(trim, 0.8)); oacUnder(G, [[0, y + mon], [w, y + mon + w * 0.45], [2 * w, y + mon]], y + mon - 0.01, 0.01, c); const e = Q.n0 - Q.n1 - 0.01; oasFine(G, () => sbTri(G, [0, e, y + mon], [2 * w, e, y + mon], [w, e, y + mon + w * 0.45], [0, -1, 0], shade(c, 0.9))); }
  };
  const a = 0.004, z = L - 0.004, n = sbRound(L / 7.5, 1, 4);
  if (k === 0) gable(a, z, Math.min(3, L * 0.17), "gable", 0.8);
  else if (k === 1) oasRoof(K, { kind: "saw", y: top, rise: 1.7, over: 0.25, n: Math.max(2, sbRound(L / 5.5, 2, 5)), flip, base: top, fill: c, th: 0.14, c: roof, edge: trim });
  else if (k === 2) gable(a, z, Math.min(3, L * 0.16), "arc");
  else if (k === 3) { const m = many ? n : 2; for (let i = 0; i < m; i++) gable(a + (z - a) * i / m, a + (z - a) * (i + 1) / m, Math.min(2.4, L / m * 0.24), "gable"); }
  else if (k === 4) {   // plaster piers and a stepped head: the ice plant
    oasHead(F, [[a, top + 0.5], [L * 0.25, top + 0.5], [L * 0.25, top + 1.2], [L * 0.75, top + 1.2], [L * 0.75, top + 0.5], [z, top + 0.5]], top, c, trim); for (const G of oasFaces(K)) for (let i = 0, m = sbRound(G.L / 3.6, 2, 6); i <= m; i++) { const t = Math.max(0.27, Math.min(G.L - 0.27, G.L * i / m)); oasBar(G, t - 0.25, t + 0.25, y1 + 0.14, top + 0.3, 0.16, trim); } const Q: SbRect = { a0: R.a0 + L * 0.35, a1: R.a0 + L * 0.62, n0: R.n0 + d * 0.4, n1: R.n0 + d * 0.75 }; sbBody(b, s, Q, top, top + 3, shade(c, 0.93), []); sbHip(b, s, Q, top + 3, 1, roof);
  } else if (k === 5) {   // a shed roof with a row of lights under it
    oasRoof(K, { kind: "tilt", y: top + 0.1, rise: Math.min(2.6, L * 0.15), over: 0.7, flip, base: top, fill: c, th: 0.18, c: roof, edge: trim }); const w = L * 0.36; oasFine(F, () => oasGlass(F, flip ? 0.6 : L - 0.6 - w, flip ? 0.6 + w : L - 0.6, top + 0.15, top + 1.05, 0.0, K.cell, 1.3));
  } else { const w = L * 0.55, p = flip ? z - w : a; gable(p, p + w, Math.min(2.8, w * 0.3), "gable", 0.6); const [q, r] = flip ? [a, p - 0.02] : [p + w + 0.02, z]; oasHead(F, [[q, top + 0.35], [r, top + 0.35]], top, c, trim); sbFlat(F, q, r, -d, -0.32, top + 0.04, roof); }
  if (!K.D && M(6) < 0.75) { const w = Math.max(3.2, L * 0.6), p = flip ? 0 : L - w; oasBar(F, p, p + w, SB_LOW + 0.02, SB_LOW + 0.2, 1.5, roof === b.wall ? wood : roof); oasFine(F, () => { const o = oasOut(F, SB_LOW + 0.02, 1.5) - 0.1; for (const t of [p + 0.4, p + w - 0.4]) sbSlope(F, [t - 0.05, 0.02, SB_LOW + 1.1], [t + 0.05, 0.02, SB_LOW + 1.1], [t + 0.05, o, SB_LOW + 0.2], [t - 0.05, o, SB_LOW + 0.2], [0, 1, 1], wood); }); }
  if (b.done.includes("solar") && k === 4) oasTop(K, top); oasYard(K, null, 2);
};

// ---- ordinary shops ------------------------------------------------------------------------------------------
// The shops of the boom years: glass under a canopy, a pier, a panel over it for the name, and a roof line.
const oasCanopyshops: SbDraw = (b, _g, s, rnd) => {
  const K = oasStart(b, s, rnd), { M, Mi, F, L, hi, stone } = K, k = Mi(1, 12), up = b.floors - 1, fh = 3.1, c = b.wall, flip = M(2) < 0.5, yc = SB_LOW + 0.03, out = Math.min(b.n0 + 0.84, 1.3 + M(3) * 1.2);
  const own = k === 2 || k === 4 || k === 6 || k === 7 || k === 10, y1 = own && !up ? SB_G + 3.72 : SB_G + 4.0, u1 = y1 + up * fh, top = own ? u1 : u1 + 1.0 + M(4) * 0.6, pc = M(5) < 0.4 ? hi : c, n = (e: number, lo = 2) => sbRound(L / e, lo, 8);
  const at = k === 0 ? oasPylonAt(K, 1.6 + M(10) * 1.6) : k === 4 ? oasPylonAt(K, 1.4 + M(10)) : k === 7 ? oasPylonAt(K, 1.2 + M(10) * 1.4, true) : k === 10 ? oasPylonAt(K, 1.5) : null, pier = K.D ? null : at;
  oasGround(K, top, { y1, head: 3.2, pitch: 3 + M(6) * 0.9, pier: M(7) < 0.6 ? 0.16 : 0.45, rec: 0.32, c: pc, pc: M(8) < 0.5 ? hi : pc, fill: "shop", near: !own && k !== 5 && k !== 9 && k !== 3 }, {}, pier);
  const panel: OasPanel = (["boards", "bare", "bare", "mosaic", "bare", "pierced", "bare", "bare", "bare", "stripes", "boards", "stone"] as const)[k], pcol = panel === "boards" ? lerpColor(K.wood, c, 0.25) : panel === "pierced" ? hi : c;
  for (const G of oasFaces(K)) {
    if (up) oasUpper(K, G, y1, fh, up, (["ribbon", "squares", "screen"] as const)[Mi(9, 3)], c, at);
    if (!own) oasPanel(K, G, 0, G.L, u1, top, panel, pcol);
    if (!own && k !== 5 && k !== 9 && k !== 3) oasBar(G, 0, G.L, top - 0.12, top + 0.1, 0.12, hi, 0, true, null, false, true);
    if (k === 0 || k === 5 || k === 8 || k === 11 || (G.which && !own) || (up && own)) oasCanopy(K, G, yc, G.which ? 0.8 : out, k === 8 ? lerpColor(b.accent, hi, 0.2) : hi, 0.2, own ? null : K.line, G.which ? oasOut(F, yc, out) : 0.8);
  }
  let off: [number, number] | null = null;
  if (k === 0) off = oasPylon(K, 1.6 + M(10) * 1.6, top + 0.9 + M(11), "stone");
  else if (k === 1) oasRoof(K, { kind: "wave", y: yc, rise: 0.55, over: out, n: n(5, 1), back: 0, th: 0.16 });   // a rippling canopy
  else if (k === 2) oasRoof(K, { kind: "folds", y: u1 + 0.05, rise: 1.25 + M(12) * 0.6, over: out, n: n(3.8), base: u1 });
  else if (k === 3) {   // a canopy and a parapet that step up over the door
    const a = Math.max(0.02, K.k0 - 1.2 - M(12)), z = Math.min(L - 0.02, K.k1 + 1.2 + M(13)); for (const [p, q, h] of [[0, a - 0.02, 0], [a, z, 0.42], [z + 0.02, L, 0]]) if (q - p > 0.1) oasBar(F, p, q, yc + h, yc + h + 0.2, h ? out : out * 0.7, h ? b.accent : hi, 0, true, K.line, K.glow);
    oasHead(F, [[0.015, top + 0.02], [a, top + 0.02], [a, top + 0.9], [z, top + 0.9], [z, top + 0.02], [L - 0.015, top + 0.02]], top, c, hi); oasPanel(K, F, a + 0.3, z - 0.3, top - 0.7, top + 0.65, "bare", hi, 0.024);
  } else if (k === 4) { oasRoof(K, { kind: "tilt", y: u1 + 0.1, rise: Math.min(2.4, 0.7 + L * 0.1), over: out, flip: K.right, base: u1, th: 0.24 }); off = oasPylon(K, 1.4 + M(10), u1 + 0.05, "tile", { out: 0.3 }); }
  else if (k === 5) for (const G of oasFaces(K)) { const w = G.which ? 0.4 : 0.5; oasBar(G, 0, G.L, top, top + 0.2, w, hi, -0.3); for (const t of [0.03, G.L - 0.23]) if (!(t < 1 ? G.c0 : G.c1)) oasBar(G, t, t + 0.2, yc + 0.2, top, w, hi); }   // a white frame round pierced blocks
  else if (k === 6) oasRoof(K, { kind: "vaults", y: u1 + 0.05, rise: 1.0 + M(12) * 0.45, over: out, n: n(4.2), base: u1, fill: M(13) < 0.5 ? OAS_PANE : lerpColor(c, hi, 0.4) });
  else if (k === 7) { off = oasPylon(K, 1.2 + M(10) * 1.4, u1 + 0.02, "stone", { by: true, out: 0.25 }); oasRoof(K, { kind: "butterfly", y: u1 + 0.12, rise: Math.min(2.5, 1 + L * 0.09), over: out, flip, at: 0.36, base: u1, th: 0.24 }); }
  else if (k === 8) { const m = n(1.7, 3), h = 0.8 + M(12) * 0.7; for (let i = 0; i <= m; i++) { const t = 0.12 + (L - 0.24) * i / m; oasBlock(F, t - 0.09, t + 0.09, yc + 0.2, top + h * (M(13) < 0.5 ? (i % 2 ? 0.5 : 1) : 1 - 0.75 * (flip ? i : m - i) / m), -0.35, Math.min(0.5, F.high), i % 2 ? hi : lerpColor(b.accent, hi, 0.2)); } }   // fins that rise past the roof
  else if (k === 9) { const h = 1.1 + M(12) * 0.8; oasHead(F, oasShape("swoop", 0.015, L - 0.015, top + 0.2, h, 1, flip), top, c, hi); oasRoof(K, { kind: "tilt", y: yc, rise: 0.55, over: out, flip, back: 0, th: 0.18 }); }
  else if (k === 10) { const h = Math.min(2.1, L * 0.14); oasRoof(K, { kind: "gable", y: u1 + 0.05, rise: h, over: out, base: u1, at: 0.5, th: 0.26, fill: lerpColor(K.wood, c, 0.2), c: b.roof }); off = oasPylon(K, 1.5, u1 + 0.02, "stone", { out: 0.25 }); }
  else { const w = Math.min(L * 0.3, 3.2); oasHead(F, K.right ? [[L - w, top + 0.02], [L - w, top + 1.3], [L - 0.015, top + 1.3]] : [[0.015, top + 1.3], [w, top + 1.3], [w, top + 0.02]], top, stone, hi); }
  if (!own && k !== 3 && k !== 9 && L > 15) {   // a long front has a taller part, for its largest shop
    const w = L * (0.3 + M(14) * 0.12), a = K.right ? 0.05 : L - w, z = K.right ? w : L - 0.05, h = 0.8 + M(15) * 0.6; oasHead(F, [[a, top + 0.1 + h], [z, top + 0.1 + h]], top + 0.1, c, hi);
    oasPanel(K, F, a + 0.02, z - 0.02, u1 + 0.35, top + h - 0.15, (["stone", "mosaic", "fins", "boards"] as const)[Mi(16, 4)], lerpColor(b.accent, hi, 0.35), 0.13);
  }
  if (!own) oasTop(K, top); oasYard(K, off);
};

// ---- the roadside ------------------------------------------------------------------------------------------------
// Coffee shops: a glass room under one very large roof. The room stands in from the side of a wide lot, and the roof does not.
const oasStarcafe: SbDraw = (b, _g, s, rnd) => {
  const K = oasStart(b, s, rnd), { M, Mi, F, L, R, d, hi, stone, right } = K, k = Mi(1, 9), flip = M(2) < 0.5, wall = SB_G + 3.65, out = Math.min(b.n0 + 0.84, 2.2 + M(3) * 0.8), pop = lerpColor(b.accent, hi, 0.15), a = 0.004, z = L - 0.004, m = L / 2;
  const inset = L > 13 && !K.fr.slice(1).length ? Math.min(3.4, L * 0.17) : 0, I: SbRect = right ? { ...R, a1: R.a1 - inset } : { ...R, a0: R.a0 + inset }, sk = inset ? [0, right ? 2 : 1] : K.fr, off = inset && !right ? inset : 0;
  // (The room: a low stone or tiled wall under glass, on every side that is seen.)
  oasShell(K, I, wall, hi, 0.1, { skins: sk, lid: false });
  for (const q of sk) {
    const G = sbFace(b, s, I, q), low = 0.55; if (q === 0) { const door: [number, number] = [Math.max(0, K.k0 - off - 0.1), Math.min(G.L, K.k1 - off + 0.1)]; oasDoor({ ...K, t: K.t - off }, G, door[0], door[1], wall, hi);
      for (const [t0, t1] of [[0, door[0]], [door[1], G.L]]) if (t1 - t0 > 0.1) { oasGlass(G, t0, t1, SB_G + low, wall - 0.25, -0.1, K.cell + t0); sbQ(G, t0, t1, 0, SB_G, SB_G + low, M(4) < 0.5 ? stone : pop); sbQ(G, t0, t1, 0.015, wall - 0.25, wall, hi); oasFine(G, () => { sbFlat(G, t0, t1, -0.1, 0, SB_G + low, shade(hi, 0.9)); const n = sbRound((t1 - t0) / 2.4, 1, 5); for (let i = 0; i <= n; i++) { const t = Math.max(t0 + 0.05, Math.min(t1 - 0.05, t0 + (t1 - t0) * i / n)); sbQ(G, t - 0.05, t + 0.05, 0, SB_G + low, wall - 0.25, hi); } }); }
    } else { const e = inset ? d * 0.6 : G.L; oasGlass(G, 0, e, SB_G + low, wall - 0.25, -0.1, K.cell + 5); sbQ(G, 0, e, 0, SB_G, SB_G + low, M(4) < 0.5 ? stone : pop); sbQ(G, 0, e, 0, wall - 0.25, wall, hi); if (e < G.L) sbQ(G, e, G.L, 0, SB_G, wall, pop); }
  }
  if (inset) {   // the side court, whose far wall carries the roof
    const w = right ? L - 0.3 : 0.02; oacStone(F, w, w + 0.28, SB_G, wall, -1.2, -d + 0.1, stone); const g = right ? L - inset * 0.5 : inset * 0.5; oasFine(F, () => { oacPlant(b, s, b.a0 + g, b.n0 + 2, SB_G, 2.6, 2, b.model); oacPlant(b, s, b.a0 + g, b.n0 + 4.5, SB_G, 0.9, 0, b.model + 3); });
  }
  const c0 = pop, roof: Partial<OasRoof> & { y: number; over: number; base: number } = { y: wall + 0.12, over: out, base: wall, th: 0.26 }; let pyl: [number, number] | null = null;
  const inn = (t: number) => Math.max(0.03, Math.min(L - 0.03, t));
  if (k === 0) { oasRoof(K, { ...roof, kind: "wings", rise: Math.min(3.4, L * 0.2), flip, at: 0.33 }); pyl = oasPylon(K, 1.5 + M(5), wall + 0.1, "stone", { by: true, out: 0.2 }); }   // a boomerang
  else if (k === 1) {   // a folded star
    const rx = m - 0.03, ro = Math.min(d * 0.52, m * 1.05); oasBand(K, wall, 0.3, pop); oasDisc(F, m, Math.min(out, F.high - 0.02) - ro, rx, ro, wall + 0.55, 1.9 + M(5) * 0.7, 0.24, shade(hi, 0.97), pop, 16, 0.85, K.line, K.glow);
  } else if (k === 2) {   // a saucer on a drum of glass, with a mast
    const ro = Math.min(d * 0.52, m - 0.03), o = Math.min(out, F.high - 0.02) - ro, rx = m - 0.03; oasBand(K, wall, 0.3, hi); oasDisc(F, m, o, rx * 0.5, ro * 0.5, wall + 0.3, 0.2, 0.75, OAS_PANE, OAS_PANE, 10); oasDisc(F, m, o, rx, ro, wall + 1.05, 0.95, 0.3, shade(hi, 0.97), c0, 18, 0, K.line, K.glow);
    oasFine(F, () => { sbSlope(F, [m - 0.12, o, wall + 2], [m + 0.12, o, wall + 2], [m + 0.03, o, wall + 5], [m - 0.03, o, wall + 5], [0, 1, 0], c0); });
  } else if (k === 3) { const h = Math.min(3, 1.2 + L * 0.09); oasRoof(K, { ...roof, kind: "tilt", rise: h, flip: right, th: 0.34, edge: hi }); pyl = oasPylon(K, 1.8 + M(5) * 0.8, wall + h + 1.6 + M(6), "stone", { by: true, out: 0.4 }); }   // a tilted plate through a stone pier
  else if (k === 4) oasRoof(K, { ...roof, kind: "folds", rise: 1.9 + M(5) * 0.6, n: sbRound(L / 5.4, 2, 5), th: 0.34, edge: c0 });   // a great zigzag
  else if (k === 5) { oasRoof(K, { ...roof, kind: "tent", rise: Math.min(4, 1.6 + L * 0.13), th: 0.3 }); }   // a tent whose sides sweep down to the ends
  else if (k === 6) { oasRoof(K, { ...roof, kind: "butterfly", rise: Math.min(3.2, 1.1 + L * 0.11), flip, at: 0.4 + M(5) * 0.2, th: 0.3 }); pyl = oasPylon(K, 1.2, wall + 0.1, "tile", { out: 0.2 }); }
  else if (k === 7) {   // two plates that slide past each other
    const p = L * (flip ? 0.42 : 0.58), h = 1.5 + M(5) * 0.6; oasRoof(K, { ...roof, kind: "tilt", rise: h, flip: false, t0: F.c0 ? undefined : a, t1: p }); oasRoof(K, { ...roof, kind: "tilt", rise: h * 0.9, flip: true, t0: p + 0.03, t1: F.c1 ? undefined : z, over: out * 0.7, edge: c0 });
  } else {   // a deep brow that rises to the street
    const h = 1.0 + M(5) * 0.5, w = F.c0 ? -0.7 : a, v = F.c1 ? L + 0.7 : z, o = Math.min(out, F.high - 0.02); oasVisor(F, w, v, wall + 0.05, wall + h, -d * 0.7, o, 0.75, shade(hi, 0.96), hi, K.glow);
    const yg = wall + 0.05 + (h - 0.05) * (d * 0.7 - 0.6) / (o + d * 0.7); oasLit(s, K.line === null ? null : OAS_SHINE, () => sbQ(F, 0.65, L - 0.65, -0.6, wall - 0.04, yg, OAS_PANE)); for (const [t, e] of [[0.65, -1], [L - 0.65, 1]]) sbTri(F, [t, -d * 0.7, wall - 0.04], [t, -0.6, wall - 0.04], [t, -0.6, yg], [e, 0, 0], OAS_PANE);   // (The glass under it.)
    sbQ(F, w + 0.1, v - 0.1, o + 0.012, wall + h + 0.12, wall + h + 0.4, K.line ?? c0, OAS_SHINE); for (const t of [inn(0.6), inn(L - 0.6)]) if (b.n0 > 1 && (t < K.k0 - 0.3 || t > K.k1 + 0.3)) oasPost(F, t, 0.18, SB_G, wall + h * 0.8, "slim", hi, Math.min(b.n0 - 0.2, o - 0.4));
  }
  oasYard(K, pyl);
};
// A band round the top of a room, from y up by h, `set` back from the front.
function oasBand(K: OasKit, y: number, h: number, c: number, set = 0.3) { const { L, d } = K, G = K.F; oasBlock(G, 0.05 + set, L - 0.05 - set, y, y + h, -d + 0.3, -set, c); }

// Motels: an office under a roof made to be seen from the road, and rooms with coloured doors behind a gallery or round a court.
const oasMotorcourt: SbDraw = (b, _g, s, rnd) => {
  const K = oasStart(b, s, rnd), { M, Mi, F, L, R, d, hi, tile, wood } = K, old = b.year < 1947, k = Mi(1, 7), up = b.floors - 1, c = b.wall, fh = 3, wall = SB_G + 3.7, flip = M(2) < 0.5, out = Math.min(b.n0 + 0.84, 1.9);
  let ow = Math.max(6, Math.min(9.5, L * 0.3)), o0 = K.t < ow - 1.2 ? 0 : K.t > L - ow + 1.2 ? L - ow : K.t - ow / 2, o1 = o0 + ow; if (o0 < 4) o0 = 0; if (L - o1 < 4) o1 = L; ow = o1 - o0;
  const O: SbRect = { ...R, a0: R.a0 + o0, a1: R.a0 + o1 }, G = sbFace(b, s, O, 0), skO = K.fr.filter((q) => !q || (q === 1 ? !o0 : o1 === L)), KO: OasKit = { ...K, R: O, F: G, L: ow, fr: skO, t: K.t - o0, k0: K.k0 - o0, k1: K.k1 - o0 }; G.c0 = F.c0 && !o0; G.c1 = F.c1 && o1 === L;
  const oh = wall + (up && k % 2 ? fh * 0.6 : 0); oasShell(KO, O, oh, old ? c : hi, 0.3, { skins: skO, lid: false });
  for (const q of skO) { const H = sbFace(b, s, O, q); if (!q) { H.c0 = G.c0; H.c1 = G.c1; } oasBase(q ? K : KO, H, { y1: SB_G + 3.7, head: 3.05, pitch: 2.8, pier: old ? 0.7 : 0.16, rec: 0.3, c: old ? c : hi, fill: "glass", arch: old && M(3) < 0.6 }); if (oh > wall) oasPanel(K, H, 0, H.L, wall, oh, (["pierced", "mosaic", "stone"] as const)[Mi(4, 3)], hi); }
  // (The rooms on either side of the office.)
  const cols = [b.accent, lerpColor(b.accent, OAS_GOLD, 0.7), lerpColor(b.accent, 0x2f9aa0, 0.65)], rt = SB_G + 3.2 + up * fh;
  for (const [r0, r1] of [[0, o0], [o1, L]]) {
    const len = r1 - r0; if (len < 2) continue;
    const far = r0 === 0, court = len > 13 && M(5) < 0.75, ws = court ? 5.2 : 0, back = court ? Math.min(d - 6, 3.4 + b.n0 * 0.2) : 1.7, q0 = far ? r0 + ws : r0, q1 = far ? r1 : r1 - ws, side = far ? 1 : 2, street = K.fr.includes(side), A: SbRect = { ...R, a0: R.a0 + q0, a1: R.a0 + q1, n0: R.n0 + back };
    oasShell(K, A, rt + 0.2, c, 0.02, { skins: !court && street ? [0, side] : [0], near: true }); const W = sbFace(b, s, A, 0), n = sbRound(W.L / 3.7, 1, 6), p = W.L / n; W.c0 = far && street && !court; W.c1 = !far && street && !court; sbQ(W, 0, W.L, 0, SB_G, rt + 0.1, c);
    if (!court && street) { const S = sbFace(b, s, A, side); sbQ(S, 0, S.L, 0, SB_G, rt + 0.2, c); for (let i = 0; i < 2; i++) for (let f = 0; f <= up; f++) { const t = S.L * (i + 0.5) / 2; sbPic(S, t - 0.8, t + 0.8, 0.02, SB_G + 1 + f * fh, SB_G + 2.3 + f * fh, SB_TWO, 0xffffff, K.cell + i, f); } }
    for (let f = 0; f <= up; f++) {
      const y = SB_G + f * (f ? fh : 0) + (f ? 0.2 : 0);
      for (let i = 0; i < n; i++) { const t = p * i + (i % 2 ? p - 0.75 : 0.75), v = t + (i % 2 ? -1 : 1) * Math.min(1.75, p - 1.6), h = Math.min(0.75, (p - 1.7) / 2); sbQ(W, t - 0.48, t + 0.48, 0.02, y, y + 2.15, cols[(i + f + b.model) % 3]); sbPic(W, v - h, v + h, 0.02, y + 0.75, y + 2.1, SB_TWO, 0xffffff, K.cell + i, f); }
      const g = court ? 1.6 : 1.7 - 0.05, yt = f < up ? SB_G + fh + f * fh : rt; W.high = 9; oasBlock(W, W.c0 ? -0.5 : 0.015, W.L + (W.c1 ? 0.5 : -0.015), yt, yt + 0.2, f < up ? 0 : -0.03, g + (f < up ? 0 : court ? 0.4 : 0), old && f === up ? shade(tile, 0.95) : hi, false, true); sbQ(W, 0.03, W.L - 0.03, g + 0.012 + (f < up ? 0 : court ? 0.4 : 0), yt + 0.01, yt + 0.19, old && f === up ? tile : hi);
      oasFine(W, () => { for (let i = 0; i <= n; i++) { const e = Math.max(0.12, Math.min(W.L - 0.12, p * i)), slant = M(6) < 0.4 && !old; if (slant) sbSlope(W, [e - 0.06, g - 0.3, y], [e + 0.06, g - 0.3, y], [e + 0.06, g - 0.05, yt], [e - 0.06, g - 0.05, yt], [0, 1, 0], hi); else if (up || n > 4) sbQ(W, e - (old ? 0.1 : 0.05), e + (old ? 0.1 : 0.05), g - 0.08, y, yt, old ? wood : hi); else oasPost(W, e, old ? 0.2 : 0.1, y, yt, "slim", old ? wood : hi, g - 0.08); } if (f) { for (const h of [0.35, 0.9]) sbQ(W, 0.05, W.L - 0.05, g - 0.04, y + h, y + h + 0.1, old ? wood : cols[1]); } });
    }
    if (court) {   // the wing at the court's far end, whose end wall faces the street
      const X: SbRect = { ...R, a0: R.a0 + (far ? r0 : r1 - ws), a1: R.a0 + (far ? r0 + ws : r1) }, sk = [0, ...(street ? [side] : [])], E = sbFace(b, s, X, 0), yt = rt + 0.45; oasShell(K, X, yt, c, 0.02, { skins: sk }); E.c0 = far && street; E.c1 = !far && street;
      for (const q of sk) { const H = q ? sbFace(b, s, X, q) : E; sbQ(H, 0, H.L, 0, SB_G, yt, c); if (q) for (let i = 0; i < 2; i++) for (let f = 0; f <= up; f++) { const t = H.L * (i + 0.5) / 2; sbPic(H, t - 0.8, t + 0.8, 0.02, SB_G + 1 + f * fh, SB_G + 2.3 + f * fh, SB_TWO, 0xffffff, K.cell + i, f); } }
      const H = sbFace(b, s, X, 3 - side); oasFine(H, () => { for (let f = 0; f <= up; f++) { const t = back * 0.5, y = SB_G + f * fh; sbQ(H, t - 0.5, t + 0.5, 0.02, y, y + 2.15, cols[f % 3]); } });
      if (old) oasEave({ ...K, R }, { ...X, n1: X.n0 + Math.min(d, 7) }, yt, 1.1, 0.5); else { oasPanel(K, E, ws * 0.2, ws * 0.8, SB_G + 0.5, yt - 0.5, (["pierced", "mosaic", "stone", "stripes"] as const)[Mi(7, 4)], M(8) < 0.5 ? hi : lerpColor(b.accent, hi, 0.3), 0.02); oasBar(E, 0, ws, yt, yt + 0.22, 0.6, hi, -0.2); }
      oasFine(F, () => { const lo = far ? q0 + 1 : q0 + 1, w = q1 - q0 - 2; for (let i = 0; i < 3; i++) { const t = lo + w * (i + 0.5) / 3; if (t < K.k0 - 0.8 || t > K.k1 + 0.8) oacPlant(b, s, b.a0 + t, b.n0 + 0.7 + (back - 2.6) * M(20 + i), SB_G, [0.8, 2.6, 0.7][i], [0, 2, 4][i], b.model + i); } });
    }
  }
  const e = 0.004, t0 = G.c0 ? undefined : e, t1 = G.c1 ? undefined : ow - e, KR: OasKit = { ...KO }, r = { y: oh + 0.12, over: out, base: oh, th: 0.26, t0, t1 };
  if (old) { if (k % 3 === 0) oasEave(KR, O, oh, 1.6, 0.8); else if (k % 3 === 1) { oasBrow(KR, G, 0, ow, oh - 0.1, 0.8, 0.7, tile, 0.3); oasHead(G, [[e, oh + 0.3], [ow * 0.25, oh + 0.5], [ow * 0.35, oh + 1.5], [ow * 0.65, oh + 1.5], [ow * 0.75, oh + 0.5], [ow - e, oh + 0.3]], oh, c, tile, -0.31); } else { const w = Math.min(3.6, ow * 0.5), T: SbRect = { a0: O.a0 + (o0 ? ow - w : 0), a1: O.a0 + (o0 ? ow : w), n0: O.n0, n1: O.n0 + w }, Q = sbFace(b, s, T, 0); sbBody(b, s, T, oh, oh + 2.6, c, [0]); sbQ(Q, 0, w, 0, oh, oh + 2.6, c); sbQ(Q, w * 0.32, w * 0.68, 0.012, oh + 0.8, oh + 2, 0x4a4038); oasFine(Q, () => sbArch(Q, w * 0.32, w * 0.68, oh + 1.5, 0.5, oh + 2, 0.024, c, 4)); sbHip(b, s, { ...T, a0: T.a0 + 0.01, a1: T.a1 - 0.01, n0: T.n0 - Math.min(0.4, F.high) }, oh + 2.6, 1.3, tile); const V = sbFace(b, s, O, 0); V.c0 = G.c0; V.c1 = G.c1; oasBrow(KR, V, o0 ? 0 : w, o0 ? ow - w : ow, oh - 0.1, 0.7, 0.6, tile, 0.3); } }
  else if (k === 0) oasRoof(KR, { ...r, kind: "butterfly", rise: 1.9, flip }, G); else if (k === 1) oasRoof(KR, { ...r, kind: "tilt", rise: 2.1, flip }, G); else if (k === 2) oasRoof(KR, { ...r, kind: "folds", rise: 1.7, n: 2 + Mi(9, 2), edge: lerpColor(b.accent, hi, 0.2) }, G);
  else if (k === 3) oasRoof(KR, { ...r, kind: "gable", rise: 3.2 + M(9), th: 0.34, c: b.roof }, G); else if (k === 4) oasRoof(KR, { ...r, kind: "wings", rise: 2.3, flip, at: 0.3 }, G); else if (k === 5) oasRoof(KR, { ...r, kind: "vaults", rise: 1.1, n: 2 }, G);
  else { oasBlock(G, 0.05, ow - 0.05, oh, oh + 0.6, -d + 0.3, -0.5, OAS_PANE); oasBar(G, 0, ow, oh + 0.6, oh + 0.95, out, hi, -d + 0.2, true, K.line); }
  if (!old && ow > 6.5 && k !== 5 && !K.D) { oasPylon({ ...KO, L: ow }, 1 + M(10) * 0.6, k === 6 ? oh + 2.6 : oh + 0.1, M(11) < 0.6 ? "stone" : "tile", { out: 0.2 }); }
  oasYard(K);
};
// Garages and showrooms: a wing of a roof on tapered posts over the forecourt, and glass or roller doors behind it.
const oasWingservice: SbDraw = (b, _g, s, rnd) => {
  const K = oasStart(b, s, rnd), { M, Mi, F, L, d, hi } = K, k = Mi(1, 8), up = b.floors - 1, c = b.mat === "tile" ? lerpColor(b.wall, hi, 0.3) : b.wall, y1 = SB_G + 4.3, top = y1 + up * 3.1 + 0.25, pop = lerpColor(b.accent, hi, 0.12), flip = K.right, out = Math.min(b.n0 + 0.84, 5), wide = b.n0 > 2, glass = M(2) < 0.55;
  oasGround(K, top, { y1: SB_G + 4, head: 3.4, pitch: 3.8 + M(3), pier: 0.35, rec: 0.25, c: k === 6 ? hi : c, fill: (i, n, g) => (g === (flip ? 0 : 1) || (n > 2 && i === 0) || glass && i % 2 === 0 ? "glass" : "roll"), most: 4 }, { post: "flare", pw: 0.3, pitch: 5, back: "glass", pc: hi });
  for (const G of oasFaces(K)) { oasPanel(K, G, 0, G.L, SB_G + 4, top, up ? "bare" : M(4) < 0.4 ? "stripes" : "bare", c); if (up) oasUpper(K, G, y1, 3.1, up, "ribbon", c, k === 6 ? (flip ? [L - Math.min(2.2, L * 0.18), L] : [0, Math.min(2.2, L * 0.18)]) : null); for (const h of [0.08, 0.3]) oasFine(G, () => sbQ(G, 0.02, G.L - 0.02, 0.026, top - h - 0.12, top - h, pop)); }
  // (Under a storey of rooms the wing stays below their windows.)
  const y = SB_LOW + (up ? 0.03 : 0.6), wing = up ? 0.55 : 2, thick = up ? 0.28 : 0.42, a = F.c0 ? -0.7 : 0.015, z = F.c1 ? L + 0.7 : L - 0.015, o = Math.min(out, F.high - 0.02), W = L > 18 ? L * 0.62 : L, w0 = flip ? 0.015 : L - W + 0.015, w1 = flip ? W - 0.015 : L - 0.015, legs = (ts: number[], at: (t: number) => number) => { if (b.n0 < 1) return; for (const t of ts) if (t < K.k0 - 0.35 || t > K.k1 + 0.35) { const n = Math.min(b.n0 - 0.15, o - 0.5), h = at(t); sbSlope(F, [t - 0.08, n, SB_G], [t + 0.08, n, SB_G], [t + 0.24, n, h], [t - 0.24, n, h], [0, 1, 0], hi); oasFine(F, () => { for (const e of [-1, 1]) sbSlope(F, [t + e * 0.08, n, SB_G], [t + e * 0.24, n, h], [t + e * 0.24, n - 0.22, h], [t + e * 0.08, n - 0.22, SB_G], [e, 0, -0.2], shade(hi, 0.85)); sbSlope(F, [t - 0.08, n - 0.22, SB_G], [t + 0.08, n - 0.22, SB_G], [t + 0.24, n - 0.22, h], [t - 0.24, n - 0.22, h], [0, -1, 0], shade(hi, 0.8)); }); } }, two = [w0 + (w1 - w0) * 0.16, w0 + (w1 - w0) * 0.84];
  if (k === 0) { oasRoof(K, { kind: "tilt", y, rise: wing, over: out, flip, back: up ? 0 : -1.6, t0: w0, t1: w1, th: thick, edge: pop }); legs(two, (t) => y + wing * (flip ? 1 - (t - w0) / (w1 - w0) : (t - w0) / (w1 - w0))); }
  else if (k === 1) { oasRoof(K, { kind: "butterfly", y, rise: up ? wing : 2.4, over: out, flip, back: up ? 0 : -1.6, t0: w0, t1: w1, th: thick, at: 0.5 }); legs([(w0 + w1) / 2 - 0.9, (w0 + w1) / 2 + 0.9], () => y + 0.25); }
  else if (k === 2) { const n = sbRound((w1 - w0) / 4, 2, 5); oasRoof(K, { kind: "folds", y, rise: up ? wing : 1.35, over: out, n, back: up ? 0 : -1.6, t0: w0, t1: w1, th: up ? 0.28 : 0.36, edge: pop }); legs(two.map((t) => w0 + Math.round((t - w0) / (w1 - w0) * n) * (w1 - w0) / n).map((t) => Math.max(w0 + 0.3, Math.min(w1 - 0.3, t))), () => y + 0.05); }
  else if (k === 3) { const h = 1.2 + M(5) * 0.5; oasVisor(F, a, z, top + 0.02, top + h, -d * 0.6, o, 0.6, shade(hi, 0.97), hi); sbQ(F, a + 0.05, z - 0.05, o + 0.012, top + h + 0.2, top + h + 0.4, K.line ?? pop, K.line === null ? -1 : OAS_SHINE); sbQ(F, 0.3, L - 0.3, -0.7, top, top + h * 0.7, OAS_PANE); legs([L * 0.12, L * 0.88], () => top + h * 0.85); }
  else if (k === 4) { oasRoof(K, { kind: "swoop", y: top + 0.1, rise: Math.min(3, 1 + L * 0.1), over: Math.min(out, 2.2), flip, base: top, th: 0.3, edge: hi }); oasCanopy(K, F, SB_LOW + 0.05, Math.min(out, 1.2), pop, 0.2, null); }
  else if (k === 5) { const n = sbRound(L / 7, 1, 4); oasRoof(K, { kind: n > 1 ? "vaults" : "arc", y: top + 0.05, rise: n > 1 ? 1.3 : Math.min(2.6, L * 0.17), n, over: Math.min(out, 2.4), base: top, th: 0.24, fill: OAS_PANE }); }
  else if (k === 6) { for (const [i, h] of up ? [[0, -0.15], [1, 0.17], [2, 0.49]] : [[0, 0], [1, 0.55], [2, 1.1]]) oasBar(F, L * 0.06 * i * (flip ? 1 : 0), L - L * 0.06 * i * (flip ? 0 : 1), SB_LOW + 0.2 + h, SB_LOW + (up ? 0.36 : 0.42) + h, out * (1 - i * 0.22), i === 1 ? pop : hi, 0, true, i === 1 ? K.line : null); const w = Math.min(2.2, L * 0.18); oasBlock(F, flip ? L - w : 0.02, flip ? L - 0.02 : w, y1, top + 2.6, -1, 0.05, pop); }   // three plates on a tower
  else { const m = (w0 + w1) / 2, rx = (w1 - w0) / 2, ro = Math.min(o, Math.max(1.2, Math.min(3, o + 0.6))); oasDisc(F, m, o - ro, rx, ro, y + (up ? 0 : 0.1), up ? 0.3 : 0.7, up ? 0.3 : 0.45, shade(hi, 0.97), pop, 16, 0, K.line); legs(rx > 5 ? [m - rx * 0.45, m + rx * 0.45] : [m], () => y + (up ? 0 : 0.1)); }
  if ((k === 0 || k === 1 || k === 2 || k === 6 || k === 7) && !up) sbRoofTop(b, s, { ...K.R, n0: K.R.n0 + (k < 3 ? 2.2 : k === 7 ? Math.max(0, 2 * Math.min(o, Math.max(1.2, Math.min(3, o + 0.6))) - o + 0.4) : 1.4) }, top, rnd, { units: 1 }); if (!wide) oasYard(K);   // (What stands on the roof is behind the wing.)
};
// Small workshops: concrete frames, coloured roller doors, pierced vents, and a saw-toothed, vaulted or tilted roof.
const oasCabanaworks: SbDraw = (b, _g, s, rnd) => {
  const K = oasStart(b, s, rnd), { M, Mi, F, L, hi } = K, k = Mi(1, 8), up = b.floors - 1, c = b.wall, y1 = SB_G + 4.1, wall = y1 + up * 3, flip = M(2) < 0.5, frame = b.mat === "metal" ? lerpColor(b.accent, c, 0.5) : hi, n = sbRound(L / (4.6 + M(3)), 1, 5), band = k === 4 || k === 7 ? 1.2 : 0.1, top = wall + band;
  oasPierLamps(K, oasGround(K, top, { y1, head: 3.3, pitch: 4 + M(3), pier: 0.4, rec: 0.3, c, pc: frame, fill: (i, m, g) => ((i + g + b.model) % 3 || m === 1 ? "roll" : b.shop ? "shop" : "window"), most: 5 }, { post: "pier", pw: 0.36, back: "roll" }), SB_G + 3.05);
  for (const G of oasFaces(K)) {
    if (up) oasUpper(K, G, y1, 3, up, M(4) < 0.5 ? "ribbon" : "squares", c); if (band > 1) oasPanel(K, G, 0, G.L, wall, top, k === 4 ? "pierced" : "boards", k === 4 ? lerpColor(c, hi, 0.6) : lerpColor(b.accent, c, 0.55)); else sbQ(G, 0, G.L, 0, wall, top, c);
    if (!G.which || k === 4) oasBar(G, 0, G.L, y1 - 0.18, y1 + 0.04, 0.14, frame, 0, false); if (band > 1) oasBar(G, 0, G.L, top - 0.02, top + 0.2, 0.3, hi, -0.2);
  }
  const over = Math.min(b.n0 + 0.6, 0.9 + M(5) * 0.7), r = { y: top + 0.06, over, base: top, th: 0.2 };
  if (k === 0) oasRoof(K, { ...r, kind: "saw", rise: 1.6, n: Math.max(2, n), flip, fill: OAS_PANE, over: 0.3, edge: frame }); else if (k === 1) oasRoof(K, { ...r, kind: "vaults", rise: Math.min(1.5, L / n * 0.28), n, fill: lerpColor(c, hi, 0.3) }); else if (k === 2) oasRoof(K, { ...r, kind: "tilt", rise: Math.min(2.2, 0.8 + L * 0.08), flip });
  else if (k === 3) oasRoof(K, { ...r, kind: "butterfly", rise: Math.min(2, 0.9 + L * 0.06), flip, fill: c }); else if (k === 5) oasRoof(K, { ...r, kind: "folds", rise: 1.1, n: n + 1, fill: lerpColor(b.accent, c, 0.6) }); else if (k === 6) oasRoof(K, { ...r, kind: "gable", rise: Math.min(2.2, L * 0.14), fill: c, c: b.roof, at: flip ? 0.35 : 0.65 });
  else if (k === 7) { const w = Math.min(3, L * 0.34), a = flip ? 0.02 : L - w; oasBlock(F, a, a + w - 0.02, top, top + 1.5, -4, 0.02, lerpColor(b.accent, hi, 0.1)); }
  if ((k === 0 || k === 2 || k === 3) && L > 7) { const w = Math.min(2.4, L * 0.22), t = flip ? L * 0.25 : L * 0.75; oasFine(F, () => oacBreeze(F, t - w / 2, t + w / 2, y1 - 0.62, y1 - 0.2, 0.012, c, shade(c, 0.5), Mi(6, 3), 0.42)); }
  if (k === 4 || k === 7) oasTop(K, top); oasYard(K, null, 2);
};

// ---- halls -----------------------------------------------------------------------------------------------------------
// Banks and showrooms that stand like pavilions: arches or flared columns before glass, a dome, a gilt screen.
const oasGoldbank: SbDraw = (b, _g, s, rnd) => {
  const K = oasStart(b, s, rnd), { M, Mi, F, L, R, d, hi, stone } = K, k = Mi(1, 8), n = b.floors, h = [5, 6.6, 8.6][n - 1] + M(2) * 0.4, top = SB_G + h, gold = lerpColor(b.accent, OAS_GOLD, 0.8), c = b.wall, D = K.D, bays = Math.max(3, sbRound(L / (2.6 + M(3)), 3, 8)) | 1, p = L / bays, o = Math.max(0.05, Math.min(D ? 0 : b.n0 - 0.15, 1.6));
  // (The hall behind: glass from floor to roof between piers of stone.)
  const I: SbRect = { ...R, n0: R.n0 + D, a0: R.a0 + (F.c0 ? D : 0), a1: R.a1 - (F.c1 ? D : 0) }, x = I.a0 - R.a0, screen = k === 2 || k === 7;
  oasShell(K, I, top, c, 0.02, { skins: K.fr });
  for (const q of K.fr) {
    const G = sbFace(b, s, I, q); if (q) { const w = G.L, e = 0.9; for (const [t0, t1] of [[0, e], [w - e, w]]) sbQ(G, t0, t1, 0, SB_G, top, c); oasGlass(G, e, w - e, SB_G, top - 0.5, 0, K.cell, 3); sbQ(G, e, w - e, 0, top - 0.5, top, c); continue; }
    const d0 = Math.max(0.02, K.k0 - x - 0.1), d1 = Math.min(G.L - 0.02, K.k1 - x + 0.1), yd = SB_G + 3.4, e = Math.min(1.1, L * 0.08);
    if (D || !K.E || K.E.kind !== ENTRY.recess) sbQ(G, d0, d1, 0, SB_G, yd, hi); else sbCutWall(b, G, d0, d1, SB_G, yd, hi); oasFine(G, () => { if (D && K.E) lookDoor(s, { side: b.side, a: b.door, n: K.E.n, half: K.E.half, h: K.E.h, look: K.E.look, frame: gold, panel: b.accent } as KerbDoor, K.E.sill, DOOR_BACK); else if (K.E) drawEntry(s, b, { wood: gold, wall: shade(hi, 0.8) }); else sbEntry(b, G, K.t - x, "plain", yd); });
    for (const [t0, t1] of [[0, Math.min(e, d0)], [Math.max(G.L - e, d1), G.L]]) if (t1 - t0 > 0.05) sbQ(G, t0, t1, 0, SB_G, top, M(4) < 0.5 ? stone : c); for (const [t0, t1] of [[e, d0], [d1, G.L - e]]) if (t1 - t0 > 0.05) oasGlass(G, t0, t1, SB_G, yd, 0, K.cell + t0, 2); if (G.L - 2 * e > 1) oasGlass(G, e, G.L - e, yd, top, 0, K.cell + 7, 2);
  }
  const lane = (t: number, w: number) => t + w < K.k0 - 0.02 || t - w > K.k1 + 0.02, front = (f: (i: number, t: number) => void) => { for (let i = 0; i <= bays; i++) f(i, Math.max(0.2, Math.min(L - 0.2, p * i))); }, slab = (y: number, th: number, over: number, col: number) => oasBar(F, 0, L, y, y + th, o + over, col, -d + 0.004, true, k === 4 ? null : K.line);
  const colonnade = (yc: number, rise: number, w: number, col: number) => {   // slim piers that spread into arches, the bay before the door as wide as the way to it needs
    const ts: number[] = []; front((_, t) => { if (lane(t, w + 0.1)) ts.push(t); }); for (const t of [K.k0 - w - 0.14, K.k1 + w + 0.14]) if (t > 0.2 && t < L - 0.2 && !ts.some((v) => Math.abs(v - t) < p * 0.45)) ts.push(t); ts.sort((e, f) => e - f);
    for (const t of ts) oasPost(F, t, w * 2, SB_G, yc, "slim", col, o); for (let i = 1; i < ts.length; i++) oasArched(F, ts[i - 1] + w, ts[i] - w, yc, Math.min(rise, (ts[i] - ts[i - 1]) * 0.75), col, o, 6, 0.3, true);
    for (const [e, f] of [[0.015, ts[0] - w], [ts[ts.length - 1] + w, L - 0.015]]) if (f - e > 0.02) sbQ(F, e, f, o, f - e > 0.4 ? yc - 0.4 : SB_G, yc, col); return ts;
  };
  if (k === 0) { colonnade(top - 0.1, 2, 0.13, hi); slab(top - 0.1, 0.55, 0.35, hi); }
  else if (k === 1) { colonnade(top - 0.45, 1.6, 0.16, hi); slab(top - 0.45, 0.5, 0.25, hi); const r = Math.min(L * 0.3, d * 0.36, 5); oasDome(F, L / 2, -Math.max(r + 0.4, d * 0.4), r, top, r * 0.75, gold, hi); }
  else if (screen) {   // a box of gilt lattice that hangs before the glass
    const y0 = Math.max(SB_LOW + 0.1, SB_G + 3.6), oo = oasOut(F, y0, o + 0.4); oasBlock(F, 0.03, L - 0.03, y0, top + 0.5, -D - 0.4, oo, hi, true, true); const col = k === 2 ? gold : lerpColor(b.accent, hi, 0.2); sbQ(F, 0.2, L - 0.2, oo + 0.012, y0 + 0.2, top + 0.3, col); const g = s.mark(); oacBreeze(F, 0.2, L - 0.2, y0 + 0.2, top + 0.3, oo + 0.012, col, shade(col, 0.55), Mi(5, 3), Math.max(0.9, Math.sqrt((L - 0.4) * (top - y0) / 46))); s.fineFrom(g);
    front((i, t) => { if (i % 2 === 0 && lane(t, 0.2)) oasPost(F, t, 0.22, SB_G, y0, "slim", hi, Math.min(o, oo)); });
  } else if (k === 3 || k === 6) {   // flared columns under a thin slab
    const ts: number[] = []; for (let i = 0, m = sbRound(L / 4.6, 2, 6); i <= m; i++) { const t = L * i / m; ts.push(Math.max(1.05, Math.min(L - 1.05, t))); } const w = Math.min(1.5, L / ts.length * 0.42); for (const t of ts) if (lane(t, 0.45)) oasPost(F, t, Math.min(w, 1.02), SB_G, top - 0.15, "flare", hi, o);
    if (k === 3) slab(top - 0.15, 0.5, 0.4, hi); else oasRoof(K, { kind: "vaults", y: top - 0.1, rise: 1, over: o + 0.5, n: ts.length - 1, base: top - 0.12, fill: gold, set: 0.4, th: 0.24 }), oasFine(F, () => sbFlat(F, 0.03, L - 0.03, 0.07 - d, -0.4, top - 0.12, shade(hi, 0.8), -1));
  } else if (k === 4) { slab(top, 0.7, 0.7, hi); sbQ(F, 0.02, L - 0.02, oasOut(F, top, o + 0.7) + 0.012, top + 0.2, top + 0.5, K.line ?? gold, K.line === null ? -1 : OAS_SHINE); front((i, t) => { if (lane(t, 0.2) && i % 2 === 0) oasPost(F, t, 0.24, SB_G, top, "slim", gold, o); }); oasPylon(K, Math.min(3, L * 0.18), top - 0.02, "stone", { out: 0.12, deep: 0.3 }); }
  else { const m = sbRound(L / 4, 2, 6); oasRoof(K, { kind: "folds", y: top + 0.05, rise: 1.1, n: m, over: o + 0.6, base: top, fill: OAS_PANE, th: 0.28, edge: hi }); for (let i = 0; i <= m; i++) { const t = Math.max(0.25, Math.min(L - 0.25, L * i / m)); if (lane(t, 0.35)) sbSlope(F, [t - 0.1, o, SB_G], [t + 0.1, o, SB_G], [t + 0.24, o, top], [t - 0.24, o, top], [0, 1, 0], hi), oasFine(F, () => sbSlope(F, [t - 0.1, o - 0.02, SB_G], [t + 0.1, o - 0.02, SB_G], [t + 0.24, o - 0.02, top], [t - 0.24, o - 0.02, top], [0, -1, 0], shade(hi, 0.86))); } }
  oasYard(K, null, 3);
};
// A dome about (t, o), `r` across to its edge and h tall, on a low drum.
function oasDome(F: SbFace, t: number, o: number, r: number, y: number, h: number, c: number, edge: number, n = 12) {
  const S = [[1, 0], [1, 0.12], [0.86, 0.5], [0.5, 0.86], [0, 1]] as const, P = (i: number, j: number): SbP3 => { const f = 2 * Math.PI * i / n; return [t + Math.cos(f) * r * S[j][0], o + Math.sin(f) * r * S[j][0], y + h * S[j][1]]; };
  for (let j = 1; j < 5; j++) for (let i = 0; i < n; i++) { const f = 2 * Math.PI * (i + 0.5) / n, H: SbP3 = [Math.cos(f), Math.sin(f), j > 2 ? 1 : 0.3], col = j === 1 ? edge : i % 2 ? c : shade(c, 0.94); if (j < 4) sbSlope(F, P(i, j - 1), P(i + 1, j - 1), P(i + 1, j), P(i, j), H, col); else sbTri(F, P(i, 3), P(i + 1, 3), P(0, 4), H, col); }
}
// Bowling alleys, lounges and theatres: tall blank walls that carry a pattern, a vault or a fin, and a low porch.
const oasStarlounge: SbDraw = (b, _g, s, rnd) => {
  const K = oasStart(b, s, rnd), { M, Mi, F, L, d, hi, stone, right } = K, k = Mi(1, 8), c = b.wall, y1 = SB_G + 4.1, top = SB_G + 6.3 + (b.floors - 1) * 2.2 + M(2) * 0.6, pop = lerpColor(b.accent, hi, 0.12), gold = lerpColor(b.accent, OAS_GOLD, 0.6), out = Math.min(b.n0 + 0.84, 2.6), a = 0.015, z = L - 0.015;
  oasGround(K, top, { y1, head: 3.1, pitch: 3.4, pier: 0.5, rec: 0.3, c: M(3) < 0.5 ? c : lerpColor(c, hi, 0.5), fill: (i, n, g) => (b.shop ? "shop" : g === (right ? 1 : 0) && i === (right ? 0 : n - 1) || M(4) < 0.35 ? "glass" : "wall"), most: 4 }, { post: "flare", pw: 0.3, pitch: 5, back: "glass", pc: hi });
  for (const G of oasFaces(K)) { oasSkin(K, G, 0, G.L, y1, top, c); if (G.which) for (let i = 0; i < 4; i++) sbQ(G, G.L * (i + 0.35) / 4, G.L * (i + 0.65) / 4, 0.013, y1 + 0.6, top - 0.6, i % 2 ? pop : hi); }
  // (The pattern on the wall over the door.)
  const art = (t0: number, t1: number, ya: number, yb: number, kind: number, o = 0.013) => {
    const W = t1 - t0, H = yb - ya, n = sbRound(W / Math.max(1.6, H * 0.8), 2, 7), p = W / n, cs = [pop, hi, gold]; if (H < 0.5 || W < 1) return;
    for (let i = 0; i < n; i++) { const t = t0 + p * (i + 0.5), q = cs[i % 3];
      if (kind === 0) { sbTri(F, [t - p * 0.46, o, ya + H / 2], [t, o, ya], [t + p * 0.46, o, ya + H / 2], [0, 1, 0], q); sbTri(F, [t - p * 0.46, o, ya + H / 2], [t + p * 0.46, o, ya + H / 2], [t, o, yb], [0, 1, 0], q); }   // harlequin diamonds
      else if (kind === 1) sbQ(F, t - p * 0.4, t + p * 0.4, o, ya + H * ((i * 2 + b.model) % 3) * 0.2, ya + H * (((i * 2 + b.model) % 3) * 0.2 + 0.55), q);   // blocks at three heights
      else if (kind === 2) sbSlope(F, [t - p * 0.5, o, ya], [t - p * 0.05, o, ya], [t + p * 0.5, o, yb], [t + p * 0.05, o, yb], [0, 1, 0], q);   // slanting bars
      else sbTri(F, [t - p * 0.45, o, i % 2 ? yb : ya], [t + p * 0.45, o, i % 2 ? yb : ya], [t, o, i % 2 ? ya : yb], [0, 1, 0], q);
    }
  }, kind = Mi(5, 4), rise = Math.min(3.2, L * 0.15);
  if (k === 0) { oasRoof(K, { kind: "arc", y: top, rise, over: Math.min(out, 1.4), base: top, fill: c, th: 0.34 }); art(L * 0.1, L * 0.9, y1 + 0.6, top - 0.1, kind); oasCanopy(K, F, SB_LOW + 0.03, out * 0.8, hi, 0.2, null); }   // one great vault
  else if (k === 1) { const n = sbRound(L / 5, 3, 6); oasRoof(K, { kind: "vaults", y: top, rise: 1.3, n, over: Math.min(out, 1.6), base: top, fill: hi, th: 0.26 }); for (let i = 1; i < n; i++) oasBar(F, L * i / n - 0.12, L * i / n + 0.12, y1 + 0.1, top, 0.2, hi); art(L * 0.06, L * 0.94, y1 + 0.5, top - 0.3, kind); oasCanopy(K, F, SB_LOW + 0.03, out * 0.7, hi, 0.2, null); }
  else if (k === 2) {   // a folded porch before a plain high wall
    oasBar(F, 0, L, top, top + 0.24, 0.3, hi, -0.2); const w = Math.min(L * 0.55, 11), p = Math.max(a, Math.min(z - w, K.t - w / 2)); art(L * 0.05, L * 0.95, y1 + 1.3, top - 0.35, kind); oasRoof(K, { kind: "folds", y: SB_LOW + 0.05, rise: 1, n: 3 + Mi(6, 2), over: out, back: 0, t0: p, t1: p + w, th: 0.24 });
  } else if (k === 3) {   // a tall fin of stone at one end, and a long low brow
    const w = Math.min(3.2, L * 0.16); oacStone(F, right ? L - w : 0.02, right ? L - 0.02 : w, y1, top + 3, oasOut(F, y1, 0.5), -2, stone); oasBar(F, 0, L, top, top + 0.24, 0.3, hi, -0.2); art(right ? L * 0.05 : w + 0.6, right ? L - w - 0.6 : L * 0.95, y1 + 0.7, top - 0.4, kind); oasCanopy(K, F, SB_LOW + 0.03, out, pop, 0.3);
  } else if (k === 4) { const h = Math.min(3, L * 0.16); oasHead(F, oasShape("swoop", a, z, top + 0.2, h, 1, right), top, c, hi); art(L * 0.08, L * 0.92, y1 + 0.6, top - 0.2, kind); oasRoof(K, { kind: "tilt", y: SB_LOW + 0.05, rise: 0.7, flip: right, over: out, back: 0, th: 0.24, edge: pop }); }   // a front that sweeps up to one end
  else if (k === 5) {   // three boxes, each before and over the last
    for (const [i, u0, u1] of [[0, 0, 1], [1, 0.12, 0.7], [2, 0.24, 0.48]]) { const p = right ? 1 - u1 : u0, q = right ? 1 - u0 : u1; if (i) oasBlock(F, L * p + 0.02, L * q - 0.02, y1 + 0.2 * i, top + 0.9 * i, -d * 0.5 + i * 0.4, oasOut(F, y1, 0.25 * i), i === 1 ? hi : pop); } oasBar(F, 0, L, top - 0.02, top + 0.2, 0.12, hi); oasCanopy(K, F, SB_LOW + 0.03, out * 0.8);
  } else if (k === 6) { oasRoof(K, { kind: "tent", y: top - 0.3, rise: Math.min(4, 1.5 + L * 0.1), over: Math.min(out, 1.8), base: top, fill: pop, th: 0.34, back: -d * 0.6 }); art(L * 0.08, L * 0.92, y1 + 0.5, top - 0.6, kind); oasCanopy(K, F, SB_LOW + 0.03, out * 0.6, hi, 0.2, null); }
  else {   // a slanting wall of fins between two blocks
    const w = L * 0.24, n = sbRound((L - 2 * w) / 1.3, 4, 9); for (let i = 0; i <= n; i++) { const t = w + (L - 2 * w) * i / n; oasBlock(F, t - 0.11, t + 0.11, y1 + 0.1, top + 0.6 + 1.6 * (right ? 1 - i / n : i / n), -0.4, oasOut(F, y1, 0.5), i % 2 ? hi : gold, false); sbQ(F, t - 0.1, t + 0.1, oasOut(F, y1, 0.5) + 0.012, y1 + 0.1, top + 0.6 + 1.6 * (right ? 1 - i / n : i / n), i % 2 ? hi : gold); } sbQ(F, w, L - w, 0.013, y1 + 0.1, top, shade(c, 0.8)); oasBar(F, 0, L, top, top + 0.2, 0.15, hi, -0.2); oasCanopy(K, F, SB_LOW + 0.03, out);
  }
  oasYard(K, null, 3);
};

// ---- after the boom ---------------------------------------------------------------------------------------------------
// Arcades of brown timber and slump block, under sloping brows of tiles or shingles.
const oasVillagearcade: SbDraw = (b, _g, s, rnd) => {
  const K = oasStart(b, s, rnd), { M, Mi, F, L, R, wood, tile, d } = K, k = Mi(1, 8), up = b.floors - 1, c = b.wall, y1 = SB_G + 4, fh = 3.1, top = y1 + up * fh + 0.35, flip = M(2) < 0.5, out = Math.min(b.n0 + 0.84, 1.5), brow = M(3) < 0.5 ? tile : lerpColor(wood, b.roof, 0.3), a = 0.004, z = L - 0.004, arch = k === 2 || k === 6;
  oasPierLamps(K, oasGround(K, top, { y1, head: 3.1, pitch: 3.2 + M(4), pier: 0.55, rec: 0.32, c, pc: k === 1 || k === 5 ? wood : c, fill: "shop", arch }, arch ? { pw: 0.6, end: 0.7 } : { post: "timber", pw: 0.28, pc: wood }), SB_G + 2.85);
  for (const G of oasFaces(K)) {
    if (up && M(6) < 0.45) for (let f = 0; f < up; f++) {   // galleries: dark glass set behind posts and a boarded rail
      const y = y1 + f * fh, n = sbRound(G.L / 3.4, 2, 6), e = f % 2 && up > 1 ? G.L * 0.12 : 0.35; oasSkin(K, G, 0, G.L, y, y + fh, c); oasGlass(G, e, G.L - e, y + 0.12, y + 2.6, 0.02, K.cell + f * 3); sbQ(G, e, G.L - e, 0.05, y + 0.1, y + 0.95, f % 2 ? c : wood); for (let i = 0; i <= n; i++) { const t = e + 0.12 + (G.L - 2 * e - 0.24) * i / n; sbQ(G, t - 0.12, t + 0.12, 0.065, y + 0.1, y + 2.6, wood); } oasBar(G, 0, G.L, y + 2.62, y + 2.8, 0.3, wood);
    } else if (up) { oasSkin(K, G, 0, G.L, y1, y1 + up * fh, c); for (let f = 0; f < up; f++) { const y = y1 + f * fh, n = sbRound(G.L / (G.which ? 5 : 3.6), 1, 6), p = G.L / n; for (let i = 0; i < n; i++) { const t = p * (i + 0.5), w = Math.min(1.15, p * 0.36); oasFine(G, () => sbQ(G, t - w - 0.14, t + w + 0.14, 0.012, y + 0.6, y + 2.35, wood)); sbPic(G, t - w, t + w, 0.024, y + 0.72, y + 2.23, SB_TWO, 0xffffff, K.cell + i, f); } if (!G.which && (f + b.model) % 2) { oasBar(G, L * 0.12, L * 0.88, y + 0.05, y + 0.2, 0.85, wood); oasBar(G, L * 0.12, L * 0.88, y + 0.45, y + 1, 0.85, wood, 0.78); } } }
    oasSkin(K, G, 0, G.L, y1 + up * fh, top, c);
  }
  const yb = SB_LOW + 0.05, n = sbRound(L / 7, 1, 4);
  if (k === 0 || k === 6) {   // a deep brow round the top, like the edge of a hat
    for (const G of oasFaces(K)) oasBrow(K, G, 0, G.L, top - 0.35, 1.9 + M(5) * 0.6, 0.8, brow, 0.35, true); if (!up && k === 6) { const w = Math.min(3.6, L * 0.3), t = flip ? w * 0.8 + 0.2 : L - w * 0.8 - 0.2, Q: SbRect = { a0: R.a0 + t - w / 2, a1: R.a0 + t + w / 2, n0: R.n0 + 1.3, n1: R.n0 + 1.3 + w }; sbBody(b, s, Q, top, top + 2.9, c, []); sbHip(b, s, Q, top + 2.9, 1.7, brow); }
  } else if (k === 1) { oasBrow(K, F, 0, L, yb, 1.1, out, brow); oasBar(F, 0, L, top - 0.02, top + 0.3, 0.3, wood, -0.2); oasFine(F, () => { const m = sbRound(L / 1.2, 4, 12); for (let i = 0; i <= m; i++) sbQ(F, Math.max(0.05, L * i / m - 0.08), Math.min(L - 0.05, L * i / m + 0.08), 0.32, top - 0.35, top + 0.02, shade(wood, 0.85)); }); }
  else if (k === 2) { oasEave(K, R, top, Math.min(2.4, d * 0.17), 0.8); }
  else if (k === 3) { const m = Math.max(2, n); for (let i = 0; i < m; i++) { const p = a + (z - a) * i / m, q = a + (z - a) * (i + 1) / m; oasRoof(K, { kind: "gable", y: top, rise: (q - p) * 0.3, over: 0.7, base: top, fill: lerpColor(wood, c, 0.35), t0: p, t1: q, th: 0.22, c: brow, edge: wood }); } if (!K.D) oasCanopy(K, F, yb, out, wood, 0.24); }
  else if (k === 4) {   // two shed roofs back to back, a row of lights between them
    const p = L * (flip ? 0.4 : 0.6), r = { y: top, over: 0.7, base: top, fill: c, th: 0.22, c: brow, edge: wood }; oasRoof(K, { ...r, kind: "tilt", rise: p * 0.26, t1: p }); oasRoof(K, { ...r, kind: "tilt", rise: (L - p) * 0.24, flip: true, t0: p + 0.03 }); if (!K.D) oasBrow(K, F, 0, L, yb, 0.7, out, brow);
  } else if (k === 5) {   // a lattice of timber over the walk
    oasBar(F, 0, L, yb, yb + 0.24, out, wood, out - 0.16); oasBar(F, 0, L, top - 0.02, top + 0.35, 0.16, wood, -0.2); oasFine(F, () => { const m = sbRound(L / 0.9, 4, 18), o = oasOut(F, yb, out); for (let i = 0; i <= m; i++) { const t = Math.max(0.1, Math.min(L - 0.1, L * i / m)); sbQ(F, t - 0.06, t + 0.06, o + 0.012, yb + 0.05, yb + 0.4, wood); sbWall(F, t - 0.06, 0, t - 0.06, o, -1, 0, yb + 0.24, yb + 0.4, wood); sbWall(F, t + 0.06, 0, t + 0.06, o, 1, 0, yb + 0.24, yb + 0.4, wood); } }); oasHead(F, flip ? [[a, top + 1.7], [L * 0.35, top + 0.4], [z, top + 0.4]] : [[a, top + 0.4], [L * 0.65, top + 0.4], [z, top + 1.7]], top, c, wood, -0.21);
  } else { const w = L * 0.4, t = flip ? L * 0.3 : L * 0.7, r = { over: 0.9, base: top, th: 0.26, c: brow, edge: wood }; oasRoof(K, { ...r, kind: "gable", y: top, rise: w * 0.42, fill: OAS_PANE, t0: t - w / 2, t1: t + w / 2 }); for (const [p, q] of [[0, t - w / 2 - 0.02], [t + w / 2 + 0.02, L]]) if (q - p > 0.5) oasBrow(K, F, p, q, top - 0.3, 1.1, 0.7, brow, 0.35); }   // one big gable of glass between two brows
  oasYard(K, null, 3);
};
// The Roof Register's shops: rammed earth in bands, rusted frames, pierced metal, and a thin brow floating far out.
const oasCorralshops: SbDraw = (b, _g, s, rnd) => {
  const K = oasStart(b, s, rnd), { M, Mi, F, L, d, hi, right } = K, k = Mi(1, 9), up = b.floors - 1, fh = 3.3, rust = lerpColor(b.accent, OAS_RUST, 0.8), earth = lerpColor(b.wall, 0xc58a5c, b.mat === "stone" ? 0.3 : 0.65), y1 = SB_G + 4.2, u1 = y1 + up * fh, top = u1 + 0.5, out = Math.min(b.n0 + 0.84, 2.6), pale = lerpColor(b.wall, hi, 0.4), flip = !right;
  // (The stretch that the wall of earth before the front takes, if there is one: `wall` below.)
  const earthW = Math.min(L * [0.26, up ? 0 : 0.2, 0.2, 0.18, 0, 0.22, 0, 0, 0.3][k], right ? L - K.k1 - 0.3 : K.k0 - 0.3), taken: [number, number] | null = earthW < 0.6 ? null : right ? [L - earthW, L] : [0, earthW];
  oasGround(K, top, { y1, head: 3.5, pitch: 3.4 + M(2) * 1.2, pier: 0.14, rec: 0.25, c: pale, pc: rust, fill: "glass" }, { post: "slim", pw: 0.18, back: "glass" }, K.D ? null : taken);
  // (A wall of rammed earth from t0 to t1: bands of two tones.)
  const ram = (G: SbFace, t0: number, t1: number, y0: number, ya: number, o0: number, o1: number) => { oasBlock(G, t0, t1, y0, ya, o0, o1, earth); const n = sbRound((ya - y0) / 0.75, 2, 9), h = (ya - y0) / n; for (let i = 0; i < n; i += 2) { sbQ(G, t0, t1, o1 + 0.012, y0 + h * (i + 0.15 * M(20 + i)), y0 + h * (i + 0.8 + 0.2 * M(30 + i)), shade(earth, i % 4 ? 1.12 : 0.86)); } };
  const slats = (t0: number, t1: number, y0: number, ya: number, o: number, col: number) => oasFine(F, () => { const n = sbRound((t1 - t0) / 0.5, 4, 22), p = (t1 - t0) / n; for (let i = 0; i < n; i++) sbQ(F, t0 + p * (i + 0.3), t0 + p * (i + 0.75), o, y0, ya, col); });
  for (const G of oasFaces(K)) {
    sbQ(G, 0, G.L, 0, u1, top, pale);
    for (let f = 0; f < up; f++) { const y = y1 + f * fh; sbQ(G, 0, G.L, 0, y, y + fh, f % 2 ? pale : lerpColor(b.wall, hi, 0.15)); const [r0, r1] = G.which || !taken || k === 1 ? [0, G.L] : right ? [0, taken[0]] : [taken[1], G.L], W = r1 - r0, p = r0 + W * ((f + b.model) % 2 ? 0.08 : 0.34), q = p + W * 0.56; oasGlass(G, p, q, y + 0.35, y + 2.9, 0.02, K.cell + f * 3); oasFine(G, () => { for (const [e, g, u, v] of [[p - 0.12, q + 0.12, y + 2.9, y + 3.02], [p - 0.12, q + 0.12, y + 0.23, y + 0.35]]) sbQ(G, e, g, 0.14, u, v, rust); }); }
  }
  let off: [number, number] | null = null; const wall = (w: number, h: number) => { const room = right ? L - K.k1 - 0.3 : K.k0 - 0.3; w = Math.min(w, room); if (w < 0.6) return; const a = right ? L - w : 0.02; ram(F, a, a + w - 0.02, SB_G, h, -1.2, oasOut(F, 0, 0.45)); off = [a, a + w]; };
  if (k === 0) { wall(L * 0.26, top + 0.9); oasBar(F, 0, L, top + 0.02 + (off ? 0.9 : 0), top + 0.24 + (off ? 0.9 : 0), out, hi, -d * 0.7); oasBlock(F, 0.3, L - 0.3, top, top + 0.92, -d * 0.7, -0.8, OAS_PANE); }   // a floating plate on a wall of earth
  else if (k === 1) { for (const [y, h] of [[y1 - 0.15, 0.22], [top - 0.05, 0.25]]) oasBar(F, 0, L, y, y + h, 0.8, rust); for (const t of [0.02, L - 0.24]) if (lane(t)) oasBar(F, t, t + 0.22, y1 + 0.07, top - 0.05, 0.8, rust); slats(0.3, L - 0.3, u1 - (up ? 0.6 : 0), top - 0.06, 0.4, rust); if (!up) wall(L * 0.2, y1 - 0.2); }
  else if (k === 2) {   // a pierced metal box over the glass
    const w = L * (0.55 + M(3) * 0.2), a = right ? 0.03 : L - w - 0.03, y0 = y1 - 0.1, h = Math.max(top, y1 + 1.6), o = oasOut(F, y0, 0.84); oasBlock(F, a, a + w, y0, h + 0.5, -d * 0.5, o, hi); oasPanel(K, F, a + 0.12, a + w - 0.12, y0 + 0.12, h + 0.38, "pierced", M(4) < 0.5 ? rust : lerpColor(b.accent, hi, 0.3), o + 0.013, true); wall(L * 0.2, top + 0.1);
  } else if (k === 3) { oasRoof(K, { kind: "butterfly", y: top + 0.1, rise: Math.min(2.1, 0.9 + L * 0.06), over: out, flip, at: 0.35, base: top, th: 0.18 }); wall(L * 0.18, top); }
  else if (k === 4) { oasRoof(K, { kind: "saw", y: top + 0.05, rise: 1.5, n: Math.max(2, sbRound(L / 6, 2, 4)), flip, over: 0.5, base: top, edge: rust, c: b.roof, th: 0.18 }); oasBar(F, 0, L, SB_LOW + 0.1, SB_LOW + 0.28, out * 0.7, rust); }
  else if (k === 5) { oasRoof(K, { kind: "tilt", y: top + 0.1, rise: Math.min(2.3, 0.8 + L * 0.07), over: out, flip: right, base: top, th: 0.2, c: b.roof, edge: rust }); wall(L * 0.22, top - 0.02); }
  else if (k === 6) {   // boxes of earth, rust and white, one before the next
    const w = L / 3; for (const [i, h, o] of [[0, 1.5, 0.4], [1, 0.5, 0.8], [2, 1, 0.15]]) { const j = right ? 2 - i : i, col = [earth, rust, hi][i], oo = oasOut(F, y1, o); oasBlock(F, w * j + 0.02, w * (j + 1) - 0.02, Math.max(y1, u1 - 0.4) + 0.05, top + h, -3 - i, oo, col); if (i === 0) sbQ(F, w * j + 0.02, w * (j + 1) - 0.02, oo + 0.012, top - 0.1, top + 0.5, shade(earth, 1.12)); } oasBar(F, 0, L, y1 - 0.2, y1 - 0.02, out * 0.6, hi);
  } else if (k === 7) { const n = sbRound(L / 5, 2, 5); oasRoof(K, { kind: "vaults", y: top + 0.05, rise: 0.95, n, over: out * 0.8, base: top, th: 0.16 }); if (!up) for (let i = 1; i < n; i++) oasBar(F, L * i / n - 0.08, L * i / n + 0.08, y1, top, 0.16, rust, 0, false); }
  else {   // a swoop of white over a long wall of earth
    oasRoof(K, { kind: "wings", y: top + 0.08, rise: Math.min(2.4, 1 + L * 0.07), at: 0.7, flip: right, over: out, base: top, th: 0.2 }); wall(L * 0.3, top - 0.02);
  }
  function lane(t: number) { return t + 0.4 < K.k0 || t > K.k1 + 0.2; }
  if (k === 1 || k === 2 || k === 6) oasTop(K, top); oasYard(K, off);
};

const OAS_WAY = (looks: number[], depths: number[], w = 1.2) => looks.flatMap((l) => depths.map((d) => ({ e: [ENTRY.recess, l, 0, d], w })));
const OAS_OLD = [{ e: [ENTRY.flush, 2], w: 2.5 }, { e: [ENTRY.flush, 1], w: 1.5 }, { e: [ENTRY.flush, 5], w: 1.5 }];
const OAS_NEW = [{ e: [ENTRY.flush, 4], w: 3 }, { e: [ENTRY.flush, 1], w: 3 }, { e: [ENTRY.recess, 4, 0, 0.8], w: 1 }];
export const OASISSHOP_TYPES: Record<string, BuildingType> = {
  adobestore: { draw: oasAdobestore, years: [1884, 1930], width: [6, 16], depth: [10, 16], floors: [1, 2], mats: ["stucco"], shop: "always", entries: [...OAS_OLD, ...OAS_WAY([2, 5], [1.8, 2.2], 1.5)] },
  missionarcade: { draw: oasMissionarcade, years: [1922, 1941], width: [8, 30], depth: [11, 16], floors: [1, 2], mats: ["stucco"], shop: "always", entries: [...OAS_OLD, ...OAS_WAY([2, 1, 5], [1.8, 2.2], 1.5)] },
  canopyshops: { draw: oasCanopyshops, years: [1946, 1970], width: [7, 30], depth: [11, 16], floors: [1, 2], mats: ["stucco", "stone", "tile"], shop: "always", entries: [...OAS_NEW, ...OAS_WAY([4, 1], [1.6, 2], 0.6)], done: ["solar"] },
  starcafe: { draw: oasStarcafe, years: [1949, 1967], width: [9, 24], depth: [10, 15], floors: [1, 1], mats: ["glass", "stone", "stucco"], shop: "always", entries: OAS_NEW },
  motorcourt: { draw: oasMotorcourt, years: [1936, 1966], width: [16, 42], depth: [12, 15], floors: [1, 2], mats: ["stucco", "stone"], entries: OAS_NEW },
  goldbank: { draw: oasGoldbank, years: [1955, 1974], width: [10, 30], depth: [12, 16], floors: [1, 3], mats: ["stone", "concrete", "tile"], shop: "may", mid: true, entries: [{ e: [ENTRY.flush, 4], w: 3 }, ...OAS_WAY([4], [1.8, 2.4], 2)] },
  starlounge: { draw: oasStarlounge, years: [1948, 1968], width: [14, 34], depth: [13, 16], floors: [1, 2], mats: ["stucco", "stone"], shop: "may", mid: true, entries: [{ e: [ENTRY.flush, 4], w: 3 }, { e: [ENTRY.flush, 5], w: 2 }, { e: [ENTRY.recess, 4, 0, 1], w: 1.5 }] },
  villagearcade: { draw: oasVillagearcade, years: [1968, 1989], width: [8, 34], depth: [11, 16], floors: [1, 3], mats: ["stucco", "wood", "stone"], shop: "always", entries: [...OAS_NEW, ...OAS_WAY([1, 4], [1.8, 2.2], 1.6)] },
  wingservice: { draw: oasWingservice, years: [1948, 1972], width: [10, 28], depth: [11, 16], floors: [1, 2], mats: ["metal", "stucco", "tile"], entries: [{ e: [ENTRY.flush, 1], w: 3 }, { e: [ENTRY.flush, 4], w: 1.5 }] },
  packhouse: { draw: oasPackhouse, years: [1903, 1938], width: [10, 30], depth: [12, 16], floors: [1, 2], mats: ["wood", "stucco", "concrete"], shop: "may", entries: [{ e: [ENTRY.flush, 0], w: 2 }, { e: [ENTRY.flush, 5], w: 2 }, { e: [ENTRY.flush, 3], w: 1.5 }, { e: [ENTRY.recess, 5, 0, 0.8], w: 1 }] },
  cabanaworks: { draw: oasCabanaworks, years: [1946, 1985], width: [8, 24], depth: [11, 16], floors: [1, 2], mats: ["concrete", "metal", "stucco"], shop: "may", entries: [{ e: [ENTRY.flush, 0], w: 3 }, { e: [ENTRY.flush, 1], w: 2 }, { e: [ENTRY.recess, 0, 0, 0.8], w: 1 }], done: ["solar"] },
  corralshops: { draw: oasCorralshops, years: [1992, 2023], width: [8, 34], depth: [12, 16], floors: [1, 3], mats: ["metal", "stone", "glass"], shop: "always", entries: [...OAS_NEW, ...OAS_WAY([4, 1], [1.6, 2.2], 1)], done: ["solar"] },
};
