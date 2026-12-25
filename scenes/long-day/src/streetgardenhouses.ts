// Building types: the houses and flats of New Harbor City (tools/streettowns.ts), a white city of shade and leaves.
//
// They are put together from the pieces of streetblocks.ts, on its faces (SbFace), and the planting of streetgarden.ts. What makes
// shade here is real depth: a ground floor or a gallery stands back behind posts, and a screen stands out in front of glass. So
// most walls are the solid boxes themselves (vhBody), with windows a few centimetres proud of them, and the posts, slabs and
// parapets in front are free-standing pieces (vhBox).
//
// A building whose entrance is a recess of VH_ARCADE or deeper (streetdoors.ts) has its whole ground floor that far back,
// behind posts or arches on the front line (vhArcade). The same type with another entrance has a closed ground floor.
//
// What stays past Batch.fineFrom's distance is the boxes, the glass, the shutters, the slabs' and parapets' fronts, the roofs and
// one flat strip of green for each trough.
import type { Batch } from "./geom.ts";
import type { Rand } from "./rng.ts";
import type { Building, BuildingType } from "./streetbuild.ts";
import type { KerbDoor } from "./doors.ts";
import type { Entry } from "./streetdoors.ts";
import type { SbCrop, SbDraw, SbFace, SbRect, SbWin } from "./streetblocks.ts";
import { lerpColor, shade } from "./colour.ts";
import { DOOR_BACK, lookDoor } from "./doors.ts";
import { FACADE, FACADE_PALE_GLASS } from "./facadetiles.ts";
import { avBase } from "./streetavenues.ts";
import { drawEntry, ENTRY, entryCut, entryOf } from "./streetdoors.ts";
import { GN_GREENS, gnBody, gnCreeper, gnGround, gnHang, gnHedge, gnLawn, gnTree } from "./streetgarden.ts";
import {
  SB_CASE, SB_FOUR, SB_G, SB_GLASS, SB_GLASS4, SB_LOW, SB_SASH, SB_TWO, sbArch, sbBar, sbCutWall, sbEntry, sbFace, sbFlat, sbFronts, sbLot,
  sbModel, sbPic, sbPt, sbQ, sbRoof, sbRoofTop, sbRound, sbShopGlass, sbSlope, sbStrip, sbTri, sbVar, sbVault, sbWall,
} from "./streetblocks.ts";

const VH_ARCADE = 1.2;   // m
const VH_FRENCH: SbCrop = [FACADE.VICT_GRAND, 46, 28, 86, 102], VH_SLIM: SbCrop = [FACADE.DECO, 46, 10, 82, 98], VH_PANES: SbCrop = [FACADE.VICT_MILL, 34, 48, 94, 100];
const VH_SIDE: SbWin = [FACADE.RESIDENTIAL, 24, 104, 2.1], VH_LEAF = GN_GREENS[0];

interface VhKit {
  b: Building; s: Batch; rnd: Rand; M: (k: number) => number; Mi: (k: number, n: number) => number;
  R: SbRect; F: SbFace; w: number; d: number; fr: number[]; cell: number;
  E: Entry | null; door: number;      // the entrance, and its middle on the front's face
  D: number;                          // how far back the ground floor stands behind an arcade, or 0
  keep: [number, number]; ky: number; // the stretch of the front the entrance takes, and up to where
  white: number;                      // the colour of slabs, frames and posts: white, a little warmed by the wall
}
function vhStart(b: Building, s: Batch, rnd: Rand): VhKit {
  const { M, Mi } = sbModel(b), R = sbLot(b), F = sbFace(b, s, R, 0), E = entryOf(b), deep = E && E.kind === ENTRY.recess ? E.n - b.n0 : 0, k = E?.keep ?? [b.door - 0.95, b.door + 0.95];
  return { b, s, rnd, M, Mi, R, F, w: F.L, d: b.d, fr: sbFronts(b), cell: Math.floor(rnd() * 40), E, door: b.door - b.a0, D: deep >= VH_ARCADE ? deep : 0, keep: [k[0] - b.a0, k[1] - b.a0], ky: (E?.top ?? SB_G + 2.4) + 0.56, white: lerpColor(b.wall, 0xfbf9f2, 0.8) };
}
const vhLum = (c: number) => ((c >> 16 & 255) * 0.3 + (c >> 8 & 255) * 0.59 + (c & 255) * 0.11) / 255;

// ---- pieces ------------------------------------------------------------------------------------------
// A free-standing piece over t0..t1, from o0 out to o1. `parts`: "f" front, "b" back, "l" and "r" its ends ("e" both), "t" top, "u"
// underside. Those in `far` stay afar. It keeps inside the lot at a neighbour's end, and off the pavement below SB_LOW.
function vhBox(F: SbFace, t0: number, t1: number, y0: number, y1: number, o0: number, o1: number, c: number, parts = "fet", far = "f") {
  o1 = Math.min(o1, y0 >= SB_LOW ? F.high : Math.max(0.03, F.low)); t0 = F.c0 && F.which === 0 ? (t0 < 0.001 ? -0.013 : t0) : Math.max(0.012, t0); t1 = F.c1 ? (t1 > F.L - 0.001 ? F.L + 0.013 : t1) : Math.min(F.L - 0.012, t1);
  if (t1 - t0 < 0.02 || y1 - y0 < 0.01 || o1 - o0 < 0.01) return;
  const put = (p: string) => {
    if (p === "f") sbQ(F, t0, t1, o1, y0, y1, c); else if (p === "b") sbWall(F, t0, o0, t1, o0, 0, -1, y0, y1, shade(c, 0.92));
    else if (p === "l") sbWall(F, t0, o0, t0, o1, -1, 0, y0, y1, c); else if (p === "r") sbWall(F, t1, o0, t1, o1, 1, 0, y0, y1, c);
    else sbFlat(F, t0, t1, o0, o1, p === "t" ? y1 : y0, p === "t" ? c : shade(c, 0.82), p === "t" ? 1 : -1);
  };
  const all = [...parts.replace("e", "lr")], keep = far.replace("e", "lr"); for (const p of all) if (keep.includes(p)) put(p);
  const m = F.s.mark(); for (const p of all) if (!keep.includes(p)) put(p); F.s.fineFrom(m);
}
// A solid box over R, whose own walls show. A side on a gap and the back have windows (`win`).
const vhBody = (K: VhKit, R: SbRect, y0: number, y1: number, c: number, floors = 1, win: number = FACADE.RESIDENTIAL) => gnBody(K.b, K.s, R, y0, y1, c, [], 0, win, floors);
const vhIn = (R: SbRect, n0: number, a0 = 0, a1 = 0, n1 = 0): SbRect => ({ a0: R.a0 + a0, a1: R.a1 - a1, n0: R.n0 + n0, n1: R.n1 - n1 });
// The wall at the back of a deep recess, in shade: a skin in `c` dimmed, darkest for `drop` metres under the ceiling. It returns the face to draw on.
function vhDim(K: VhKit, R: SbRect, y0: number, y1: number, c: number, drop = 0.7): SbFace {
  const G = sbFace(K.b, K.s, { ...R, n0: R.n0 - 0.012 }, 0), ym = Math.max(y0 + 0.1, y1 - drop); sbQ(G, 0.012, G.L - 0.012, 0, y0, ym, shade(c, 0.84)); sbQ(G, 0.012, G.L - 0.012, 0, ym, y1, shade(c, 0.66)); return G;
}
// The walls that close a recess `D` deep at a neighbour's end, seen from inside and out.
function vhEnds(K: VhKit, D: number, y0: number, y1: number, c: number) {
  for (const k of [0, 1] as const) if (K.b.flank[k] !== "street") { const t = k ? K.w - 0.018 : 0.018, q = k ? 1 : -1; sbWall(K.F, t - q * 0.012, -D, t - q * 0.012, 0, -q, 0, y0, y1, shade(c, 0.88)); sbWall(K.F, t, -D - 0.03, t, 0, q, 0, y0, y1, c); }
}
// The wall that closes a side street's recess `D` deep at the back of the building, on that side's face S.
function vhRear(S: SbFace, D: number, y0: number, y1: number, c: number) { const t = S.L - 0.024; sbWall(S, t - 0.012, -D, t - 0.012, 0, -1, 0, y0, y1, shade(c, 0.88)); sbWall(S, t, -D, t, 0, 1, 0, y0, y1, c); }
// The back of a sheet that stands at `o` in front of a recessed box, where it runs on past the box across a street corner (`l` and `r`: whether it reaches that end).
function vhPast(F: SbFace, D: number, o: number, y0: number, y1: number, c: number, l = true, r = true) {
  if (F.c0 && l) sbWall(F, 0.012, o - 0.01, D, o - 0.01, 0, -1, y0, y1, shade(c, 0.8)); if (F.c1 && r) sbWall(F, F.L - D, o - 0.01, F.L - 0.012, o - 0.01, 0, -1, y0, y1, shade(c, 0.8));
}
// The strip of wall from a box's top to a roof laid a little higher, on every side but `not`.
function vhLip(K: VhKit, y0: number, y1: number, c: number, not: readonly number[]) { for (const q of [1, 2, 3]) if (!not.includes(q)) { const S = sbFace(K.b, K.s, K.R, q); sbQ(S, 0.012, S.L - 0.012, -0.014, y0, y1, c); } }
// The plain top of a box.
const vhTop = (K: VhKit, R: SbRect, y: number) => sbFlat(sbFace(K.b, K.s, R, 0), 0, R.a1 - R.a0, R.n0 - R.n1, 0, y, K.b.roof);
// The closed ground floor up to y1, with the opening of a shallow recess in it, and its entrance.
function vhGround(K: VhKit, y1: number, c: number, R = K.R) {
  const { b, s } = K, F = sbFace(b, s, R, 0), fr = K.fr.filter((q) => !q || (q === 1 ? R.a0 === K.R.a0 : R.a1 === K.R.a1));
  if (entryCut(b)) { gnGround(b, s, R, SB_G, y1, c, fr, 0.06, FACADE.RESIDENTIAL); sbCutWall(b, F, 0, F.L, SB_G, y1, c); for (const q of fr) if (q) { const S = sbFace(b, s, R, q); sbQ(S, 0, S.L, 0, SB_G, y1, c); } }
  else vhBody(K, R, SB_G, y1, c);
}
function vhEntry(K: VhKit, c: number, frame: number, hood = false, head: 0 | 1 | 2 = 0) {
  const { b, s, E } = K, m = s.mark();
  if (!E) sbEntry(b, K.D ? sbFace(b, s, vhIn(K.R, K.D), 0) : K.F, K.door, "plain", SB_G + 3);
  else if (K.D) { lookDoor(s, { side: b.side, a: b.door, n: E.n, half: E.half, h: E.h, look: E.look, frame, panel: b.accent } as KerbDoor, E.sill, DOOR_BACK); s.fineFrom(m + 30); }
  else { drawEntry(s, b, { stone: shade(K.white, 0.92), wood: frame, wall: shade(c, 0.86), hood, head, headC: K.white }); s.fineFrom(m + 30); }
}
// The stretches of the ground floor's front clear of the entrance, `e` from the ends and 0.2 m from it.
function vhFree(K: VhKit, F: SbFace, e = 0.35, least = 0.9): [number, number][] {
  if (F.which) return [[e + (K.D || 0), F.L - e]];
  return ([[e, K.keep[0] - 0.2], [K.keep[1] + 0.2, F.L - e]] as [number, number][]).filter(([a, z]) => z - a > least);
}
// Where the posts of an arcade or a gallery stand, as [from, to] along the front: about `pitch` apart, `pw` wide, one at each end, and none in the way in.
function vhPosts(K: VhKit, F: SbFace, pitch: number, pw: number, clear = K.D > 0): [number, number][] {
  const L = F.L, run = (a: number, z: number) => { const n = sbRound((z - a) / pitch, 1); return Array.from({ length: n - 1 }, (_, i) => a + (z - a) * (i + 1) / n); };
  let mids: number[], e0 = pw, e1 = pw;
  if (F.which || !clear || !K.E) mids = run(pw / 2, L - pw / 2);
  else {
    const g = K.E.lane + 0.14, lo = K.door - Math.max(g + pw / 2, pitch * 0.5), hi = K.door + Math.max(g + pw / 2, pitch * 0.5), l = lo > 0.9 + pw, h = hi < L - 0.9 - pw;
    mids = [...(l ? [...run(pw / 2, lo), lo] : []), ...(h ? [hi, ...run(hi, L - pw / 2)] : [])]; e0 = Math.min(pw, K.door - g); e1 = Math.min(pw, L - K.door - g);
  }
  return [[0.012, e0] as [number, number], ...mids.map((m): [number, number] => [m - pw / 2, m + pw / 2]), [L - e1, L - 0.012] as [number, number]].filter(([a, z]) => z - a > 0.04);
}
// The covered way of an arcaded ground floor, `gh` tall: its paving, ceiling and end walls, and across the front line posts under a beam, or
// arches. It returns the wall at its back.
interface VhArcade { pitch: number; pw: number; c: number; arch?: boolean; beam?: number; round?: boolean; ceil?: number }
function vhArcade(K: VhKit, y1: number, o: VhArcade): SbFace {
  const { b, s, R, F, D } = K, beam = o.beam ?? 0.4, yh = y1 - beam, B = vhDim(K, vhIn(R, D + 0.012), SB_G, y1, o.c), P = vhPosts(K, F, o.pitch, o.pw);
  sbFlat(F, 0.012, F.L - 0.012, -D, -0.002, SB_G + 0.012, 0xb9b1a0); sbFlat(F, 0.012, F.L - 0.012, -D, 0, y1 - 0.012, o.ceil ?? shade(o.c, 0.7), -1); vhEnds(K, D, SB_G, y1, o.c);
  const span = (G: SbFace, t0: number, t1: number) => {
    const w = t1 - t0, rise = Math.min(w / 2, yh - Math.max(2.5, (K.E?.top ?? 2.6) - 0.15));
    if (!o.arch || rise < 0.3) { vhBox(G, t0, t1, yh, y1, -0.3, 0, o.c, "fu"); return; }
    sbArch(G, t0, t1, yh - rise, rise, y1, 0, o.c, w > 2.6 ? 6 : 5); const m = s.mark(), n = 5, at = (i: number) => [(t0 + t1) / 2 - Math.cos(Math.PI * i / n) * w / 2, yh - rise + Math.sin(Math.PI * i / n) * rise] as const;
    for (let i = 0; i < n; i++) { const [a, ya] = at(i), [z, yz] = at(i + 1), e = Math.PI * (i + 0.5) / n; sbSlope(G, [a, 0, ya], [z, 0, yz], [z, -0.32, yz], [a, -0.32, ya], [Math.cos(e), 0, -Math.sin(e)], shade(o.c, 0.9)); } s.fineFrom(m);
  };
  P.forEach(([a, z], i) => {
    const end = !i || i === P.length - 1;
    if (o.round && !end) { const [x, y] = [(a + z) / 2, SB_G + (yh - SB_G) / 2], p = sbPt(F, x, -o.pw / 2); s.tubeSeg(p[0], y, p[1], o.pw / 2, yh - SB_G, o.c, 6); } else vhBox(F, a, z, SB_G, yh, -Math.max(0.3, Math.min(0.45, o.pw)), 0, o.c, "fe", end ? "fe" : "f");
    if (o.arch) sbQ(F, a, z, 0, yh, y1, o.c); if (i) { const q = P[i - 1][1]; if (o.arch) span(F, q, a); }
  });
  if (!o.arch) vhBox(F, 0, F.L, yh, y1, -0.3, 0, o.c, "fu");
  for (const q of K.fr) if (q) { const S = sbFace(b, s, R, q); vhBox(S, 0, 0.32, SB_G, yh, -0.3, 0, o.c, "fr", "f"); if (o.arch) { sbQ(S, 0, 0.32, 0, yh, y1, o.c); span(S, 0.32, D); } else vhBox(S, 0, D, yh, y1, -0.3, 0, o.c, "fu"); }
  return B;
}

// A window with a pale frame, and what goes with it: shutters folded open beside it (`sh` their colour), a round head, a sill, or a hood.
interface VhWin { sh?: number; crop?: SbCrop; fr?: number; round?: boolean; sill?: boolean; hood?: number; o?: number; leaf?: number }
function vhWin(K: VhKit, F: SbFace, t: number, y: number, w: number, h: number, q: VhWin = {}) {
  const s = K.s, o = q.o ?? 0, a = t - w / 2, z = t + w / 2, fr = q.fr ?? K.white, fan = (r: number, e: number, c: number) => { const P = [[-1, 0], [-0.7, 0.7], [0, 1], [0.7, 0.7], [1, 0]].map(([u, v]) => [t + u * r, e, y + h + v * r] as const); for (let i = 1; i < 4; i++) sbTri(F, P[0], P[i], P[i + 1], [0, 1, 0], c); };
  sbPic(F, a, z, o + 0.028, y, y + h, q.crop ?? VH_FRENCH, 0xffffff, K.cell++, Math.floor(y / 2.7)); if (q.round) fan(w / 2, o + 0.028, 0x2c3b52);
  if (q.sh !== undefined) for (const d of [-1, 1]) { const l = q.leaf ?? w * 0.52, e = d < 0 ? a - 0.04 - l : z + 0.04; if (e > 0.02 && e + l < F.L - 0.02) sbQ(F, e, e + l, o + 0.034, y - 0.04, y + h + 0.04, q.sh); }
  const m = s.mark(); sbQ(F, a - 0.08, z + 0.08, o + 0.014, y - 0.08, y + h + (q.round ? 0 : 0.08), fr); if (q.round) fan(w / 2 + 0.09, o + 0.014, fr);
  if (q.sh !== undefined) for (const d of [-1, 1]) { const l = q.leaf ?? w * 0.52, e = d < 0 ? a - 0.04 - l : z + 0.04; if (e > 0.02 && e + l < F.L - 0.02) sbQ(F, e + 0.08, e + l - 0.08, o + 0.046, y + h * 0.07, y + h * 0.93, shade(q.sh, 0.82)); }
  if (q.sill) vhBox(F, a - 0.14, z + 0.14, y - 0.2, y - 0.08, 0, o + 0.12, fr, "ft"); if (q.hood !== undefined) vhBox(F, a - 0.2, z + 0.2, y + h + 0.16, y + h + 0.3, 0, o + 0.3, q.hood, "feu");
  s.fineFrom(m);
}
const vhRow = (K: VhKit, F: SbFace, t0: number, t1: number, n: number, y: number, w: number, h: number, q: VhWin = {}) => { for (let i = 0; i < n; i++) vhWin(K, F, t0 + (t1 - t0) * (i + 0.5) / n, y, Math.min(w, (t1 - t0) / n * (q.sh === undefined ? 0.86 : 0.47)), h, q); };
// The windows of a side on a street: shuttered ones up each column, a strip to a column.
function vhSides(K: VhKit, y0: number, fh: number, floors: number, c: number, win: SbWin = VH_SIDE, from = 0.5) {
  for (const q of K.fr) if (q) { const S = sbFace(K.b, K.s, K.R, q), n = sbRound((S.L - from - 0.5) / 3.3, 2); for (let i = 0; i < n; i++) { const m = from + (S.L - from - 0.5) * (i + 0.5) / n; sbStrip(S, m - win[3] / 2, m + win[3] / 2, 0.02, y0, fh, floors, win[0], win[1], win[2], shade(c, 1.067), K.cell + i); } }
}
// A rail `h` tall, its front at `o`: pickets (0), a solid panel (1), three bars (2) or crosses (3). `ends`: how deep the balcony is that it closes at its ends.
function vhRail(F: SbFace, t0: number, t1: number, y: number, o: number, kind: number, c: number, ends = 0, h = 0.95) {
  if (kind === 1) { vhBox(F, t0, t1, y, y + h, o - 0.1, o, c, "fbt"); if (ends) for (const e of [t0, t1 - 0.1]) vhBox(F, e, e + 0.1, y, y + h, o - ends, o - 0.1, c, "e"); return; }
  const m = F.s.mark(), n = Math.max(1, Math.round((t1 - t0) / (kind ? 1.4 : 0.42))), p = (t1 - t0) / n; vhBox(F, t0, t1, y + h - 0.09, y + h, o - 0.07, o, c, F.c0 || F.c1 ? "ftb" : "ft"); vhBox(F, t0, t1, y + 0.08, y + 0.15, o - 0.05, o - 0.01, c, "f");
  if (kind === 0) for (let i = 0; i < n; i++) sbQ(F, t0 + p * (i + 0.5) - 0.035, t0 + p * (i + 0.5) + 0.035, o - 0.03, y + 0.15, y + h - 0.09, c);
  else if (kind === 2) for (const u of [0.38, 0.62]) sbQ(F, t0, t1, o - 0.03, y + h * u, y + h * u + 0.06, c);
  else for (let i = 0; i < n; i++) for (const d of [0, 1]) { const a = t0 + p * i, z = a + p, u = y + 0.13, v = y + h - 0.09; sbSlope(F, [a, o - 0.03 - d * 0.013, d ? v - 0.08 : u], [z, o - 0.03 - d * 0.013, d ? u : v - 0.08], [z, o - 0.03 - d * 0.013, d ? u + 0.08 : v], [a, o - 0.03 - d * 0.013, d ? v : u + 0.08], [0, 1, 0], c); }
  if (ends) for (const [t, d] of [[t0, -1], [t1, 1]]) { sbWall(F, t, o - ends, t, o, d, 0, y + h - 0.09, y + h, c); if (kind < 2) for (let i = 1; i < 4; i++) sbWall(F, t, o - ends * i / 4 - 0.03, t, o - ends * i / 4 + 0.03, d, 0, y, y + h - 0.09, c); }
  F.s.fineFrom(m);
}
// A trough's planting along t0..t1, standing on y at `o` and hanging down its front. A flat strip of green is all of it from afar.
function vhGreen(F: SbFace, t0: number, t1: number, y: number, o: number, h: number, drop: number, v: number, every = 1.3) {
  t0 = Math.max(t0, 0.03); t1 = Math.min(t1, F.L - 0.03); if (t1 - t0 < 0.4) return; const s = F.s, r = t1 - t0;
  sbQ(F, t0 + 0.05, t1 - 0.05, o - 0.24, y, y + h * 0.66, GN_GREENS[(Math.floor(v) & 1) * 2]); const m = s.mark(); if (o > 0.28 && o <= 0.8) sbWall(F, t0 + 0.05, o - 0.25, t1 - 0.05, o - 0.25, 0, -1, y, y + h * 0.66, GN_GREENS[0]); gnHedge(F, t0, t1, y, h, o - 0.06, o - 0.4, v, every); if (drop) gnHang(F, t0 + r * 0.02, t1 - r * 0.02, y + 0.06, o + 0.065, drop, v + 7, every * 0.8); s.fineFrom(m);
}
// A parapet or a gable by its outline, points (t, y) from left to right, over yb. Two points at one t are a step. Its front is at `o`, and it is `th` thick.
type VhLine = readonly (readonly [number, number])[];
function vhCrest(F: SbFace, P: VhLine, yb: number, c: number, cap: number, o = 0, th = 0.32, back = true) {
  const s = F.s; for (let i = 0; i + 1 < P.length; i++) { const [t0, a] = P[i], [t1, z] = P[i + 1]; if (t1 - t0 > 0.01 && Math.max(a, z) > yb + 0.01) sbSlope(F, [t0, o, yb], [t1, o, yb], [t1, o, z], [t0, o, a], [0, 1, 0], c); }
  const m = s.mark(); for (let i = 0; i + 1 < P.length; i++) {
    const [t0, a] = P[i], [t1, z] = P[i + 1]; if (t1 - t0 <= 0.01) { sbWall(F, t0, o - th, t0, o, z > a ? -1 : 1, 0, Math.min(a, z), Math.max(a, z), cap); continue; }
    sbSlope(F, [t0, o - th, a], [t1, o - th, z], [t1, o + 0.05, z], [t0, o + 0.05, a], [0, 0, 1], cap); sbSlope(F, [t0, o + 0.05, a - 0.15], [t1, o + 0.05, z - 0.15], [t1, o + 0.05, z], [t0, o + 0.05, a], [0, 1, 0], cap); if (back) sbSlope(F, [t0, o - th, yb], [t1, o - th, yb], [t1, o - th, z], [t0, o - th, a], [0, -1, 0], shade(c, 0.94));
  }
  for (const [[t, y], d] of [[P[0], -1], [P[P.length - 1], 1]] as const) if (y > yb + 0.03) sbWall(F, t, o - th, t, o, d, 0, yb, y, c); s.fineFrom(m);
}
// Outlines for it over t0..t1 from y, h high.
const VH_LINES = {
  bell: [[0, 0.2], [0.12, 0.22], [0.2, 0.36], [0.27, 0.74], [0.36, 0.92], [0.5, 1]], step: [[0, 0.28], [0.18, 0.28], [0.18, 0.64], [0.34, 0.64], [0.34, 1], [0.5, 1]],
  arch: [[0, 0.3], [0.2, 0.3], [0.2, 0.52], [0.28, 0.8], [0.38, 0.95], [0.5, 1]], scoop: [[0, 1], [0.05, 1], [0.1, 0.62], [0.2, 0.38], [0.35, 0.26], [0.5, 0.22]], ears: [[0, 1], [0.1, 1], [0.1, 0.4], [0.32, 0.4], [0.32, 0.75], [0.5, 0.75]],
  peak: [[0, 0.22], [0.08, 0.22], [0.5, 1]], flat: [[0, 0.5], [0.5, 0.5]],
} as const;
function vhLine(k: keyof typeof VH_LINES, t0: number, t1: number, y: number, h: number): [number, number][] {
  const P = VH_LINES[k], at = (u: number, v: number): [number, number] => [t0 + (t1 - t0) * u, y + h * v]; return [...P.map(([u, v]) => at(u, v)), ...P.slice(0, -1).reverse().map(([u, v]) => at(1 - u, v))];
}
// A pitched roof on R from y, h high, in b.roof: hipped, with its gable to the street, or with its eave to it. It stands `ov` over the front and any street side.
function vhPitch(K: VhKit, R: SbRect, y: number, h: number, kind: "hip" | "gable" | "eave", ov: number, wall: number, ridge = 0.5, c = K.b.roof) {
  const { b, s } = K, F = sbFace(b, s, R, 0), W = F.L, D = R.n1 - R.n0, lim = (G: SbFace) => Math.min(ov, y >= SB_LOW ? G.high : Math.max(0.03, G.low)), o = lim(F);
  const e = (k: 0 | 1) => (b.flank[k] === "street" && (k ? R.a1 >= b.a1 - 0.01 : R.a0 <= b.a0 + 0.01) ? lim(sbFace(b, s, R, k + 1)) : (k ? b.a1 - R.a1 : R.a0 - b.a0) > ov ? ov : -0.012), l = -e(0), r = W + e(1), dark = shade(c, 0.8);
  if (kind === "hip") {
    const x = Math.min((r - l) / 2, (D + o) / 2) * 0.98, A = [l + x, o - x] as const, Z = r - l > D + o ? [r - x, o - x] as const : [(l + r) / 2, -D + x] as const, wide = r - l > D + o;
    const T = (p: readonly [number, number]) => [p[0], p[1], y + h] as const, a: [number, number, number] = [l, o, y], q: [number, number, number] = [r, o, y], u: [number, number, number] = [r, -D, y], v: [number, number, number] = [l, -D, y];
    if (wide) { sbSlope(F, a, q, T(Z), T(A), [0, 1, 1], c); sbSlope(F, v, u, T(Z), T(A), [0, -1, 1], c); sbTri(F, a, v, T(A), [-1, 0, 1], dark); sbTri(F, q, u, T(Z), [1, 0, 1], dark); }
    else { sbTri(F, a, q, T(A), [0, 1, 1], c); sbTri(F, v, u, T(Z), [0, -1, 1], c); sbSlope(F, a, v, T(Z), T(A), [-1, 0, 1], dark); sbSlope(F, q, u, T(Z), T(A), [1, 0, 1], dark); }
    const m = s.mark(); sbQ(F, l, r, o, y - 0.14, y, K.white); sbFlat(F, l, r, -0.02, o, y - 0.02, 0xb9a88c, -1); for (const [p, z] of [[l, 0.012], [W - 0.012, r]]) if (z - p > 0.1) sbFlat(F, p, z, -D, -0.02, y - 0.02, 0xb9a88c, -1); s.fineFrom(m);
  } else if (kind === "gable") {
    const t = (l + r) / 2, f = h / (t - l), g0 = Math.max(y, y + f * -l), g1 = Math.max(y, y + f * (r - W)); for (const [p, d] of [[l, -1], [r, 1]]) sbSlope(F, [p, o, y], [p, -D, y], [t, -D, y + h], [t, o, y + h], [d, 0, 1], d < 0 ? c : dark);
    for (const [n, d] of [[0, 1], [-D, -1]]) { const m = n - (n ? -0.01 : 0); sbTri(F, [0, m, g0], [W, m, g1], [t, m, y + h], [0, d, 0], wall); sbSlope(F, [0, m, y - 0.02], [W, m, y - 0.02], [W, m, g1], [0, m, g0], [0, d, 0], wall); }   // (up to the slopes, the back one 1 cm in under their edge)
    const m = s.mark(); for (const [p, d] of [[l, -1], [r, 1]]) { sbSlope(F, [p, o + 0.01, y - 0.2], [t, o + 0.01, y + h - 0.24], [t, o + 0.01, y + h + 0.03], [p, o + 0.01, y + 0.03], [0, 1, 0], K.white); if (o > 0.1) sbSlope(F, [p, o, y - 0.03], [t, o, y + h - 0.03], [t, 0, y + h - 0.03], [p, 0, y - 0.03], [0, 0, -1], 0xb9a88c); const q = d < 0 ? 0.012 : W - 0.012, yq = y + f * Math.abs(q - p) - 0.03; if (Math.abs(q - p) > 0.1) sbSlope(F, [p, 0, y - 0.03], [p, -D, y - 0.03], [q, -D, yq], [q, 0, yq], [0, 0, -1], 0xb9a88c); } s.fineFrom(m);
  } else {
    const n = -D * ridge; sbSlope(F, [l, o, y], [r, o, y], [r, n, y + h], [l, n, y + h], [0, 1, 1], c); sbSlope(F, [l, -D, y], [r, -D, y], [r, n, y + h], [l, n, y + h], [0, -1, 1], dark);
    const yf = y + h * o / (o - n);   // (the roof is already this high over the front wall; the gables stand 1 cm in under its edge)
    for (const [t, d] of [[0.022, -1], [W - 0.022, 1]]) { sbTri(F, [t, 0, y], [t, -D, y], [t, n, y + h], [d, 0, 0], wall); if (yf > y + 0.02) sbTri(F, [t, 0, y], [t, 0, yf], [t, n, y + h], [d, 0, 0], wall); }
    const m = s.mark(); sbQ(F, l, r, o, y - 0.14, y, K.white); if (o > 0.1) sbFlat(F, l, r, 0, o, y - 0.02, 0xb9a88c, -1); for (const [p, z] of [[l, 0.012], [W - 0.012, r]]) if (z - p > 0.1) for (const e of [o, -D]) sbSlope(F, [p, e, y - 0.02], [z, e, y - 0.02], [z, n, y + h - 0.02], [p, n, y + h - 0.02], [0, 0, -1], 0xb9a88c); s.fineFrom(m);
  }
}
// A flat roof in b.roof inside a parapet, whose front alone stays afar. (Its drawers put a crest or a slab on the front's edge: `ph` 0 is the roof alone.)
function vhFlat(K: VhKit, R: SbRect, y: number, ph: number, c: number) { const m = K.s.mark(); sbRoof(K.b, K.s, R, y, ph, c); K.s.fineFrom(m + (ph > 0.2 ? 12 : 6)); }
// A thin slab over R at y, `ov` past its front and street sides, seen from above and below.
function vhSlab(K: VhKit, R: SbRect, y: number, th: number, ov: number, c: number, top = K.b.roof) {
  const F = sbFace(K.b, K.s, R, 0), D = R.n1 - R.n0, o = Math.min(ov, y >= SB_LOW ? F.high : Math.max(0.03, F.low)), l = F.c0 && R.a0 < K.b.a0 + 0.02 ? -ov : 0.012, r = F.L + (F.c1 && R.a1 > K.b.a1 - 0.02 ? ov : -0.012);
  sbQ(F, l, r, o, y, y + th, c); sbFlat(F, l, r, -D, o, y + th, top); const m = K.s.mark(); sbFlat(F, l, r, -D, o, y, shade(c, 0.84), -1); sbWall(F, l, -D, l, o, -1, 0, y, y + th, c); sbWall(F, r, -D, r, o, 1, 0, y, y + th, c); sbWall(F, l, -D, r, -D, 0, -1, y, y + th, c); K.s.fineFrom(m);
}
// A pergola: beams across R on posts along its front and its back, at y, `h` tall, with leaves on it.
function vhPergola(K: VhKit, R: SbRect, y: number, h: number, c: number, leaves = true) {
  const F = sbFace(K.b, K.s, R, 0), D = R.n1 - R.n0, m = K.s.mark(), n = sbRound(F.L / 0.8, 3, 12), ps = sbRound(F.L / 2.6, 1);
  sbQ(F, 0, F.L, 0, y + h, y + h + 0.2, c); const k = K.s.mark(); sbWall(F, 0, -0.1, F.L, -0.1, 0, -1, y + h, y + h + 0.2, shade(c, 0.92)); for (let i = 0; i <= ps; i++) { const t = 0.02 + (F.L - 0.2) * i / ps; for (const o of [0, 0.16 - D]) vhBox(F, t, t + 0.16, y, y + h, o - 0.16, o, c, "feb"); } for (const [o, d] of [[0.04 - D, 1], [-D, -1]]) sbWall(F, 0, o, F.L, o, 0, d, y + h, y + h + 0.1, shade(c, d > 0 ? 1 : 0.92));
  for (let i = 0; i <= n; i++) { const t = (F.L - 0.1) * i / n; sbFlat(F, t, t + 0.1, -D, 0.25, y + h + 0.26, c); sbWall(F, t, -D, t, 0.25, -1, 0, y + h + 0.1, y + h + 0.26, c); sbWall(F, t, -D, t, 0.25, 1, 0, y + h + 0.1, y + h + 0.26, c); }
  K.s.fineFrom(k); if (leaves) { sbFlat(F, F.L * 0.05, F.L * 0.7, -D * 0.9, 0.1, y + h + 0.32, VH_LEAF); const q = K.s.mark(); sbFlat(F, F.L * 0.05, F.L * 0.7, -D * 0.9, 0.1, y + h + 0.3, shade(VH_LEAF, 0.8), -1); gnHang(F, F.L * 0.05, F.L * 0.7, y + h + 0.32, 0.12, 0.9, K.b.model % 97, 0.6, true); K.s.fineFrom(q); } return m;
}

// ---- the old streets ------------------------------------------------------------------------------------
// A fisherman's lime-washed house: thick walls, a few small shuttered windows. Its model picks a terrace behind a shaped parapet, a tiled roof
// low over the street, a vault, a stair up the front, cubes of two heights, an open loggia on top, or a gable.
const vhLimehouse: SbDraw = (b, _g, s, rnd) => {
  const K = vhStart(b, s, rnd), { M, Mi, R, F, w, E } = K, c = b.wall, f = b.floors, fh = 2.75 + M(1) * 0.35, y0 = E?.sill ?? SB_G, y1 = Math.max(y0 + 2.9 + M(2) * 0.3, K.ky + 0.1), top = y1 + (f - 1) * fh, sh = M(4) < 0.7 ? b.accent : lerpColor(b.accent, K.white, 0.55);
  const left = K.door > w / 2, run = Math.min(4.4, left ? K.keep[0] - 0.25 : w - K.keep[1] - 0.25), units = sbRound(w / 7, 1); let k = Mi(3, 7); if (k === 3 && run < 2.7) k = 4;
  const ww = 0.72 + M(5) * 0.2, wh = 1.05 + M(6) * 0.45, dado = M(7) < 0.45 ? lerpColor(b.accent, c, 0.45) : 0, q: VhWin = { sh: M(8) < 0.85 ? sh : undefined, sill: true, crop: M(9) < 0.5 ? VH_FRENCH : SB_SASH, round: k === 2 && M(10) < 0.5 };
  const wins = (G: SbFace, t0: number, t1: number, y: number, seed: number) => { const n = sbRound((t1 - t0) / (w > 9 ? 3 : 2.5), 1), room = (t1 - t0) / n > 2.3; for (let i = 0; i < n; i++) if (i % 3 !== 1 || M(seed + i) > 0.3) vhWin(K, G, t0 + (t1 - t0) * (i + 0.5) / n + (room ? (M(seed + i + 5) - 0.5) * 0.3 : 0), y + (M(seed + i + 9) < 0.2 ? 0.3 : 0), Math.min(ww, (t1 - t0) / n - 0.3), wh, room ? q : { ...q, sh: undefined }); };
  const low = () => { vhGround(K, y1, c); for (const [a, z] of vhFree(K, F, 0.22, 0.8)) wins(F, a, z, y0 + 1.05, 20 + Math.round(a)); };
  const foot = (a: number, z: number, o = 0) => { if (dado) for (const [p, u] of [[a, K.keep[0]], [K.keep[1], z]]) if (Math.min(u, z) - Math.max(p, a) > 0.1) sbQ(F, Math.max(p, a), Math.min(u, z), o + 0.012, SB_G, SB_G + 0.75, dado); };
  if (k === 3) {   // a stair up the front to a terrace or an upper door
    const x = 1.1, S: [number, number] = left ? [0, run] : [w - run, w], A = left ? vhIn(R, 0, run) : vhIn(R, 0, 0, run), B = left ? vhIn(R, x, 0, w - run) : vhIn(R, x, w - run), th = f > 1 ? top - fh * 0 : top, C = sbFace(b, s, { ...B, a0: B.a0, a1: B.a1 }, 0);
    const lowB = f > 1 && M(11) < 0.6 ? top - fh : f > 1 ? th : y1, hi = f > 1 ? top : y1 + 0.02;
    vhGround(K, y1, c, A); vhBody(K, A, y1, hi, c, Math.max(1, f - 1)); vhBody(K, B, SB_G, lowB, c, f); vhFlat(K, A, hi, 0.55, c); vhFlat(K, B, lowB, 0.75, c);
    const at = (u: number) => (left ? S[0] + u : S[1] - u), P: [number, number][] = [[at(0.75), SB_G + 0.95], [at(run - 1), y1 + 0.85], [at(run - 0.02), y1 + 0.85]]; if (!left) P.reverse(); vhCrest(F, P, SB_G, c, K.white, 0, 0.2);
    const m = s.mark(), n = 9; for (let i = 0; i < n; i++) { const u0 = 0.3 + (run - 1.3) * i / n, u1 = 0.3 + (run - 1.3) * (i + 1) / n, y = SB_G + (y1 - SB_G) * (i + 1) / n, [a, z] = [Math.min(at(u0), at(u1)), Math.max(at(u0), at(u1))]; sbFlat(F, a, z, -x, -0.2, y, K.white); sbWall(F, at(u0), -x, at(u0), -0.2, left ? -1 : 1, 0, y - (y1 - SB_G) / n, y, shade(c, 0.9)); } sbFlat(F, Math.min(at(run - 1), at(run)), Math.max(at(run - 1), at(run)), -x, -0.2, y1, K.white); s.fineFrom(m);
    const d = left ? run - 0.62 : 0.62; if (f > 1) { if (lowB > y1 + 1) { sbQ(C, d - 0.45, d + 0.45, 0.03, y1 + 0.02, y1 + 2.05, sh); wins(C, left ? 0.2 : 1.5, left ? run - 1.4 : run - 0.2, y1 + 1.15, 30); } }
    const a0 = left ? run : 0, a1 = left ? w : w - run; vhEntry(K, c, K.white); for (const [a, z] of vhFree(K, F, 0.3, 1.2)) if (Math.min(z, a1) - Math.max(a, a0) > 1.2) wins(F, Math.max(a, a0), Math.min(z, a1), y0 + 1.05, 20 + Math.round(a)); for (let i = 1; i < f; i++) wins(F, a0 + 0.2, a1 - 0.2, y1 + (i - 1) * fh + 0.95, 40 + i * 9);
    if (M(12) < 0.6) { const u = at(run * 0.62), r = 0.55; sbQ(F, u - r, u + r, 0.012, SB_G, SB_G + 0.9, 0x4a5560); }
    if (lowB < top || f === 1) vhPergola(K, { a0: B.a0 + 0.08, a1: B.a1 - 0.08, n0: B.n0 + 0.3, n1: B.n0 + 3.2 }, lowB, 2.1, M(13) < 0.5 ? K.white : 0xb58a5a); vhGreen(F, Math.min(at(run - 0.9), at(run - 0.1)), Math.max(at(run - 0.9), at(run - 0.1)), y1 + 0.85, -0.02, 0.35, 0.5, b.model % 89);
    vhSides(K, y1, fh, Math.max(1, f - 1), c); return;
  }
  low(); foot(0, w);
  const flat = k === 0 || k === 4 || k === 5, set = k === 4 && f > 1 ? 1 : k === 5 && f > 1 ? 1 : 0, body = top - set * fh; if (f - set > 1) vhBody(K, R, y1, body, c, f - set - 1);
  for (let i = 1; i < f - set; i++) wins(F, 0.3, w - 0.3, y1 + (i - 1) * fh + 0.95, 40 + i * 9);
  if (f - set > 1) vhSides(K, y1, fh, f - set - 1, c); else if (K.fr.length > 1) vhSides(K, SB_G, y1 - SB_G, 1, c);
  if (k === 0) {
    vhFlat(K, R, body, 0.3, c); for (let i = 0; i < units; i++) vhCrest(F, vhLine((["bell", "scoop", "arch", "step"] as const)[Mi(11, 4)], Math.max(0.012, w * i / units), Math.min(w - 0.012, w * (i + 1) / units), body, 1.3 + M(12) * 0.5), body, c, K.white);
    if (M(13) < 0.4) vhPergola(K, vhIn(R, 1.6, 0.6, 0.6, b.d - 4.4), body, 2.1, 0xb58a5a); else { const H = vhIn(R, 3, left ? 0.4 : w * 0.45, left ? w * 0.45 : 0.4, 4); vhBody(K, H, body, body + 2.4, c); vhFlat(K, H, body + 2.4, 0.2, c); }
  } else if (k === 1) vhPitch(K, R, top, 1.5 + M(11) * 0.6, "eave", 0.75, c, 0.45);
  else if (k === 2) { const n = Math.max(units, w > 6.6 && M(11) < 0.6 ? 2 : 1); for (let i = 0; i < n; i++) { const V = vhIn(R, 0, w * i / n + 0.02, w * (n - 1 - i) / n + 0.02), h = Math.min(1.7, w / n * 0.36); sbVault(b, s, V, top, h, shade(K.white, 0.95), c, true); if (n === 1) { const m = s.mark(); vhWin(K, F, w / 2, top + 0.1, 0.55, 0.55, { crop: VH_PANES }); s.fineFrom(m); } } vhBox(F, 0, w, top - 0.1, top + 0.06, 0, 0.07, K.white, "ftu", ""); }
  else if (k === 4) {   // cubes: part of the top storey is a terrace
    const hw = w * (0.45 + M(11) * 0.12), T = left ? vhIn(R, 0.02, 0, w - hw) : vhIn(R, 0.02, w - hw), y = f > 1 ? body : y1, h = f > 1 ? fh : 2.3, X = f > 1 ? T : { ...T, n0: T.n0 + 2.4 }; vhFlat(K, R, y, 0.85, c); vhBody(K, X, y, y + h, c); vhFlat(K, X, y + h, M(12) < 0.5 ? 0.25 : 0.6, c);
    const G = sbFace(b, s, X, 0); wins(G, 0.3, G.L - 0.3, y + 1.1, 60); vhPergola(K, left ? vhIn(R, 0.5, hw + 0.1, 0.25, b.d - 3.6) : vhIn(R, 0.5, 0.25, hw + 0.1, b.d - 3.6), y, 2.2, M(13) < 0.5 ? K.white : 0xb58a5a);
  } else if (k === 5) {   // a loggia over the whole front of the top floor
    const y = f > 1 ? body : y1, h = f > 1 ? fh : 2.5, B = vhIn(R, 2.1), n = sbRound(w / (1.7 + M(11) * 0.8), 2, Math.max(4, Math.round(w / 3.2))), pw = 0.34, p = (w - pw) / n, arch = M(12) < 0.65, G = vhDim(K, B, y, y + h, c, 0.8); sbFlat(F, 0.012, w - 0.012, -2.1, 0, y + 0.012, 0xc9a37c); vhEnds(K, 2.1, y, y + h, c); vhBody(K, B, y, y + h, c); wins(G, 0.3, w - 0.3, y + 0.7, 50);
    for (let i = 0; i <= n; i++) vhBox(F, p * i, p * i + pw, y, y + h, -0.3, 0, c, "fe", "f"); for (let i = 0; i < n; i++) { const a = p * i + pw, z = p * (i + 1); if (arch) sbArch(F, a, z, y + h - 0.25 - Math.min(0.9, (z - a) / 2), Math.min(0.9, (z - a) / 2), y + h, 0, c, 5); else vhBox(F, a, z, y + h - 0.35, y + h, -0.3, 0, c, "fu"); vhRail(F, a, z, y, -0.06, M(13) < 0.5 ? 1 : 0, M(13) < 0.5 ? c : sh, 0, 0.8); }
    sbFlat(F, 0.012, w - 0.012, -2.1, 0, y + h - 0.01, shade(c, 0.8), -1); if (M(14) < 0.6) vhPitch(K, R, y + h, 1.3, "eave", 0.6, c, 0.4); else { vhFlat(K, R, y + h, 0.35, c); vhBox(F, 0, w, y + h + 0.32, y + h + 0.46, -0.3, 0.12, K.white, "ftu"); }
  } else {   // a gable to the street
    const u = w / units; for (let i = 0; i < units; i++) { vhPitch(K, vhIn(R, 0, u * i, w - u * (i + 1)), top, u * (0.34 + M(11) * 0.14), "gable", units > 1 ? 0.04 : M(12) < 0.5 ? 0.5 : 0.04, c); vhWin(K, F, u * (i + 0.5), top + 0.05, 0.6, 0.75, { sh: f > 1 ? sh : undefined, crop: VH_PANES, round: M(13) < 0.5 }); } if (wh < fh - 1.6) { const m = s.mark(); vhBox(F, 0, w, top - 0.3, top - 0.16, 0, 0.06, K.white, "ftu"); s.fineFrom(m); }   // (a string course, where the windows leave room for one)
  }
  vhEntry(K, c, K.white, k === 1 && M(14) < 0.5);
};

// A timber house behind galleries, one on each floor. Its model picks the roof, how the posts stand, and what fills between them.
const vhGalleryhouse: SbDraw = (b, _g, s, rnd) => {
  const K = vhStart(b, s, rnd), { M, Mi, R, F, w, D, E } = K, c = b.wall, f = b.floors, fh = 3.05 + M(1) * 0.3, y0 = E?.sill ?? SB_G, y1 = Math.max(y0 + 3.2, K.ky + 0.15, SB_LOW + 0.05), top = y1 + (f - 1) * fh, k = Mi(3, 6), post = vhLum(b.trim) > vhLum(c) - 0.02 || M(4) < 0.5 ? b.trim : K.white, sh = b.accent;
  const G = D || 1.35, over = D ? 0 : Math.min(0.55, F.high - 0.1), pitch = Math.max(w * f > 20 ? 2.4 : 0, [1.7, 2.4, 3.1][Mi(5, 3)]), twin = M(6) < 0.3, pw = twin ? 0.42 : 0.17, val = Mi(7, 4), rail = [0, 0, 3, 1, 2][Mi(8, 5)], left = K.door > w / 2;
  const wing = k === 4 && w > 6.2, ww = wing ? w * (0.38 + M(9) * 0.06) : 0, W0 = wing && !left ? w - ww : 0, W1 = wing ? W0 + ww : 0, g0 = wing && left ? ww : 0, g1 = wing && !left ? w - ww : w, free = !wing || !D || (left ? K.keep[0] > ww + 0.05 : K.keep[1] < w - ww - 0.05);
  const B: SbRect = vhIn(R, G + 0.012), BF = sbFace(b, s, { ...B, n0: B.n0 - 0.012 }, 0); for (let i = D ? 0 : 1; i < f; i++) { const y = i ? y1 + (i - 1) * fh : SB_G; vhDim(K, B, y, i ? y + fh : y1, c, 0.6); } vhBody(K, B, y1, top, c, f - 1); if (D) vhBody(K, B, SB_G, y1, c); else { vhGround(K, y1, c); }
  const q0 = b.flank[0] === "street" ? g0 : Math.max(g0, 0.034), q1 = b.flank[1] === "street" ? g1 : Math.min(g1, w - 0.034);   // (A gallery's deck and rail stop inside a neighbour's wall.)
  const nb = sbRound((g1 - g0) / (w > 9 ? 2.7 : 2.3), 1), q: VhWin = { sh, crop: M(10) < 0.5 ? VH_FRENCH : VH_SLIM, leaf: 0.42 };
  if (D) {
    sbFlat(F, 0.012, w - 0.012, -G, -0.002, SB_G + 0.012, 0xb08c62); vhEnds(K, G, SB_G, top, c);
    for (const [a, z] of vhFree(K, BF, 0.25, 1)) vhRow(K, BF, a, z, sbRound((z - a) / 2.2, 1), y0 + 0.75, 0.85, 1.7, q);
  } else { for (const [a, z] of vhFree(K, F, 0.25, 1.1)) vhRow(K, F, a, z, sbRound((z - a) / 2.2, 1), y0 + 0.85, 0.85, 1.5, { ...q, sill: true }); vhEnds(K, G, y1, top, c); }
  const P = vhPosts(K, F, pitch, pw).filter(([a, z]) => !wing || !free || z <= g0 + 0.01 || a >= g1 - 0.01 || (a >= g0 && z <= g1));
  for (let i = D ? 0 : 1; i < f; i++) {   // the galleries
    const y = i ? y1 + (i - 1) * fh : SB_G, yt = i ? y + fh : y1, eave = yt - 0.24;
    if (i) { vhBox(F, q0, q1, y - 0.24, y + 0.03, -G, over, post, "ftue"); vhRow(K, BF, g0 + 0.15, g1 - 0.15, nb, y + 0.05, 0.95, 2.2, q); vhRail(F, Math.max(q0, g0 + 0.03), Math.min(q1, g1 - 0.03), y + 0.03, over - 0.04, rail, rail === 1 ? lerpColor(c, K.white, 0.5) : post, 0); }
    for (const [a, z] of P) { if (a < g0 - 0.01 || z > g1 + 0.01) continue; const o = i ? over - 0.02 : 0; if (twin && z - a > 0.35) for (const e of [a, z - 0.14]) vhBox(F, e, e + 0.14, y, eave, o - 0.16, o, post, (F.c0 && a < 0.1) || (F.c1 && z > w - 0.1) ? "feb" : "fe", "f"); else vhBox(F, a, Math.min(z, a + 0.42), y, eave, o - 0.17, o, post, (F.c0 && a < 0.1) || (F.c1 && z > w - 0.1) ? "feb" : "fe", "f"); }
    const m = s.mark(); for (let j = 1; j < P.length; j++) { const a = P[j - 1][1], z = P[j][0], o = (i ? over : 0) - 0.06, e = Math.min(0.62, (z - a) * 0.32); if (a < g0 - 0.05 || z > g1 + 0.05 || eave - 0.3 < (i ? 0 : K.ky - 0.3)) continue;
      if (val === 0) for (const [p, d] of [[a, 1], [z, -1]]) sbTri(F, [p, o, eave], [p + d * e, o, eave], [p, o, eave - e], [0, 1, 0], post); else if (val === 1) sbArch(F, a, z, eave - 0.52, 0.42, eave, o, post, 5); else if (val === 2) { sbQ(F, a, z, o, eave - 0.36, eave - 0.29, post); const n = sbRound((z - a) / 0.5, 2); for (let u = 0; u < n; u++) sbQ(F, a + (z - a) * (u + 0.32) / n, a + (z - a) * (u + 0.68) / n, o, eave - 0.29, eave, post); } } s.fineFrom(m);
  }
  if (!D) vhBox(F, 0, w, y1 - 0.42, y1 - 0.25, 0, 0.1, post, "ft", "");
  if (wing) {   // the closed wing beside the galleries, under its own gable
    const V: SbRect = { a0: R.a0 + W0 + 0.01, a1: R.a0 + W1 - 0.01, n0: R.n0 + 0.02, n1: R.n0 + G + 0.05 }, H = sbFace(b, s, V, 0), base = free && D ? SB_G : y1; vhBody(K, V, base, top, c, 1, -1); for (let i = base < y1 ? 0 : 1; i < f; i++) { const y = i ? y1 + (i - 1) * fh : SB_G; vhRow(K, H, 0, H.L, H.L > 2.7 && M(11) < 0.5 ? 2 : 1, y + 0.8, 0.95, 1.65, { ...q, sill: true, hood: M(12) < 0.4 ? b.roof : undefined }); }
    if (base > SB_G && D) sbFlat(H, 0, H.L, -G, 0, y1 - 0.02, post, -1);
  }
  vhSides(K, D ? SB_G : y1, D ? (top - SB_G) / f : fh, D ? f : f - 1, c, VH_SIDE, G + 0.3);
  for (const i of K.fr) if (i) { const S = sbFace(b, s, R, i); for (let j = 1; j < f; j++) { const y = y1 + (j - 1) * fh; vhRail(S, 0.05, G, y + 0.03, -0.02, rail, rail === 1 ? K.white : post); } vhBox(S, 0.32, G, top - 0.24, top, -0.2, 0.014, post, "f"); }
  vhBox(F, g0, g1, top - 0.24, top + (k === 3 ? 0.1 : -0.02), -0.3, over, post, k === 3 ? "fut" : "fu"); if (D || f > 1) sbFlat(F, 0.012, w - 0.012, -G, 0, top - 0.015, shade(c, 0.7), -1);
  if (k === 0 || k === 5) vhPitch(K, R, top, 1.5 + M(13) * 0.7, "hip", 0.8, c); else if (k === 1) { const n = sbRound(w / 8, 1), u = w / n, h = u * (0.27 + M(13) * 0.14); for (let i = 0; i < n; i++) { vhPitch(K, vhIn(R, 0, u * i, w - u * (i + 1)), top, h, "gable", 0.7, c); vhWin(K, F, u * (i + 0.5), top + h * 0.2, 0.7, Math.min(1, h * 0.4), { crop: VH_PANES, round: M(14) < 0.5, o: 0.02 }); } }
  else if (k === 2 || (k === 4 && !wing)) {
    const h = 2 + M(13) * 0.5, ov = Math.min(0.8, F.high), wt = Math.min(1.75, h - 0.6), at = (y: number) => y * (ov + b.d / 2) / h - ov;   // (at: how far back the roof is `y` high)
    vhPitch(K, R, top, h, "eave", 0.8, c, 0.5); const n = w > 7 ? sbRound(w / 5, 2) : 1; for (let i = 0; i < n; i++) { const a = w * (i + 0.5) / n - 0.75, X: SbRect = { a0: R.a0 + a, a1: R.a0 + a + 1.5, n0: R.n0 + Math.max(0.2, Math.min(1.4, at(wt - 1.1))), n1: R.n0 + Math.min(b.d / 2, at(wt + 0.4) + 0.3) }, m = s.mark(); vhBody(K, X, top + 0.1, top + wt, c, 1, -1); vhPitch({ ...K }, X, top + wt, 0.4, "gable", 0.2, c); vhWin(K, sbFace(b, s, X, 0), 0.75, top + wt - 0.95, 0.75, 0.85, { crop: VH_PANES }); s.fineFrom(m + 30 + 12); } }
  else if (k === 3) { vhFlat(K, R, top + 0.1, 0, c); vhLip(K, top, top + 0.12, c, []); vhCrest(F, vhLine((["bell", "peak", "step", "ears"] as const)[Mi(13, 4)], 0.012, w - 0.012, top + 0.1, 1.5 + M(14) * 0.4), top + 0.1, lerpColor(c, K.white, 0.4), post, over, 0.25); const m = s.mark(); sbQ(F, w * 0.36, w * 0.64, over + 0.015, top + 0.55, top + 0.95, sh); s.fineFrom(m); }
  else { const h = 1.7, ov = Math.min(0.7, F.high); vhPitch(K, R, top, h, "eave", 0.7, c, 0.45); const V: SbRect = { a0: R.a0 + W0, a1: R.a0 + W1, n0: R.n0, n1: R.n0 + Math.min(b.d * 0.45, 1.5 * (ov + b.d * 0.45) / h - ov + 0.2) }; vhPitch(K, V, top, 1.5, "gable", 0.45, c);   // (the wing's roof ends inside the other's front slope)
    vhWin(K, sbFace(b, s, V, 0), ww / 2, top + 0.36, 0.5, 0.5, { crop: VH_PANES, o: 0.02 }); }
  if (k === 5 && f > 1) for (let i = 1; i < f; i++) { const y = y1 + (i - 1) * fh - 0.1, o = Math.min(F.high, 0.84); sbSlope(F, [g0 + 0.012, o, Math.max(SB_LOW, y - 0.3)], [g1 - 0.012, o, Math.max(SB_LOW, y - 0.3)], [g1 - 0.012, over, y + 0.12], [g0 + 0.012, over, y + 0.12], [0, 1, 1], b.roof); sbSlope(F, [g0 + 0.012, o, Math.max(SB_LOW, y - 0.3) - 0.02], [g1 - 0.012, o, Math.max(SB_LOW, y - 0.3) - 0.02], [g1 - 0.012, over, y + 0.1], [g0 + 0.012, over, y + 0.1], [0, 0, -1], shade(b.roof, 0.75)); }
  vhEntry(K, c, K.white, !D);
  if (M(15) < 0.5) { const y = y1 + 0.95, a = left ? g0 + 0.2 : g1 - w * 0.4; vhGreen(F, a, a + w * 0.36, y, over, 0.4, 0.7, b.model % 89, 0.8); }
};

// A narrow town house with its ornament in relief and bands of patterned tile. Its model picks the parapet, the windows and the tiles apart.
const vhTilerow: SbDraw = (b, _g, s, rnd) => {
  const K = vhStart(b, s, rnd), { M, Mi, R, F, w, E, D } = K, c = b.wall, f = b.floors, fh = 3.35 + M(1) * 0.4, y0 = E?.sill ?? SB_G, y1 = Math.max(y0 + 3.4 + M(2) * 0.3, K.ky + 0.2, SB_LOW + 0.1), top = y1 + (f - 1) * fh, k = Mi(3, 7), bay = Mi(4, 5), sh = b.accent, rel = vhLum(c) > 0.87 ? lerpColor(b.accent, 0xfbf6e8, 0.62) : K.white, t1 = lerpColor(b.accent, 0x2f6f9a, 0.25), t2 = 0xfaf5e6;
  // A band of patterned tile: diamonds, chequers, or a wave of half discs.
  const pat = Mi(5, 4), tiles = (a: number, z: number, y: number, h: number, o = 0.016, F = K.F) => { sbQ(F, a, z, o, y, y + h, pat === 1 ? t2 : lerpColor(t1, t2, pat === 3 ? 0.75 : 0)); const m = s.mark(), n = Math.max(2, Math.min(w > 9 ? 18 : 12, Math.round((z - a) / (h * (pat === 1 ? 0.7 : 1.2))))), p = (z - a) / n;
    for (let i = 0; i < n; i++) { const u = a + p * i, e = o + 0.012; if (pat === 0) sbSlope(F, [u + p * 0.08, e, y + h / 2], [u + p / 2, e, y + h * 0.08], [u + p * 0.92, e, y + h / 2], [u + p / 2, e, y + h * 0.92], [0, 1, 0], i % 2 ? t2 : 0xf0c65a); else if (pat === 1) sbQ(F, u, u + p, e, y + (i % 2 ? h / 2 : 0), y + (i % 2 ? h : h / 2), i % 4 < 2 ? t1 : shade(t1, 0.8)); else if (pat === 2) { sbTri(F, [u, e, y], [u + p, e, y], [u + p / 2, e, y + h], [0, 1, 0], t2); } else { sbTri(F, [u, e, y + h], [u + p, e, y + h], [u + p / 2, e, y], [0, 1, 0], t1); sbTri(F, [u + p * 0.32, e + 0.01, y + h], [u + p * 0.68, e + 0.01, y + h], [u + p / 2, e + 0.01, y + h * 0.5], [0, 1, 0], 0xf0c65a); } } s.fineFrom(m); };
  const loggia = k === 4 && f > 2, body = top - (loggia ? fh : 0), up = f - 1 - (loggia ? 1 : 0);
  if (D) { vhBody(K, vhIn(R, D + 0.012), SB_G, y1, c); const B = vhArcade(K, y1, { pitch: w > 5.6 ? 1.9 : 2.6, pw: 0.42, c, arch: M(6) < 0.75, beam: 0.5 }); for (const [a, z] of vhFree(K, B, 0.3, 1)) vhRow(K, B, a, z, sbRound((z - a) / 3, 1), y0 + 0.9, 0.9, 1.5, { sh }); vhEntry(K, c, K.white); }
  else { vhGround(K, y1, c); vhEntry(K, c, K.white, false, (b.entry?.[1] ?? 0) !== 6 ? ([0, 1, 2] as const)[Mi(6, 3)] : 0); for (const [a, z] of vhFree(K, F, 0.35, 0.95)) { const n = sbRound((z - a) / 2.3, 1); vhRow(K, F, a, z, n, y0 + 0.95, 0.9, 1.6, { sh, sill: true, round: bay === 1 }); if (M(7) < 0.6) tiles(a - 0.15, z + 0.15, SB_G + 0.05, y0 - SB_G + 0.55); } }
  if (up) vhBody(K, R, y1, body, c, up);
  tiles(0.02, w - 0.02, y1 - 0.3, 0.42, 0.02); vhBox(F, 0, w, y1 + 0.12, y1 + 0.24, 0, 0.12, rel, "ftu", "");
  const pil = M(8) < 0.6; if (pil && up) for (const a of [0.02, w - 0.36]) vhBox(F, a, a + 0.34, y1 + 0.24, body - 0.3, 0, 0.09, rel, "fe");
  const parts = w > 8.2 ? sbRound(w / 5.6, 2) : 1, wide = w;   // (a wide lot repeats the bay, as if two or three houses shared the front)
  for (let i = 0; i < up; i++) {
    const y = y1 + fh * i + 0.3, e = pil ? 0.42 : 0.2;
    for (let j = 0; j < parts; j++) { const w = wide / parts, F = parts > 1 ? sbFace(b, s, vhIn(R, 0, w * j, wide - w * (j + 1)), 0) : K.F; if (parts > 1) { F.c0 &&= j === 0; F.c1 &&= j === parts - 1; }
    if (bay === 0) vhRow(K, F, e, w - e, 2, y + 0.25, 0.95, fh - 1.4, { sh, sill: true, hood: M(9) < 0.5 ? rel : undefined });
    else if (bay === 1) vhRow(K, F, e, w - e, 3, y + 0.25, 0.85, Math.min(1.85, fh - 1.7), { round: true, sill: true, fr: rel });
    else if (bay === 2) {   // a closed glass balcony, between shutters
      const bw = Math.min(2.5, w * 0.46), a = w / 2 - bw / 2, z = a + bw, o = Math.min(0.6, F.high); vhBox(F, a, z, y - 0.1, y + 0.75, 0, o, sh, "feu", "fe"); sbPic(F, a, z, o - 0.02, y + 0.75, y + 2.5, SB_CASE, K.white, K.cell++, i); for (const [t, d] of [[a + 0.014, -1], [z - 0.014, 1]]) { sbWall(F, t, 0, t, o - 0.02, d, 0, y + 0.75, y + 2.5, 0x5a7488); } vhBox(F, a - 0.05, z + 0.05, y + 2.5, y + 2.72, 0, o + 0.05, sh, "fetu", "fe"); const m = s.mark(); for (let u = 0; u <= 3; u++) { const t = a + (bw - 0.09) * u / 3; vhBox(F, t, t + 0.09, y + 0.75, y + 2.5, o - 0.1, o, sh, "fe"); } s.fineFrom(m);
      if (w > 5.4) for (const t of [a / 2 + (pil ? 0.15 : 0), w - a / 2 - (pil ? 0.15 : 0)]) vhWin(K, F, t, y + 0.75, 0.5, 1.5, { sh: undefined, fr: rel });
    } else if (bay === 3) {   // three lights under one arch, and a small balcony
      const bw = Math.min(2.8, w * 0.5), a = (w - bw) / 2; for (let u = 0; u < 3; u++) vhWin(K, F, a + bw * (u + 0.5) / 3, y + 0.05, bw / 3 - 0.16, fh - (u === 1 ? 1.4 : 1.7), { round: true, fr: rel }); for (const d of [0, 1]) sbQ(F, d ? a + bw + 0.1 : a - 0.65, d ? a + bw + 0.65 : a - 0.1, 0.034, y, y + 2.2, sh); vhBox(F, a - 0.3, a + bw + 0.3, y - 0.2, y - 0.02, 0, 0.6, rel, "fetu"); vhRail(F, a - 0.25, a + bw + 0.25, y - 0.02, 0.57, 0, M(10) < 0.5 ? 0x3d4a50 : K.white, 0.55, 0.9);
    } else { vhWin(K, F, w * (M(10) < 0.5 ? 0.32 : 0.68), y + 0.1, 1.25, fh - 1.3, { sh, hood: rel }); const t = w * (M(10) < 0.5 ? 0.78 : 0.22); vhWin(K, F, t, y + 0.8, 0.7, 1.2, { round: true, fr: rel, sill: true }); tiles(t - 0.5, t + 0.5, y + 0.12, 0.45, 0.016, F); } }
    if (i < up - 1) { if (M(11) < 0.5) tiles(e, w - e, y1 + fh * (i + 1) - 0.22, 0.34); else vhBox(F, 0, w, y1 + fh * (i + 1) - 0.1, y1 + fh * (i + 1) + 0.06, 0, 0.08, rel, "ftu", ""); }
  }
  if (up) vhSides(K, y1, fh, up, c); for (const q of K.fr) if (q) vhBox(sbFace(b, s, R, q), 0, K.d, y1 - 0.3, y1 + 0.12, 0, 0.036, t1, "f");
  if (loggia) {
    const y = body, B = vhIn(R, 1.7), G = vhDim(K, B, y, top, c), n = Math.max(3 + Mi(12, 2), Math.round(w / 2.6)), pw = 0.3, p = (w - pw) / n; vhBody(K, B, y, top, c); vhEnds(K, 1.7, y, top, c); sbFlat(F, 0.012, w - 0.012, -1.7, 0, y + 0.012, 0xd9b48c); vhRow(K, G, 0.2, w - 0.2, sbRound(w / 3.2, 2), y + 0.1, 1, 2.1, { crop: VH_FRENCH });
    for (let i = 0; i <= n; i++) vhBox(F, p * i, p * i + pw, y, top, -0.3, 0, rel, (!i && F.c0) || (i === n && F.c1) ? "feb" : "fe", "f"); sbFlat(F, 0.012, w - 0.012, -1.7, 0, top - 0.01, shade(c, 0.8), -1); vhPast(F, p + pw, -0.01, top - 0.45, top, c); for (let i = 0; i < n; i++) { const a = p * i + pw, z = p * (i + 1), r = Math.min(0.7, (z - a) / 2); sbArch(F, a, z, top - 0.45 - r, r, top, 0, c, 5); vhRail(F, a, z, y, -0.08, 0, K.white, 0, 0.85); } vhPitch(K, R, top, 1.3, "eave", 0.75, c, 0.4);
  } else if (k === 4) { vhPitch(K, R, top, 1.6, "eave", 0.8, c, 0.4); const m = s.mark(); for (let i = 0, n = sbRound(w / 0.8, 4); i < n; i++) vhBox(F, w * (i + 0.5) / n - 0.06, w * (i + 0.5) / n + 0.06, top - 0.3, top - 0.03, 0, 0.6, K.white, "feu"); s.fineFrom(m); }
  else {
    const h = 1.7 + M(12) * 0.6; vhFlat(K, R, top, 0.4, c); vhBox(F, 0, w, top - 0.12, top + 0.1, 0, 0.3, rel, "ftu"); tiles(0.05, w - 0.05, top - 0.5, 0.36);
    if (k === 0 || k === 1 || k === 3 || k === 5) { const kind = (["bell", "step", "bell", "peak", "bell", "ears"] as const)[k]; for (let j = 0; j < parts; j++) vhCrest(F, vhLine(kind, Math.max(0.012, w * j / parts), Math.min(w - 0.012, w * (j + 1) / parts), top + 0.1, h), top + 0.1, c, rel); const m = s.mark(), y = top + 0.1 + h * (k === 5 ? 0.4 : 0.5); for (let j = 0; j < parts; j++) { const t = w * (j + 0.5) / parts; if (M(13) < 0.5) { for (let i = 0; i < 6; i++) { const u = Math.PI * i / 3, v = Math.PI * (i + 1) / 3; sbTri(F, [t, 0.045, y], [t + Math.cos(u) * 0.42, 0.045, y + Math.sin(u) * 0.42], [t + Math.cos(v) * 0.42, 0.045, y + Math.sin(v) * 0.42], [0, 1, 0], i % 2 ? t1 : 0xf0c65a); } } else tiles(t - 0.8, t + 0.8, y - 0.24, 0.44, 0.045); } s.fineFrom(m); }
    else if (k === 2) { const n = sbRound((w - 0.6) / 0.36, 6, 26); vhBox(F, 0, w, top + 0.1, top + 0.24, -0.25, 0.02, rel, "ft"); const m = s.mark(); for (let i = 0; i < n; i++) { const a = 0.35 + (w - 0.7) * (i + 0.28) / n, z = 0.35 + (w - 0.7) * (i + 0.72) / n; sbQ(F, a, z, -0.06, top + 0.24, top + 0.95, rel); sbTri(F, [a, -0.07, top + 0.24], [z, -0.07, top + 0.24], [(a + z) / 2, -0.07, top + 0.95], [0, -1, 0], shade(rel, 0.92)); } s.fineFrom(m); vhBox(F, 0, w, top + 0.95, top + 1.12, -0.25, 0.05, rel, "ftub"); for (const t of [0.02, w / 2 - 0.2, w - 0.42]) { vhBox(F, t, t + 0.4, top + 0.1, top + 1.3, -0.35, 0.06, rel, "febt"); const [x, z] = sbPt(F, t + 0.2, -0.14), q = s.mark(); s.cone(x, top + 1.65, z, 0.2, 0.7, rel, 5); s.fineFrom(q); } }
    else { vhBox(F, 0, w, top + 0.1, top + 0.85, -0.3, 0, c, "fbt"); const n = sbRound(w / 1.7, 2, 4); for (let i = 0; i <= n; i++) { const t = (w - 0.36) * i / n; vhBox(F, t, t + 0.36, top + 0.85, top + 1.45, -0.33, 0.04, rel, "fet"); } tiles(0.1, w - 0.1, top + 0.3, 0.34); vhPergola(K, vhIn(R, 1, 0.4, 0.4, K.d - 4), top, 2.4, K.white); }
  }
};

// ---- shade and leaves ------------------------------------------------------------------------------------
const VH_HONEY = 0xd9b074, VH_POPS = [0xe9b23a, 0xe2694a, 0x2f8f9a, 0x7dbb8a];
// A sun screen over t0..t1 and y0..y1 on the plane `o`: a grid (0), blocks laid with gaps (1), fins (2), diamonds (3) or louvres (4), about `cell` apart. From afar it is a sheet of its middle tone.
function vhScreen(F: SbFace, t0: number, t1: number, y0: number, y1: number, o: number, kind: number, c: number, cell = 0.5, dark = 0x65737a) {
  const w = t1 - t0, h = y1 - y0, n = Math.max(2, Math.round(w / cell)), m = Math.max(1, Math.round(h / cell)), p = w / n, q = h / m, e = o + 0.022;
  sbQ(F, t0, t1, o, y0, y1, kind === 3 ? c : lerpColor(c, dark, 0.52)); const k = F.s.mark();
  if (kind === 0 || kind === 2) for (let i = 0; i <= n; i++) { const t = Math.min(t1 - 0.1, Math.max(t0, t0 + p * i - 0.05)); sbQ(F, t, Math.min(t1, t + (kind === 2 ? p * 0.42 : 0.1)), e, y0, y1, c); }
  if (kind === 0 || kind === 4) for (let j = 0; j <= m; j++) { const y = Math.min(y1 - 0.1, Math.max(y0, y0 + q * j - 0.05)); sbQ(F, t0, t1, e + 0.012, y, y + (kind === 4 ? q * 0.45 : 0.1), c); }
  if (kind === 1) for (let j = 0; j < m; j++) for (let i = j % 2; i < n; i += 2) sbQ(F, t0 + p * i, t0 + p * (i + 1), e, y0 + q * j, y0 + q * (j + 1), c);
  if (kind === 3) for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const t = t0 + p * (i + 0.5), y = y0 + q * (j + 0.5); sbSlope(F, [t - p * 0.36, e, y], [t, e, y - q * 0.36], [t + p * 0.36, e, y], [t, e, y + q * 0.36], [0, 1, 0], shade(dark, 0.85)); }
  F.s.fineFrom(k);
}
// A roof sheet `th` thick that follows `pts` ([t, y] from left to right) across the front of R and runs to its back: a folded, tilted, waved or butterfly roof.
// The wall under it, from `yb` up, is filled in `wall`.
function vhProfile(K: VhKit, R: SbRect, pts: VhLine, th: number, ov: number, c: number, yb = 0, wall = K.white, under = shade(c, 0.8)) {
  const F = sbFace(K.b, K.s, R, 0), D = R.n1 - R.n0, o = Math.min(ov, Math.min(...pts.map((p) => p[1])) >= SB_LOW ? F.high : Math.max(0.03, F.low)), s = K.s;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [t0, a] = pts[i], [t1, z] = pts[i + 1]; sbSlope(F, [t0, o, a + th], [t1, o, z + th], [t1, -D, z + th], [t0, -D, a + th], [0, 0, 1], a > z ? shade(c, 0.94) : c); sbSlope(F, [t0, o, a], [t1, o, z], [t1, o, z + th], [t0, o, a + th], [0, 1, 0], c);
    const m = s.mark(); if (o > 0.05 || !yb) sbSlope(F, [t0, o, a], [t1, o, z], [t1, yb ? 0 : -D, z], [t0, yb ? 0 : -D, a], [0, 0, -1], under); s.fineFrom(m);
    if (yb && Math.max(a, z) > yb + 0.02) for (const [e, d] of [[0, 1], [-D, -1]]) { sbSlope(F, [t0, e, yb], [t1, e, yb], [t1, e, Math.max(yb, z) + (e ? th : 0)], [t0, e, Math.max(yb, a) + (e ? th : 0)], [0, d, 0], wall); }
  }
  const m = s.mark(), [t0, a] = pts[0], [t1, z] = pts[pts.length - 1]; if (yb) sbFlat(F, t0, t1, -D, 0, yb + 0.004, under, -1); if (yb && o > 0.05) for (const [t, y, d] of [[t0, a, 1], [t1, z, -1]]) if (y > yb + 0.3) sbWall(F, t, 0, t, o, d, 0, yb, y, shade(wall, 0.9)); sbWall(F, t0, -D, t0, o, -1, 0, yb || a, a + th, wall); sbWall(F, t1, -D, t1, o, 1, 0, yb || z, z + th, wall); s.fineFrom(m);
}
const vhWave = (t0: number, t1: number, y: number, h: number, n: number, m = 4): [number, number][] => Array.from({ length: n * m + 1 }, (_, i) => [t0 + (t1 - t0) * i / (n * m), y + h * Math.sin(Math.PI * (i % m) / m)]);
const vhFold = (t0: number, t1: number, y: number, h: number, n: number): [number, number][] => Array.from({ length: 2 * n + 1 }, (_, i) => [t0 + (t1 - t0) * i / (2 * n), y + (i % 2 ? h : 0)]);
// A sheet of glass over `floors` storeys, in pale frames.
function vhGlass(K: VhKit, F: SbFace, t0: number, t1: number, o: number, y0: number, fh: number, floors: number, bay: number, frame = K.white, v = 3, spandrel = 0.28) {
  if (t1 - t0 < 0.3) return; const n = sbRound((t1 - t0) / bay, 1, floors > 1 ? 14 : 6), p = (t1 - t0) / n, s = K.s; sbQ(F, t0, t1, o, y0, y0 + fh * floors, 0xffffff, sbVar(FACADE.CURTAIN, v) + (K.b.year > 1985 ? FACADE_PALE_GLASS : 0), K.cell, n, 0, floors); K.cell += n;
  if (spandrel) for (let f = 1; f < floors; f++) sbQ(F, t0, t1, o + 0.014, y0 + fh * f - spandrel, y0 + fh * f + 0.05, frame);
  const m = s.mark(); for (let i = 0; i <= n; i++) { const t = Math.min(t1 - 0.08, Math.max(t0, t0 + p * i - 0.04)); sbQ(F, t, t + 0.08, o + 0.027, y0, y0 + fh * floors, frame); } s.fineFrom(m);
}
// The ground floor of a block of flats up to y1: an open one on posts, or a wall of shop windows or flats' windows, with a plain band over them.
function vhBase(K: VhKit, y1: number, c: number, o: { round?: boolean; pitch?: number; back?: number; honey?: boolean } = {}) {
  const { b, s, R, F, M, Mi } = K, shop = b.shop > 0;
  if (K.D) {
    const back = o.back ?? c; vhBody(K, vhIn(R, K.D + 0.012), SB_G, y1, back); const B = vhArcade(K, y1, { pitch: o.pitch ?? 3.8, pw: 0.42, c, round: o.round, beam: 0.55, ceil: shade(o.honey ? VH_HONEY : c, 0.74) });
    for (const [a, z] of vhFree(K, B, 0.3, 1)) { const n = sbRound((z - a) / 3.6, 1); for (let i = 0; i < n; i++) { const t0 = a + (z - a) * i / n + 0.08, t1 = a + (z - a) * (i + 1) / n - 0.08; if (shop) sbPic(B, t0, t1, 0.02, SB_G + 0.05, y1 - 0.95, sbShopGlass(b.shop + (i >> 1)), 0xffffff, K.cell++); else if ((i + b.model) % 3) sbPic(B, t0, t1, 0.02, SB_G + 0.05, y1 - 0.95, SB_GLASS, 0xffffff, K.cell++); else if (t1 - t0 > 0.8) vhScreen(B, t0, t1, SB_G + 0.05, y1 - 0.95, 0.02, Mi(40, 4), K.white, 0.55); } }
    for (const q of K.fr) if (q) { const S = sbFace(b, s, R, q), n = sbRound((S.L - K.D - 0.6) / 4, 1); for (let i = 0; i < n; i++) { const p = (S.L - K.D - 0.6) / n, t = K.D + 0.3 + p * i; sbPic(S, t + 0.3, t + p - 0.3, 0.02, SB_G + (shop ? 0.1 : 0.9), y1 - 0.9, shop ? sbShopGlass(b.shop + 1) : SB_FOUR, 0xffffff, K.cell++); } }
    vhEntry(K, back, K.white); return;
  }
  gnGround(b, s, R, SB_G, y1, c, K.fr, 0.41, FACADE.PUNCHED); const look = (["shop", "shop", "lobby"] as const)[Mi(41, 3)], home = b.year < 1970 ? "window" as const : M(42) < 0.5 ? "tall" as const : "window" as const;
  for (const q of K.fr) avBase(b, sbFace(b, s, R, q), { y1, head: Math.min(3.25, y1 - SB_G - 0.7), pitch: shop ? 4 + M(43) : 3.4 + M(43), pier: 0.4, rec: 0.35, c, entry: "plain", mat: "stucco", fill: () => (shop ? look : home) });
}
// What stands on a flat roof of these years, behind the head of the stair tower at `st` (its t0, its t1 and its depth, on the building's own front) where the two would meet.
function vhCap(K: VhKit, R: SbRect, y: number, k: number, c: number, st?: readonly [number, number, number]) {
  const { b, s, M } = K, F = sbFace(b, s, R, 0), L = F.L, D = R.n1 - R.n0, meets = (t0: number, t1: number) => !!st && t1 > st[0] + K.R.a0 - R.a0 - 0.3 && t0 < st[1] + K.R.a0 - R.a0 + 0.3;
  const at = (n0: number, a0: number, a1: number, n1: number) => vhIn(R, st && meets(a0, L - a1) ? Math.max(n0, st[2] + 0.5) : n0, a0, a1, n1), P = at(2.2, Math.min(2, L * 0.12), Math.min(2, L * 0.12), 2), H = at(3.2, L * 0.24, L * (0.2 + M(70) * 0.2), 3);
  if (D < 8 || L < 6) return;
  if (k === 0) { vhBody(K, P, y, y + 2.2, c, 1, -1); vhSlab(K, P, y + 2.2, 0.22, 0.4, K.white, K.white); const m = s.mark(); sbPic(sbFace(b, s, P, 0), 0.5, L * 0.5, 0.02, y + 0.4, y + 1.8, SB_FOUR, 0xffffff, K.cell++); s.fineFrom(m); }
  else if (k === 1) { const Q = at(0.9, L * 0.08, L * (0.25 + M(71) * 0.2), 1); vhPergola(K, { ...Q, n1: Math.min(Q.n1, Q.n0 + 4.1) }, y, 2.1, b.year > 1985 ? VH_HONEY : K.white); }
  else if (k === 2) { const n = sbRound(L / 5, 2, 5), Q = at(1.6, L * 0.12, L * 0.12, 3); vhBody(K, Q, y, y + 1.3, shade(c, 0.95), 1, -1); vhProfile(K, Q, vhWave(0, L * 0.76, y + 1.3, 1.2, n), 0.16, 0.35, K.white, y + 1.3, lerpColor(b.accent, K.white, 0.6)); }
  else if (k === 3) { const Q = at(1.4, L * 0.1, L * 0.35, 3), q = L * 0.55; vhBody(K, vhIn(Q, 0.02, q * 0.16, q * 0.16), y, y + 1.7, c, 1, -1); vhProfile(K, vhIn(Q, 0, q * 0.1, q * 0.1), [[0, y + 2.7], [q * 0.35, y + 1.7], [q * 0.8, y + 3]], 0.18, 0.35, K.white, y + 1.7, lerpColor(b.accent, K.white, 0.6)); }
  else {   // (With a house on the lawn, its trees stand in a row before it.)
    const m = s.mark(), house = M(72) < 0.6, n = sbRound(L / 6, 1, 3); gnLawn(b, s, vhIn(R, 0.35, 0.35, 0.35, 0.35), y, 0, 2.8, b.model);
    for (let i = 0; i < n; i++) { const t = 1.55 + (L - 3.1) * (i + 0.2 + 0.6 * M(73 + i)) / n, tower = st && meets(t - 1, t + 1); if (!house || !tower) gnTree(b, s, R.a0 + t, R.n0 + (house ? 1.6 : (tower ? st[2] + 1.4 : 1.6) + (D - (tower ? st[2] + 3 : 3.2)) * M(76 + i)), y, 2.8 * (0.7 + 0.3 * M(79 + i)), b.model + i); }
    s.fineFrom(m + 6); if (house) { vhBody(K, H, y, y + 2.5, c, 1, -1); vhFlat(K, H, y + 2.5, 0, c); } }
}

// ---- the Harbor Board's years ------------------------------------------------------------------------------
// A modern house behind a wall of pierced blocks: a planted court or a carport on one side of its hall, thin roofs on slim posts. Its model picks the roof's
// shape, the court, and which part has an upper floor.
const vhPatiohouse: SbDraw = (b, _g, s, rnd) => {
  const K = vhStart(b, s, rnd), { M, Mi, R, F, w, D, E } = K, c = b.wall, left = K.door > w / 2, k = Mi(3, 6), two = b.floors > 1, back = 3.4, h1 = Math.max(3.1 + M(1) * 0.35, (E?.top ?? 2.6) + 0.45), y1 = SB_G + h1, col = b.accent, warm = M(4) < 0.4 ? 0xd8a878 : M(4) < 0.7 ? lerpColor(col, c, 0.35) : K.white;
  // The hall's stretch, from the end near the door to past it, and the open side.
  const g = (E?.lane ?? 0.7) + 0.5, more = M(5) * Math.max(0, w * 0.55 - (left ? w - K.door + g : K.door + g)), h0 = left ? Math.max(2.4, K.door - g - more) : 0, hz = left ? w : Math.min(w - 2.4, K.door + g + more), s0 = left ? 0 : hz, s1 = left ? h0 : w, open = s1 - s0, car = M(6) < 0.4 && open > 2.9;
  const slim = (d: number) => (back - d < 2.6 ? -1 : FACADE.RESIDENTIAL);   // (a side as short as that has no room for a window)
  const Q = vhIn(R, back), C = vhDim(K, vhIn(Q, 0, s0, w - s1), SB_G, y1, c, 0.6), H: SbRect = { a0: R.a0 + h0, a1: R.a0 + hz, n0: R.n0, n1: R.n0 + back + 0.02 }, HF = sbFace(b, s, H, 0), hw = hz - h0, dt = K.door - h0;
  vhBody(K, Q, SB_G, y1, c, 1);
  if (D) { const d = Math.min(D, back); vhBody(K, vhIn(H, d + 0.012), SB_G, y1, c, 1, slim(d)); const B = vhDim(K, vhIn(H, d + 0.012), SB_G, y1, warm, 0.5); for (const [a, z] of [[0.25, dt - g + 0.2], [dt + g - 0.2, hw - 0.25]]) if (z - a > 0.7) sbPic(B, a, z, 0.02, SB_G + 0.1, y1 - 0.5, SB_GLASS, 0xffffff, K.cell++); sbFlat(HF, 0.01, hw - 0.01, -d, 0, SB_G + 0.012, 0xb9b1a0); for (const [t, q] of [[0.012, 1], [hw - 0.012, -1]]) sbWall(HF, t, -d, t, 0, q, 0, SB_G, y1, shade(c, 0.88)); for (const [t, q] of [[0.004, -1], [hw - 0.004, 1]]) sbWall(HF, t, -d, t, 0, q, 0, SB_G, y1, c); }
  else {
    const X = entryCut(b); if (X) { gnGround(b, s, H, SB_G, y1, c, [0], 0.06); sbCutWall(b, HF, 0, hw, SB_G, y1, c); } else vhBody(K, H, SB_G, y1, c);
    const m = s.mark(); for (const [a, z] of [[0.3, K.keep[0] - h0 - 0.2], [K.keep[1] - h0 + 0.2, hw - 0.3]]) if (z - a > 0.6) { if (M(7) < 0.45) vhScreen(HF, a, z, SB_G + 0.5, y1 - 0.4, 0.014, Mi(8, 5), K.white); else if (z - a > 1.4) for (let i = 0, n = sbRound((z - a) / 3.6, 1); i < n; i++) sbPic(HF, a + (z - a) * i / n + (i ? 0.15 : 0), a + (z - a) * (i + 1) / n - (i < n - 1 ? 0.15 : 0), 0.02, SB_G + 1.4, y1 - 0.55, SB_FOUR, 0xffffff, K.cell++); else sbQ(HF, a, z, 0.014, SB_G, y1, warm); } s.fineFrom(m + 6);
  }
  vhEntry(K, c, K.white);
  // The open side: paving, a wall of glass at its back, and across the front a screen or slim posts.
  sbFlat(F, s0 + 0.012, s1 - 0.012, -back, -0.01, SB_G + 0.015, car ? 0xb9b3a6 : 0x7fae62); sbPic(C, 0.3, open - 0.3, 0.02, SB_G + 0.1, y1 - 0.55, SB_GLASS4, 0xffffff, K.cell); K.cell += 2;
  const e = left ? 0 : 1; if (b.flank[e] !== "street") { const t = e ? w - 0.012 : 0.012, q = e ? -1 : 1; sbWall(F, t, -back, t, 0, q, 0, SB_G, y1 - 0.5, shade(c, 0.9)); sbWall(F, t - q * 0.004, -back, t - q * 0.004, 0, -q, 0, SB_G, y1 - 0.5, c); }
  const sh = car ? 0 : 1.9 + M(9) * 0.4, kind = Mi(10, 5), full = !car && M(11) < 0.3;
  if (!car) {
    const yt = full ? y1 : SB_G + sh; vhScreen(F, s0 + 0.05, s1 - 0.05, SB_G + 0.35, yt - (full ? 0.3 : 0), -0.05, kind, K.white, 0.46); vhBox(F, s0, s1, SB_G, SB_G + 0.35, -0.25, 0, c, "ft"); sbWall(F, s0 + 0.05, -0.22, s1 - 0.05, -0.22, 0, -1, SB_G, yt, K.white); vhBox(F, s0, s1, yt - (full ? 0.3 : 0), yt + (full ? 0 : 0.1), -0.25, 0, K.white, "ft");
    for (const q of K.fr) if (q === (left ? 1 : 2)) { const S = sbFace(b, s, R, q); vhScreen(S, 0.05, back, SB_G + 0.35, SB_G + sh, -0.05, kind, K.white, 0.5); vhBox(S, 0, back, SB_G, SB_G + 0.35, -0.25, 0, c, "f"); }
    const m = s.mark(), [a, n] = [R.a0 + s0 + open * (0.35 + M(12) * 0.3), R.n0 + 1.7]; gnTree(b, s, a, n, SB_G, full ? 2.8 : 4.4 + M(13), b.model); s.fineFrom(m + 0); if (!full) vhGreen(F, s0 + 0.1, s0 + open * 0.55, SB_G + sh + 0.1, -0.02, 0.35, 0.6, b.model % 91);
  }
  // The roofs. Over the court there are only beams, unless a deep roof covers all.
  const cover = car || full || M(14) < 0.35, base = cover ? R : Q, up = two ? { ...(M(15) < 0.6 === left ? { a0: R.a0, a1: R.a0 + Math.max(w * 0.55, left ? s1 + 1 : hz) } : { a0: R.a0 + Math.min(w * 0.45, left ? h0 : s0 - 1), a1: R.a1 }), n0: R.n0 + 0.01, n1: R.n1 } : null;
  const roofAt = (P: SbRect, y: number, kk: number) => {
    const L = P.a1 - P.a0, wall = K.white, ov = 0.7, l = b.flank[0] === "street" && P.a0 < R.a0 + 0.02 ? -0.5 : 0.012, r = L + (b.flank[1] === "street" && P.a1 > R.a1 - 0.02 ? 0.5 : -0.012), deck = b.roof;
    if (kk === 0) vhSlab(K, P, y, 0.24, ov, K.white, lerpColor(deck, K.white, 0.6));
    else if (kk === 1) vhProfile(K, P, [[l, y + 1.15], [l + (r - l) * (left ? 0.36 : 0.64), y + 0.05], [r, y + 1.05]], 0.18, ov, K.white, y, warm);
    else if (kk === 2) vhProfile(K, P, [[l, y + 0.02], [(l + r) / 2, y + Math.min(1.7, L * 0.16)], [r, y + 0.02]], 0.2, ov, lerpColor(deck, K.white, 0.25), y, warm);
    else if (kk === 3) vhProfile(K, P, vhFold(l, r, y + 0.02, 0.85, sbRound(L / 2.6, 2)), 0.14, ov, K.white, y, warm);
    else if (kk === 4) vhProfile(K, P, vhWave(l, r, y + 0.02, 0.8, sbRound(L / 3.4, 2)), 0.14, ov, K.white, y, warm);
    else vhProfile(K, P, left ? [[l, y + 1.5], [r, y + 0.04]] : [[l, y + 0.04], [r, y + 1.5]], 0.2, ov, K.white, y, warm);
  };
  if (!cover) { vhSlab(K, vhIn(H, 0, b.flank[0] === "street" ? 0 : 0.02, b.flank[1] === "street" ? 0 : 0.02), y1, 0.2, 0.44, K.white, K.white); const m = s.mark(); for (let i = 0, n = sbRound(open / 1, 2); i < n; i++) { const t = s0 + open * (i + 0.5) / n; vhBox(F, t - 0.06, t + 0.06, y1 - 0.02, y1 + 0.2, -back, 0.3, K.white, "fetu"); } vhBox(F, s0, s1, y1 - 0.2, y1 - 0.02, -0.12, 0, K.white, "fu"); s.fineFrom(m); }
  if (cover && !two) { const n = sbRound(open / 3, 1), m = s.mark(); for (let i = left ? 0 : 1; i < n + (left ? 0 : 1); i++) { const t = Math.min(w - 0.14, Math.max(0.03, s0 + open * i / n)); vhBox(F, t, t + 0.11, SB_G, y1, -0.14, -0.03, K.white, "fe"); } s.fineFrom(m + 12); }
  if (!up) roofAt(base, y1, k);
  else {   // an upper floor over part, standing out over the front, with a screen or a balcony
    vhSlab(K, base, y1, 0.22, 0.12, K.white, lerpColor(b.roof, K.white, 0.6)); const y = y1 + 0.22, h = 2.9, G = sbFace(b, s, up, 0), L = G.L, o = Math.min(0.5, y - 0.24 >= SB_LOW ? G.high : G.low - 0.02); vhBody(K, vhIn(up, 0.9), y, y + h, c, 1); vhDim(K, vhIn(up, 0.9), y, y + h, warm, 0.6); vhGlass(K, sbFace(b, s, vhIn(up, 0.86), 0), 0.4, L - 0.4, 0, y + 0.05, h - 0.4, 1, 1.8, K.white, 3, 0);
    vhBox(G, 0, L, y - 0.24, y + 0.02, -0.92, o, K.white, "futlr"); vhBox(G, 0, L, y + h - 0.22, y + h, -0.92, o, K.white, "fu"); for (const t of [0, L - 0.2]) vhBox(G, t, t + 0.2, y + 0.02, y + h - 0.22, -0.9, o, c, "fe", "fe"); const t0 = 0.2 + (M(16) < 0.5 ? 0 : L * 0.42), t1 = t0 + (L - 0.4) * 0.55; vhScreen(G, t0, t1, y + 0.02, y + h - 0.22, o - 0.08, (kind + 2) % 5, K.white, 0.5); vhRail(G, t0 > 1 ? 0.2 : t1, t0 > 1 ? t0 : L - 0.2, y + 0.02, o - 0.03, 2, K.white);
    const n = sbRound(L / 4, 1), m = s.mark(); for (let i = 0; i <= n; i++) { const t = Math.min(L - 0.2, Math.max(0.1, L * i / n)) + up.a0 - R.a0; if (t > s0 && t < s1) vhBox(F, t, t + 0.13, SB_G, y1, -0.16, -0.03, K.white, "fe"); } s.fineFrom(m + 12); roofAt(up, y + h, k);
    if (up.a1 - up.a0 < w - 2) { const T = up.a0 < R.a0 + 0.1 ? { ...R, a0: up.a1 } : { ...R, a1: up.a0 }, m2 = s.mark(); gnLawn(b, s, vhIn(T, cover ? 0.4 : back + 0.3, 0.3, 0.3, 0.3), y, 1, 1.8, b.model); s.fineFrom(m2 + 6); }
  }
  for (const q of K.fr) if (q) { const S = sbFace(b, s, R, q), n = sbRound((S.L - back) / 4, 1); for (let i = 0; i < n; i++) { const p = (S.L - back - 0.6) / n; sbPic(S, back + 0.4 + p * i, back + p * (i + 1), 0.02, SB_G + 0.9, y1 - 0.6, SB_FOUR, 0xffffff, K.cell++); } }
};

// White flats behind a sun screen. Its model picks the screen: a deep grid, pierced panels in a chequer, slanting fins, coloured shutters, bays turned from
// the sun, or shelves of louvres. It also picks a stair behind blocks, and what the roof carries.
const vhScreenflats: SbDraw = (b, _g, s, rnd) => {
  const K = vhStart(b, s, rnd), { M, Mi, R, w } = K, c = b.wall, k = Mi(3, 6), up = b.floors - 1, fh = 3 + M(1) * 0.2, y1 = SB_G + 4 + M(2) * 0.3, top = y1 + up * fh, rec = 0.95, pop = b.accent, warm = lerpColor(pop, 0xffffff, 0.6), cols = [pop, K.white, VH_POPS[Mi(4, 4)], lerpColor(pop, 0xffffff, 0.5)];
  vhBase(K, y1, M(5) < 0.7 ? c : lerpColor(c, pop, 0.3), { round: M(6) < 0.6, back: M(7) < 0.5 ? warm : c }); gnBody(b, s, R, y1, top, k === 0 || k === 5 ? warm : c, K.fr, rec, FACADE.APARTMENT, up);
  vhEnds(K, rec, y1, top, c); vhLip(K, top, top + 0.14, c, K.fr); const sw = w > 11.5 && M(8) < 0.65 ? 2.5 : 0, end = Mi(9, 3), at = end === 0 ? 0.022 : end === 1 ? w - sw - 0.022 : Math.max(0.05, Math.min(w - sw - 0.05, w * 0.64));
  for (const q of K.fr) {
    const F = sbFace(b, s, R, q), L = F.L, st = q ? 0 : sw, spans: [number, number][] = st ? ([[0, at], [at + st, L]] as [number, number][]).filter(([a, z]) => z - a > 1) : [[0, L]];
    vhDoors(K, F, L, y1, fh, up, -rec + 0.02, k === 2 || k === 3 ? 0 : 1, k === 0 || k === 5 ? shade(warm, 0.9) : c); vhPast(F, rec, -rec + 0.02, y1, top, c); if (q) vhRear(F, rec, y1, top, c);
    for (let f = 0; f <= up; f++) { const y = y1 + fh * f; if (k === 2 && f && f < up) continue; vhBox(F, 0, L, y - (f === up ? 0.25 : 0.13), y + (f ? 0.13 : 0.1), -rec, f === up || !f ? 0.1 : 0, K.white, f === up ? "fut" : "ftu"); }
    if (k !== 2 && k !== 4) for (let f = 1; f <= up; f++) sbQ(F, 0.02, L - 0.02, -rec + 0.034, y1 + fh * f - 0.55, y1 + fh * f - 0.13, shade(c, 0.6));
    for (const [a, z] of spans) {
      const r = z - a, B = (n: number, i: number) => a + r * i / n;
      if (k === 0) { const n = sbRound(r / (1.9 + M(10) * 1.5), 2), t = 0.24, mid = M(11) < 0.6; for (let i = 0; i <= n; i++) { const x = Math.min(L - t - 0.03, Math.max(0.03, B(n, i) - t / 2)); vhBox(F, x, x + t, y1 + 0.1, top - 0.25, -rec, 0.014, K.white, "fe", "f"); } if (mid) for (let f = 0; f < up; f++) vhBox(F, a, z, y1 + fh * f + 0.95, y1 + fh * f + 1.05, -0.5, -0.02, K.white, "fut"); const m = s.mark(); for (let i = 0; i < n; i++) if (M(100 + i) < 0.4) sbQ(F, B(n, i) + t / 2, B(n, i + 1) - t / 2, -0.35, y1 + fh * Mi(120 + i, up) + 0.13, y1 + fh * Mi(120 + i, up) + 0.95, cols[i % 3]); s.fineFrom(m); }
      else if (k === 1) { const n = sbRound(r / 3.1, 2), kind = [0, 1, 3][Mi(10, 3)]; for (let f = 0; f < up; f++) for (let i = 0; i < n; i++) { const y = y1 + fh * f + 0.13, t0 = Math.max(0.02, B(n, i)), t1 = Math.min(L - 0.02, B(n, i + 1)); if ((i + f) % 2) { vhScreen(F, t0, t1, y, y + fh - 0.26, -0.06, kind, K.white, Math.max(0.72, Math.sqrt(w * up) / 8) * (q ? 1.4 : 1)); if ((F.c0 && t0 < 0.1) || (F.c1 && t1 > L - 0.1)) sbWall(F, t0, -0.07, t1, -0.07, 0, -1, y, y + fh - 0.26, shade(K.white, 0.8)); } else vhBox(F, t0, t1, y, y + 0.9, -0.12, -0.03, i % 4 ? K.white : pop, "ft"); } }
      else if (k === 2) { const n = sbRound(r / 0.95, 4), dir = M(10) < 0.5 ? 1 : -1; for (let i = 0; i < n; i++) { const x = B(n, i + 0.5), u = x - 0.17 * dir, v = x + 0.17 * dir, fin = lerpColor(pop, 0xffffff, 0.3), col = M(11) < 0.5 ? (i % 5 === 2 ? fin : K.white) : lerpColor(K.white, fin, 0.75 * Math.abs(2 * i / (n - 1) - 1)); sbWall(F, u, -0.55, v, -0.02, dir * -0.8, 0.4, y1 + 0.1, top - 0.25, col); const m = s.mark(); sbWall(F, u + 0.06 * dir, -0.55, v + 0.06 * dir, -0.02, dir * 0.8, -0.4, y1 + 0.1, top - 0.25, shade(col, 0.8)); sbWall(F, v, -0.02, v + 0.06 * dir, -0.02, 0, 1, y1 + 0.1, top - 0.25, col); s.fineFrom(m); } for (let f = 1; f < up; f++) vhBox(F, a, z, y1 + fh * f - 0.12, y1 + fh * f + 0.12, -rec, -0.6, K.white, "fu"); }
      else if (k === 3) { const n = sbRound(r / Math.max(1.25, w / 14), 3); for (let f = 0; f < up; f++) { const y = y1 + fh * f + 0.13; vhRail(F, Math.max(0.03, a), Math.min(L - 0.03, z), y, -0.03, 2, K.white, 0, 0.9); for (let i = 0; i < n; i++) if (M(100 + f * 13 + i) < 0.42) { const t0 = B(n, i) + 0.03, t1 = B(n, i + 1) - 0.03, col = cols[Mi(200 + f * 7 + i, 3)]; sbQ(F, Math.max(0.02, t0), t1, -0.16, y, y + fh - 0.27, col); const m = s.mark(); if ((F.c0 && t0 < 0.1) || (F.c1 && t1 > L - 0.1)) sbWall(F, Math.max(0.02, t0), -0.17, t1, -0.17, 0, -1, y, y + fh - 0.27, shade(col, 0.8)); for (const u of [0.3, 0.7]) sbQ(F, Math.max(0.02, t0) + 0.1, t1 - 0.1, -0.145, y + (fh - 0.3) * u - 0.06, y + (fh - 0.3) * u + 0.06, shade(col, 0.82)); s.fineFrom(m); } } }
      else if (k === 4) { const n = sbRound(r / 2.5, 2), dir = M(10) < 0.5 ? 1 : -1, u = 0.72; for (let i = 0; i < n; i++) { const t0 = B(n, i) + 0.02, t1 = B(n, i + 1) - 0.02, m0 = dir > 0 ? t0 + (t1 - t0) * u : t1 - (t1 - t0) * u, p = dir > 0 ? t0 : t1, z2 = dir > 0 ? t1 : t0; sbWall(F, p, -rec + 0.05, m0, 0, -dir * 0.6, 1, y1 + 0.1, top - 0.25, 0xffffff, sbVar(FACADE.PUNCHED, 2), K.cell++, 1, 0, up); sbWall(F, m0, 0, z2, -rec + 0.05, dir, 0.6, y1 + 0.1, top - 0.25, i % 2 && M(11) < 0.6 ? lerpColor(pop, 0xffffff, 0.5) : K.white); } const m = s.mark(); for (let f = 1; f < up; f++) sbQ(F, a, z, 0.014, y1 + fh * f - 0.12, y1 + fh * f + 0.12, K.white); s.fineFrom(m); }
      else { for (let f = 0; f < up; f++) { const y = y1 + fh * f + 0.13; vhBox(F, a, z, y, y + 0.85, -0.14, -0.02, f % 2 && M(10) < 0.5 ? warm : K.white, "ft"); for (let i = 0; i < 2; i++) vhBox(F, a, z, y + fh - 0.5 - i * 0.4, y + fh - 0.4 - i * 0.4, -0.7, -0.02, K.white, "fut", i ? "" : "f"); } const n = sbRound(r / 3.6, 1); for (let i = 0; i <= n; i++) { const x = Math.min(L - 0.21, Math.max(0.03, B(n, i) - 0.09)); vhBox(F, x, x + 0.18, y1 + 0.1, top - 0.25, -rec, 0.014, c, "fe"); } }
    }
    if (st) { const y2 = top + 1.5 + M(12); vhBox(F, at, at + st, y1 + 0.1, y2, -3.4, 0.16, M(13) < 0.5 ? pop : c, "febt", "fe"); vhScreen(F, at + 0.45, at + st - 0.45, y1 + 0.6, y2 - 0.5, 0.18, [1, 0, 3, 4][Mi(14, 4)], K.white, 0.62); }
  }
  vhFlat(K, R, top + 0.12, 0.35, c); vhCap(K, R, top + 0.12, Mi(15, 5), c, sw ? [at, at + sw, 3.4] : undefined);
};
// Windows and balcony doors across a whole wall, one tile to a bay.
function vhDoors(K: VhKit, F: SbFace, L: number, y0: number, fh: number, floors: number, o: number, k: number, c: number) { sbQ(F, 0.012, L - 0.012, o, y0, y0 + fh * floors, k ? c : 0xffffff, k ? sbVar(FACADE.PUNCHED, K.b.model % 2 ? 2 : 3) : sbVar(FACADE.CURTAIN, K.b.model % 2 ? 3 : 0), K.cell, sbRound(L / 3.1, 2), 0, floors); K.cell += 7; }

// ---- terraces, slabs and gardens ---------------------------------------------------------------------------
// A storey of flats that steps back from the one under it: its box over Q, a band of windows on each open side, and on the edge of its roof a trough with leaves
// hanging down. `ends`: which of its sides stand clear, and have windows and a trough too.
interface VhStep { c: number; green: number; drop: number; bay: number; ends: [boolean, boolean]; v: number; every: number; kind: number; pop: number; glass?: number; from?: number; to?: number }
function vhStep(K: VhKit, Q: SbRect, y: number, h: number, o: VhStep) {
  const { b, s } = K; vhBody(K, Q, y, y + h, o.c, 1, FACADE.PUNCHED); vhTop(K, Q, y + h + 0.01);
  const side = (q: number) => {
    const F = sbFace(b, s, Q, q), L = F.L, m0 = s.mark(); if (q) { F.high = Math.max(F.high, 0.04); F.c0 = false; }
    if (q) sbQ(F, 0.012, L - 0.012, 0.02, y, y + h, o.c, sbVar(FACADE.PUNCHED, 2), K.cell, sbRound(L / 4, 1), 0, 1);   // (it covers the windows of the box itself)
    else if (o.kind === 0) vhGlass(K, F, 0.4, L - 0.4, 0.02, y + 0.12, h - 0.55, 1, Math.max(o.bay, L / 6), K.white, o.glass ?? 3, 0);
    else {   // flats side by side, each its door and window in a painted wall between white fins, or a round-headed opening
      const n = sbRound(L / Math.max(5.2, K.w / 4), 1), p = L / n; sbQ(F, 0.2, L - 0.2, 0.012, y, y + h, lerpColor(o.pop, o.c, o.kind === 1 ? 0.7 : 1), sbVar(FACADE.PUNCHED, 2), K.cell, n, 0, 1); const f = s.mark(); if (o.kind === 2) sbQ(F, 0.012, L - 0.012, 0.026, y, y + h - 0.3, o.c); for (let i = 0; i < n; i++) { const t = p * i; if (o.kind === 1) { sbQ(F, t + 0.2, t + p - 0.2, 0.026, y, y + h - 0.12, i % 2 ? lerpColor(o.pop, o.c, 0.45) : lerpColor(o.pop, o.c, 0.8)); sbPic(F, t + p * 0.14, t + p * 0.62, 0.04, y + 0.3, y + h - 0.5, SB_GLASS4, 0xffffff, K.cell++); }
        else { const a = t + p * 0.18, e = t + p * 0.82, q = Math.min((e - a) * 0.28, 1), y0 = y + 0.2, y1 = y + h - 0.42, ys = y1 - Math.min(q * 1.1, 1.2), c = 0x33465a; sbQ(F, a, e, 0.04, y0, ys, c); sbSlope(F, [a, 0.04, ys], [e, 0.04, ys], [e - q, 0.04, y1], [a + q, 0.04, y1], [0, 1, 0], c); } }
      if (o.kind === 1) for (let i = 0; i <= n; i++) { const t = Math.min(L - 0.2, Math.max(0.012, p * i - 0.1)), d = Math.min(1.2, F.n - b.n0 + 0.1); if (d < 0.25) continue; for (const [u, e] of [[t, -1], [t + 0.2, 1]]) sbSlope(F, [u, 0, y], [u, d, y], [u, d, y + 0.9], [u, 0, y + h - 0.1], [e, 0, 0], K.white); } s.fineFrom(f);
    }
    if (q) s.fineFrom(m0 + 6);
    const out = q ? 0.036 : Math.min(F.high, 0.3), a = q ? 0 : L * (o.from ?? 0), z = q ? L : L * (o.to ?? 1); vhBox(F, a, z, y + h - 0.3, y + h + 0.5, -0.5, out, K.white, q ? "ftbr" : "fteub", q ? "" : "f");
    if (o.green) { const m = s.mark(); vhGreen(F, a + 0.1, z - 0.1, y + h + 0.48, out - 0.04, o.green, q ? 0 : o.drop, o.v + q * 5, q ? 3 : o.every); if (q) s.fineFrom(m + 6); }
  };
  side(0); for (const k of [0, 1] as const) if (o.ends[k]) side(k + 1);
}
// Housing as a hillside. Its model steps the storeys back from the street, up toward one end or up to the middle, shifts stacked boxes over each other, or
// parts two hills with a stair.
const vhTerracehill: SbDraw = (b, _g, s, rnd) => {
  const K = vhStart(b, s, rnd), { M, Mi, R, w } = K, c = b.wall, n = b.floors - 1, fh = 2.9 + M(1) * 0.15, y1 = SB_G + 4 + M(2) * 0.3, L0 = b.flank[0] === "street", R0 = b.flank[1] === "street", pop = b.accent;
  let k = Mi(3, 6); if (w < 15 && (k === 2 || k === 4)) k = k === 2 ? 0 : 3; vhBase(K, y1, M(4) < 0.7 ? c : shade(c, 0.94), { pitch: 4.4 }); const drop = 0.7 + M(5) * 0.7, green = 0.45 + M(6) * 0.25, bay = 2.2 + M(7) * 1.6, dir = L0 ? 1 : R0 ? -1 : M(8) < 0.5 ? 1 : -1;   // (`dir` 1: its high end is at a1)
  const v = b.model % 83, every = Math.min(5, Math.max(1.7, w * n / 20)), kind = Mi(12, 3), y = (i: number) => y1 + fh * i, tone = (i: number) => (M(9) < 0.4 && i % 2 ? shade(c, 0.93) : c), depth = K.d - 7; let last: SbRect = R;
  const step = (Q: SbRect, i: number, h = fh, o: Partial<VhStep> = {}) => { last = Q; vhStep(K, Q, y(i), h, { c: tone(i), green, drop, bay, every, kind, pop, ends: [Q.a0 > R.a0 + 0.05 || L0, Q.a1 < R.a1 - 0.05 || R0], v: v + i * 3, ...o }); };
  vhFlat(K, R, y1, 0, c); { const F = K.F; vhBox(F, 0, w, y1 - 0.1, y1 + 0.42, -0.5, 0.05, K.white, "ftub"); if (k !== 3 && k !== 5) vhGreen(F, 0.1, w - 0.1, y1 + 0.4, 0, green, drop, v, every); }
  if (k === 0) { const d = Math.min(1.75, depth / n); for (let i = 0; i < n; i++) step(vhIn(R, d * (i + 0.5), L0 ? 0.7 * i : 0, R0 ? 0.7 * i : 0), i); }
  else if (k === 1) { const e = Math.min(4.2, w * 0.62 / Math.max(1, n - 1)), d = Math.min(0.8, depth / n); for (let i = 0; i < n; i++) step(vhIn(R, 0.8 + d * i, dir > 0 ? e * i : 0, dir > 0 ? 0 : e * i), i); }
  else if (k === 2) { const e = Math.min(3, w * 0.36 / n), d = Math.min(1.1, depth / n); for (let i = 0; i < n; i++) step(vhIn(R, 0.6 + d * i, e * i + (L0 ? 0.5 : 0), e * i + (R0 ? 0.5 : 0)), i); }
  else if (k === 3) {   // boxes, each a storey or two, set over each other and shifted
    const lift = M(10) < 0.5 ? 2 : 1; let i = 0, j = 0; while (i < n) { const h = Math.min(lift && j % 2 ? 1 : 2, n - i), sh = (0.1 + M(20 + j) * 0.16) * w * (n - i < 3 ? 1.2 : 1), lft = (j % 2 === 0) === dir > 0, Q = vhIn(R, j % 2 ? 1.7 : 0.35, lft ? sh : 0, lft ? 0 : sh), F = sbFace(b, s, Q, 0), col = j % 3 === 1 ? lerpColor(pop, c, 0.55) : c, yy = y(i);
      vhBody(K, vhIn(Q, 0.7), yy, yy + fh * h, shade(col, 0.94), h, FACADE.PUNCHED); vhFlat(K, Q, yy + fh * h, 0, c); sbFlat(F, 0, F.L, Q.n0 - Q.n1, 0, yy, shade(c, 0.7), -1); vhGlass(K, sbFace(b, s, vhIn(Q, 0.68), 0), 0.3, F.L - 0.3, 0, yy, fh, h, bay, K.white, j % 2 ? 1 : 3, 0.4);
      vhBox(F, 0, F.L, yy, yy + 0.3, -0.7, 0, col, "f"); vhBox(F, 0, F.L, yy + fh * h - 0.3, yy + fh * h + 0.35, -0.72, 0, col, "ftub"); for (const t of [0, F.L - 0.35]) vhBox(F, t, t + 0.35, yy + 0.3, yy + fh * h - 0.3, -0.7, 0, col, "fe", "fe"); if (h > 1) vhBox(F, 0.35, F.L - 0.35, yy + fh - 0.13, yy + fh + 0.6, -0.12, -0.02, K.white, "ftu");
      const g0 = lft ? F.L * 0.45 : 0.3, m = s.mark(); vhGreen(F, g0, g0 + F.L * 0.5, yy + fh * h + 0.33, -0.02, green, drop, v + j * 5, every); s.fineFrom(m + 6); last = Q; i += h; j++; } }
  else if (k === 4) {   // two hills, one higher, and a stair in the cleft between them
    const cw = 2.6, mid = w * (0.42 + M(10) * 0.16), d = Math.min(1.6, depth / n), low = Math.max(2, n - 2), fit = (Q: SbRect, i: number) => { if (Q.a1 - Q.a0 > 2.8) step(Q, i); };   // (a hill ends where a storey would be too narrow for a window)
    const H = vhIn(R, 2.2, mid - cw / 2, w - mid - cw / 2, 3); vhBody(K, H, y1, y(n) + 1, lerpColor(pop, c, 0.25), 1, -1); vhTop(K, H, y(n) + 1); vhScreen(sbFace(b, s, H, 0), 0.5, cw - 0.5, y1 + 1, y(n) + 0.4, 0.02, [0, 1, 4][Mi(11, 3)], K.white, 0.7);
    for (let i = 0; i < n; i++) { const e = i * 1.1, a = i < (dir > 0 ? low : n), z = i < (dir > 0 ? n : low); if (a) fit(vhIn(R, d * (i + 0.4), L0 ? e : 0, w - mid + cw / 2 - 0.02 + (i > 1 ? e * 0.4 : 0)), i); if (z) fit(vhIn(R, d * (i + 0.4), mid + cw / 2 - 0.02 + (i > 1 ? e * 0.4 : 0), R0 ? e : 0), i); } }
  else {   // each storey a half bay to one side of the last, so that the terraces zigzag up the front
    const e = Math.min(3.4, w * 0.2), d = Math.min(0.6, depth / n); for (let i = 0; i < n; i++) { const Q = vhIn(R, 0.5 + d * i, i % 2 ? e : 0.02, i % 2 ? 0.02 : e); step(Q, i, fh, { from: i % 2 ? 0 : 0.45, to: i % 2 ? 0.55 : 1, glass: i % 2 ? 1 : 3 }); const F = sbFace(b, s, Q, 0), m = s.mark(); sbFlat(F, 0, F.L, Q.n0 - Q.n1, 0, y(i) + 0.005, shade(c, 0.7), -1); sbQ(F, 0, 0.35, 0.014, y(i), y(i + 1), i % 3 === 1 ? pop : c); s.fineFrom(m); } }
  const T = vhIn(last, 0.6, 0.3, 0.3, 0.3); if (T.a1 - T.a0 > 4 && T.n1 - T.n0 > 3) { const m = s.mark(); gnLawn(b, s, T, y(n), 2, 2.6, v); s.fineFrom(m + 6); } if (last.a1 - last.a0 > 9 && T.n1 - T.n0 > 6.5) { const H = vhIn(T, 3.2, (T.a1 - T.a0) * 0.3, (T.a1 - T.a0) * 0.4, 1); vhBody(K, H, y(n), y(n) + 2.4, c, 1, -1); vhTop(K, H, y(n) + 2.4); }
};

// The Harbor Board's housing for the port: long open galleries that give every flat its door in the shade. Its model picks where the stair stands, and whether
// the galleries run through, are parted by walls, come at every second floor, are chequered with colour, or leave a storey open for a garden.
const vhGalleryslab: SbDraw = (b, _g, s, rnd) => {
  const K = vhStart(b, s, rnd), { M, Mi, R, w } = K, c = b.wall, k = Mi(3, 6), n = b.floors - 1, fh = 2.85 + M(1) * 0.15, y1 = SB_G + 4 + M(2) * 0.3, top = y1 + n * fh, rec = 1.45, pop = b.accent, pop2 = VH_POPS[Mi(4, 4)], pale = lerpColor(pop, 0xffffff, 0.55), y = (i: number) => y1 + fh * i;
  const tw = 3 + M(5) * 0.6, place = Mi(6, 3), at = place === 0 ? 0.022 : place === 1 ? w - tw - 0.022 : Math.max(3, Math.min(w - tw - 3, w * (0.3 + M(7) * 0.35))), kind = Mi(8, 4), garden = k === 4 && n > 5 ? 2 + Mi(9, n - 4) : -1, tint = M(10) < 0.5 ? pale : c, wide = at > 2 && at < w - tw - 2, drop = wide && n > 4 && garden < 0 && M(18) < 0.75 ? 1 + Mi(19, Math.min(3, n - 3)) : 0, low = drop ? (at > w / 2 === M(20) < 0.6 ? 1 : 0) : -1;   // (`low`: the wing on one side of the stair that is `drop` storeys lower)
  vhBase(K, y1, M(11) < 0.6 ? c : lerpColor(pop, c, 0.6), { round: M(12) < 0.4, pitch: 4.2 }); const cut = at + tw / 2, A = vhIn(R, 0, 0, w - cut), Z = vhIn(R, 0, cut), nOf = (k: number) => n - (low === k ? drop : 0);
  if (low < 0) { gnBody(b, s, R, y1, top, c, K.fr, rec, FACADE.PUNCHED, n); vhFlat(K, R, top, 0.5, c); } else for (const [k, Q] of [[0, A], [1, Z]] as const) { gnBody(b, s, Q, y1, y(nOf(k)), c, K.fr.filter((q) => !q || q === k + 1), rec, FACADE.PUNCHED, nOf(k)); vhFlat(K, Q, y(nOf(k)), 0.5, c); if (k === low) { const m = s.mark(), QF = sbFace(b, s, Q, 0); sbFlat(QF, 0.012, QF.L - 0.012, -rec, -0.012, y(nOf(k)) - 0.01, shade(c, 0.7), -1); s.fineFrom(m); } if (k === low) { const m = s.mark(); gnLawn(b, s, vhIn(Q, 0.4, 0.4, 0.4, 0.4), y(nOf(k)), 0, 2.8, b.model); const g = Q.a1 - Q.a0 - tw / 2, n = g > 2.6 ? sbRound(g / 6, 1, 3) : 0, a0 = k ? Q.a0 + tw / 2 : Q.a0; for (let i = 0; i < n; i++) gnTree(b, s, a0 + 1.3 + (g - 2.6) * (i + 0.2 + 0.6 * M(73 + i)) / n, Q.n0 + 1.6 + (Q.n1 - Q.n0 - 3.2) * M(76 + i), y(nOf(k)), 2.8 * (0.7 + 0.3 * M(79 + i)), b.model + i); /* (clear of the stair) */ s.fineFrom(m + 6); } }
  for (const k of [0, 1] as const) if (b.flank[k] !== "street") { const t = k ? w - 0.024 : 0.024, q = k ? 1 : -1; sbWall(K.F, t - q * 0.012, -rec, t - q * 0.012, 0, -q, 0, y1, y(nOf(k)), shade(c, 0.88)); sbWall(K.F, t, -rec, t, 0, q, 0, y1, y(nOf(k)), c); }
  for (const q of K.fr) {
    const F = sbFace(b, s, R, q), L = F.L; if (q) vhRear(F, rec, y1, y(nOf(q - 1)), c); const S: [number, number, number][] = q ? [[0, L, nOf(q - 1)]] : ([[0, at, nOf(0)], [at + tw, L, nOf(1)]] as [number, number, number][]).filter(([a, z]) => z - a > 0.6);
    for (const [a, z, n] of S) {
      const a1 = Math.max(0.012, a), z1 = Math.min(L - 0.012, z), m2 = sbRound((z - a) / Math.max(3.8, w / 7), 1), bp = (z - a) / m2, top = y(n);
      sbQ(F, a1, z1, -rec + 0.014, y1, top, tint, sbVar(FACADE.PUNCHED, [0, 1, 3][Mi(13, 3)]), K.cell, m2, 0, n); vhPast(F, rec, -rec + 0.014, y1, top, tint, a < 0.01, z > L - 0.01);
      for (let i = 0; i < m2; i++) { const t = a + bp * i + 0.12; if (t + 0.8 < z1) sbQ(F, t, t + 0.85, -rec + 0.028, y1, top, i % 3 === 1 ? pop2 : pop); }   // (the doors: a panel up each bay, which the galleries cut into storeys)
      { const m = s.mark(); for (let f = 0; f < n; f++) sbQ(F, a1, z1, -rec + 0.042, y(f + 1) - 0.62, y(f + 1) - 0.12, shade(tint, 0.62)); s.fineFrom(m); }
      for (let f = 0; f <= n; f++) {
        const u = y(f), u0 = u - (f ? 0.14 : -0.01), roof = f === n, flush = k === 2 && f % 2 === 1 && !roof, open = f === garden; if (roof) { vhBox(F, a, z, u - 0.3, u + 0.45, -rec, 0.12, K.white, "fu"); continue; }
        if (flush) { sbQ(F, a1, z1, -0.02, u - 0.12, u + fh - 0.12, c, sbVar(FACADE.RIBBON, 1), K.cell + f, m2, 0.08, 0.96); const m = s.mark(); for (let i = 0; i < m2; i++) if (M(60 + i + f * 7) < 0.4) sbQ(F, a1 + bp * i + 0.3, a1 + bp * (i + 0.5), 0, u + 0.2, u + 0.85, i % 2 ? pop : pop2); s.fineFrom(m); continue; }
        vhBox(F, a, z, u0, u + (open ? 0.12 : 0.1), -rec, 0, K.white, "fut", open || (k === 5 && kind < 2) ? "f" : ""); if (open) { vhBox(F, a, z, u + 0.12, u + 0.6, -0.5, 0, K.white, "ft"); vhGreen(F, a + 0.1, z - 0.1, u + 0.58, 0, 0.9, 0.9, b.model % 71, 1.2); continue; }
        if (!(k === 5 && kind < 2)) vhPast(F, rec, k === 3 ? -0.034 : -0.11, u0 + 0.02, u + 1.02, c, a < 0.01, z > L - 0.01);
        if (k === 3) { sbQ(F, a1, z1, -0.034, u0 + 0.02, u + 1.05, pale); const m = s.mark(); for (let i = 0; i < m2; i++) if ((i + f) % 3 < 2) sbQ(F, Math.max(a1, a + bp * i), Math.min(z1, a + bp * (i + 1)), -0.02, u + 0.1, u + 1.05, (i + f) % 3 ? K.white : pop); sbFlat(F, a1, z1, -0.12, -0.02, u + 1.05, K.white); s.fineFrom(m); }
        else if (k === 5 && kind < 2) vhRail(F, a1, z1, u + 0.1, -0.02, 2, K.white); else vhBox(F, a, z, u0 + 0.02, u + 1.02, -0.12, -0.02, f % 2 && M(14) < 0.35 ? pale : c, f < 4 ? "ft" : "f");
      }
      if (k === 1 || k === 5) { const g = k === 5 ? 1 : 2, bays = sbRound((z - a) / (k === 5 ? 3.6 : 7), 1), q2 = (z - a) / bays; for (let i = 0; i <= bays; i++) { const t = Math.min(L - 0.25, Math.max(0.03, a + q2 * i - 0.11)); vhBox(F, t, t + 0.22, y1 - 0.1, top, -rec, k === 5 ? 0.12 : 0.04, K.white, "fe", g === 2 || i % 2 ? "f" : "fe"); } }
      else { const m = s.mark(); for (let i = 1; i < m2; i += w > 24 ? 2 : 1) vhBox(F, a + bp * i - 0.09, a + bp * i + 0.09, y1, top - 0.3, -0.3, -0.13, c, "fe"); s.fineFrom(m); }
    }
    if (q) continue;
    // The stair: a closed tower with a pierced slot, a tower of open flights, or a drum.
    const out = 0.32, yt = top + 2 + M(15) * 1.4, col = M(16) < 0.5 ? c : M(16) < 0.75 ? pale : pop;
    if (kind === 0 || kind === 3) { vhBox(F, at, at + tw, y1 + 0.02, yt, -4, out, col, "febtu", "fe"); vhScreen(F, at + tw * 0.3, at + tw * 0.7, y1 + 1, yt - 0.7, out + 0.02, kind ? 4 : 1, col === c ? K.white : c, 0.62); }
    else if (kind === 1) { const g = 0.3; vhBox(F, at, at + tw, yt - 0.7, yt, -4, out, col, "febtu", "fe"); for (const t of [at, at + tw - g]) vhBox(F, t, t + g, y1 + 0.02, yt - 0.7, -4, out, col, "feb", "fe"); sbQ(F, Math.max(0.02, at + g), Math.min(L - 0.02, at + tw - g), -rec + 0.06, y1, yt - 0.7, shade(col, 0.72)); sbWall(F, at + g, -rec + 0.05, at + tw - g, -rec + 0.05, 0, -1, y1, yt - 0.7, shade(col, 0.72)); sbFlat(F, at + g, at + tw - g, -rec + 0.05, 0, y1 + 0.006, shade(col, 0.9)); for (const e of [1, -1]) sbFlat(F, at + g, at + tw - g, -rec, 0, top + e * 0.005, shade(col, e > 0 ? 0.9 : 0.7), e); for (let f = 0; f < n; f++) for (const [d, e] of f % 2 ? [[1, 0]] : [[0, 1]]) { const x0 = at + g, x1 = at + tw - g, u = y(f), v = y(f + 1); sbSlope(F, [x0, -0.1, d ? v : u], [x1, -0.1, e ? v : u], [x1, -0.1, (e ? v : u) + 0.95], [x0, -0.1, (d ? v : u) + 0.95], [0, 1, 0], K.white); } }
    else { const r = Math.min(tw / 2, 1.9), P = 6, oc = Math.min(F.high, 0.8) - r, tc = at + tw / 2; for (const [on, t] of [[place === 0 && !F.c0, 0.012], [place === 1 && !F.c1, L - 0.4]] as const) if (on) sbQ(F, t, t + 0.388, 0, y1, top, c);   // (the wall beside a drum at the end)
      vhBox(F, at, at + tw, y1 + 0.02, yt, -4, oc, col, "ebtu", "e"); for (let i = 0; i < P; i++) { const a = Math.PI * i / P, z = Math.PI * (i + 1) / P, h = (a + z) / 2; sbWall(F, tc + Math.cos(a) * r, oc + Math.sin(a) * r, tc + Math.cos(z) * r, oc + Math.sin(z) * r, Math.cos(h), Math.sin(h), y1 + 0.02, yt, col, i === 2 || i === 3 ? sbVar(FACADE.BRUTALIST, 1) : -1, i === 2 ? 0 : 0.5, 0.5, 0, n); const m = s.mark(); sbTri(F, [tc, oc, yt], [tc + Math.cos(a) * r, oc + Math.sin(a) * r, yt], [tc + Math.cos(z) * r, oc + Math.sin(z) * r, yt], [0, 0, 1], K.white); sbTri(F, [tc, oc, y1 + 0.02], [tc + Math.cos(a) * r, oc + Math.sin(a) * r, y1 + 0.02], [tc + Math.cos(z) * r, oc + Math.sin(z) * r, y1 + 0.02], [0, 0, -1], shade(col, 0.7)); s.fineFrom(m); } }
  }
  vhCap(K, low < 0 ? R : low ? A : Z, top, [0, 2, 3, 1, 2][Mi(17, 5)], c, [at, at + tw, 4]);
};

// Flats of the Green Cover Law: deep balconies with leaves, winter gardens, a planted roof. Its model picks how they are massed.
const vhGreenhouseflats: SbDraw = (b, _g, s, rnd) => {
  const K = vhStart(b, s, rnd), { M, Mi, R, w } = K, wood = b.mat === "wood" ? b.wall : VH_HONEY, c = b.mat === "wood" ? K.white : b.wall, k = Mi(3, 6), n = b.floors - 1, fh = 3.05 + M(1) * 0.2, y1 = SB_G + 4 + M(2) * 0.35, top = y1 + n * fh, y = (i: number) => y1 + fh * i, v = b.model % 79, flip = M(4) < 0.5, bay = 1.5 + M(5) * 0.9, F = K.F;
  vhBase(K, y1, M(6) < 0.65 ? c : wood, { back: M(7) < 0.5 ? wood : c, honey: true, round: M(8) < 0.3 });
  const sides = (yb: number, floors: number, rec = 0, other = floors) => { for (const q of K.fr) if (q) { const S = sbFace(b, s, R, q), g = sbRound(S.L / 4, 2); if (q === 2) floors = other; for (let i = 0; i < g; i++) { const t = S.L * (i + 0.2) / g, z = S.L * (i + 0.8) / g; sbStrip(S, t, z, 0.02, yb, fh, floors, sbVar(FACADE.CURTAIN, 3), 0, 64, 0xffffff, K.cell + i); if (t < rec) sbWall(S, t, 0.01, Math.min(z, rec), 0.01, 0, -1, yb, yb + fh * floors, shade(c, 0.8)); } const m = s.mark(); for (let f = 0; f < floors; f += 2) { const t = S.L * (f % 4 ? 0.2 : 0.55); vhBox(S, t, t + S.L * 0.28, yb + fh * f - 0.1, yb + fh * f + 0.5, 0, 0.6, K.white, "fetu"); vhGreen(S, t + 0.05, t + S.L * 0.28 - 0.05, yb + fh * f + 0.48, 0.58, 0.5, 0.8, v + f); } s.fineFrom(m); } };
  if (k === 0 || k === 5) {   // deep balconies across the front; or screens of timber that slide along them
    const rec = 1.5, B = vhIn(R, rec); vhBody(K, B, y1, top, c, n, FACADE.PUNCHED); vhEnds(K, rec, y1, top, c); vhLip(K, top, top + 0.16, c, []); sides(y1, n, rec); const ends = (F.c0 ? "l" : "") + (F.c1 ? "r" : ""); vhGlass(K, sbFace(b, s, { ...B, n0: B.n0 - 0.02 }, 0), 0.4, w - 0.4, 0, y1, fh, n, bay, K.white, 3, 0.3);
    for (let f = 0; f <= n; f++) { const u = y(f), o = f < n ? 0.3 : 0.1; vhBox(F, 0, w, u - 0.16, u + 0.14, -rec, o, K.white, "fut" + ends); if (f === n) continue; const g = sbRound(w / 4.6, 2), p = w / g; for (let i = 0; i < g; i++) if (k === 5 ? (i + f) % 3 === 0 : (i + f) % 2 === 0) { vhBox(F, p * i + 0.1, p * (i + 1) - 0.1, u + 0.14, u + 0.62, -0.42, o - 0.02, K.white, "fet"); vhGreen(F, p * i + 0.15, p * (i + 1) - 0.15, u + 0.6, o - 0.02, 0.6, 1, v + i + f * 5, Math.max(1.4, w * n / 36)); } else if (k === 0) vhRail(F, p * i + 0.1, p * (i + 1) - 0.1, u + 0.14, o - 0.03, 2, K.white, 0, 0.9); }
    if (k === 5) { const g = sbRound(w / Math.max(1.5, w / 11), 4), p = w / g; for (let f = 0; f < n; f++) for (let i = 0; i < g; i++) if (M(100 + i + f * 17) < 0.46) { const u = y(f) + 0.14, t0 = p * i + 0.02, t1 = p * (i + 1) - 0.02; sbQ(F, Math.max(0.02, t0), Math.min(w - 0.02, t1), 0.06, u, u + fh - 0.3, i % 2 ? wood : shade(wood, 1.12)); const m = s.mark(); if ((!i && F.c0) || (i === g - 1 && F.c1)) sbWall(F, Math.max(0.02, t0), 0.05, Math.min(w - 0.02, t1), 0.05, 0, -1, u, u + fh - 0.3, shade(wood, 0.8)); for (let j = 1; j < 3; j++) sbQ(F, t0 + p * j / 3 - 0.06, t0 + p * j / 3 + 0.06, 0.076, u, u + fh - 0.3, shade(wood, 0.8)); s.fineFrom(m); } }
    else { const m = s.mark(); for (let i = 0; i < 2; i++) gnTree(b, s, R.a0 + w * (i + 0.3 + 0.4 * M(80 + i)) / 2, R.n0 + 0.75, y(Mi(83 + i, n)) + 0.14, 2.4, v + i); s.fineFrom(m); }
    vhFlat(K, R, top + 0.14, 0, c);
  } else if (k === 1) {   // winter gardens: glazed bays up the front, and a glasshouse along the roof
    vhBody(K, R, y1, top, c, n, FACADE.PUNCHED); sides(y1, n); const g = sbRound(w / 6.5, 1, 4), p = w / g, o = 0.7; for (let i = 0; i < g; i++) { const a = p * i + p * (flip ? 0.1 : 0.42), z = a + p * 0.48, u0 = y1 + 0.2, u1 = top + 0.5, X = p * i + p * (flip ? 0.8 : 0.22); sbStrip(F, X - 0.75, X + 0.75, 0.02, y1, fh, n, sbVar(FACADE.PUNCHED, 3), 28, 100, c, K.cell + i);
      const G: SbFace = { ...F, high: F.high }; sbQ(G, a, z, o, u0, u1, 0xffffff, sbVar(FACADE.CURTAIN, 1) + FACADE_PALE_GLASS, K.cell + i, 1, 0, n); for (const [t, d] of [[a, -1], [z, 1]]) sbWall(G, t, 0, t, o, d, 0, u0, u1, 0x86a9ab); sbTri(G, [a, o, u1], [z, o, u1], [(a + z) / 2, o, u1 + p * 0.17], [0, 1, 0], K.white); for (const [t, d] of [[a, -1], [z, 1]]) sbSlope(G, [t, o, u1], [t, -2, u1], [(a + z) / 2, -2, u1 + p * 0.17], [(a + z) / 2, o, u1 + p * 0.17], [d, 0, 1], 0x9cc2c4);
      const m = s.mark(); sbTri(G, [a, -2, u1], [z, -2, u1], [(a + z) / 2, -2, u1 + p * 0.17], [0, -1, 0], K.white); for (let j = 0; j <= 3; j++) { const t = a + (z - a - 0.09) * j / 3; sbQ(G, t, t + 0.09, o + 0.014, u0, u1, K.white); } for (let f = 0; f <= n; f++) sbQ(G, a, z, o + 0.028, f ? y(f) - 0.12 : u0, f ? y(f) + 0.1 : u0 + 0.2, K.white); for (let f = 0; f < n; f++) if (M(90 + f + i * 3) < 0.7) gnHedge(G, a + 0.15, z - 0.15, y(f) + 0.2, 0.9, o + 0.05, o + 0.04, v + f + i, 1.3); sbFlat(G, a, z, 0, o, u0, shade(c, 0.7), -1); s.fineFrom(m); }
    vhFlat(K, R, top, 0.4, c);
  } else if (k === 2) {   // a white part and a timber part of two heights, and a planted cleft between
    const cw = 1.9, mid = w * (0.4 + M(10) * 0.2), lo = Math.max(1, n - 1 - Mi(11, 2)), nA = flip ? n : lo, nB = flip ? lo : n, A = vhIn(R, flip ? 0.02 : 0.7, 0, w - mid + cw / 2), B = vhIn(R, flip ? 0.7 : 0.02, mid + cw / 2), C = vhIn(R, 2.6, mid - cw / 2 - 0.02, w - mid - cw / 2 - 0.02, 0.1); vhBody(K, C, y1, y(Math.min(nA, nB)) + 0.6, shade(c, 0.9), Math.min(nA, nB)); vhTop(K, C, y(Math.min(nA, nB)) + 0.6); vhGlass(K, sbFace(b, s, { ...C, n0: C.n0 - 0.02 }, 0), 0.1, cw - 0.1, 0, y1, fh, Math.min(nA, nB), 1.8, K.white, 1, 0.3); vhFlat(K, R, y1, 0, c);
    for (const [Q, nq, col, st] of [[A, nA, c, 0], [B, nB, wood, 1]] as const) { const G = sbFace(b, s, Q, 0), L = G.L; vhBody(K, Q, y1, y(nq) + 0.5, col, nq); if (st) { vhGlass(K, G, 0.5, L - 0.5, 0.02, y1 + 0.2, fh - 0.12, nq, bay, K.white, 3, 0.9); const m = s.mark(); for (let i = 0, g = sbRound(L / 0.6, 4); i < g; i++) { const t = L * (i + 0.5) / g; if (i % 4 !== 1) vhBox(G, t - 0.06, t + 0.06, y1, y(nq) + 0.5, 0, 0.22, shade(wood, 1.08), "fe"); } s.fineFrom(m); } else for (let f = 0; f < nq; f++) { const a = L * (f % 2 ? 0.08 : 0.4), z = a + L * 0.52; vhGlass(K, G, a, z, 0.02, y(f) + 0.15, fh - 0.55, 1, bay, K.white, 3, 0); vhBox(G, a - 0.15, z + 0.15, y(f) - 0.05, y(f) + 0.65, 0, 0.75, K.white, "fetu", "fe"); vhGreen(G, a - 0.1, z + 0.1, y(f) + 0.63, 0.73, 0.55, 0.9, v + f * 3); }
      vhTop(K, Q, y(nq) + 0.5); const m = s.mark(); gnLawn(b, s, vhIn(Q, 0.3, 0.3, 0.3, 0.3), y(nq) + 0.5, 2, 2.8, v + st); s.fineFrom(m + 6); }
    const m = s.mark(); for (let f = 0; f < Math.min(nA, nB); f += 2) { sbFlat(F, mid - cw / 2, mid + cw / 2, -2.6, -0.8, y(f) + 0.05, K.white); sbFlat(F, mid - cw / 2, mid + cw / 2, -2.6, -0.8, y(f) - 0.2, shade(K.white, 0.82), -1); vhBox(F, mid - cw / 2, mid + cw / 2, y(f) - 0.2, y(f) + 0.4, -1, -0.8, K.white, "f"); gnTree(b, s, R.a0 + mid, R.n0 + 1.7, y(f), 3.4, v + f); } s.fineFrom(m); sides(y1, nA, 0, nB);
  } else if (k === 3) {   // the top storeys step down to one end in planted terraces
    const st = Math.min(n, 3), e = w * 0.24, base = n - st, col = M(10) < 0.5 ? wood : c; if (base > 0) { vhBody(K, R, y1, y(base), c, base); sides(y1, base); vhGlass(K, F, 0.4, w - 0.4, 0.02, y1, fh, base, bay, K.white, 3, 0.75); const g = sbRound(w / 3.2, 2); for (let i = 0; i < g; i += 2) for (let f = 0; f < base; f++) vhBox(F, w * i / g + 0.2, w * (i + 1) / g + 0.1, y(f) - 0.1, y(f) + 0.95, 0, 0.7, K.white, "fetu", "f"); } vhFlat(K, R, y(base), 0, c);
    for (let i = 0; i < st; i++) { const Q = vhIn(R, 0.02 + i * 0.5, flip ? e * (i + (base ? 1 : 0.2)) : 0, flip ? 0 : e * (i + (base ? 1 : 0.2))); vhStep(K, Q, y(base + i), fh, { c: i % 2 ? c : col, green: 0.6, drop: 0.9, bay, every: 1.6, kind: 0, pop: b.accent, ends: [flip || b.flank[0] === "street", !flip || b.flank[1] === "street"], v: v + i * 3 }); if (i === st - 1) { const m = s.mark(); gnLawn(b, s, vhIn(Q, 0.6, 0.3, 0.3, 0.3), y(base + i + 1), 1, 2.4, v); s.fineFrom(m + 6); } }
    { const T = flip ? vhIn(R, 0.4, 0.4, w - (base ? e : 0) + 0.2) : vhIn(R, 0.4, w - (base ? e : 0) + 0.2, 0.4); if (T.a1 - T.a0 > 2) { const m = s.mark(); gnLawn(b, s, T, y(base), 1, 3, v + 9); s.fineFrom(m + 6); vhBox(F, flip ? 0 : w - e, flip ? e : w, y(base) - 0.05, y(base) + 0.6, -0.4, 0.05, K.white, "ftb"); } }
  } else {   // boxes of timber pushed out of a white wall, now on one side, now on the other
    vhBody(K, R, y1, top, c, n); sides(y1, n); const g = w > 17 ? 2 : 1, p = w / g; for (let i = 0; i < g; i++) for (let f = 0; f < n; f++) { const lft = (f + i) % 2 === 0, a = p * i + (lft ? 0.25 : p * 0.38), z = a + p * 0.59, x0 = lft ? z + 0.25 : p * i + 0.3, x1 = lft ? p * (i + 1) - 0.3 : a - 0.25, u = y(f), o = Math.min(F.high, 0.84); vhGlass(K, F, a + 0.12, z - 0.12, 0.02, u + 0.12, fh - 0.35, 1, bay, wood, 3, 0); vhBox(F, a, z, u - 0.1, u + 0.12, 0, o, wood, "ftu"); vhBox(F, a, z, u + fh - 0.32, u + fh - 0.12, 0, o, wood, "ftu"); for (const t of [a, z - 0.14]) vhBox(F, t, t + 0.14, u + 0.12, u + fh - 0.32, 0, o, wood, "fe", t === a ? "fl" : "fr"); vhBox(F, a + 0.14, z - 0.14, u + 0.12, u + 0.6, o - 0.35, o - 0.04, K.white, "ft", ""); vhGreen(F, a + 0.18, z - 0.18, u + 0.58, o - 0.02, 0.5, 0.7, v + f * 3 + i, w * n > 90 ? 2.6 : 1.8); if (x1 - x0 > 0.6) { const m = s.mark(); sbPic(F, x0, x1, 0.02, u + 0.7, u + fh - 0.5, SB_TWO, 0xffffff, K.cell++, f); s.fineFrom(m); } }
    vhFlat(K, R, top, 0.4, c);
  }
  if (k !== 2 && k !== 3) { const m = s.mark(), yy = k === 0 || k === 5 ? top + 0.14 : top; gnLawn(b, s, vhIn(R, 0.4, 0.4, 0.4, 0.4), yy, sbRound(w / 6, 1, 3), 3, v); s.fineFrom(m + 6); if (k !== 1 && w > 11) { const H = vhIn(R, 3.4, w * (flip ? 0.15 : 0.5), w * (flip ? 0.5 : 0.15), 3); vhBody(K, H, yy, yy + 2.4, c, 1, -1); vhSlab(K, { ...H, n0: H.n0 - 0.8 }, yy + 2.4, 0.18, 0.4, K.white, GN_GREENS[1]); }
    if (k === 1) { const H = vhIn(R, 2.6, w * 0.08, w * 0.08, 3), G = sbFace(b, s, H, 0), h = 2.1; vhBody(K, H, yy, yy + h, 0x9cc2c4, 1, -1); vhGlass(K, G, 0, G.L, 0.02, yy, h, 1, 1.2, K.white, 1, 0); vhPitch(K, H, yy + h, 1.5, "eave", 0.1, 0x9cc2c4, 0.5, 0xa9cfd0); const m2 = s.mark(); for (let i = 0; i <= 8; i++) { const t = G.L * i / 8, D = H.n1 - H.n0; sbSlope(G, [t - 0.05, 0.1, yy + h + 0.03], [t + 0.05, 0.1, yy + h + 0.03], [t + 0.05, -D / 2, yy + h + 1.53], [t - 0.05, -D / 2, yy + h + 1.53], [0, 1, 1], K.white); } s.fineFrom(m2); } }
};

// A new house on an old narrow lot. Its model picks a front of timber slats with a tree in a hole through it, folding shutters, rooms shifted over each other,
// a planted slope of roof, drawers of leaves, one great arch, or a green wall beside a strip of glass.
const vhSlimgreen: SbDraw = (b, _g, s, rnd) => {
  const K = vhStart(b, s, rnd), { M, Mi, R, F, w, E } = K, wood = b.mat === "wood" ? b.wall : VH_HONEY, c = b.mat === "wood" ? K.white : b.wall, k = Mi(3, 7), up = b.floors - 1, fh = 2.95 + M(1) * 0.25, y0 = E?.sill ?? SB_G, y1 = Math.max(y0 + 3 + M(2) * 0.2, K.ky + 0.22), top = y1 + up * fh, y = (i: number) => y1 + fh * i, v = b.model % 73, left = K.door > w / 2;
  const low = M(4) < 0.45 ? wood : c, D = K.D;
  const slats = (G: SbFace, a: number, z: number, ya: number, yb: number, o: number, col: number, gap = 0.42, dark = shade(col, 0.72)) => { sbQ(G, a, z, o, ya, yb, dark); const n = Math.max(3, Math.round((z - a) / gap)); sbQ(G, a, z, o + 0.014, ya, ya + 0.14, col); sbQ(G, a, z, o + 0.014, yb - 0.14, yb, col); const m = s.mark(); for (let i = 0; i < n; i++) { const t = a + (z - a) * (i + 0.2) / n; sbQ(G, t, t + (z - a) * 0.62 / n, o + 0.028, ya, yb, col); } s.fineFrom(m); };
  if (D) { vhBody(K, vhIn(R, D + 0.012), SB_G, y1, low); const B = vhArcade(K, y1, { pitch: 9, pw: 0.12, c, beam: 0.35, ceil: shade(wood, 0.75) }); for (const [a, z] of vhFree(K, B, 0.2, 0.8)) sbPic(B, a, z, 0.02, SB_G + 0.05, y1 - 0.5, SB_GLASS, 0xffffff, K.cell++); vhEntry(K, low, K.white); }
  else { vhGround(K, y1, low); vhEntry(K, low, low === c ? wood : K.white); for (const [a, z] of vhFree(K, F, 0.25, 0.8)) { const g = M(5); if (g < 0.4) { sbPic(F, a, z, 0.02, SB_G + 0.5, y1 - 0.55, SB_GLASS4, 0xffffff, K.cell++); const m = s.mark(); vhBox(F, a, z, SB_G, SB_G + 0.5, 0, 0.25, K.white, "fet"); gnHedge(F, a, z, SB_G + 0.48, 0.5, 0.24, 0.05, v); s.fineFrom(m); } else if (g < 0.75 && z - a > 1.8) slats(F, a, z, SB_G + 0.05, y1 - 0.55, 0.014, low === c ? wood : c); else sbPic(F, a, z, 0.02, SB_G + 1.1, y1 - 0.6, SB_TWO, 0xffffff, K.cell++); } }
  const sides = (Q = R, yb = y1, floors = up) => { for (const q of K.fr) if (q) { const S = sbFace(b, s, Q, q), g = sbRound(S.L / 4.5, 2); for (let i = 0; i < g; i++) sbStrip(S, S.L * (i + 0.3) / g, S.L * (i + 0.75) / g, 0.02, yb, fh, floors, sbVar(FACADE.CURTAIN, 3), 0, 64, 0xffffff, K.cell + i); } };
  const green = (Q: SbRect, yy: number, trees = 1) => { const m = s.mark(); gnLawn(b, s, vhIn(Q, 0.35, 0.35, 0.35, 0.35), yy, trees, 2.4, v); s.fineFrom(m + 6); };
  if (k === 0) {   // slats all over, and a tree standing in the hole cut through them
    const rec = 1.7, B = vhIn(R, rec), h2 = Math.min(up, 2), hw = w * ((w > 8.5 ? 0.6 : 0.4) + M(6) * 0.1), a = left ? 0.45 : w - hw - 0.45, z = a + hw, f0 = up > 2 ? Mi(7, 2) : 0, ya = y(f0) + 0.35, yb = y(f0 + h2) - 0.35; vhBody(K, B, y1, top, c, up); vhEnds(K, rec, y1, top, c); sides(); vhGlass(K, sbFace(b, s, { ...B, n0: B.n0 - 0.02 }, 0), 0.02, w - 0.02, 0, y1, fh, up, 1.4, K.white, 3, 0.3);
    const col = b.mat === "metal" || b.mat === "glass" ? K.white : wood, dk = lerpColor(col, 0x5a6a70, 0.45); slats(F, 0.012, a, y1, top + 0.4, 0, col, 0.42, dk); slats(F, z, w - 0.012, y1, top + 0.4, 0, col, 0.42, dk); if (ya > y1 + 0.1) slats(F, a, z, y1, ya, 0, col, 0.42, dk); slats(F, a, z, yb, top + 0.4, 0, col, 0.42, dk); const m = s.mark(); for (const [t, d] of [[a, 1], [z, -1]]) sbWall(F, t, -0.5, t, 0, d, 0, ya, yb, K.white); sbFlat(F, 0.012, w - 0.012, -rec, -0.02, top - 0.01, shade(K.white, 0.8), -1); for (const [on, t0, t1, t, d] of [[F.c0, 0.012, a, a - 0.012, -1], [F.c1, z, w - 0.012, z + 0.012, 1]] as const) if (on) { sbWall(F, t0, -0.012, t1, -0.012, 0, -1, y1, top, dk); sbWall(F, t, -0.5, t, 0, d, 0, ya, yb, dk); } s.fineFrom(m); vhBox(F, a, z, ya, ya + 0.12, -rec, 0.1, K.white, "ftu"); vhBox(F, a, z, yb - 0.1, yb, -0.5, 0.1, K.white, "fu"); gnTree(b, s, R.a0 + (a + z) / 2, R.n0 + 0.85, ya + 0.1, Math.min(yb - ya - 0.2, 4), v); sbFlat(F, 0.012, w - 0.012, -rec, -0.02, y1 + 0.01, K.white); vhFlat(K, R, top, 0, c); const m2 = s.mark(); sbWall(F, 0.02, -0.12, w - 0.02, -0.12, 0, -1, top, top + 0.4, shade(col, 0.9)); for (const [t, q] of [[0.014, -1], [w - 0.014, 1]]) sbWall(F, t, -0.12, t, 0, q, 0, top, top + 0.4, col); sbFlat(F, 0.014, w - 0.014, -0.12, 0, top + 0.4, col); s.fineFrom(m2); green(R, top);
  } else if (k === 1) {   // tall shutters that fold along the floors
    const g = sbRound(w / 1.25, 4), p = (w - 0.3) / g, cols = [M(6) < 0.5 ? b.accent : wood, K.white]; vhBody(K, vhIn(R, 0.7), y1, top, c, up); vhEnds(K, 0.7, y1, top, c); sides(); vhGlass(K, sbFace(b, s, vhIn(R, 0.68), 0), 0.02, w - 0.02, 0, y1, fh, up, 1.4, K.white, 3, 0); for (let f = 0; f <= up; f++) vhBox(F, 0, w, y(f) - 0.14, y(f) + 0.12, -0.7, 0.35, K.white, "fut"); vhLip(K, top, top + 0.14, c, []);
    for (let f = 0; f < up; f++) { const open = Mi(20 + f, g - 1); for (let i = 0; i < g; i++) { if (i === open || i === open + 1) continue; const t = 0.15 + p * i, u = i % 2 ? 0.28 : 0, n2 = i % 2 ? 0 : 0.28; sbWall(F, t, u, t + p, n2, 0, 1, y(f) + 0.12, y(f + 1) - 0.14, i % 2 ? shade(cols[0], 0.9) : cols[0]); const m = s.mark(); if ((i < 2 && F.c0) || (i > g - 3 && F.c1)) sbWall(F, t, u - 0.012, t + p, n2 - 0.012, 0, -1, y(f) + 0.12, y(f + 1) - 0.14, shade(cols[0], 0.8)); for (const q of [0.3, 0.6]) sbWall(F, t, u + 0.014, t + p, n2 + 0.014, 0, 1, y(f) + fh * q, y(f) + fh * q + 0.09, shade(cols[0], 0.74)); s.fineFrom(m); } } vhFlat(K, R, top + 0.12, 0, c); green(R, top + 0.12);
  } else if (k === 2) {   // rooms shifted in and out, with planting on the ledges
    vhTop(K, R, y1 + 0.01); for (let f = 0; f < up; f++) { if (f % 2 === 0 || f + 1 < up) sbFlat(F, f % 2 ? (left ? w * 0.12 : 0.012) : left ? 0.012 : w * 0.88, f % 2 ? (left ? w - 0.012 : w * 0.88) : left ? w * 0.12 : w - 0.012, f % 2 ? -1.5 : -K.d, 0, y(f + 1) - 0.01, shade(c, 0.7), -1); const x = f % 2 ? 1.5 : 0.02, sh = f % 2 ? 0 : w * 0.12, Q = vhIn(R, x, left ? sh : 0, left ? 0 : sh), G = sbFace(b, s, Q, 0), col = f % 2 ? wood : c; vhBody(K, Q, y(f), y(f + 1), col); sides(Q, y(f), 1); const a = G.L * (left ? 0.1 : 0.3), z = a + G.L * 0.6; vhBox(G, a - 0.16, z + 0.16, y(f) + 0.25, y(f + 1) - 0.3, 0, 0.3, f % 2 ? K.white : wood, "fetu", "f"); vhGlass(K, G, a, z, 0.314, y(f) + 0.4, fh - 0.85, 1, 1.6, K.white, 3, 0); if (f % 2) { vhFlat(K, R, y(f), 0, c); vhBox(F, 0, w, y(f) - 0.02, y(f) + 0.5, -0.45, 0.03, K.white, "ftub"); vhGreen(F, 0.1, w - 0.1, y(f) + 0.48, 0, 0.6, 0.9, v + f); } } if (up % 2) vhFlat(K, R, top, 0.3, c); else vhFlat(K, vhIn(R, 1.5), top, 0.3, c); green(up % 2 ? R : vhIn(R, 1.5), top);
  } else if (k === 3) {   // a roof of grass sloping to the street, or a sharp gable of standing-seam metal
    vhBody(K, R, y1, top, c, up); sides(); const steep = M(6) < 0.5, h = steep ? Math.min(5, w * 0.62) : 2.6, g = w > 6.5 ? 2 : 1; for (let f = 0; f < up; f++) for (let i = 0; i < g; i++) { const a = w * i / g + 0.45, z = w * (i + 1) / g - 0.45, wide = (f + i + b.model) % 2 ? 1 : 0.55; vhGlass(K, F, a, a + (z - a) * wide, 0.02, y(f) + 0.2, fh - 0.6, 1, 1.3, wood, 3, 0); if (wide < 1) slats(F, a + (z - a) * 0.6, z, y(f) + 0.2, y(f + 1) - 0.4, 0.014, wood, 0.3); }
    if (steep) { vhPitch(K, R, top, h, "gable", 0.04, c, 0.5, lerpColor(b.roof, 0xffffff, 0.4)); const t = w / 2, q = h * 0.62, e = w * 0.27; sbTri(F, [t - e, 0.03, top + 0.25], [t + e, 0.03, top + 0.25], [t, 0.03, top + 0.25 + q], [0, 1, 0], 0x2f4560); const m = s.mark(); sbQ(F, t - 0.05, t + 0.05, 0.044, top + 0.25, top + 0.2 + q, wood); sbQ(F, t - e * 0.7, t + e * 0.7, 0.044, top + 0.25 + q * 0.26, top + 0.35 + q * 0.26, wood); s.fineFrom(m); }
    else { vhPitch(K, R, top, h, "eave", 0.6, c, 0.75, GN_GREENS[1]); const m = s.mark(); for (let i = 0; i < 9; i++) { const t = w * M(30 + i), n = 0.3 + M(40 + i) * 7, yy = top + (n + 0.6) * h / (K.d * 0.75 + 0.6); sbTri(F, [Math.max(0.1, t - 0.6), -n + 0.4, yy + 0.02], [Math.min(w - 0.1, t + 0.6), -n + 0.4, yy + 0.02], [t, -n, yy + 0.75], [0, 1, 0.3], GN_GREENS[i % 4]); } gnHang(F, 0.05, w - 0.05, top, 0.62, 0.5, v, 0.6); s.fineFrom(m); }
  } else if (k === 4) {   // drawers of leaves, each a different length
    vhBody(K, R, y1, top, c, up); sides(); vhGlass(K, F, 0.35, w - 0.35, 0.02, y1 + 0.1, fh, up, 1.5, wood, 3, 0.5); for (let f = 0; f <= up; f++) { const a = f === up ? 0.05 : w * (0.02 + M(20 + f) * 0.3), z = f === up ? w - 0.05 : Math.min(w - 0.05, a + w * (0.55 + M(30 + f) * 0.3)), o = f === up ? 0.4 : 0.8, u = Math.max(y(f) - 0.2, SB_LOW + 0.01); vhBox(F, a, z, u, u + 0.7, 0, o, f % 2 && M(6) < 0.5 ? wood : K.white, f === up ? "febtu" : "fetu", "fe"); vhGreen(F, a + 0.08, z - 0.08, u + 0.68, Math.min(F.high, o) - 0.03, 0.65, Math.min(1.1, u + 0.68 - SB_LOW), v + f * 7, 1); } vhFlat(K, R, top, 0, c); green(R, top + 0.02);
  } else if (k === 5) {   // one great arch, with a garden room behind it
    const rec = 1.8, B = vhIn(R, rec), pw = w * (0.13 + M(6) * 0.05), yt = top + 0.7, rise = Math.min(w / 2 - pw, (top - y1) * 0.7), ys = top - 0.3 - rise; vhBody(K, B, y1, top, lerpColor(b.accent, c, 0.6), up); vhEnds(K, rec, y1, yt, c); sides(); vhGlass(K, sbFace(b, s, { ...B, n0: B.n0 - 0.02 }, 0), 0.3, w - 0.3, 0, y1, fh, up, 1.4, K.white, 1, 0.3);
    for (const [a, z] of [[0.012, pw], [w - pw, w - 0.012]]) sbQ(F, a, z, 0, y1, yt, c); if (M(7) < 0.7) sbArch(F, pw, w - pw, ys, rise, yt, 0, c, 8); else { sbSlope(F, [pw, 0, ys], [pw, 0, yt], [w / 2, 0, yt], [w / 2, 0, ys + rise], [0, 1, 0], c); sbSlope(F, [w - pw, 0, ys], [w - pw, 0, yt], [w / 2, 0, yt], [w / 2, 0, ys + rise], [0, 1, 0], c); } sbFlat(F, 0.012, w - 0.012, -rec, 0, y1 + 0.01, wood); const m = s.mark(); sbFlat(F, 0.012, w - 0.012, -rec, 0, top - 0.01, shade(c, 0.8), -1); vhPast(F, pw, 0, y1, top, c); vhPast(F, w * 0.4, -0.02, ys + rise, top, c);
    for (const [on, t, d] of [[F.c0, pw, -1], [F.c1, w - pw, 1]] as const) if (on) { sbWall(F, t + d * 0.012, -0.4, t + d * 0.012, 0, d, 0, y1, ys, shade(c, 0.8)); sbTri(F, [t, -0.012, ys], [t, -0.012, ys + rise], [t - d * rise * 0.6, -0.012, ys + rise], [0, -1, 0], shade(c, 0.8)); } for (const [t, d] of [[pw, 1], [w - pw, -1]]) sbWall(F, t, -0.4, t, 0, d, 0, y1, ys, shade(c, 0.9)); sbFlat(F, 0.02, w - 0.02, -0.35, 0, yt, K.white); sbWall(F, 0.02, -0.35, w - 0.02, -0.35, 0, -1, top, yt, c); s.fineFrom(m);
    for (let f = 1; f < up; f++) { vhBox(F, pw * 0.8, w - pw * 0.8, y(f) - 0.12, y(f) + 0.75, -0.9, -0.75, wood, "ftu"); const z = s.mark(); for (const e of [1, -1]) sbFlat(F, 0.02, w - 0.02, -rec, -0.9, y(f) - (e > 0 ? 0.02 : 0.12), shade(wood, e > 0 ? 0.9 : 0.7), e); s.fineFrom(z); /* (the gallery's floor behind its parapet) */ } vhBox(F, pw, w - pw, y1, y1 + 0.55, -0.4, 0.05, K.white, "ft"); vhGreen(F, pw + 0.05, w - pw - 0.05, y1 + 0.53, 0.05, 0.7, Math.min(1, y1 + 0.55 - K.ky), v, 0.9); vhFlat(K, R, top, 0, c); green(R, top, 2);
  } else {   // a green wall beside a strip of glass
    vhBody(K, R, y1, top + 0.5, c, up); sides(); const gw = w * (0.36 + M(6) * 0.14), a = left ? 0.25 : w - gw - 0.25, g0 = left ? gw + 0.7 : 0.3, g1 = left ? w - 0.3 : w - gw - 0.7; vhGlass(K, F, g0, g1, 0.02, y1 + 0.15, fh, up, 1.3, wood, 3, 0.35); sbQ(F, a, a + gw, 0.02, y1 + 0.3, top + 0.2, GN_GREENS[2]); const m = s.mark(); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { const t = a + gw * (j + (i % 2) * 0.4) / 3.4, u = y1 + 0.3 + (top - y1 - 0.4) * i / 4; gnCreeper(F, t, t + gw / 3.6, u, Math.min(top + 0.2, u + (top - y1) * 0.3), 0.04 + i * 0.014, v + i * 5 + j, 0.9); } vhBox(F, a - 0.1, a + gw + 0.1, y1 + 0.12, y1 + 0.3, 0, 0.3, wood, "fetu"); s.fineFrom(m); vhFlat(K, R, top + 0.5, 0, c); if (M(7) < 0.5) vhPergola(K, vhIn(R, 0.4, 0.4, 0.4, K.d - 4), top + 0.5, 2.2, wood); else green(R, top + 0.5, 2);
  }
};

export const GARDENHOUSE_TYPES: Record<string, BuildingType> = {
  limehouse: { draw: vhLimehouse, years: [1871, 1912], width: [4.8, 8], depth: [8, 14], floors: [1, 3], mats: ["stucco"], corner: "may",
    entries: [{ e: [ENTRY.flush, 0], w: 4 }, { e: [ENTRY.flush, 2], w: 2.5 }, { e: [ENTRY.recess, 0, 0, 0.6], w: 2 }, { e: [ENTRY.stoop, 0, 1, 0.4], w: 1.5 }, { e: [ENTRY.stoop, 2, 2, 0.4], w: 0.8 }], done: ["solar"] },
  galleryhouse: { draw: vhGalleryhouse, years: [1882, 1925], width: [5.4, 10], depth: [9, 15], floors: [2, 3], mats: ["wood", "stucco"], corner: "may",
    entries: [{ e: [ENTRY.recess, 2, 0, 1.7], w: 4 }, { e: [ENTRY.recess, 5, 0, 1.9], w: 2.5 }, { e: [ENTRY.recess, 0, 0, 1.6], w: 2 }, { e: [ENTRY.flush, 2], w: 2.5 }, { e: [ENTRY.flush, 5], w: 1.5 }, { e: [ENTRY.stoop, 2, 1, 0.4], w: 0.8 }], done: [] },
  tilerow: { draw: vhTilerow, years: [1895, 1938], width: [4.8, 7.4], depth: [9, 15], floors: [2, 3], mats: ["stucco", "tile"], corner: "may",
    entries: [{ e: [ENTRY.flush, 5], w: 3 }, { e: [ENTRY.flush, 2], w: 3 }, { e: [ENTRY.recess, 2, 0, 0.7], w: 2 }, { e: [ENTRY.recess, 2, 0, 1.7], w: 1.5 }, { e: [ENTRY.stoop, 5, 1, 0.4], w: 1 }, { e: [ENTRY.stoop, 2, 2, 0.4], w: 0.7 }], done: [] },
  patiohouse: { draw: vhPatiohouse, years: [1938, 1966], width: [8, 16], depth: [10, 15], floors: [1, 2], mats: ["stucco", "concrete"], corner: "may",
    entries: [{ e: [ENTRY.flush, 3], w: 3 }, { e: [ENTRY.flush, 1], w: 2 }, { e: [ENTRY.recess, 1, 0, 1.8], w: 3 }, { e: [ENTRY.recess, 3, 0, 2.2], w: 2.5 }, { e: [ENTRY.recess, 3, 0, 0.7], w: 1 }], done: ["solar"] },
  screenflats: { draw: vhScreenflats, years: [1937, 1967], width: [10, 26], depth: [12, 18], floors: [3, 5], mats: ["concrete", "stucco"], shop: "may", corner: "may", mid: true,
    entries: [{ e: [ENTRY.recess, 4, 0, 2.2], w: 4 }, { e: [ENTRY.recess, 1, 0, 1.8], w: 2 }, { e: [ENTRY.flush, 4], w: 2.5 }, { e: [ENTRY.flush, 1], w: 2 }, { e: [ENTRY.recess, 4, 0, 0.9], w: 1 }], done: ["awning"] },
  terracehill: { draw: vhTerracehill, years: [1966, 1985], width: [12, 34], depth: [14, 20], floors: [4, 8], mats: ["concrete"], shop: "may", corner: "may", mid: true,
    entries: [{ e: [ENTRY.recess, 4, 0, 2], w: 3 }, { e: [ENTRY.flush, 4], w: 3 }, { e: [ENTRY.flush, 1], w: 2 }, { e: [ENTRY.recess, 4, 0, 1], w: 1.5 }], done: ["awning"] },
  galleryslab: { draw: vhGalleryslab, years: [1955, 1983], width: [16, 42], depth: [12, 18], floors: [5, 12], mats: ["concrete"], shop: "may", corner: "may", mid: true,
    entries: [{ e: [ENTRY.recess, 4, 0, 2.2], w: 4 }, { e: [ENTRY.flush, 4], w: 3 }, { e: [ENTRY.flush, 1], w: 1.5 }, { e: [ENTRY.recess, 4, 0, 1], w: 1.5 }], done: ["awning"] },
  greenhouseflats: { draw: vhGreenhouseflats, years: [1986, 2023], width: [9, 28], depth: [12, 18], floors: [3, 7], mats: ["glass", "stucco", "metal", "wood"], shop: "may", corner: "may", mid: true,
    entries: [{ e: [ENTRY.flush, 1], w: 3 }, { e: [ENTRY.flush, 4], w: 3 }, { e: [ENTRY.recess, 4, 0, 2], w: 2.5 }, { e: [ENTRY.recess, 1, 0, 1.8], w: 1.5 }, { e: [ENTRY.recess, 1, 0, 0.8], w: 1 }], done: ["awning"] },
  slimgreen: { draw: vhSlimgreen, years: [1988, 2023], width: [4.8, 9], depth: [9, 15], floors: [2, 4], mats: ["stucco", "wood", "metal", "glass"], corner: "may",
    entries: [{ e: [ENTRY.flush, 1], w: 3 }, { e: [ENTRY.flush, 3], w: 3 }, { e: [ENTRY.recess, 1, 0, 0.8], w: 2 }, { e: [ENTRY.recess, 3, 0, 1.6], w: 2 }, { e: [ENTRY.stoop, 1, 1, 0.4], w: 0.8 }], done: [] },
};
