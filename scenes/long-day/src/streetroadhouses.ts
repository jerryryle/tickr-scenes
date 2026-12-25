// Building types: the houses and flats of Sun Mesa, a highway town built to be noticed (docs/long-day-histories.md, tools/streethistory.ts).
//
// A house here is one strong shape and a quiet part beside it that holds the door. Lengths along the front are measured as `p` from the end of the longer run,
// so the door is always in the farther half and a design is written once and mirrors itself. `n` is metres in from the front line, and `y` metres up.
// A shape that is round or pitched at its foot stands back, and the door is in a square **lobby** before it on the front line.
// The door's wall stands on the front line too, but where the entrance is a deep recess and the design has a porch: then the whole wall stands back (RdhKit.open).
//
// What stays past Batch.fineFrom's distance is the solids, the roofs, the glass and the broad bands of colour.
import type { Batch } from "./geom.ts";
import type { Rand } from "./rng.ts";
import type { Building, BuildingType } from "./streetbuild.ts";
import type { KerbDoor } from "./doors.ts";
import type { Entry } from "./streetdoors.ts";
import type { SbCrop, SbDraw, SbFace, SbP3, SbRect } from "./streetblocks.ts";
import { frontRect } from "./citykit.ts";
import { lerpColor, shade } from "./colour.ts";
import { WALLS } from "./contents.ts";
import { DOOR_BACK, lookDoor } from "./doors.ts";
import { PLACED, toTile } from "./placed.ts";
import { oacPlant, oacPlate } from "./streetoasis.ts";
import { rdcDome, rdcSail, rdcSun, rdcTurn } from "./streetroad.ts";
import { SB_CASE, SB_G, SB_GLASS, SB_LOW, SB_TWO, sbEntry, sbFace, sbFlat, sbLot, sbModel, sbPic, sbPt, sbQ, sbRound, sbSlope, sbTri, sbWall, sbWalled } from "./streetblocks.ts";
import { drawEntry, ENTRY, entryCut, entryOf } from "./streetdoors.ts";

type RdhLine = readonly (readonly [number, number])[];
type RdhInk = number | ((i: number) => number);
interface RdhKit {
  b: Building; s: Batch; M: (k: number) => number; Mi: (k: number, n: number) => number;
  R: SbRect; F: SbFace; w: number; d: number; up: number; cell: number;   // (F: the front's face, along p. up: the storeys over the ground floor)
  E: Entry | null; D: number; open: boolean;   // the entrance, how far back its door stands, and whether the whole wall stands there
  pd: number; q0: number; q1: number;          // the door's middle, and the stretch of the front the entrance takes
  ky: number; y1: number;                      // the height nothing hangs under on the wall at the door, and the ground floor's top
  left: boolean; st: readonly [boolean, boolean];   // whether p runs with the frontage, and whether p = 0 and p = w are on a street
  white: number; hot: readonly number[];       // the trim's pale tone, and the building's strong colours
  skip: (readonly [number, number])[];         // stretches of the front a part stands before, where no window goes (rdhWins)
}
const RDH_NEON = -6, RDH_LAMP = -2, RDH_CREAM = 0xffe2b0, RDH_GLASS = 0x2b3d4c, RDH_FH = 2.9, RDH_FOOT = 0xb4aea2;   // (facade.ts aux.z tags: a face that shines in its own colour after dark, and a warm lamp)
const RDH_DOORS = [0x1fa8a4, 0xf07a2c, 0xd8352c, 0xf4bc34, 0x2f5fb4, 0xf0e8d4];   // enamel colours, for a row of doors that are all different
const rdhLum = (c: number) => ((c >> 16 & 255) * 0.3 + (c >> 8 & 255) * 0.59 + (c & 255) * 0.11) / 255;

function rdhStart(b: Building, s: Batch, rnd: Rand): RdhKit {
  const { M, Mi } = sbModel(b), R = sbLot(b), F0 = sbFace(b, s, R, 0), w = F0.L, E = entryOf(b), door = b.door - b.a0, left = door > w / 2, k = E ? [E.keep[0] - b.a0, E.keep[1] - b.a0] : [door - 0.85, door + 0.85];
  const F = left ? F0 : { ...F0, a: R.a1, da: -1, c0: F0.c1, c1: F0.c0 }, [q0, q1] = left ? k : [w - k[1], w - k[0]], ky = E ? E.top + 0.57 : SB_G + 3.03, st = [b.flank[0] === "street", b.flank[1] === "street"];
  // (Street trees and what the city hangs on a wall ask where the walls are, as facadeBox would tell them.)
  const r = frontRect(b.side, R.a0, R.a1, R.n0, R.n1); for (const [x, z] of [[r.x0, r.z1], [r.x1, r.z1], [r.x1, r.z0], [r.x0, r.z0]]) PLACED.foot.push(...toTile(x, z)); WALLS.at = { x0: r.x0, z0: r.z0, x1: r.x1, z1: r.z1, top: ky + 0.2 };
  const pale = rdhLum(b.trim) > 0.6 ? b.trim : lerpColor(b.trim, 0xf6f0e2, 0.85), hot = [b.accent, rdhLum(b.trim) > 0.75 ? shade(b.wall, 0.92) : b.trim, b.wall];
  return { b, s, M, Mi, R, F, w, d: b.d, up: b.floors - 1, cell: Math.floor(rnd() * 40), E, D: E && E.kind === ENTRY.recess ? E.n - b.n0 : 0, open: false, pd: left ? door : w - door, q0, q1, ky, y1: ky + 0.2, left, st: left ? [st[0], st[1]] : [st[1], st[0]], white: pale, hot, skip: [] };
}
const rdhFine = (K: RdhKit, f: () => void) => { const m = K.s.mark(); f(); K.s.fineFrom(m); };
const rdhTop = (K: RdhKit, y: number) => { if (WALLS.at) WALLS.at.top = Math.max(WALLS.at.top, y); };
const rdhA = (K: RdhKit, p: number) => (K.left ? K.R.a0 + p : K.R.a1 - p);
// The face of the lot's end at p = 0 or p = w, whose t is n.
const rdhEnd = (K: RdhKit, e: 0 | 1): SbFace => sbFace(K.b, K.s, K.R, (e === 0) === K.left ? 1 : 2);
// How far out over the pavement a piece at height y may come: n no less than this.
const rdhOut = (K: RdhKit, y: number, n: number) => Math.max(n, -(y >= SB_LOW ? K.F.high : Math.max(0.03, K.F.low - 0.03)));
const rdhSilver = (c: number, k = 0.72) => lerpColor(c, 0xd2dade, k);

// ---- solids ------------------------------------------------------------------------------------------
// A stretch of wall `n` in, with the opening of a recessed entrance left out of it on the front line.
function rdhFront(K: RdhKit, p0: number, p1: number, n: number, y0: number, y1: number, c: number) {
  const C = n < 0.01 && !K.open ? entryCut(K.b) : null, h = C ? (C.a1 - C.a0) / 2 - 0.01 : 0; if (!C || K.pd + h < p0 || K.pd - h > p1 || y0 > C.y1) { sbQ(K.F, p0, p1, -n, y0, y1, c); return; }
  if (K.pd - h - p0 > 0.01) sbQ(K.F, p0, K.pd - h, -n, y0, y1, c); if (p1 - K.pd - h > 0.01) sbQ(K.F, K.pd + h, p1, -n, y0, y1, c); sbQ(K.F, Math.max(p0, K.pd - h), Math.min(p1, K.pd + h), -n, C.y1 - 0.01, y1, c);
}
// A box from p0 to p1, n0 to n1 and y0 to y1. `parts`: "f" front, "b" back, "l" and "r" its ends at p0 and p1, "t" top, "u" underside. `top` is its top's colour.
function rdhBox(K: RdhKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c: number, parts = "fblrt", top = c) {
  const F = K.F; n0 = rdhOut(K, y0, n0); if (n0 < -0.005) { p0 = Math.max(0.013, p0); p1 = Math.min(K.w - 0.013, p1); } if (p1 - p0 < 0.01 || n1 - n0 < 0.01 || y1 - y0 < 0.005) return; rdhTop(K, y1);
  // (Four walls without a top stand under a roof that starts a hair inside them: this closes the slit between the two.)
  if (!parts.includes("t") && sbWalled(parts)) sbFlat(F, p0 + 0.004, p1 - 0.004, 0.004 - n1, -n0 - 0.004, y1 - 0.02, c);
  for (const q of parts) {
    if (q === "f") rdhFront(K, p0, p1, n0, y0, y1, c); else if (q === "b") sbWall(F, p0, -n1, p1, -n1, 0, -1, y0, y1, shade(c, 0.94));
    else if (q === "l") sbWall(F, p0, -n0, p0, -n1, -1, 0, y0, y1, c); else if (q === "r") sbWall(F, p1, -n0, p1, -n1, 1, 0, y0, y1, c);
    else sbFlat(F, p0, p1, -n1, -n0, q === "t" ? y1 : y0, q === "t" ? top : shade(c, 0.78), q === "t" ? 1 : -1);
  }
}
// The side walls of the lot carried a little higher from n0 to n1, in front of the foot of a roof that stands a hair inside them.
const rdhBrim = (K: RdhKit, n0: number, n1: number, y: number, c: number) => { for (const [p, k] of [[0, -1], [K.w, 1]] as const) sbWall(K.F, p, -n0, p, -n1, k, 0, y, y + 0.03, c); };
// A box of which only its front is seen from afar.
const rdhSlim = (K: RdhKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c: number, parts = "lr", top = c, far = "f") => { rdhBox(K, p0, p1, n0, n1, y0, y1, c, far, top); rdhFine(K, () => rdhBox(K, p0, p1, n0, n1, y0, y1, c, parts, top)); };
const rdhLit = (F: SbFace, p: SbP3, q: SbP3, r: SbP3, h: SbP3, c: number, tag: number) => {
  const P = sbPt(F, p[0], p[1]), Q = sbPt(F, q[0], q[1]), R = sbPt(F, r[0], r[1]), O = sbPt(F, 0, 0), H = sbPt(F, h[0], h[1]);
  F.s.aux.set(0, 0, tag); F.s.tri(P[0], p[2], P[1], Q[0], q[2], Q[1], R[0], r[2], R[1], c, [H[0] - O[0], h[2], H[1] - O[1]], true); F.s.aux.set(0, 0, -1);
};
// An outline [p, y] in the front's plane drawn back from n0 to n1, from its left foot over the top to its right foot. `mid` sees every point of it. With `rec` its front
// end stands that far back inside a rim `rim` thick; `end` null leaves the ends open. 2 triangles a stretch for the skin, 1 for each end and 4 for the rim.
interface RdhSkin { skin: RdhInk; end: RdhInk | null; mid?: readonly [number, number]; rec?: number; rim?: number; rimC?: number; back?: boolean }
function rdhSolid(K: RdhKit, line: RdhLine, n0: number, n1: number, o: RdhSkin) {
  const F = K.F, N = line.length, m = o.mid ?? [(line[0][0] + line[N - 1][0]) / 2, line[0][1]], size = Math.max(...line.map(([p, y]) => Math.hypot(p - m[0], y - m[1]))), k = o.rec ? 1 - (o.rim ?? 0.22) / size : 1, col = (c: RdhInk, i: number) => (typeof c === "number" ? c : c(i));
  const I = (i: number): [number, number] => [m[0] + (line[i][0] - m[0]) * k, m[1] + (line[i][1] - m[1]) * k], e = n0 + (o.rec ?? 0); rdhTop(K, Math.max(...line.map((q) => q[1])));
  for (let i = 0; i < N - 1; i++) {
    const [a, u] = line[i], [z, v] = line[i + 1], h: SbP3 = [u - v, 0, z - a], [a1, u1] = I(i), [z1, v1] = I(i + 1), rc = o.rimC ?? shade(col(o.skin, i), 1.08);
    sbSlope(F, [a, -n0, u], [z, -n0, v], [z, -n1, v], [a, -n1, u], h, col(o.skin, i));
    if (o.rec) { sbSlope(F, [a, -n0, u], [z, -n0, v], [z1, -n0, v1], [a1, -n0, u1], [0, 1, 0], rc); sbSlope(F, [a1, -n0, u1], [z1, -n0, v1], [z1, -e, v1], [a1, -e, u1], [-h[0], 0, -h[2]], shade(rc, 0.8)); }
    if (o.end !== null) { sbTri(F, [m[0], -e, m[1]], [a1, -e, u1], [z1, -e, v1], [0, 1, 0], col(o.end, i)); if (o.back !== false) sbTri(F, [m[0], -n1, m[1]], [a, -n1, u], [z, -n1, v], [0, -1, 0], shade(col(o.end, i), 0.9)); }
  }
}
// The same of an outline [n, y] seen from the lot's end, drawn along the front from p0 to p1.
function rdhLong(K: RdhKit, line: RdhLine, p0: number, p1: number, skin: RdhInk, end: RdhInk | null, mid?: readonly [number, number]) {
  const F = K.F, N = line.length, m = mid ?? [(line[0][0] + line[N - 1][0]) / 2, line[0][1]], col = (c: RdhInk, i: number) => (typeof c === "number" ? c : c(i)); rdhTop(K, Math.max(...line.map((q) => q[1])));
  for (let i = 0; i < N - 1; i++) {
    const [a, u] = line[i], [z, v] = line[i + 1]; sbSlope(F, [p0, -a, u], [p1, -a, u], [p1, -z, v], [p0, -z, v], [0, v - u, z - a], col(skin, i));
    if (end !== null) for (const [p, k] of [[p0, -1], [p1, 1]] as const) sbTri(F, [p, -m[0], m[1]], [p, -a, u], [p, -z, v], [k, 0, 0], col(end, i));
  }
}
// A thick roof plate bent along [n, y], its underside, from p0 to p1.
function rdhPlate(K: RdhKit, line: RdhLine, p0: number, p1: number, th: number, top: number, edge: number, under = shade(edge, 0.8)) {
  const F = K.F, N = line.length; rdhTop(K, Math.max(...line.map((q) => q[1])) + th);
  for (let i = 0; i < N - 1; i++) {
    const [a, u] = line[i], [z, v] = line[i + 1]; sbSlope(F, [p0, -a, u + th], [p1, -a, u + th], [p1, -z, v + th], [p0, -z, v + th], [0, v - u, z - a], top); sbSlope(F, [p0, -a, u], [p1, -a, u], [p1, -z, v], [p0, -z, v], [0, u - v, a - z], under);
    for (const [p, k] of [[p0, -1], [p1, 1]] as const) sbSlope(F, [p, -a, u - 0.05], [p, -z, v - 0.05], [p, -z, v + th], [p, -a, u + th], [k, 0, 0], edge);   // (Its ends reach behind the wall's sloping top.)
  }
  const [a, u] = line[0], [z, v] = line[N - 1]; sbQ(F, p0, p1, -a, u, u + th, edge); sbWall(F, p0, -z, p1, -z, 0, -1, v, v + th, edge);
}
// The wall from the flat height y0 up to a roof's underside: across the front at n (`k` 1) or the back (-1), or at the end p of a roof bent along n.
function rdhFill(K: RdhKit, line: RdhLine, y0: number, n: number, c: number, k = 1, tag = -1) {
  for (let i = 1; i < line.length; i++) { const [a, u] = line[i - 1], [z, v] = line[i]; if (u > y0 + 0.01) rdhLit(K.F, [a, -n, y0], [z, -n, Math.max(y0, v)], [a, -n, u], [0, k, 0], c, tag); if (v > y0 + 0.01) rdhLit(K.F, [a, -n, y0], [z, -n, y0], [z, -n, v], [0, k, 0], c, tag); }
}
function rdhFillEnd(K: RdhKit, line: RdhLine, y0: number, p: number, k: number, c: number) {
  for (let i = 1; i < line.length; i++) { const [a, u] = line[i - 1], [z, v] = line[i]; if (u > y0 + 0.01) sbTri(K.F, [p, -a, y0], [p, -z, Math.max(y0, v)], [p, -a, u], [k, 0, 0], c); if (v > y0 + 0.01) sbTri(K.F, [p, -a, y0], [p, -z, y0], [p, -z, v], [k, 0, 0], c); }
}
const rdhArc = (a: number, z: number, y: number, rise: number, n = 8): [number, number][] => Array.from({ length: n + 1 }, (_, i) => { const w = Math.PI * i / n; return [(a + z) / 2 - Math.cos(w) * (z - a) / 2, y + Math.sin(w) * rise]; });
// Raised ribs over a round roof that runs from u0 to u1, about `every` m apart, along n or (`long`) along p.
function rdhRibs(K: RdhKit, line: RdhLine, u0: number, u1: number, c: number, long: boolean, every = 1.7) {
  rdhFine(K, () => {
    const F = K.F, m = [(line[0][0] + line[line.length - 1][0]) / 2, line[0][1]], L = line.map(([q, y]): [number, number] => [m[0] + (q - m[0]) * 1.012, m[1] + (y - m[1]) * 1.012 + 0.012]), n = sbRound((u1 - u0) / every, 2, 7);
    for (let j = 1; j < n; j++) for (let i = 0; i < L.length - 1; i++) { const x = u0 + (u1 - u0) * j / n, [a, u] = L[i], [z, v] = L[i + 1], P = (e: number, q: number, y: number): SbP3 => (long ? [x + e, -q, y] : [q, -x - e, y]); sbSlope(F, P(-0.06, a, u), P(0.06, a, u), P(0.06, z, v), P(-0.06, z, v), long ? [0, v - u, z - a] : [u - v, 0, z - a], c); }
  });
}
// A hipped or pyramid roof over p0..p1 and n0..n1 with a boxed eave. 10 triangles.
function rdhHip(K: RdhKit, p0: number, p1: number, n0: number, n1: number, y: number, rise: number, c: number, eave: number, run = Math.min(p1 - p0, n1 - n0) / 2) {
  const F = K.F, a: SbP3 = [p0 + run, -(n0 + run), y + rise], z: SbP3 = [p1 - run, -(n0 + run), y + rise], e: SbP3 = [p0 + run, -(n1 - run), y + rise], g: SbP3 = [p1 - run, -(n1 - run), y + rise]; rdhTop(K, y + rise);
  sbSlope(F, [p0, -n0, y], [p1, -n0, y], z, a, [0, 1, 1], c); sbSlope(F, [p0, -n1, y], [p1, -n1, y], g, e, [0, -1, 1], c); sbSlope(F, [p0, -n0, y], a, e, [p0, -n1, y], [-1, 0, 1], c); sbSlope(F, [p1, -n0, y], z, g, [p1, -n1, y], [1, 0, 1], c);
  if (g[0] - e[0] > 0.02 && a[1] - e[1] > 0.02) sbSlope(F, a, z, g, e, [0, 0, 1], shade(c, 1.05)); rdhBox(K, p0, p1, n0, n1, y - 0.16, y, eave, "fblru");
}

// ---- openings ----------------------------------------------------------------------------------------
interface RdhLook { w: number; h: number; sill: number; pitch: number; crop?: SbCrop; fr?: number; eye?: boolean; least?: number }
// A round window with a proud rim, at the point c of a face, facing `h`. A third of them are lit after dark.
function rdhEye(F: SbFace, c: SbP3, h: SbP3, r: number, rim: number, cell: number, out = 0.08, n = 8) {
  const l = Math.hypot(...h), k = [h[0] / l, h[1] / l, h[2] / l], g = Math.hypot(k[0], k[1]) || 1, u = [-k[1] / g, k[0] / g, 0], v = [k[1] * u[2] - k[2] * u[1], k[2] * u[0] - k[0] * u[2], k[0] * u[1] - k[1] * u[0]];
  const P = (i: number, q: number, e: number): SbP3 => { const w = (i + 0.5) / n * Math.PI * 2, x = Math.cos(w) * q, y = Math.sin(w) * q; return [c[0] + u[0] * x + v[0] * y + k[0] * e, c[1] + u[1] * x + v[1] * y + k[1] * e, c[2] + u[2] * x + v[2] * y + k[2] * e]; }, o: SbP3 = [c[0] + k[0] * out, c[1] + k[1] * out, c[2] + k[2] * out], tag = cell % 3 ? -1 : RDH_LAMP;
  for (let i = 0; i < n; i++) rdhLit(F, o, P(i, r, out), P(i + 1, r, out), h, RDH_GLASS, tag);
  const m = F.s.mark(); for (let i = 0; i < n; i++) { sbSlope(F, P(i, r, out + 0.02), P(i + 1, r, out + 0.02), P(i + 1, r * 1.24, out + 0.02), P(i, r * 1.24, out + 0.02), h, rim); if (out > 0.1) { const a = (i + 1) / n * Math.PI * 2, x = Math.cos(a), y = Math.sin(a); sbSlope(F, P(i, r * 1.24, out + 0.02), P(i + 1, r * 1.24, out + 0.02), P(i + 1, r * 1.24, -0.3), P(i, r * 1.24, -0.3), [u[0] * x + v[0] * y, u[1] * x + v[1] * y, u[2] * x + v[2] * y], shade(rim, 0.85)); } } F.s.fineFrom(m);
}
// A window whose foot's middle is at (t, y) of a wall standing at `o`, in its painted frame.
function rdhWin(K: RdhKit, F: SbFace, t: number, y: number, w: number, h: number, o: number, L: { crop?: SbCrop; fr?: number }) {
  sbPic(F, t - w / 2, t + w / 2, o + 0.04, y, y + h, L.crop ?? (w > 1.7 ? SB_TWO : SB_CASE), 0xffffff, K.cell++, Math.floor(y / 2.7)); rdhFine(K, () => sbQ(F, t - w / 2 - 0.1, t + w / 2 + 0.1, o + 0.026, y - 0.1, y + h + 0.1, L.fr ?? K.white));
}
function rdhLights(K: RdhKit, F: SbFace, o: number, t0: number, t1: number, y: number, L: RdhLook) {
  const W = t1 - t0; if (W < (L.least ?? 0.95)) return; const n = sbRound(W / L.pitch, 1, 9), p = W / n;
  for (let i = 0; i < n; i++) { const m = t0 + p * (i + 0.5); if (L.eye) rdhEye(F, [m, o, y + L.sill + L.h / 2], [0, 1, 0], Math.min(L.h / 2, p * 0.36), L.fr ?? K.white, K.cell++, 0.06); else rdhWin(K, F, m, y + L.sill, Math.min(L.w, p - 0.4), L.h, o, L); }
}
// What is left of the stretch from p0 to p1 clear of the parts in `off`.
const rdhClear = (p0: number, p1: number, off: RdhLine) => off.reduce<[number, number][]>((runs, [a, z]) => runs.flatMap(([u, v]): [number, number][] => (z <= u || a >= v ? [[u, v]] : [[u, a], [z, v]])), [[p0, p1]]);
// The windows of a front wall `n` in from p0 to p1, `floors` storeys of them from y0, clear of K.skip and, on the ground, of the entrance.
function rdhWins(K: RdhKit, p0: number, p1: number, n: number, y0: number, floors: number, L: RdhLook) {
  for (let f = 0; f < floors; f++) { const y = f ? K.y1 + (f - 1) * RDH_FH : y0; for (const [a, z] of rdhClear(p0, p1, y < SB_G + 1 ? [...K.skip, [K.q0 - 0.05, K.q1 + 0.05]] : K.skip)) rdhLights(K, K.F, -n, a, z, y, L); }
}
// The windows of the walls at p0 and p1 that look on a street.
function rdhSides(K: RdhKit, p0: number, p1: number, n0: number, n1: number, floors: number, L: RdhLook) {
  for (const e of [0, 1] as const) if (K.st[e]) { const S = rdhEnd(K, e), o = e ? p1 - K.w : -p0, q = { ...L, pitch: Math.max(3, Math.min(4.5, L.pitch)), least: 1.2 }; for (let f = 0; f < floors; f++) rdhLights(K, S, o, n0 + 0.4, n1 - 0.4, f ? K.y1 + (f - 1) * RDH_FH : SB_G, q); }
}
// A wall of glass, `every` m a light, in bars of colour c.
function rdhGlass(K: RdhKit, F: SbFace, t0: number, t1: number, o: number, y0: number, y1: number, c = K.white, every = 1.3) {
  if (t1 - t0 < 0.3) return; const n = sbRound((t1 - t0) / every, 1, 14); sbQ(F, t0, t1, o + 0.02, y0, y1, 0xffffff, SB_GLASS[0], K.cell++, Math.max(1, n >> 1), 24 / 128, 104 / 128);
  rdhFine(K, () => { for (let i = 0; i <= n; i++) { const t = t0 + (t1 - t0) * i / n; sbQ(F, Math.max(t0, t - 0.045), Math.min(t1, t + 0.045), o + 0.034, y0, y1, c); } });
}
// Boards: dark joints across a wall, level or upright.
function rdhBoards(K: RdhKit, F: SbFace, t0: number, t1: number, y0: number, y1: number, o: number, c: number, upright = false, every = 0.5) {
  const door = F === K.F && Math.abs(o + (K.open ? K.D : 0)) < 0.01, q = (a: number, z: number, u: number, v: number, col: number) => {   // (none runs across the entrance)
    if (!door || u > K.ky || z < K.q0 || a > K.q1) sbQ(F, a, z, o + 0.012, u, v, col); else if (upright) { if (v > K.ky) sbQ(F, a, z, o + 0.012, K.ky, v, col); } else { if (K.q0 - a > 0.05) sbQ(F, a, K.q0, o + 0.012, u, v, col); if (z - K.q1 > 0.05) sbQ(F, K.q1, z, o + 0.012, u, v, col); }
  };
  rdhFine(K, () => { const n = sbRound((upright ? t1 - t0 : y1 - y0) / every, 2, 16); for (let i = 1; i < n; i++) if (upright) { const t = t0 + (t1 - t0) * i / n; q(t - 0.025, t + 0.025, y0, y1, shade(c, 0.84)); } else { const y = y0 + (y1 - y0) * i / n; q(t0, t1, y - 0.025, y + 0.025, shade(c, 0.86)); } });
}

// ---- the entrance and what stands before a house -------------------------------------------------------
// The front door with its steps, path and a lamp beside it. `wall` lines a recess.
function rdhDoor(K: RdhKit, wall: number, frame = K.white, lamp = true) {
  const { b, s, E, F } = K, m = s.mark(), stone = 0xd8cebc, F0 = sbFace(b, s, K.R, 0);
  if (!E) sbEntry(b, F0, b.door - b.a0, "plain", SB_G + 3);
  else if (!K.open) { drawEntry(s, b, { stone, wood: frame, wall }); s.fineFrom(m + 30); }
  else {
    lookDoor(s, { side: b.side, a: b.door, n: E.n, half: E.half, h: E.h, look: E.look, frame, panel: b.accent } as KerbDoor, E.sill, DOOR_BACK); s.fineFrom(m + 30);
    rdhFine(K, () => { if (b.n0 > 0.1) sbFlat(F, K.pd - E.lane, K.pd + E.lane, 0.002, b.n0 - 0.05, SB_G + 0.022, stone); });
  }
  if (lamp) rdhFine(K, () => { const t = K.q0 - 0.16, o = -(K.open ? K.D : 0) + 0.04; if (t > 0.2) { sbQ(F, t - 0.11, t + 0.11, o, SB_G + 1.8, SB_G + 2.2, RDH_CREAM, RDH_LAMP); sbQ(F, t - 0.15, t + 0.15, o, SB_G + 2.2, SB_G + 2.28, 0x3a3e42); } });
}
// A square lobby round the door, on the front line and `back` m deep, before a shape that stands back. `kind`: a thick flat roof, a round one, one that rises to the street, or a steep gable.
function rdhLobby(K: RdhKit, back: number, c: number, roof: number, kind: number, o: { p0?: number; p1?: number; y1?: number } = {}): [number, number] {
  let p0 = o.p0 ?? Math.max(0, K.q0 - 0.15), p1 = o.p1 ?? Math.min(K.w, K.q1 + 0.15); if (p0 < 0.5) p0 = 0; if (K.w - p1 < 0.5) p1 = K.w; const y = o.y1 ?? K.ky + 0.06, a = Math.max(0.013, p0 - 0.12), z = Math.min(K.w - 0.013, p1 + 0.12), W = p1 - p0; back = Math.max(back, K.D + 0.3);
  rdhBox(K, p0, p1, 0, back, SB_G, y, c, "flrb"); rdhDoor(K, shade(c, 0.8));
  const f = rdhOut(K, y, -0.3);
  if (kind === 1) rdhSolid(K, rdhArc(a, z, y, Math.min(1.1, W * 0.42), 6), f, back, { skin: roof, end: K.white, rec: 0.12, rim: 0.16 });
  else if (kind === 2) { const L: RdhLine = [[f, y + 0.75], [back, y]]; rdhPlate(K, L, a, z, 0.2, roof, roof); rdhFill(K, [[p0, y + 0.68], [p1, y + 0.68]], y, 0, c); for (const [p, k] of [[p0, -1], [p1, 1]] as const) rdhFillEnd(K, [[0, y + 0.68], [back, y]], y, p, k, c); }
  else if (kind === 3) { const h = Math.min(1.7, W * 0.55), L: RdhLine = [[a, y], [(p0 + p1) / 2, y + h], [z, y]]; oacPlate(K.F, L, -back, -f, 0.2, roof, shade(roof, 1.08), shade(roof, 0.75)); rdhFill(K, L, y, 0, K.white); rdhFill(K, L, y, back, shade(K.white, 0.9), -1); }
  else rdhBox(K, a, z, f, back, y, y + 0.32, roof, "fblrtu");
  return [p0, p1];
}
// A low wall of blocks along the front between the house and the lot's end, with a coping.
function rdhYard(K: RdhKit, p0: number, p1: number, n: number, c: number, h = 1.25) {
  if (p1 - p0 < 0.25) return; rdhBox(K, p0, p1, n, n + 0.2, SB_G, SB_G + h, c, "fblr"); rdhBox(K, Math.max(0.013, p0 - 0.03), Math.min(K.w - 0.013, p1 + 0.03), n - 0.05, n + 0.25, SB_G + h, SB_G + h + 0.1, K.white, "fbtlr");
}
// One plant of a gravel garden before the front, where there is room for it beside the way to the door.
function rdhPlant(K: RdhKit, p: number, h: number) {
  const { b, s } = K, r = h * [0.95, 0.55, 0.3][K.Mi(88, 3)]; if (b.n0 < 2 * r + 0.15 || p < r + 0.1 || p > K.q0 - r - 0.3) return; rdhFine(K, () => oacPlant(b, s, rdhA(K, p), b.n0 / 2, SB_G, h, K.Mi(88, 3), b.model));
}
// Pipe rails along a deck's edge at o = -n from p0 to p1.
function rdhRail(K: RdhKit, F: SbFace, p0: number, p1: number, o: number, y: number, c: number, every = 1.5) {
  sbQ(F, p0, p1, o, y + 0.88, y + 0.97, c); sbWall(F, p0, o - 0.02, p1, o - 0.02, 0, -1, y + 0.88, y + 0.97, c);
  rdhFine(K, () => { sbQ(F, p0, p1, o, y + 0.45, y + 0.51, c); const n = sbRound((p1 - p0) / every, 1); for (let i = 0; i <= n; i++) { const t = p0 + (p1 - p0 - 0.06) * i / n; sbQ(F, t, t + 0.06, o + 0.01, y, y + 0.88, c); } });
}
// Square posts at the given places, clear of the way to the door.
function rdhPosts(K: RdhKit, ps: readonly number[], n: number, y0: number, y1: number, th: number, c: number, slant = 0) {
  const g = (K.E?.lane ?? 0.8) + 0.16 + th / 2; for (const q of ps) { if (Math.abs(q - K.pd) < g && y0 < K.ky) continue; const p = Math.max(th / 2 + 0.02, Math.min(K.w - th / 2 - 0.02, q)); if (!slant) rdhBox(K, p - th / 2, p + th / 2, n, n + th, y0, y1, c, "flrb"); else rdhBar(K, [p, -n, y0], [p + slant, -n, y1], th, c); }
}
// A square bar between two points [p, o, y] of one plane across the front.
function rdhBar(K: RdhKit, a: SbP3, z: SbP3, th: number, c: number) {
  const l = Math.hypot(z[0] - a[0], z[2] - a[2]) || 1, u = -(z[2] - a[2]) / l * th / 2, v = (z[0] - a[0]) / l * th / 2, P = (q: SbP3, k: number, o: number): SbP3 => [q[0] + u * k, q[1] - o, q[2] + v * k];
  sbSlope(K.F, P(a, 1, 0), P(z, 1, 0), P(z, -1, 0), P(a, -1, 0), [0, 1, 0], c); const m = K.s.mark(); sbSlope(K.F, P(a, 1, th), P(z, 1, th), P(z, -1, th), P(a, -1, th), [0, -1, 0], shade(c, 0.9)); for (const k of [1, -1]) sbSlope(K.F, P(a, k, 0), P(z, k, 0), P(z, k, th), P(a, k, th), [u * k, 0, v * k], shade(c, 0.94)); K.s.fineFrom(m);
}
// The house's plain body: its front `n` in, `floors` storeys tall under a lid, with its windows.
function rdhHouse(K: RdhKit, p0: number, p1: number, n: number, n1: number, y1: number, c: number, L: RdhLook | null, floors = 1, lid: number | null = K.b.roof) {
  rdhBox(K, p0, p1, n, n1, SB_G, y1, c, lid === null ? "fblr" : "fblrt", lid ?? c); if (L) { rdhWins(K, p0 + 0.15, p1 - 0.15, n, SB_G, floors, L); rdhSides(K, p0, p1, n, n1, floors, L); }
}
const RDH_SMALL: RdhLook = { w: 1.15, h: 1.35, sill: 0.95, pitch: 2.7 }, RDH_WIDE: RdhLook = { w: 3, h: 1.35, sill: 1, pitch: 4.4 }, RDH_EYE: RdhLook = { w: 1, h: 1, sill: 1.1, pitch: 1.9, eye: true };

// ---- 1907-1941: cottages sold as kits -------------------------------------------------------------------
const rdhKitCottage: SbDraw = (b, _g, s, rnd) => {
  const K = rdhStart(b, s, rnd), { M, Mi, F, w, d, up } = K, late = b.year > 1930, kind = late ? 1 + Mi(3, 2) : Mi(3, 7); K.open = K.D > 1.2; const n = K.open ? K.D : 0, c = b.wall, tr = K.white, y1 = K.ky + (late ? 0.12 : K.open ? 0.75 : 0.3) + up * 2.75, th = 0.2, wide = rdhOut(K, SB_G, -0.4) < -0.1;
  K.y1 = y1 - up * 2.75; const L: RdhLook = { w: 1, h: 1.5, sill: 0.85, pitch: 2.3 }; const cp = !late ? 0 : K.open ? Math.max(1.4, K.q0 - 0.5) : Math.min(K.q0 - 1.2, 2.2 + M(12) * 0.8), cut = late && cp > 1.3, up4 = M(4) < 0.25;   // (a later one is lower and plainer, with a porch cut into one corner: the door's, or the other)
  if (cut && !K.open) { const v = K.y1 - 0.45; rdhBox(K, cp, w, 0, d, SB_G, y1, c, "fblr"); rdhBox(K, 0, cp, 1.8, d, SB_G, y1, c, "fblt"); rdhWins(K, cp + 0.15, w - 0.15, 0, SB_G, 1, L); rdhLights(K, F, -1.8, 0.2, cp - 0.1, SB_G, L); rdhBox(K, 0, cp, 0, 1.8, v, y1, c, "flut"); if (up) rdhLights(K, F, 0, 0.15, w - 0.15, K.y1, L); rdhSides(K, 0, w, 2, d, 1 + up, L); rdhPosts(K, [0.12], 0.03, SB_G, v, 0.2, tr); rdhBoards(K, F, cp + 0.02, w - 0.02, SB_G + 0.3, y1, 0, c); }
  else { rdhHouse(K, 0, w, n, d, y1, c, L, 1 + up, null); rdhBoards(K, F, 0.02, w - 0.02, SB_G + 0.3, y1, -n, c, up4); }
  if (cut && K.open) { const v = K.ky + 0.02; rdhBox(K, 0, cp, 0, n, SB_G, y1, c, "flrt"); rdhLights(K, F, 0, 0.15, cp - 0.15, SB_G, L); rdhBoards(K, F, 0.02, cp - 0.02, SB_G + 0.3, y1, 0, c); if (up) { rdhBox(K, cp, w, 0, n, v, y1, c, "frut"); rdhLights(K, F, 0, 0.15, w - 0.15, K.y1, L); } else rdhBox(K, cp, w, 0, n, v, y1, tr, "frut"); rdhPosts(K, [w - 0.13], 0.03, SB_G, v, 0.2, tr); }
  const nf = cut ? 0 : n;
  rdhFine(K, () => { for (const t of cut ? [] : [0.013, w - 0.16]) if (t + 0.15 < K.q0 || t > K.q1) sbQ(F, t, t + 0.147, -n + 0.02, SB_G, y1, tr); }); rdhDoor(K, shade(c, 0.85), tr);
  const rf = b.roof, front = (p0: number, p1: number, rise: number, n0: number, y = y1, back = d, clip = false, win = true) => {   // a gable to the street
    const m = (p0 + p1) / 2, L2: RdhLine = clip ? [[p0, y], [p0 + (m - p0) * 0.62, y + rise * 0.62], [m + (p1 - m) * 0.38, y + rise * 0.62], [p1, y]] : [[p0, y], [m, y + rise], [p1, y]], f = rdhOut(K, y, n0 - 0.4);
    if (!clip) oacPlate(F, L2, -back, -f, th, rf, tr, shade(c, 0.6));
    else {
      const [, A, B] = L2, g = -(n0 + 1.5), T = y + rise + th, e = (q: readonly [number, number], o: number): SbP3 => [q[0], o, q[1] + th], o = -f;
      for (const [k, lo, hi] of [[-1, L2[0], A], [1, L2[3], B]] as const) { const h: SbP3 = [k * rise, 0, m - p0]; sbTri(F, e(lo, o), e(hi, o), [m, g, T], h, rf); sbTri(F, e(lo, o), [m, g, T], [m, -back, T], h, rf); sbTri(F, e(lo, o), [m, -back, T], e(lo, -back), h, rf); sbSlope(F, [lo[0], o, lo[1]], e(lo, o), e(hi, o), [hi[0], o, hi[1]], [0, 1, 0], tr); sbWall(F, lo[0], o, lo[0], -back, k, 0, y, y + th, tr); }
      sbTri(F, e(A, o), e(B, o), [m, g, T], [0, 1, 1], rf); sbQ(F, A[0], B[0], o, A[1], A[1] + th, tr); rdhFill(K, [[p0, y + th], [m, T], [p1, y + th]], y, back, c, -1);
    }
    rdhFill(K, L2, y, n0, shade(c, M(5) < 0.5 ? 1.08 : 0.9)); if (!clip) rdhFill(K, L2, y, back, c, -1); rdhTop(K, y + rise);
    if (win && rise > 1.5) { if (M(6) < 0.4) rdhEye(F, [m, -n0, y + rise * 0.38], [0, 1, 0], Math.min(0.45, rise * 0.18), tr, K.cell++, 0.05); else rdhWin(K, F, m, y + rise * 0.14, 0.9, rise * 0.34, -n0, {}); }
  };
  const side = (rise: number, n0: number, y = y1) => { const f = rdhOut(K, y - 0.12, n0 - 0.4), g = (n0 + d) / 2; rdhPlate(K, [[f, y - 0.12], [g, y + rise], [d, y]], 0.013, w - 0.013, th, rf, tr); for (const [p, k] of [[0, -1], [w, 1]] as const) rdhFillEnd(K, [[n0, y - 0.12 + (rise + 0.12) * (n0 - f) / (g - f)], [g, y + rise], [d, y]], y, p, k, c); };
  const r0 = Math.min(3.3, w * 0.34 + M(7) * 0.5) * (late ? 0.72 : 1), dormer = (m: number, W: number, n0: number, y: number, h: number) => { rdhBox(K, m - W / 2, m + W / 2, n0, n0 + 3, y, y + h, c, "flr"); rdhWin(K, F, m, y + 0.35, W * 0.55, h - 0.45, -n0, {}); oacPlate(F, [[m - W / 2 - 0.2, y + h - 0.12], [m, y + h + W * 0.36], [m + W / 2 + 0.2, y + h - 0.12]], -(n0 + 3.2), -n0 + 0.25, 0.14, rf, tr); rdhFill(K, [[m - W / 2, y + h], [m, y + h + W * 0.36], [m + W / 2, y + h]], y + h, n0, c); };
  if (kind === 0) front(0, w, r0, n);
  else if (kind === 1) { if (rdhOut(K, y1, nf - 0.4) < -0.005) rdhBrim(K, nf, d, y1, c); rdhHip(K, 0, w, rdhOut(K, y1, nf - 0.4), d, y1 + 0.16, r0 * 0.9, rf, tr); if (w > 8 && !late) dormer(w * 0.5, 1.9, n + 1, y1 + 0.3, 1.15); }
  else if (kind === 2) front(0, w, r0 * 1.05, nf, y1, d, true);
  else if (kind === 3) { side(Math.min(2.8, d * 0.26), n); dormer(w * (0.3 + 0.4 * M(8)), 2.6, n + 0.5, y1 + 0.1, 1.2); }
  else if (kind === 4) { side(Math.min(2.4, d * 0.22), n); const p1 = Math.max(3, Math.min(K.q0 - 0.1, w * 0.56)), g = K.open ? 0.5 : n; if (K.open) { rdhBox(K, 0, p1, g, n, SB_G, y1, c, "flr"); rdhBoards(K, F, 0.02, p1 - 0.02, SB_G + 0.3, y1, -g, c); rdhLights(K, F, -g, 0.15, p1 - 0.15, SB_G, L); if (up) rdhLights(K, F, -g, 0.15, p1 - 0.15, K.y1, L); } front(0.004, p1, Math.min(2.6, p1 * 0.5), g, y1, d * 0.5); }
  else if (kind === 5) { const L2: RdhLine = [[0, y1], [w * 0.13, y1 + r0 * 0.72], [w / 2, y1 + r0 * 1.12], [w * 0.87, y1 + r0 * 0.72], [w, y1]]; oacPlate(F, L2, -d, -rdhOut(K, y1, n - 0.4), th, rf, tr, shade(c, 0.6)); rdhFill(K, L2, y1, n, c); rdhFill(K, L2, y1, d, c, -1); rdhBoards(K, F, w * 0.14, w * 0.86, y1, y1 + r0 * 0.7, -n, c); for (const k of w > 8.5 ? [-1, 1] : [0]) rdhWin(K, F, w / 2 + k * 1.1, y1 + 0.25, 1, Math.min(1.3, r0 * 0.55), -n, {}); }
  else { const W = Math.max(3.4, w * 0.5), p1 = Math.min(w, K.pd + W / 2), p0 = Math.max(0, p1 - W); front(0, w, r0 * 0.95, n + 0.9, y1, d, false, p0 > w / 2 + 0.6 || p1 < w / 2 - 0.6); rdhBox(K, 0, w, n, n + 0.95, y1, y1 + 0.02, rf, "ft"); front(p0, p1, W * Math.min(0.36, r0 * 0.95 / w - 0.04), n, y1 + 0.02, n + 2); }   // (no steeper than the great gable, which would show it from behind)
  // The porch: a roof on square posts over the set-back wall, and its floor.
  if (K.open && !cut) {
    const all = kind === 4 ? Math.min(K.q0 - 0.1, Math.max(3, w * 0.56)) : M(9) < 0.6 ? 0 : Math.min(K.q0 - 0.3, w * 0.45), y = K.ky + 0.06, a = Math.max(0.02, all), f = rdhOut(K, y, -0.25), shed = M(10) < 0.6;
    if (shed) rdhPlate(K, [[f, y - 0.05], [n, y + 0.36]], a, w - 0.02, 0.14, rf, tr); else rdhBox(K, a, w - 0.02, f, n, y, y + 0.3, tr, "flrtu", rf);
    const ps: number[] = [a + 0.12, w - 0.14], m = sbRound((w - a) / 2.6, 1); for (let i = 1; i < m; i++) ps.push(a + (w - a) * i / m); rdhPosts(K, ps, 0.06, SB_G, y, 0.17, tr);
    rdhFine(K, () => { sbFlat(F, a, w - 0.02, -n, -0.02, SB_G + 0.02, 0xc4a884); if (K.q0 - 0.3 > a + 0.8) { rdhRail(K, F, a + 0.1, K.q0 - 0.25, -0.12, SB_G - 0.05, tr, 0.4); } });
  }
  if (wide && M(11) < 0.6 && kind !== 4 && !cut) rdhFine(K, () => { const t = Math.min(K.q0 - 1, w * 0.25); if (t > 0.9) { rdhBox(K, t - 0.6, t + 0.6, n - 0.24, n, SB_G + 0.6, SB_G + 0.8, tr, "flrt"); rdhBox(K, t - 0.55, t + 0.55, n - 0.2, n, SB_G + 0.8, SB_G + 0.95, b.accent, "flrt"); } });
};

// ---- 1926-1953: a motor court turned into homes ------------------------------------------------------------
const rdhCourt: SbDraw = (b, _g, s, rnd) => {
  const K = rdhStart(b, s, rnd), { M, Mi, F, w, d } = K, kind = Mi(3, 7), c = b.wall, cw = 4.5 + M(4) * 0.9, pw = 2.8 + M(5) * 0.4, lay = Mi(6, 3), top = SB_G + 2.75;
  interface Unit { p0: number; p1: number; set: number; door?: boolean; big?: boolean }
  let u0 = K.pd - cw / 2, u1 = K.pd + cw / 2; if (u0 < 0) { u1 -= u0; u0 = 0; } if (u1 > w) { u0 = Math.max(0, u0 - (u1 - w)); u1 = w; } if (w - u1 < 2.3) { u1 = w; if (u1 - u0 > 6.2) u0 = Math.min(K.q0 - 0.35, u1 - cw); }
  const U: Unit[] = [], ports: [number, number][] = [], fill = (a: number, z: number, near: 0 | 1) => {   // (`near`: which end touches the door's cabin)
    const L = z - a; if (L < 0.05) return; const n = Math.floor((L + 0.9) / (cw + pw)); if (!n) { if (L > 2.2) ports.push([a, z]); return; }
    const big = L > 13, kB = big ? 1.35 : 1, k = L / (n * (cw + pw) + (kB - 1) * cw); let x = near ? a : z; const dir = near ? 1 : -1;
    for (let i = 0; i < n; i++) { const p = pw * k, q = cw * k * (i === n - 1 ? kB : 1), P = (e: number, f: number): [number, number] => (dir > 0 ? [e, f] : [f, e]); ports.push(P(x, x + dir * p)); x += dir * p; const [p0, p1] = P(x, x + dir * q), mid = Math.min(i, n - 1 - i); U.push({ p0, p1, big: big && i === n - 1, set: big && i === n - 1 ? 0.3 : lay === 0 ? 0.35 : lay === 1 ? (i % 2 ? 0.4 : 2.2) : 0.6 + 1.7 * Math.min(2, mid + (n > 2 ? 0.6 : 1)) }); x += dir * q; }
  };
  U.push({ p0: u0, p1: u1, set: 0, door: true }); fill(0, u0, 0); fill(u1, w, 1); const tallAt = K.up ? (U.find((u) => u.big) ?? U[0]) : null;
  U.forEach((u, i) => {
    const { p0, p1, set: n } = u, W = p1 - p0, m = (p0 + p1) / 2, ch = u === tallAt, y = (u.door ? Math.max(top, K.ky + 0.05) : top + (u.big ? 0.5 : 0)) + (ch ? 2.7 : 0), n1 = Math.min(d, n + (u.big || ch ? 7.5 : 6.2)), dc = u.door ? b.accent : RDH_DOORS[(i * 2 + b.model) % 6], wall = u.big || (kind === 5 && i % 2) ? shade(c, 0.94) : c;
    rdhBox(K, p0, p1, n, n1, SB_G, y, wall, "fblr"); if (kind !== 2 && kind !== 1) rdhBoards(K, F, p0 + 0.02, p1 - 0.02, SB_G, y, -n, wall, kind === 5);
    if (u.door) { rdhDoor(K, shade(c, 0.85)); const a = K.q0 - p0, z = p1 - K.q1; if (Math.max(a, z) > 1.1) rdhWin(K, F, a > z ? p0 + a / 2 - 0.12 : p1 - z / 2, SB_G + 0.95, Math.min(1.5, Math.max(a, z) - 0.7), 1.25, -n, { fr: dc }); }
    else { const t = i % 2 ? p0 + 0.95 : p1 - 0.95, v = i % 2 ? p1 - W * 0.32 : p0 + W * 0.32; sbQ(F, t - 0.47, t + 0.47, -n + 0.04, SB_G, SB_G + 2.1, dc); rdhWin(K, F, v, SB_G + 0.95, Math.min(1.8, W * 0.36), 1.25, -n, { fr: dc }); rdhFine(K, () => { sbQ(F, t - 0.58, t + 0.58, -n + 0.026, SB_G, SB_G + 2.21, K.white); sbQ(F, t - 0.2, t + 0.2, -n + 0.054, SB_G + 1.3, SB_G + 1.75, RDH_CREAM, i % 2 ? RDH_LAMP : -1); }); }
    if (ch) rdhLights(K, F, -n, p0 + 0.2, p1 - 0.2, y - 2.7, { ...RDH_SMALL, fr: dc });
    for (const e of [0, 1] as const) if (K.st[e] && (e ? p1 > w - 0.01 : p0 < 0.01)) rdhLights(K, rdhEnd(K, e), 0, n + 0.4, n1 - 0.3, SB_G, RDH_SMALL);
    const f = rdhOut(K, y, n - 0.35), rf = b.roof, a = Math.max(0.013, p0 - 0.2), z = Math.min(w - 0.013, p1 + 0.2);
    if (kind === 0 || kind === 5) { const r = W * (kind === 5 ? 0.72 : 0.36), L: RdhLine = [[a, y], [m, y + r], [z, y]]; oacPlate(F, L, -n1 - 0.015, -f, kind === 5 ? 0.3 : 0.18, rf, K.white, shade(rf, 0.7)); rdhFill(K, L, y, n, kind === 5 ? K.white : c); rdhFill(K, L, y, n1, c, -1); if (kind === 5) rdhEye(F, [m, -n, y + r * 0.34], [0, 1, 0], 0.42, dc, K.cell++, 0.05); rdhTop(K, y + r); }
    else if (kind === 1) { for (const [k, h] of [[0.5, 0.45], [0.33, 0.85], [0.16, 1.2]]) rdhBox(K, m - W * k, m + W * k, n + (0.5 - k) * 0.12, n + 0.35 - (0.5 - k) * 0.12, y + h - 0.42, y + h, c, "fblrt", K.white); sbFlat(F, p0, p1, -n1, -n, y + 0.01, rf); sbQ(F, m - 0.35, m + 0.35, -n + 0.02, y + 0.1, y + 0.62, dc); }
    else if (kind === 2) rdhSolid(K, rdhArc(p0, p1, y, W * 0.36, 7), n - 0, n1, { skin: (j) => shade(rf, j % 2 ? 1.05 : 0.97), end: (j) => (j % 2 ? dc : K.white), rec: 0.16, rim: 0.2, rimC: K.white });
    else if (kind === 3) { rdhPlate(K, [[f, y - 0.03], [n + 2.6, y + 1.15], [n1 + 0.015, y - 0.03]], a, z, 0.18, rf, K.white); for (const [p, k] of [[p0, -1], [p1, 1]] as const) rdhFillEnd(K, [[n, y - 0.03 + 1.18 * (n - f) / (n + 2.6 - f)], [n + 2.6, y + 1.15], [n1, y]], y, p, k, c); }
    else if (kind === 4) rdhHip(K, a, z, f, n1, y + 0.16, W * 0.62, rf, K.white, Math.min(W * 0.5, (n1 - n) / 2));
    else { rdhBox(K, p0, p1, n, n1, y, y + 0.02, rf, "t"); const A = rdhArc(p0 + 0.02, p1 - 0.02, y, W * 0.32, 8); rdhSolid(K, A, n + 0.02, n + 0.3, { skin: K.white, end: c }); sbQ(F, p0, p1, -n + 0.03, y, y + 0.2, dc); }
  });
  for (const [i, [a, z]] of ports.entries()) {   // the car ports: a roof between two cabins, open at the front
    if (z - a < 0.3) continue; const y = top - 0.25, n = 1.3; rdhBox(K, a, z, n, n + 5, y, y + 0.22, K.white, `fbtu${a < 0.02 ? "l" : ""}${z > w - 0.02 ? "r" : ""}`, b.roof); rdhBox(K, a, z, n + 4.4, n + 4.6, SB_G, y, shade(c, 0.72), "fb"); if (a < 0.02 || z > w - 0.02) rdhPosts(K, [a < 0.02 ? 0.12 : w - 0.12], n + 0.1, SB_G, y, 0.16, K.white);
    rdhFine(K, () => { sbFlat(F, a + 0.05, z - 0.05, -(n + 4.4), b.n0 - 0.05, SB_G + 0.015, 0xcfc4b2); if (i % 2 === 0) rdhBoards(K, F, a, z, SB_G, y, -(n + 4.4), shade(c, 0.72), true, 0.6); });
  }
};

// ---- 1934-1953: streamlined houses -------------------------------------------------------------------------
// A band round a corner of radius r whose middle is (p + r, n + r) and on along the front to p1, standing `o` proud of it. `to` is how far it goes down the side.
function rdhWrap(K: RdhKit, p: number, n: number, r: number, p1: number, y0: number, y1: number, o: number, c: number, to = 0, tile = -1, seg = 5) {
  const F = K.F, P = (i: number): [number, number] => { const w = i / seg * Math.PI / 2; return [Math.max(K.st[0] ? -1 : 0.01, p + r - Math.cos(w) * (r + o)), -(n + r) + Math.sin(w) * (r + o)]; }, u = tile >= 0 ? 1 : 0, cell = K.cell++;
  for (let i = 0; i < seg; i++) { const [a, e] = P(i), [z, g] = P(i + 1), w = (i + 0.5) / seg * Math.PI / 2; sbWall(F, a, e, z, g, -Math.cos(w), Math.sin(w), y0, y1, c, tile, (cell + i * 0.5) * u, 0.5 * u, 24 / 128 * u, 104 / 128 * u); }
  if (p1 - p - r > 0.02) sbQ(F, p + r, p1, -n + o, y0, y1, c, tile, cell * u, Math.max(1, Math.round((p1 - p - r) / 2.6)) * u, 24 / 128 * u, 104 / 128 * u); if (to > r) sbWall(F, p - o, -(n + r), p - o, -(n + to), -1, 0, y0, y1, c, tile, cell * u, Math.max(1, Math.round((to - r) / 2.6)) * u, 24 / 128 * u, 104 / 128 * u);
}
// A block with its corner at p0 rounded.
function rdhRounded(K: RdhKit, p0: number, p1: number, n0: number, n1: number, r: number, y0: number, y1: number, c: number, lid: number | null) {
  const F = K.F; rdhTop(K, y1); for (let i = 0; i < 5; i++) { const P = (j: number): [number, number] => { const w = j / 5 * Math.PI / 2; return [p0 + r - Math.cos(w) * r, -(n0 + r) + Math.sin(w) * r]; }, [a, e] = P(i), [z, g] = P(i + 1), w = (i + 0.5) / 5 * Math.PI / 2; sbWall(F, a, e, z, g, -Math.cos(w), Math.sin(w), y0, y1, c); if (lid !== null) sbTri(F, [p0 + r, -(n0 + r), y1], [a, e, y1], [z, g, y1], [0, 0, 1], lid); }
  rdhFront(K, p0 + r, p1, n0, y0, y1, c); sbWall(F, p0, -(n0 + r), p0, -n1, -1, 0, y0, y1, c); sbWall(F, p1, -n0, p1, -n1, 1, 0, y0, y1, c); sbWall(F, p0, -n1, p1, -n1, 0, -1, y0, y1, c); if (lid !== null) { sbFlat(F, p0 + r, p1, -(n0 + r), -n0, y1, lid); sbFlat(F, p0, p1, -n1, -(n0 + r), y1, lid); }
}
const rdhLiner: SbDraw = (b, _g, s, rnd) => {
  const K = rdhStart(b, s, rnd), { M, Mi, F, w, d, up } = K, kind = Mi(3, 7), c = lerpColor(b.wall, 0xfbf6ea, rdhLum(b.wall) > 0.75 ? 0.2 : 0.55), hot = b.accent, r = Math.max(1.1, Math.min(3, K.q0 * 0.5, w * 0.27)), y1 = K.y1 + 0.55, lid = b.roof, side = K.st[0] ? d - 1 : 0;
  rdhRounded(K, 0, w, 0, d, r, SB_G, y1, c, lid); K.y1 = y1; rdhDoor(K, shade(c, 0.85), K.white);
  const g1 = K.q0 - 0.25, bands = (y: number, n: number, p0: number, p1: number, q: number, k: number, R = r) => { for (let i = 0; i < k; i++) (i ? rdhFine : (_: RdhKit, f: () => void) => f())(K, () => rdhWrap(K, p0, n, R, p1, y - i * 0.24, y - i * 0.24 + 0.12, 0.035, i % 2 && M(20) < 0.5 ? b.trim : q, side)); };
  if (kind % 3 !== 1) rdhWrap(K, 0, 0, r, Math.max(r, g1), SB_G + 0.95, SB_G + 2.25, 0.02, 0xffffff, side, SB_GLASS[0]); else { for (let i = 0, n = sbRound((g1 - r) / 1.7, 1, 4); i < n; i++) if (g1 - r > 0.9) rdhEye(F, [r + (g1 - r) * (i + 0.5) / n, 0, SB_G + 1.6], [0, 1, 0], 0.46, hot, K.cell++, 0.1); rdhWrap(K, 0, 0, r, r, SB_G + 0.5, SB_G + 2.4, 0.02, 0xbfe0dc, 0); rdhFine(K, () => { for (let y = SB_G + 0.9; y < SB_G + 2.3; y += 0.4) rdhWrap(K, 0, 0, r, r, y - 0.02, y + 0.02, 0.035, 0x86b4b4); }); }
  bands(y1 - 0.24, 0, 0, w - 0.013, hot, kind === 2 || kind === 5 ? 1 : 2 + Mi(4, 2)); if (w - K.q1 > 1.3) rdhEye(F, [(K.q1 + w) / 2, 0, SB_G + 1.6], [0, 1, 0], Math.min(0.5, (w - K.q1) * 0.24), hot, K.cell++, 0.1); rdhSides(K, w, w, 0, d, 1, RDH_WIDE);
  const x = w * (0.42 + 0.14 * M(5)), y2 = y1 + RDH_FH, rail = (p0: number, p1: number) => rdhRail(K, F, p0, p1, -0.16, y1, K.white), curl = () => { rdhWrap(K, 0.15, 0.15, r, Math.max(r + 0.2, x), y1 + 0.88, y1 + 0.97, 0, K.white, 0); rdhFine(K, () => { rdhWrap(K, 0.15, 0.15, r, Math.max(r + 0.2, x), y1 + 0.44, y1 + 0.5, 0, K.white, 0); }); };
  if (up || kind === 6) {
    const lo = up ? 0 : 0.8, hy = y2 - lo;
    if (kind === 0 || kind === 3) {   // a cabin drawn back over a deck, with a round corner of its own
      const p = Math.max(1.6, x * 0.55), n = 1.7, R = Math.min(2, r); rdhRounded(K, p, w, n, d - 1, R, y1, hy, c, lid); rdhWrap(K, p, n, R, w - 0.6, y1 + 0.95, y1 + 2.15, 0.02, 0xffffff, 0, SB_GLASS[0]); rdhWrap(K, p, n, R, w - 0.013, hy - 0.2, hy + 0.06, 0.12, hot); curl(); rdhRail(K, F, x, w - 0.05, -0.16, y1, K.white);
    } else if (kind === 1 || kind === 4) {   // the whole storey, with a drum at its corner
      rdhRounded(K, 0, w, 0.03, d, r, y1, hy, c, lid); rdhWrap(K, 0, 0.03, r, w - 0.5, y1 + 0.95, y1 + 2.15, 0.02, 0xffffff, side, SB_GLASS[0]); bands(hy - 0.2, 0.03, 0, w - 0.013, hot, 2);
      rdcTurn(b, s, rdhA(K, r + 0.15), b.n0 + r + 0.2, [[r, hy], [r, hy + 0.45], [r, hy + 1.4], [r + 0.1, hy + 1.4], [r + 0.1, hy + 1.6], [0, hy + 1.65]], [c, RDH_GLASS, hot, hot, c], 10); rdhTop(K, hy + 1.6);
    } else {   // a ship's bridge on the deck, and a leaning stack
      const p = Math.max(1.65, K.q0 - 2.5), z = Math.min(w - 0.2, p + Math.max(4.5, w * 0.5)), n = 1.2; rdhRounded(K, p, z, n, n + 5, 1.2, y1, hy, c, lid); rdhWrap(K, p, n, 1.2, z - 0.3, y1 + 1.05, y1 + 2.05, 0.02, 0xffffff, 0, SB_GLASS[0]); rdhWrap(K, p, n, 1.2, z, hy, hy + 0.18, 0.2, hot); curl(); if (x < w - 1) rail(x, w - 0.05);
      const f = Math.max(0.9, p - 1.4); rdcTurn(b, s, rdhA(K, Math.min(f, w - 1)), b.n0 + 4.5, [[0.62, y1], [0.62, y1 + 1.7], [0.62, y1 + 2.3], [0.62, y1 + 2.7], [0, y1 + 2.7]], [c, hot, K.white, 0x33383c], 8, { squash: 1.4 });
    }
  } else if (kind === 0 || kind === 4) { curl(); rail(Math.max(r + 0.2, x), w - 0.05); rdhBox(K, w * 0.5, Math.min(w - 0.4, w * 0.5 + 3.4), 3.2, 6.4, y1, y1 + 2, c, "flrbt"); sbQ(F, w * 0.5 + 0.3, Math.min(w - 0.7, w * 0.5 + 3.1), -3.18, y1 + 0.5, y1 + 1.6, 0xffffff, SB_TWO[0], K.cell++, 1, 0.2, 0.6); }
  else if (kind === 1 || kind === 5) {   // a drum of glass over the round corner, under a flat cap
    rdcTurn(b, s, rdhA(K, r + 0.12), b.n0 + r + 0.15, [[r - 0.15, y1], [r - 0.15, y1 + 0.45], [r - 0.15, y1 + 1.5], [r + 0.12, y1 + 1.5], [r + 0.12, y1 + 1.75], [0, y1 + 1.85]], [c, RDH_GLASS, hot, hot, K.white], 10); rdhTop(K, y1 + 1.8); rail(2 * r + 0.4, w - 0.05);
  } else if (kind === 2) {   // three fins that climb over the door
    for (let i = 0; i < 3; i++) { const p = K.q0 - 0.75 - i * 0.55; if (p > 0.5) rdhBox(K, p - 0.1, p + 0.1, i * 0.12 - 0.42, 2.4, K.ky + 0.3, y1 + 2 - i * 0.55, i ? b.trim : hot, "flrtbu"); } curl(); if (![0.75, 1.3, 1.85].some((i) => K.q0 - i > 0.5 && K.q0 - i < Math.max(r + 0.2, x) + 0.1)) rdhPosts(K, [0.15 + r, Math.max(r + 0.2, x) - 0.04], 0.16, y1, y1 + 0.9, 0.07, K.white);
  } else { rdhRounded(K, 0.5, Math.max(4, w * 0.62), 1, d - 2, Math.min(r, 2), y1, y1 + 1.1, c, lid); rdhWrap(K, 0.5, 1, Math.min(r, 2), Math.max(4, w * 0.62), y1 + 0.7, y1 + 0.95, 0.03, hot); rail(Math.max(4.4, w * 0.62 + 0.4), w - 0.05); }
};

// ---- 1946-1966: Army huts to live in ----------------------------------------------------------------------
const rdhHut: SbDraw = (b, _g, s, rnd) => {
  const K = rdhStart(b, s, rnd), { M, Mi, F, w, d, up } = K, kind = Mi(3, 8), hot = b.accent, c = b.wall, tr = K.white, skin = (i: number) => shade(c, i % 2 ? 1.05 : 0.96), rib = shade(c, 0.78), lob = Mi(4, 4), sun = M(5) < 0.45, end = sun ? (i: number) => (i % 2 ? hot : tr) : M(6) < 0.5 ? hot : tr;
  const endOn = (p0: number, p1: number, n: number, h: number, q: RdhInk, o: { y?: number; glass?: boolean; deep?: number } = {}) => {   // a hut with its round end to the street
    const y = o.y ?? SB_G, m = (p0 + p1) / 2, W = p1 - p0, L = rdhArc(p0, p1, y, h, 8), rec = o.deep ?? 0.14; rdhSolid(K, L, n, d - 0.2, { skin, end: q, rec, rim: 0.2, rimC: tr }); rdhRibs(K, L, n + 0.3, d - 0.4, rib, false); const e = -(n + rec);
    const clear = (t: number, v: number) => v < p1 - 0.5 && t > p0 + 0.4; if (o.glass) { const z = Math.min(m + W * 0.27, K.q0 - 0.35); if (z - m + W * 0.27 > 1) rdhGlass(K, F, m - W * 0.27, Math.max(m - W * 0.27 + 1, z), e, y + 0.1, y + Math.min(2.3, h * 0.72), tr); }
    else for (const k of W > 6.6 ? [-1, 1] : [0]) { const t = m + k * W * 0.2; if ((t + 0.8 < K.q0 - 0.1 || t - 0.8 > K.q1 + 0.1 || y > K.ky) && clear(t - 0.7, t + 0.7)) rdhWin(K, F, t, y + 0.9, 1.25, Math.min(1.3, h * 0.36), e, { fr: sun ? tr : undefined }); }
    // (The round window keeps clear of the lobby's roof.)
    if (h > 3.7 && (y > K.ky || Math.abs(m - K.pd) > (K.q1 - K.q0) / 2 + 0.8 || y + h * 0.76 - 0.55 > K.ky + 1.1)) rdhEye(F, [m, e, y + h * 0.76], [0, 1, 0], 0.42, sun ? c : tr, K.cell++, 0.05);
  };
  const sideOn = (p0: number, p1: number, n: number, D2: number, h: number, y = SB_G, wins = true) => {   // one lying along the street, with no window where K.skip has another part
    const L = rdhArc(n, n + D2, y, h, 8), q = sun ? (i: number) => (i % 2 ? hot : tr) : hot; rdhLong(K, L, p0, p1, skin, q); rdhRibs(K, L, p0 + 0.1, p1 - 0.1, rib, true, 1.9);
    for (const e of [0, 1] as const) if (K.st[e]) { const S = rdhEnd(K, e), o = e ? p1 - w : -p0; for (const k of [-1, 1]) rdhWin(K, S, n + D2 / 2 + k * D2 * 0.2, y + 0.9, 1.2, 1.2, o, { fr: tr }); }
    if (wins) { const free = (t: number) => (t + 0.95 < K.q0 - 0.2 || t - 0.95 > K.q1 + 0.2 || y > K.ky) && K.skip.every(([a, z]) => t + 1.1 < a || t - 1.1 > z), k = sbRound((p1 - p0) / 3.4, 1, 5); for (let i = 0; i < k; i++) { const t = p0 + (p1 - p0) * (i + 0.5) / k; if (!free(t)) continue; const y0 = y + 0.95, H = 1.45, f = n + D2 / 2 - Math.sqrt(Math.max(0, 1 - ((y0 - y) / h) ** 2)) * D2 / 2 - 0.1; rdhBox(K, t - 0.85, t + 0.85, f, f + 1.6, y0, y0 + H, tr, "flr"); rdhBox(K, t - 1, t + 1, f - 0.25, f + 2, y0 + H, y0 + H + 0.12, hot, "flrtu"); rdhWin(K, F, t, y0 + 0.15, 1.35, H - 0.3, -f, { fr: tr }); } }
  };
  const set = Math.max(0.9, K.D + 0.35), hOf = (W: number) => Math.min(W * 0.52, 3.9 + up * 1.1, Math.max(3.1, W * 0.46));
  if (kind === 5) {   // a block storey, or a low block wall, with the hut on top
    const y = K.ky + 0.15; K.y1 = y; rdhHouse(K, 0, w, 0, d, y, lerpColor(K.b.trim, 0xf2ead8, 0.6), RDH_SMALL, 1, tr); rdhDoor(K, shade(tr, 0.85)); rdhBox(K, 0.013, w - 0.013, -0.12, 0.1, y - 0.02, y + 0.2, hot, "ftu"); const W = up ? w - 0.6 : w - 0.9; if (w > 9.5) sideOn(0.3, 0.3 + W, 0.6, Math.min(7, d - 1.2), up ? 3.2 : 2.3, y + 0.02, up > 0); else endOn(0.3, w - 0.3, 0.5, Math.min(3.4, w * 0.42), end, { y: y + 0.02 }); return;
  }
  if (kind === 3) {   // a boarded front, square, stepped or notched, with the hut behind
    const W = Math.min(w, 9.5), h = hOf(W), y = Math.max(K.ky + 0.3, SB_G + h * 0.72), p0 = w - W, wall = lerpColor(tr, c, 0.15), top = SB_G + h + 0.45, n1 = 0.3, L = rdhArc(p0 + 0.1, w - 0.1, SB_G, h, 8); const nb = Math.max(n1, K.D + 0.2); rdhSolid(K, L, nb - 0.06, d, { skin, end: c }); rdhRibs(K, L, nb + 0.4, d - 0.3, rib, false);
    rdhBox(K, p0, w, 0, nb, SB_G, y, wall, "fblrt"); rdhWins(K, p0 + 0.2, w - 0.2, 0, SB_G, 1, { ...RDH_SMALL, fr: hot }); rdhDoor(K, shade(wall, 0.85)); if (M(7) < 0.5) { rdhBox(K, p0 + W * 0.14, w - W * 0.14, 0.012, n1, y, (y + top) / 2, wall, "flrtb"); rdhBox(K, p0 + W * 0.3, w - W * 0.3, 0.024, n1 - 0.02, (y + top) / 2, top, hot, "flrtb"); } else { rdhBox(K, p0 + W * 0.2, w - W * 0.2, 0.012, n1, y, top, hot, "flrtb"); for (let i = 1; i < 4; i++) rdhFine(K, () => sbQ(F, p0 + W * 0.2 + 0.2, w - W * 0.2 - 0.2, 0.01, y + (top - y) * i / 4 - 0.06, y + (top - y) * i / 4 + 0.06, tr)); }
    rdhBoards(K, F, p0 + 0.02, w - 0.02, SB_G, y, 0, wall, true, 0.7); if (p0 > 0.3) { if (p0 > 3.2) { K.skip = [[p0, w]]; sideOn(0.2, p0 + 1.2, 1.4, 5.5, 2.7); } else rdhYard(K, 0, p0, 0.5, tr); } return;
  }
  if (kind === 1 || kind === 4 || (kind === 6 && w > 10)) {   // along the street
    const D2 = Math.min(d - set, 6.4 + up * 1.4), h = up ? 4.4 : 3.3, W6 = Math.min(5.2, K.q0 - 1), l0 = Math.max(0, K.q0 - Math.min(K.q0 + 1, Math.max(3.4, w * 0.45))); if (kind === 4) K.skip = [[l0, K.q0]]; else if (kind === 6 && W6 > 3) K.skip = [[0.7, 0.7 + W6]]; sideOn(0.2, w - 0.2, set, D2, h);
    if (kind === 4) { const p0 = l0, [a] = rdhLobby(K, set + 1.6, lerpColor(tr, hot, 0.12), hot, 0, { p0, y1: K.ky + 0.1 }); rdhLights(K, F, 0, a + 0.2, K.q0 - 0.05, SB_G, { ...RDH_WIDE, fr: hot }); }
    else if (kind === 6) { rdhLobby(K, set + 1.5, tr, hot, lob); const W = W6; if (W > 3) { const L = rdhArc(0.7, 0.7 + W, SB_G, W * 0.56, 7), g = set - 0.5; rdhSolid(K, L, g, set + D2 * 0.5, { skin, end, rec: 0.14, rim: 0.18, rimC: tr }); rdhGlass(K, F, 0.7 + W * 0.22, 0.7 + W * 0.78, -g - 0.14, SB_G + 0.2, SB_G + W * 0.38, tr); } }
    else rdhLobby(K, set + 1.5, tr, hot, lob);
    return;
  }
  if (kind === 2 && w > 12.5) {   // two huts side by side, and the lobby between or before them
    const W = (w - 0.8) / 2, h = hOf(Math.min(W, 8)), W1 = Math.min(W, 8); endOn(0.2, 0.2 + W1, set, h, end); endOn(w - 0.2 - W1, w - 0.2, set, h * (M(8) < 0.5 ? 0.86 : 1), sun ? hot : tr); if (w - 2 * W1 > 1) rdhBox(K, W1, w - W1, set + 0.7, set + 5, SB_G, SB_G + 2.6, lerpColor(tr, c, 0.3), "fblrt", b.roof); rdhLobby(K, set + 0.9, lerpColor(tr, c, 0.1), hot, lob); return;
  }
  const W = Math.min(w - 0.3, 8.6), h = hOf(W), p0 = w - W - 0.15; endOn(p0, p0 + W, set, h, end, { glass: kind === 7 || kind === 0 && M(9) < 0.4, deep: kind === 7 ? 1.3 : undefined }); rdhLobby(K, set + 0.9, lerpColor(tr, c, 0.1), hot, lob);
  if (p0 > 3) { const y = SB_G + 2.7, z = Math.min(p0 + 1, K.q0 - 0.2); rdhBox(K, 0, z, set + 0.5, set + 6, SB_G, y, lerpColor(tr, c, 0.25), "fblrt", b.roof); rdhLights(K, F, -(set + 0.5), 0.2, z - 0.4, SB_G, { ...RDH_WIDE, fr: hot }); rdhBox(K, 0.013, z, set + 0.2, set + 0.7, y, y + 0.25, hot, "ftu"); if (K.st[0]) rdhLights(K, rdhEnd(K, 0), 0, set + 0.9, set + 5.6, SB_G, RDH_SMALL); } else if (p0 > 0.6) rdhYard(K, 0, p0, set, tr);
};

// ---- 1948-1976: silver trailers for good --------------------------------------------------------------------
// A trailer with round ends from u0 to u1 along the front (or, `deep`, back from it) and its near side at v0, standing on y0. 88 triangles, 56 of them afar.
function rdhTrailer(K: RdhKit, u0: number, u1: number, v0: number, y0: number, c: number, band: number, deep = false, wide = 2.5, h = 2.35) {
  const F = K.F, P = (u: number, v: number, y: number): SbP3 => (deep ? [v, -u, y] : [u, -v, y]), H = (u: number, v: number, y: number): SbP3 => (deep ? [v, -u, y] : [u, -v, y]), m = v0 + wide / 2, my = y0 + h * 0.46; rdhTop(K, y0 + h);
  const sec: [number, number][] = [[-0.42, 0], [-0.5, 0.14], [-0.5, 0.66], [-0.36, 0.93], [0, 1], [0.36, 0.93], [0.5, 0.66], [0.5, 0.14], [0.42, 0]], st: [number, number][] = [[u0, 0.5], [u0 + 0.32, 0.8], [u0 + 1, 1], [u1 - 1, 1], [u1 - 0.32, 0.8], [u1, 0.5]];
  const at = (i: number, j: number): [number, number, number] => { const [u, k] = st[i], [x, y] = sec[j]; return [u, m + x * wide * (0.35 + 0.65 * k), my + (y0 + y * h - my) * k]; };
  const skin = (j: number) => { for (let i = 0; i < 5; i++) { const a = at(i, j), z = at(i + 1, j), q = at(i + 1, j + 1), e = at(i, j + 1), ux = i === 0 ? -2 : i === 1 ? -0.7 : i === 3 ? 0.7 : i === 4 ? 2 : 0; sbSlope(F, P(...a), P(...z), P(...q), P(...e), H(ux * 0.4, (a[1] + e[1]) / 2 - m, (a[2] + e[2]) / 2 - my), shade(c, j === 1 || j === 6 ? 0.98 : j === 0 || j === 7 ? 0.8 : 1.08)); } }; for (const j of [1, 2, 3, 4, 5]) skin(j); rdhFine(K, () => { for (const j of [0, 6, 7]) skin(j);
    for (const i of [0, 1, 3, 4]) sbSlope(F, P(...at(i, 0)), P(...at(i + 1, 0)), P(...at(i + 1, 8)), P(...at(i, 8)), [0, 0, -1], shade(c, 0.6)); });   // (its rounded ends from below)
  for (const [i, k] of [[0, -1], [5, 1]] as const) for (let j = 1; j < 8; j++) sbTri(F, P(...at(i, 0)), P(...at(i, j)), P(...at(i, j + 1)), H(k, 0, 0), shade(c, 1.02));
  const S = (a: number, z: number, o: number, ya: number, yb: number, col: number, tile?: SbCrop) => { const G: SbFace = deep ? { ...F, a: F.a + F.da * v0, n: F.n, da: 0, dn: 1, oa: -F.da, on: 0 } : { ...F, n: F.n + v0 }; if (tile) sbPic(G, a, z, o, ya, yb, tile, col, K.cell++); else sbQ(G, a, z, o, ya, yb, col); };
  S(u0 + 1, u1 - 1, 0.02, y0 + h * 0.24, y0 + h * 0.36, band); if (deep) { const [a, z] = [v0 + wide * 0.24, v0 + wide * 0.76]; sbPic(F, a, z, -u0 + 0.03, y0 + h * 0.36, y0 + h * 0.62, SB_TWO, 0xffffff, K.cell++); }
  return S;
}
const rdhTrailers: SbDraw = (b, _g, s, rnd) => {
  const K = rdhStart(b, s, rnd), { M, Mi, F, w, d } = K, kind = Mi(3, 7), hot = b.accent, c = rdhSilver(b.wall), tr = K.white, set = Math.max(1.3, K.D + 0.4), y0 = SB_G + 0.55, col = lerpColor(b.trim, hot, rdhLum(b.trim) > 0.75 ? 0.35 : 0);
  const park = (p0: number, p1: number, n: number, q: { awning?: boolean; deck?: boolean } = {}) => {   // one along the street, on blocks, with its windows
    const S = rdhTrailer(K, p0, p1, n, y0, c, hot), L = p1 - p0, k = sbRound((L - 2) / 1.9, 1, 4); for (let i = 0; i < k; i++) { const t = p0 + 1.1 + (L - 2.2) * (i + 0.5) / k; if (t + 0.6 < K.q0 - 0.1 || t - 0.6 > K.q1 || n > 1) S(t - 0.62, t + 0.62, 0.03, y0 + 0.95, y0 + 1.6, 0xffffff, SB_TWO); }
    rdhBox(K, p0 + 0.9, p1 - 0.9, n + 0.25, n + 2.2, SB_G, y0 + 0.08, shade(col, 0.55), "fblr"); const z = Math.min(p1 - 0.7, K.q0 - 0.4), A = p0 + 0.7;
    if (q.awning && z - A > 1.6) { const Y = y0 + 2.15, f = Math.max(0.12, n - 2.1), m = sbRound((z - A) / 0.55, 3, 11); for (let i = 0; i < m; i++) { const a = A + (z - A) * i / m, e = A + (z - A) * (i + 1) / m, cc = i % 2 ? hot : tr; sbSlope(F, [a, -f, Y - 0.5], [e, -f, Y - 0.5], [e, -n, Y], [a, -n, Y], [0, 1, 2], cc); sbQ(F, a, e, -f, Y - 0.72, Y - 0.5, cc); } sbSlope(F, [A, -f, Y - 0.52], [z, -f, Y - 0.52], [z, -n, Y - 0.02], [A, -n, Y - 0.02], [0, -1, -2], shade(hot, 0.6)); rdhPosts(K, [A + 0.06, z - 0.06], f, SB_G, Y - 0.72, 0.08, tr); }
    if (q.deck && z - A > 1.6) { rdhBox(K, A, z, 0.15, n + 0.2, SB_G, SB_G + 0.42, 0xb98a5c, "flrt"); if (!q.awning) rdhRail(K, F, A, z, -0.2, SB_G + 0.42, tr, 0.9); }
  };
  if (kind === 0 || kind === 4) {   // the trailer along the street, and the built-on room with the door
    const [a] = rdhLobby(K, set + 4, col, hot, kind === 0 ? 2 : 0, { p0: Math.max(0, K.q0 - (K.q0 > 7 ? 1.7 : 0.15)), p1: w - K.q1 > 3.6 ? K.q1 + 0.15 : w }), z = K.q1 + 0.05; if (w - z > 3.5) { rdhTrailer(K, kind ? 0.6 : 1.6, Math.min(d - 0.4, 8.2), w - 2.75, y0, c, hot, true); rdhBox(K, w - 2.45, w - 0.55, 2, 6.8, SB_G, y0 + 0.08, shade(col, 0.55), "fblr"); if (w - 2.6 - z > 0.4) rdhYard(K, z + 0.1, w - 2.5, set, tr); } else if (w - z > 1) rdhLights(K, F, 0, z, w - 0.1, SB_G, RDH_SMALL); if (K.q0 - a > 1.2) rdhLights(K, F, 0, a + 0.1, K.q0 - 0.35, SB_G, RDH_SMALL); if (w - z <= 3.5) rdhSides(K, w, w, 0, set + 4, 1, RDH_SMALL);
    const L = Math.min(9.5, a - 0.3); if (L > 3.5) park(a - L + 0.4, a + 0.4, set + 0.4, { awning: true, deck: kind === 4 }); if (a - L > 0.7) rdhYard(K, 0, a - L + 0.6, set + 0.6, tr, 1.1);
  } else if (kind === 1 || kind === 5) {   // two: one along the street and one end-on beside it
    const e0 = w - 2.75; if (K.q1 + 0.2 < e0) { rdhTrailer(K, 0.5, Math.min(d - 0.4, 7.8), e0, y0, c, hot, true); rdhBox(K, e0 + 0.3, w - 0.55, 1.3, 6.6, SB_G, y0 + 0.08, shade(col, 0.55), "fblr"); } const [a, z] = rdhLobby(K, set + 3.2, col, hot, kind === 1 ? 1 : 3); if (z < e0) rdhBox(K, z, e0 + 0.4, set + 0.8, set + 3, SB_G, SB_G + 2.5, shade(col, 0.92), "fbt"); else if (w - z > 0.4) rdhYard(K, z, w, set, tr);
    if (K.q1 + 0.2 < e0 || a < 7.6) { const L = Math.min(9.5, a - 0.2); if (L > 3.4) park(a - L + 0.3, a + 0.3, set + 0.4, { awning: true }); } else { rdhTrailer(K, 0.5, Math.min(d - 0.4, 7.8), 0.3, y0, c, hot, true); rdhBox(K, 0.55, 2.5, 1.3, 6.6, SB_G, y0 + 0.08, shade(col, 0.55), "fblr"); park(3.2, a + 0.3, set + 0.4, { awning: true }); }
  } else if (kind === 2 || kind === 6) {   // under a great shade roof on posts
    const L = Math.min(10, w - 0.8), n = set + 0.5, y = SB_G + 4.1, p0 = Math.max(0.3, Math.min(K.q0 - L * 0.72, w - L - 0.3)); park(p0, p0 + L, n, { deck: true }); rdhLobby(K, n + 0.4, col, hot, 0, { y1: K.ky + 0.06 }); const f = rdhOut(K, SB_LOW, -0.3);
    if (kind === 2) rdhPlate(K, [[f, y + 0.75], [n + 3.4, y]], 0.05, w - 0.05, 0.3, b.roof, hot); else { const A = rdhArc(0.1, w - 0.1, y - 0.15, Math.min(2.2, w * 0.17), 8); oacPlate(F, A, -(n + 3.4), -f, 0.24, b.roof, hot, shade(tr, 0.8)); }
    rdhPosts(K, [0.3, w * 0.36, w - 0.3], 0.3, SB_G, kind === 2 ? y + 0.62 : y - 0.1, 0.18, tr); rdhPosts(K, [0.3, w - 0.3], n + 3, SB_G, kind === 2 ? y + 0.1 : y - 0.1, 0.18, tr);
  } else {   // built into a block house, its round end out over the yard
    const y = K.ky + 0.3, p0 = Math.max(0, K.q0 - Math.max(1.4, w * 0.18)); rdhBox(K, p0, w, 0, d - 1, SB_G, y, col, "fblrt", b.roof); rdhDoor(K, shade(col, 0.8)); rdhWins(K, p0 + 0.1, w - 0.1, 0, SB_G, 1, RDH_SMALL); rdhSides(K, w, w, 0, d - 1, 1, RDH_SMALL); rdhBox(K, Math.max(0.013, p0 - 0.1), w - 0.013, rdhOut(K, y, -0.3), d - 0.9, y, y + 0.34, hot, "fblrtu"); if (p0 > 3) park(Math.max(0.2, p0 - 8.5), p0 + 1.1, 1, { awning: false, deck: true });
  }
  rdhPlant(K, 1.2, 0.9 + M(30) * 0.8);
};

// ---- 1952-1973: block houses for the range's engineers ---------------------------------------------------------
const rdhRange: SbDraw = (b, _g, s, rnd) => {
  const K = rdhStart(b, s, rnd), { M, Mi, F, w, d, up } = K, kind = Mi(3, 12), c = b.wall, hot = b.accent, tr = K.white, rf = b.roof, y1 = K.ky + 0.25; K.y1 = y1; const y2 = y1 + up * RDH_FH, L: RdhLook = [RDH_WIDE, { ...RDH_SMALL, w: 0.75, h: 1.7, sill: 0.65, pitch: 1.7 }, { ...RDH_WIDE, h: 0.75, sill: 1.65 }][Mi(4, 3)], tone = M(5) < 0.5 ? shade(c, 0.9) : c;
  const eave = (y: number, n = -0.45) => rdhOut(K, y, n), flat = (p0: number, p1: number, y: number, col: number, n = -0.4, th = 0.34) => rdhBox(K, Math.max(0.013, p0), Math.min(w - 0.013, p1), eave(y, n), d, y, y + th, col, "fblrtu", rf);
  const body = (lid: number | null = rf) => { rdhHouse(K, 0, w, 0, d, y2, c, L, 1 + up, lid); rdhDoor(K, shade(c, 0.85)); }, garden = () => rdhPlant(K, K.q0 * 0.4, 0.8 + M(31));
  if (kind === 0) {   // a thick roof that rises to the street, over a strip of glass
    body(null); const H = 1.5 + M(6) * 0.7, f = eave(y2, -0.8); rdhPlate(K, [[f, y2 + H], [d, y2 + 0.05]], 0.013, w - 0.013, 0.32, rf, hot); const e = (n: number) => y2 + 0.05 + (H - 0.05) * (d - n) / (d - f); for (const [p, k] of [[0, -1], [w, 1]] as const) rdhFillEnd(K, [[0, e(0)], [d, y2 + 0.05]], y2, p, k, c); sbQ(F, 0, w, 0, y2, e(0), c); rdhGlass(K, F, 0.3, w - 0.3, 0.01, y2 + 0.12, e(0) - 0.12, tr, 1.6);
  } else if (kind === 1) {   // a folded roof
    body(null); const n = sbRound(w / 2.9, 2, 6), H = 1.15 + M(6) * 0.4, line: [number, number][] = Array.from({ length: 2 * n + 1 }, (_, i) => [0.013 + (w - 0.026) * i / (2 * n), y2 + 0.04 + (i % 2) * H]); oacPlate(F, line, -d, -eave(y2, -0.8), 0.26, rf, hot, shade(tr, 0.85)); rdhFill(K, line, y2, 0, RDH_GLASS, 1, M(7) < 0.25 ? RDH_LAMP : -1); rdhFill(K, line, y2, d, c, -1); rdhTop(K, y2 + H);
  } else if (kind === 2) {   // a great gable over the long run, its end glazed
    const W = Math.max(4.6, Math.min(w, K.q0 + 0.2, 9)), h = Math.min(4.6, W * 0.62), n = 0; body(); flat(W, w, y2, hot, -0.3); const g = eave(y2, -0.85), A: RdhLine = [[0.013, y2], [W / 2, y2 + h], [W, y2]]; oacPlate(F, A, -d + 0.02, -g, 0.4, rf, hot, shade(hot, 0.6)); rdhFill(K, A, y2, n, RDH_GLASS); sbPic(F, W * 0.27, W * 0.73, 0.02, y2 + 0.15, y2 + h * 0.5, SB_GLASS, 0xffffff, K.cell++); rdhFill(K, A, y2, d, c, -1); rdhFine(K, () => { for (const k of [0.25, 0.5, 0.75]) rdhBox(K, W * k - 0.06, W * k + 0.06, n - 0.05, n, y2, y2 + h * (1 - Math.abs(k - 0.5) * 2) - 0.02, tr, "flr"); sbQ(F, 0.2, W - 0.2, 0.05, y2 - 0.1, y2 + 0.1, tr); }); rdhTop(K, y2 + h);
  } else if (kind === 3) {   // a flat house with a tall fin wall through it
    const p = Math.max(0.5, K.q0 - 0.75 - M(6) * Math.max(0, K.q0 - 3)); K.skip = [[p - 0.3, p + 0.3]]; body(); flat(0, w, y2, tr); const y = y2 + 2.4 + M(7) * 0.8, f = rdhOut(K, SB_G, -0.7); rdhBox(K, p - 0.17, p + 0.17, f, d * 0.55, SB_G, y, hot, "flrtb"); rdhFine(K, () => { for (let i = 0; i < 3; i++) rdhBox(K, p - 0.19, p + 0.19, f - 0.02, 1.4, y - 0.7 - i * 0.55, y - 0.45 - i * 0.55, tr, "flr"); }); garden();
  } else if (kind === 4) {   // a screen of round holes before the long run
    body(); flat(0, w, y2, hot, -0.5, 0.3); const p1 = K.q0 - 0.25, n = Math.max(1, Math.floor(p1 / 1.15)), m = 2 + up * 2, W = p1 / n, ys = SB_G + 0.2, h = (y2 - ys) / m, o = Math.min(0.45, Math.max(0.12, K.F.low - 0.1)); if (p1 > 1.2) { rdhBox(K, 0.013, p1, -o, -o + 0.1, ys, y2, tr, "flr"); rdhFine(K, () => { for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const t = 0.013 + W * (i + 0.5), y = ys + h * (j + 0.5), r = Math.min(W, h) * 0.38; for (let k = 0; k < 8; k++) { const P = (q: number): SbP3 => { const a = (q + 0.5) / 8 * Math.PI * 2; return [t + Math.cos(a) * r, o + 0.015, y + Math.sin(a) * r]; }; rdhLit(F, [t, o + 0.015, y], P(k), P(k + 1), [0, 1, 0], shade(c, 0.45), (i * 7 + j * 3) % 5 ? -1 : RDH_LAMP); } } }); }
  } else if (kind === 5) {   // enamel panels in three colours
    const t0 = 0.12, t1 = K.q0 - 0.2; rdhHouse(K, 0, w, 0, d, y2, c, null); rdhWins(K, t1 - t0 < 1 ? 0.15 : K.q1, w - 0.15, 0, SB_G, 1, L); rdhSides(K, 0, w, 0, d, 1 + up, L); rdhDoor(K, shade(c, 0.85)); flat(0, w, y2, tr, -0.3); const col = [hot, K.hot[1], tr], n = sbRound((t1 - t0) / 1.25, 1, 9), m = 3; for (let f = 0; f <= up; f++) { const a = f ? y1 + (f - 1) * RDH_FH + 0.1 : SB_G + 0.1, z = f ? a + RDH_FH - 0.2 : y1 - 0.12, e0 = f ? 0.12 : t0, e1 = f ? w - 0.12 : t1, k = f ? sbRound((e1 - e0) / 1.25, 2, 13) : n, V = (e1 - e0) / k; if (e1 - e0 < 1) continue; sbQ(F, e0, e1, 0.03, a, z, tr); for (let i = 0; i < k; i++) for (let j = 0; j < m; j++) { const x = e0 + V * i + 0.05, h = (z - a) / m, y = a + h * j + 0.04; if (j === 1 && (i + f) % 3 !== 2) sbPic(F, x, x + V - 0.1, 0.045, y, y + h - 0.08, SB_CASE, 0xffffff, K.cell++); else sbQ(F, x, x + V - 0.1, 0.045, y, y + h - 0.08, col[(i + j * 2 + (b.model & 1)) % 3]); } }
  } else if (kind === 6) {   // a car port on V posts under one long roof
    const W = Math.max(3, Math.min(K.q0 - 0.3, w * 0.5, 6)), y = y2 + 0.02; rdhHouse(K, W, w, 0, d, y2, c, L, 1 + up, rf); rdhDoor(K, shade(c, 0.85)); rdhBox(K, 0, W, 5, d, SB_G, y1, tone, "fblt", rf); if (up) { rdhBox(K, 0, W, 0.6, d, y1, y2, hot, "flbut"); rdhLights(K, F, -0.6, 0.3, W - 0.2, y1, L); }
    flat(0, w, y, hot, -0.5, 0.36); const yb = up ? y1 : y, n = up ? 0.65 : 0.1; for (const k of W > 4.4 ? [0.24, 0.76] : [0.4]) for (const e of [-1, 1]) rdhBar(K, [W * k, -n, SB_G], [W * k + e * W * 0.17, -n, yb], 0.16, tr); rdhFine(K, () => { sbFlat(F, 0.1, W - 0.1, -5, b.n0 - 0.05, SB_G + 0.016, 0xcfc8ba); sbQ(F, 0.4, 1.5, -4.98, SB_G, SB_G + 2.1, hot); });
  } else if (kind === 7) {   // a chimney slab off its middle and a roof that tips both ways from it
    const p = Math.max(1.2, Math.min(K.q0 - 0.9, w * (0.3 + 0.25 * M(6)))); K.skip = [[p - 0.9, p + 0.9]]; body(null); const H = 1.1, A: RdhLine = [[0.013, y2 + H], [p, y2 + 0.05], [w - 0.013, y2 + H * 1.25]]; oacPlate(F, A, -d, -eave(y2, -0.7), 0.34, rf, tr, shade(tr, 0.8)); rdhFill(K, A, y2, 0, hot); rdhFill(K, A, y2, d, c, -1); for (const [q, k, v] of [[0, -1, H], [w, 1, H * 1.25]] as const) sbWall(F, q, 0, q, -d, k, 0, y2, y2 + v, c); rdhBox(K, p - 0.75, p + 0.75, rdhOut(K, SB_G, -0.4), 1.2, SB_G, y2 + 2.5, lerpColor(hot, 0x6a4a3a, 0.35), "flrbt"); garden();
  } else if (kind === 8) {   // half a barrel, springing from the ground at one end
    const y = y2 + 0.9, q = Math.min(K.q0 - 0.3, w * 0.42, 4.6), A: [number, number][] = [...Array.from({ length: 7 }, (_, i): [number, number] => { const a = Math.PI / 2 * i / 6; return [0.013 + q - Math.cos(a) * q, SB_G + Math.sin(a) * (y - SB_G)]; }), [w - 0.013, y]]; rdhSolid(K, A, eave(SB_G, -0.02), d, { skin: rf, end: null });
    const I = A.map(([p, u]): [number, number] => [p, u]); for (let i = 0; i < I.length - 1; i++) { const [a, u] = I[i], [z, v] = I[i + 1]; if (i < 6) { sbTri(F, [q + 0.013, 0, SB_G], [a, 0, u], [z, 0, v], [0, 1, 0], c); sbTri(F, [q + 0.013, -d, SB_G], [a, -d, u], [z, -d, v], [0, -1, 0], c); } } rdhFront(K, q + 0.013, w, 0, SB_G, y, c); sbWall(F, w, 0, w, -d, 1, 0, SB_G, y, c); sbWall(F, q + 0.013, -d, w, -d, 0, -1, SB_G, y, c); rdhDoor(K, shade(c, 0.85)); rdhWins(K, q * 0.55, w - 0.2, 0, SB_G, 1 + up, L); rdhSides(K, w, w, 0, d, 1 + up, L);
    for (let i = 0; i < I.length - 1; i++) { const [a, u] = I[i], [z, v] = I[i + 1], k = 1 - 0.38 / (y - SB_G), T = (p: number, h: number): [number, number] => (p < q ? [q + (p - q) * k, SB_G + (h - SB_G) * k] : [p, h - 0.38]), [a1, u1] = T(a, u), [z1, v1] = T(z, v); sbSlope(F, [a, 0.03, u], [z, 0.03, v], [z1, 0.03, v1], [a1, 0.03, u1], [0, 1, 0], hot); }
  } else if (kind === 9) {   // a bright metal box laid across a low block house
    const y = y1 + 0.02, h = 1.5 + up * 1.4, p0 = 0.013, p1 = Math.max(w * 0.6, Math.min(w, 4.5)); rdhHouse(K, 0, w, 0, d, y1, c, L, 1, rf); rdhDoor(K, shade(c, 0.85)); rdhBox(K, p0, p1, eave(y, -0.75), d * 0.6, y, y + h, hot, "fblrtu", rf); const o = -eave(y, -0.75); if (up) rdhGlass(K, F, p0 + 0.5, p1 - 0.5, o, y + 0.7, y + h - 0.5, tr, 1.4); rdhFine(K, () => { const n = sbRound((p1 - p0) / 0.6, 4, 18); for (let i = 1; i < n; i++) sbQ(F, p0 + (p1 - p0) * i / n - 0.05, p0 + (p1 - p0) * i / n + 0.05, o + 0.012, y, y + h, shade(hot, 0.85)); });
  } else if (kind === 10) {   // three small vaults side by side
    body(null); rdhBrim(K, 0, d, y2, c); const n = sbRound(w / 3.6, 2, 5), W = (w - 0.026) / n, h = Math.min(1.5, W * 0.4); for (let i = 0; i < n; i++) rdhSolid(K, rdhArc(0.013 + W * i, 0.013 + W * (i + 1), y2 + 0.2, h, 6), eave(y2, -0.5), d, { skin: rf, end: i % 2 ? RDH_GLASS : hot, rec: 0.5, rim: 0.2, rimC: tr }); rdhBox(K, 0.013, w - 0.013, eave(y2, -0.5), d, y2, y2 + 0.2, tr, "fblrut");
  } else {   // plain and flat, under a deep roof edge in one bright colour, with one tall panel at the door
    const t = K.q0 - 0.75; if (t > 0.9) K.skip = [[t - 0.7, t + 0.7]]; body(); flat(0, w, y2, hot, -0.7, 0.55); if (t > 0.9) { sbQ(F, t - 0.55, t + 0.55, 0.05, SB_G, y2, K.hot[1]); rdhFine(K, () => { for (let i = 0; i < 4; i++) sbQ(F, t - 0.3, t + 0.3, 0.065, SB_G + 0.5 + i * 0.62, SB_G + 0.85 + i * 0.62, tr); }); } garden();
  }
};

// ---- 1958-1984: A-frames ------------------------------------------------------------------------------------
const rdhAframe: SbDraw = (b, _g, s, rnd) => {
  const K = rdhStart(b, s, rnd), { M, Mi, F, w, d, up } = K, kind = Mi(3, 7), hot = b.accent, c = b.wall, tr = K.white, rf = rdhLum(b.roof) < 0.4 && M(4) < 0.5 ? hot : b.roof, set = Math.max(1, K.D + 0.35), lob = [0, 2, 0, 1][Mi(5, 4)];
  const big = (p0: number, p1: number, n: number, n1: number, h: number, o: { y?: number; deep?: number; clip?: boolean; dark?: number } = {}) => {   // one A with its glazed end to the street
    const y = o.y ?? SB_G, m = (p0 + p1) / 2, W = p1 - p0, rec = o.deep ?? 0.9, A: RdhLine = o.clip ? [[p0, y], [m - W * 0.12, y + h * 0.76], [m + W * 0.12, y + h * 0.76], [p1, y]] : [[p0, y], [m, y + h], [p1, y]], f = n + rec; rdhSolid(K, A, n, n1, { skin: rf, end: RDH_GLASS, rec, rim: 0.42, rimC: tr, mid: [m, y] });
    const at = (t: number) => y + Math.max(0, Math.min(o.clip ? h * 0.76 : h, h * (1 - Math.abs(t - m) / (W / 2)))) - 0.5, e = -f, floor = y + 2.45; if (h > 4.2) sbPic(F, m - W * 0.14, m + W * 0.14, e + 0.02, floor + 0.2, Math.min(floor + 1.8, at(m - W * 0.14)), SB_GLASS, 0xffffff, K.cell++); sbPic(F, m - W * 0.3, m + W * 0.3, e + 0.02, y + 0.1, Math.min(floor, at(m - W * 0.3)), SB_GLASS, 0xffffff, K.cell++);
    if (h > 4.2) rdhBox(K, m - W / 2 * (1 - (floor - y) / h) + 0.3, m + W / 2 * (1 - (floor - y) / h) - 0.3, f - 0.12, f, floor - 0.1, floor + 0.14, o.dark ?? hot, "ftu"); rdhFine(K, () => { for (const k of W > 6 ? [-0.3, -0.12, 0.12, 0.3] : [-0.18, 0.18]) { const t = m + k * W; if (at(t) > y + 0.4) sbQ(F, t - 0.05, t + 0.05, e + 0.04, y, at(t) + 0.12, tr); } });
    rdhFine(K, () => { for (const k of [-1, 1]) for (let j = 1; j < 5; j++) { const x = n + 0.2, z = n1 - 0.1; const P = (u: number, nn: number): SbP3 => { const a = o.clip ? 0.38 : 0.5, hh = o.clip ? 0.76 : 1; return [m + k * (W / 2 - W * a * u) + k * 0.02, -nn, y + h * hh * u + 0.02]; }; const N = x + (z - x) * j / 5; sbSlope(F, P(0, N - 0.05), P(1, N - 0.05), P(1, N + 0.05), P(0, N + 0.05), [k * h, 0, W / 2], shade(rf, 0.82)); } });
  };
  const wing = (p0: number, p1: number, n: number, col = c) => { const y = K.ky + 0.1; K.y1 = y; rdhHouse(K, p0, p1, n, d - 1, y, col, RDH_WIDE, 1, b.roof); rdhBox(K, Math.max(0.013, p0), Math.min(w - 0.013, p1), rdhOut(K, y, n - 0.35), d - 0.9, y, y + 0.28, tr, "fblrtu", b.roof); };
  const hA = (W: number) => Math.min(W * 1.02, 6.2 + up * 1.4);
  if (kind === 0) { const W = Math.min(w - 0.1, 9.2), p0 = w - W - 0.05; big(p0, w - 0.05, set, d - 0.3, hA(W)); rdhLobby(K, set + 1.6, c, hot, lob); if (p0 > 0.6) rdhYard(K, 0, p0 + 0.3, set + 0.3, tr); }
  else if (kind === 1) { const n = w > 11 ? 2 : 1, W = Math.min((w - 0.1) / n, 8); for (let i = 0; i < n; i++) { const p1 = w - 0.05 - i * W; big(p1 - W, p1, set + i * 0.7, d - 0.3, hA(W) * (i ? 0.82 : 1)); } rdhLobby(K, set + 1.8, c, hot, lob); if (w - n * W > 0.7) rdhYard(K, 0, w - n * W, set + 1, tr); }
  else if (kind === 2) { const W = Math.min(K.q0 - 0.1, 8.4); wing(Math.max(0, W - 1.6), w, 0); rdhDoor(K, shade(c, 0.85)); if (W > 3) big(0.05, W, 0.5, d - 0.3, hA(W), { deep: 0.7 }); }
  else if (kind === 3) {   // a steep roof along the street, with an A across it
    const y = K.ky + 0.15, h = Math.min(4.4, d * 0.42); rdhBox(K, 0, w, 0, d, SB_G, y, c, "fblr"); K.y1 = y; rdhWins(K, 0.2, w - 0.2, 0, SB_G, 1, RDH_SMALL); rdhSides(K, 0, w, 0, d, 1, RDH_SMALL); rdhDoor(K, shade(c, 0.85)); const f = rdhOut(K, y, -0.5); rdhPlate(K, [[f, y - 0.02], [d / 2, y + h], [d, y]], 0.013, w - 0.013, 0.3, rf, tr); for (const [p, k] of [[0, -1], [w, 1]] as const) rdhFillEnd(K, [[0, y - 0.02 - (h + 0.02) * f / (d / 2 - f)], [d / 2, y + h], [d, y]], y, p, k, c);
    // (The cross gable is no wider than lets its ridge die into the front slope.)
    const W = Math.min(5.4, w * 0.5, (h * 0.9 - 0.1) / 0.85), m = Math.max(W / 2 + 0.1, Math.min(w - W / 2 - 0.1, w * (0.3 + 0.4 * M(6)))), A: RdhLine = [[m - W / 2, y], [m, y + W * 0.85], [m + W / 2, y]]; oacPlate(F, A, -d * 0.45, -rdhOut(K, y, -0.75), 0.36, rf, hot, shade(hot, 0.6)); rdhFill(K, A, y, 0.02, RDH_GLASS); sbPic(F, m - W * 0.24, m + W * 0.24, 0, y + 0.1, y + W * 0.42, SB_GLASS, 0xffffff, K.cell++); rdhFine(K, () => sbQ(F, m - 0.06, m + 0.06, 0.015, y, y + W * 0.8, tr));
  } else if (kind === 4) { const y = K.ky + 0.2; K.y1 = y; rdhHouse(K, 0, w, 0, d, y, c, RDH_WIDE, 1, tr); rdhDoor(K, shade(c, 0.85)); rdhBox(K, 0.013, w - 0.013, -0.15, 0.1, y - 0.14, y + 0.12, hot, "ftu"); const W = Math.min(w - 0.4, 9), p0 = (w - W) * M(7); big(p0 + 0.2, p0 + 0.2 + W - 0.2, 0.25, d - 0.4, Math.min(W * 0.72, 4.4 + up), { y: y + 0.12, deep: 1.1 }); rdhRail(K, F, p0 + 0.6, p0 + W - 0.6, -0.4, y + 0.12, tr); }
  else if (kind === 5) { const W = Math.min(w - 0.1, 10.5), p0 = w - W - 0.05; big(p0, w - 0.05, set, d - 0.3, hA(W) * 1.05, { clip: true }); rdhLobby(K, set + 1.8, c, hot, 0); if (p0 > 0.6) { if (p0 > 3.5) { const y = SB_G + 2.7; rdhBox(K, 0, p0 + 1, set + 1.2, d - 2, SB_G, y, c, "fblrt", b.roof); rdhLights(K, F, -set - 1.2, 0.2, p0 - 0.1, SB_G, RDH_WIDE); if (K.st[0]) rdhLights(K, rdhEnd(K, 0), 0, set + 1.6, d - 2.2, SB_G, RDH_SMALL); } else rdhYard(K, 0, p0 + 0.3, set + 0.3, tr); } }
  else {   // a row of small ones on a common wall
    const y = K.ky + 0.1, n = sbRound(w / 3.4, 2, 5), W = (w - 0.026) / n; K.y1 = y; rdhBox(K, 0, w, 0, d, SB_G, y, c, "fblr"); rdhBrim(K, 0, d, y, c); rdhWins(K, 0.2, w - 0.2, 0, SB_G, 1, { ...RDH_SMALL, h: 1.6, pitch: W }); rdhSides(K, 0, w, 0, d, 1, RDH_SMALL); rdhDoor(K, shade(c, 0.85)); for (let i = 0; i < n; i++) { const a = 0.013 + W * i, h = W * (i % 2 ? 0.8 : 1.1), A: RdhLine = [[a, y], [a + W / 2, y + h], [a + W, y]]; rdhSolid(K, A, rdhOut(K, y, -0.5), d, { skin: i % 2 ? rf : shade(rf, 0.94), end: i % 2 ? hot : RDH_GLASS, rec: 0.55, rim: 0.3, rimC: tr }); }
  }
};

// ---- 1966-1994: domes, bubbles and saucers --------------------------------------------------------------------
// A dome of flat triangles, r across its foot and h tall from y, each course turned half a side from the one below. `col` colours a triangle by its course and its number.
function rdhGeo(K: RdhKit, p: number, n: number, r: number, y: number, h: number, col: (course: number, i: number) => number, seg = 8, rows = 3) {
  const F = K.F, P = (j: number, i: number): SbP3 => { const a = j / rows * Math.PI / 2, q = j === rows ? 0 : Math.cos(a) * r, w = (i + (j % 2) / 2) / seg * Math.PI * 2; return [p + Math.cos(w) * q, -n + Math.sin(w) * q, y + Math.sin(a) * h]; }; rdhTop(K, y + h);
  for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) { const a = P(j, i), z = P(j, i + 1), u = P(j + 1, i), v = P(j + 1, i + (j % 2 ? 1 : -1)), H = (q: readonly SbP3[]): SbP3 => [(q[0][0] + q[1][0] + q[2][0]) / 3 - p, (q[0][1] + q[1][1] + q[2][1]) / 3 + n, (q[0][2] + q[1][2] + q[2][2]) / 3 - y + 0.2]; const t1: [SbP3, SbP3, SbP3] = [a, z, j % 2 ? v : u]; sbTri(F, ...t1, H(t1), col(j, i * 2)); if (j < rows - 1) { const t2: [SbP3, SbP3, SbP3] = [a, u, v]; sbTri(F, ...t2, H(t2), col(j, i * 2 + 1)); } }
}
const rdhDomes: SbDraw = (b, _g, s, rnd) => {
  const K = rdhStart(b, s, rnd), { M, Mi, F, w, d, up } = K, kind = Mi(3, 8), hot = b.accent, tr = K.white, c = lerpColor(b.wall, tr, 0.25), y = SB_G, turn = (p: number, n: number, line: RdhLine, q: number | number[], seg = 12, o = {}) => { rdcTurn(b, s, rdhA(K, p), b.n0 + n, line, q, seg, o); rdhTop(K, Math.max(...line.map((e) => e[1]))); }, eye = (p: number, n: number, r: number, base: number, h: number, az: number, el: number, q: number, rim = hot) => { const x = Math.sin(az) * Math.cos(el), o = Math.cos(az) * Math.cos(el), v = Math.sin(el); rdhEye(F, [p + x * r * 0.97, -n + o * r * 0.97, base + v * h * 0.97], [x, o, v * r / h], q, rim, K.cell++, 0.16); };
  const pat = Mi(6, 3), tone = (j: number, i: number) => ((pat === 0 ? j === 0 && i % 4 === 1 : pat === 1 ? j === 1 && i % 4 === 2 : j < 2 && i % 5 === 1) ? RDH_GLASS : (pat === 0 ? j === 2 && i % 2 === 0 : pat === 1 ? j === 0 && i % 2 === 0 : j === 3) ? hot : shade(c, 0.93 + ((i * 3 + j) % 4) * 0.045)), lob = [0, 1, 1, 2][Mi(5, 4)], cap = Math.max(0.2, K.D + 0.35);
  const link = (back: number, kindL = lob) => rdhLobby(K, back, lerpColor(c, tr, 0.4), hot, kindL);
  if (kind === 0 || kind === 4) {   // one great dome of facets, or one on a drum
    const r = Math.min(w / 2 - 0.25, (d - cap) / 2 - 0.15, 5.4), p = Math.max(r + 0.2, Math.min(w - r - 0.2, K.pd - r * 0.35)), n = Math.min(d - r - 0.2, r + Math.max(cap, 0.7)), base = kind === 4 ? y + 1.5 + up * 1.3 : y, h = r * (kind === 4 ? 0.72 : 0.98);
    if (kind === 4) { turn(p, n, [[r, y], [r, base], [r + 0.18, base], [r + 0.18, base + 0.22], [r - 0.2, base + 0.22]], [c, tr, hot, hot], 10); rdhGeo(K, p, n, r - 0.2, base + 0.2, h, tone, 10, 3); for (const az of [-0.75, 0.05, 0.75]) if (Math.abs(p + Math.sin(az) * r - K.pd) > 1.9) eye(p, n, r * 1.03, y + 0.85, 1, az, 0, 0.36); } else rdhGeo(K, p, n, r, y, h, tone, 10, 4);
    link(Math.max(n - r * 0.72, cap + 0.5)); if (p - r > 1) rdhYard(K, 0, p - r * 0.75, n - r * 0.3, tr); if (w - p - r > 1) rdhYard(K, Math.max(p + r * 0.75, K.q1 + 0.2), w, n - r * 0.3, tr);
  } else if (kind === 1 || kind === 5) {   // a smooth shell with round eyes, wide and low or tall as an egg
    const r = Math.min(w / 2 - 0.1, (d - cap) / 2 - 0.05, kind === 1 ? 6.2 : 4.5), h = kind === 1 ? r * 0.72 + up * 0.8 : Math.min(r * 1.35 + up, 7), p = Math.max(r + 0.05, Math.min(w - r - 0.05, K.pd - r * 0.5)), n = Math.min(d - r, r + Math.max(cap, 0.3)); turn(p, n, rdcDome(r, y, h, 4), [c, shade(c, 1.03), shade(c, 1.06), shade(c, 1.09)], 14);
    for (const [az, el, q] of [[-0.85, 0.42, 0.5], [-0.32, 0.36, 0.72], [0.4, 0.62, 0.55], [1.05, 0.42, 0.45], [-0.55, 0.98, 0.4]] as const) { const x = p + Math.sin(az) * Math.cos(el) * r, v = y + Math.sin(el) * h; if (v > K.ky + 0.6 || x + q < K.q0 - 0.4 || x - q > K.q1 + 0.4) eye(p, n, r, y, h, az, el, q * (r / 5.2)); } if (kind === 5) turn(p, n, [[0.5, y + h - 0.12], [0.5, y + h + 0.5], [0, y + h + 0.6]], [hot, RDH_GLASS], 6); link(cap + r * 0.34, 1); if (p - r > 1) rdhYard(K, 0, p - r * 0.75, n - r * 0.2, tr);
  } else if (kind === 2) {   // bubbles in a cluster
    const R1 = Math.min(3.5 + up * 0.5, w * 0.29, d / 2 - 0.3), at: [number, number, number][] = [[w - R1 - 0.05, R1 + cap, R1], [Math.max(R1 * 0.8 + 0.05, w - R1 * 2.55), R1 * 0.8 + cap + 0.6, R1 * 0.8]], x3 = at[1][0] - R1 * 1.25; if (x3 - R1 * 0.62 > 0) at.push([x3, R1 * 0.62 + cap + 0.4, R1 * 0.62]); at.push([Math.min(w - R1, at[1][0] + R1 * 1), Math.min(d - R1 * 0.96, R1 * 2.3 + cap), R1 * 0.95]);
    at.forEach(([p, n, r], i) => { const tall = i === 3 ? 1.45 : 1.05; turn(p, n, [[r * 0.94, y], [r, y + r * 0.35], ...rdcDome(r, y + r * 0.35, r * tall * 0.8, i ? 2 : 3).slice(1)], i === 1 ? hot : i === 2 ? K.hot[1] : [shade(c, 0.96), c, shade(c, 1.05), shade(c, 1.08)], 10); if (i < 3) for (const az of i ? [-0.25] : [-0.7, 0.5]) { const X = p + Math.sin(az) * r; if (X + r * 0.3 < K.q0 - 0.2 || X - r * 0.3 > K.q1 + 0.2) eye(p, n, r, y + r * 0.35, r * tall * 0.8, az, 0.3, r * 0.2, i === 1 ? tr : hot); } }); link(cap + R1 * 0.5, 1); const l = at[Math.min(2, at.length - 2)]; if (l[0] - l[2] > 1) rdhYard(K, 0, l[0] - l[2] * 0.7, l[1], tr);
  } else if (kind === 3 || kind === 6) {   // a saucer on a stem, with a ring of glass and a stair up to it
    const r = Math.min(w / 2 - 0.08, d / 2 - 0.1, 5.2), p = Math.max(r + 0.05, Math.min(w - r - 0.05, w / 2)), n = Math.max(r + 0.05, Math.min(d - r, r + 0.4)), z = K.ky + 0.75 + (kind === 6 ? 0.4 : 0), q = r * 0.3; turn(p, n, [[q * 1.5, y], [q, z - 0.5], [r * 0.62, z]], [shade(c, 0.92), shade(c, 0.8)], 10); turn(p, n, [[r * 0.62, z], [r, z + 0.95], [r * 0.93, z + 1.15], [r * 0.84, z + 1.15]], [shade(c, 0.9), hot, shade(c, 0.95)], 14); 
    const g = r * 0.9, top = z + 1.15; const N = 14, cell = K.cell++; for (let i = 0; i < N; i++) { const P = (j: number): [number, number] => { const w = j / N * Math.PI * 2; return [p + Math.cos(w) * g * 0.95, -n + Math.sin(w) * g * 0.95]; }, [a, u] = P(i), [e, v] = P(i + 1), w = (i + 0.5) / N * Math.PI * 2; sbWall(F, a, u, e, v, Math.cos(w), Math.sin(w), top, top + 0.95, 0xffffff, SB_GLASS[0], cell + i * 0.5, 0.5, 24 / 128, 104 / 128); } turn(p, n, [[g * 0.99, top + 0.9], [g * 0.72, top + 1.6], [g * 0.3, top + 2], [0, top + 2.1]], [c, shade(c, 1.05), shade(c, 1.08)], 14); if (kind === 6) turn(p, n, [[g * 0.3, top + 1.9], [g * 0.26, top + 2.6], [0, top + 2.9]], [RDH_GLASS, hot], 8);
    // (The door is in a low block under it, and a stair runs up beside the stem.)
    const [a] = rdhLobby(K, Math.max(n - 0.2, cap + 1), lerpColor(c, tr, 0.4), hot, 0, { y1: K.ky + 0.05 }); const x0 = Math.max(0.3, a - 3.4), nS = Math.max(1, n - r * 0.35); if (a - x0 > 2) { const N = 7; rdhFine(K, () => { for (let i = 0; i < N; i++) { const t = x0 + (a - x0) * i / N, h = (z + 0.2 - y) * (i + 1) / N; rdhBox(K, t, t + (a - x0) / N + 0.05, nS, nS + 1, y + h - 0.16, y + h, tr, "flrtub"); } }); rdhBar(K, [x0, -nS + 0.03, y + 0.05], [a, -nS + 0.03, z + 0.1], 0.16, hot); rdhBar(K, [x0, -nS + 0.03, y + 0.95], [a, -nS + 0.03, z + 1], 0.07, tr); }
  } else {   // two domes and a passage, one of them cut open with a glazed arch
    const r = Math.min(w * 0.27, d / 2 - 0.4, 4.3), n = r + cap + 0.2, p1 = w - r - 0.05, p0 = r + 0.05, h = r * 0.95 + up * 0.7; rdhGeo(K, p0, n, r, y, h, (j, i) => (j === 0 && i % 6 === 1 ? RDH_GLASS : shade(c, 0.94 + (i % 3) * 0.05)), 8, 3); rdhGeo(K, p1, n + 0.8, r * 0.92, y, h * 0.92, (j, i) => (i % 6 === 3 ? RDH_GLASS : shade(hot, 0.92 + (i % 3) * 0.06)), 8, 3); const H = Math.min(2.5, h * 0.8); rdhBox(K, p0, p1, n - 0.4, n + 1.6, y, y + H, tr, "ftb"); rdhGlass(K, F, p0 + r * 0.8, p1 - r * 0.7, -(n - 0.4), y + 0.2, y + H - 0.2, hot); link(n - 0.2);
    const W = r * 0.95, A = rdhArc(p0 - W / 2, p0 + W / 2, y, W * 0.75, 6); if (p0 + W / 2 < K.q0 - 0.2) { rdhSolid(K, A, Math.max(0.1, n - r - 0.15), n - r * 0.3, { skin: tr, end: RDH_GLASS, rec: 0.3, rim: 0.2, rimC: hot }); rdhGlass(K, F, p0 - W * 0.3, p0 + W * 0.3, -Math.max(0.1, n - r - 0.15) - 0.3, y + 0.1, y + W * 0.5, tr); }
  }
};

// ---- 1994-2023: under one great roof of sun panels ---------------------------------------------------------------
const rdhSunroof: SbDraw = (b, _g, s, rnd) => {
  const K = rdhStart(b, s, rnd), { M, Mi, F, w, d, up } = K, kind = Mi(3, 7), c = b.wall, hot = b.accent, tr = K.white; K.open = false; const y1 = K.ky + 0.2; K.y1 = y1; const y2 = y1 + up * RDH_FH, L: RdhLook = [{ ...RDH_WIDE, h: 1.7, sill: 0.7 }, { ...RDH_SMALL, w: 0.8, h: 2, sill: 0.3, pitch: 1.9 }][Mi(4, 2)], fr = M(5) < 0.5 ? tr : hot, f = rdhOut(K, SB_LOW, -0.7);
  const body = (p0 = 0, p1 = w) => { rdhHouse(K, p0, p1, 0, d, y2, c, L, 1 + up, b.roof); rdhDoor(K, shade(c, 0.85)); if (up) { sbQ(F, 0, w, 0.02, y1 - 0.12, y1 + 0.12, M(6) < 0.5 ? hot : tr); } }, strut = (ps: number[], n: number, y: (n: number) => number) => { for (const p of ps) for (const e of [-0.55, 0.55]) rdhBar(K, [p, -n, y2], [p + e, -n, y(n) - 0.12], 0.12, fr); };
  const sun = (p0: number, p1: number, n0: number, ya: number, n1: number, yb: number) => rdcSun(F, p0, p1, -n1, yb, -n0, ya, fr, 1.8, 0.2);
  if (kind === 0) { body(); const Y = (n: number) => y2 + 0.6 + (n - f) / (d - 0.4 - f) * 2.1; sun(0.05, w - 0.05, f, Y(f), d - 0.4, Y(d - 0.4)); strut([w * 0.2, w * 0.8], 0.4, Y); strut([w * 0.2, w * 0.8], d - 1.4, Y); }   // low at the street, high behind
  else if (kind === 1) { body(); const Y = (n: number) => y2 + 2.5 - (n - f) / (d - 0.4 - f) * 2; sun(0.05, w - 0.05, f, Y(f), d - 0.4, Y(d - 0.4)); strut([w * 0.17, w * 0.5, w * 0.83], 0.3, Y); strut([w * 0.17, w * 0.83], d - 1.4, Y); rdhBox(K, w * 0.25, w * 0.75, 1.6, Math.min(d - 3, f + (d - 0.4 - f) * 0.57), y2, y2 + 1.1, hot, "fblrt"); rdhGlass(K, F, w * 0.27, w * 0.73, -1.6, y2 + 0.1, y2 + 1, tr); }
  else if (kind === 2) { body(); const m = w * (0.42 + 0.16 * M(7)); sun(0.05, m - 0.15, f, y2 + 0.5, d * 0.62, y2 + 2.6); sun(m + 0.15, w - 0.05, 0.6, y2 + 0.35, d * 0.8, y2 + 1.7); for (const [a, z, h] of [[0.05, m - 0.15, 1.9], [m + 0.15, w - 0.05, 1.1]] as const) strut([(a + z) / 2], d * 0.5, () => y2 + h); strut([m * 0.5], 0.4, () => y2 + 0.72); }   // two frames at two heights
  else if (kind === 3) {   // a sail over the yard before a house that stands back, held by one leaning mast
    body(); const p1 = K.q0 - 0.1, y = Math.max(y2 + 0.6, SB_LOW + 0.5); rdcSail(F, [[0.1, -f, y], [Math.max(2, p1), -f, y - 0.45], [w * 0.95, -1.5, y2 + 1.6], [w * 0.2, -2.6, y2 + 1.1]], hot, 0.45); rdhBar(K, [0.25, Math.min(0.3, Math.max(0.04, F.low - 0.25)), SB_G], [0.14, Math.min(0.3, Math.max(0.04, F.low - 0.25)), y], 0.16, fr); rdhBox(K, w * 0.93, w * 0.97, 1.4, 1.6, y2, y2 + 1.7, fr, "flrb"); rdhBox(K, w * 0.19, w * 0.21, 2.5, 2.7, y2, y2 + 1.2, fr, "flrb"); sun(0.6, w - 0.6, d * 0.45, y2 + 0.4, d - 0.6, y2 + 1.9);
  } else if (kind === 4) {   // the house's own roof is the frame: a wedge with bright ends
    const H = Math.min(3.6, d * 0.3), Y = (n: number) => y2 + 0.1 + H * (n / d); rdhHouse(K, 0, w, 0, d, y2, c, L, 1 + up, null); rdhDoor(K, shade(c, 0.85)); for (const [p, k] of [[0, -1], [w, 1]] as const) rdhFillEnd(K, [[0, y2 + 0.15], [d, Y(d) + 0.05]], y2, p, k, hot); sbQ(F, 0, w, 0, y2, y2 + 0.1, c); sbWall(F, 0, -d, w, -d, 0, -1, y2, Y(d) + 0.05, c); sun(0.013, w - 0.013, f, Y(f) + 0.2, d - 0.01, Y(d) + 0.2); const p = w * (0.25 + 0.4 * M(8)); rdhBox(K, p, p + 1.8, 1.2, 4.6, y2 + 0.2, Y(1.2) + 1.9, hot, "flrtb"); rdhWin(K, F, p + 0.9, Y(1.2) + 0.55, 1.2, 1.1, -1.2, {});
  } else if (kind === 5) {   // a wall of panels stands at one end like a sign
    const W = Math.min(3.2, K.q0 - 0.2), y = y2 + 2.5; if (W > 1.2) K.skip = [[0, W + 0.1]]; body(); rdhFlat(K, W > 1.2 ? W : 0.013, y2, tr); if (W > 1.2) { rdhBox(K, 0.013, W, 0.17, d, y2, y2 + 0.26, tr, "blrt", b.roof); const o = Math.min(0.3, Math.max(0.05, F.low - 0.05)), n = 2, a = SB_G + 0.6, m = sbRound((y - a) / 1.2, 3, 7); rdhBox(K, 0.05, W, -o, 0.16, SB_G, y, fr, "flrtb"); for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) sbQ(F, 0.05 + (W - 0.05) * i / n + 0.07, 0.05 + (W - 0.05) * (i + 1) / n - 0.07, o + 0.014, a + (y - 0.1 - a) * j / m + 0.05, a + (y - 0.1 - a) * (j + 1) / m - 0.03, (i + j) % 2 ? 0x1c3f7a : 0x24508e); }
  } else {   // one great canopy on tall posts from the yard to the back, the house loose under it
    const W = Math.max(K.q0 - 3.2, w * 0.3) > 2.6 ? Math.min(w * 0.36, K.q0 - 0.2) : 0; rdhHouse(K, W, w, 0, d - 1, y2, c, L, 1 + up, b.roof); rdhDoor(K, shade(c, 0.85)); if (W) { rdhBox(K, 0, W, d * 0.45, d - 1, SB_G, y1 - 0.4, hot, "flbt"); rdhGlass(K, F, 0.4, W - 0.3, -d * 0.45, SB_G + 0.1, y1 - 0.8, tr); } const Y = (n: number) => y2 + 0.85 + (n - f) / (d - f) * 0.9; sun(0.05, w - 0.05, f, Y(f), d - 0.1, Y(d - 0.1)); rdhPosts(K, [0.25, ...(W ? [W * 0.96 - 0.1] : [])], 0.15, SB_G, Y(0.2) - 0.2, 0.18, fr); strut([W + (w - W) * 0.25, W + (w - W) * 0.8], 0.4, Y); strut([w * 0.3, w * 0.8], d - 1.6, Y);
  }
  if (kind !== 6) rdhPlant(K, K.q0 * 0.5, 0.8 + M(31) * 0.9);
};
const rdhFlat = (K: RdhKit, p0: number, y: number, c: number) => rdhBox(K, p0, K.w - 0.013, rdhOut(K, y, -0.4), K.d, y, y + 0.26, c, "fblrtu", K.b.roof);

// ---- 1999-2023: freight boxes ----------------------------------------------------------------------------------
const rdhBoxes: SbDraw = (b, _g, s, rnd) => {
  const K = rdhStart(b, s, rnd), { M, Mi, F, w, d, up } = K, kind = Mi(3, 8), hot = [b.wall, b.accent, rdhLum(b.trim) > 0.75 ? lerpColor(b.roof, b.wall, 0.3) : b.trim], tr = K.white, H = Math.max(2.85, K.ky - SB_G + 0.02), h = 2.8, lv = (f: number) => SB_G + (f ? H + (f - 1) * h : 0) + f * 0.02;
  let turn = Mi(4, 3); type Look = "glass" | "ribs" | "win" | "doors";
  const box = (p0: number, p1: number, n0: number, n1: number, f: number, look: Look, q = hot[turn++ % 3], y0 = lv(f)) => {   // one box, or a row of them side by side, ribbed, with its front glazed, blank, windowed or with its cargo doors (clear of K.skip on the ground)
    n0 = rdhOut(K, y0, n0); p0 = Math.max(0.0, p0); p1 = Math.min(w, p1); if (p1 - p0 < 1) return; const y1 = f || y0 > SB_G + 1 ? y0 + h : SB_G + H, o = -n0, ground = y0 < SB_G + 0.5; rdhBox(K, p0, p1, n0, n1, y0, y1, q, f || y0 > SB_G + 1 ? "fblrtu" : "fblrt", shade(q, 0.9));
    const runs: [number, number][] = !ground ? [[p0, p1]] : rdhClear(p0, p1, n0 < 0.02 ? [...K.skip, [K.q0 - 0.05, K.q1 + 0.05]] : K.skip);
    for (const [a, z] of runs) { if (z - a < 0.7) continue; const e = 0.16; if (look === "glass") { rdhGlass(K, F, a + e, z - e, o, y0 + 0.16, y1 - 0.2, tr, 1.25); } else if (look === "win") { const W = Math.min(2.4, z - a - 0.8); if (W > 0.5) rdhWin(K, F, (a + z) / 2, y0 + 0.8, W, 1.35, o, { fr: tr }); } else if (look === "doors") rdhFine(K, () => { for (const k of [0.2, 0.4, 0.6, 0.8]) sbQ(F, a + (z - a) * k - 0.03, a + (z - a) * k + 0.03, o + 0.02, y0 + 0.2, y1 - 0.2, shade(tr, 0.9)); sbQ(F, (a + z) / 2 - 0.02, (a + z) / 2 + 0.02, o + 0.012, y0 + 0.1, y1 - 0.1, shade(q, 0.5)); }); }
    rdhFine(K, () => { for (const [a, z] of runs) if (look !== "glass" && look !== "doors" && z - a > 0.4) { const k = sbRound((z - a) / 0.55, 2, 16); for (let i = 1; i < k; i++) sbQ(F, a + (z - a) * i / k - 0.07, a + (z - a) * i / k + 0.07, o + 0.01, y0 + 0.18, y1 - 0.18, shade(q, 0.82)); } sbQ(F, p0 + 0.01, p1 - 0.01, o + 0.012, y1 - 0.16, y1 - 0.01, shade(q, 1.12)); });
    for (const e of [0, 1] as const) if (K.st[e] && (e ? p1 > w - 0.6 : p0 < 0.6)) { const S = rdhEnd(K, e), oo = e ? p1 - w : -p0; rdhLights(K, S, oo, Math.max(0.2, n0 + 0.5), n1 - 0.5, y0, { ...RDH_WIDE, w: 2.2, fr: tr }); rdhFine(K, () => { for (let t = n0 + 0.4; t < n1; t += 0.8) if (t > 0) sbQ(S, t, t + 0.12, oo + 0.01, y0 + 0.15, y1 - 0.15, shade(q, 0.84)); }); }
  };
  const deck = (p0: number, p1: number, n: number, f: number) => rdhRail(K, F, p0 + 0.06, p1 - 0.06, -n, lv(f), tr), over = rdhOut(K, SB_LOW, -0.8), end = Math.min(d, 12), lobby = (p0: number, p1: number, look: Look) => {   // the ground floor with the door: two boxes where it is wide
    const x = p0 + (K.q0 - p0) * (0.5 + 0.2 * M(6)); if (p1 - p0 > 8 && x - p0 > 2.4) { box(p0, x, M(7) < 0.5 ? 0.02 : 0.45, end - 2, 0, look === "win" ? "glass" : "win"); box(x, p1, 0, end - 1, 0, look); } else box(p0, p1, 0, end - 1, 0, look); rdhDoor(K, shade(hot[(turn + 2) % 3], 0.7), tr); }, mast = (ps: number[], n: number, y: number) => rdhPosts(K, ps, n, SB_G, y, 0.18, tr);
  if (kind === 0) {   // stacked, each storey slid along over the last
    const o = Math.min(1.6, w * 0.15); for (let f = 0; f <= up; f++) if (!f) lobby(up ? o * 0.6 : 0, w, "win"); else { const l = f % 2; box(l ? 0 : o * 1.2, l ? w - o * 1.2 : w, l ? 0 : 0.7, end - f, f, l ? "glass" : "win"); } if (up) deck(w - o * 1.2, w, 0.1, 1); else { box(w * 0.1, w * 0.62, over, 5.5, 1, "glass"); deck(w * 0.62, w, 0.1, 1); }
  } else if (kind === 1) {   // one laid across the top, end-on, and thrust out at the street
    lobby(0, w, "win"); const W = Math.min(3.2, w * 0.45), n = w > 11 ? 2 : 1; for (let i = 0; i < n; i++) { const p = w * (n > 1 ? 0.08 + i * 0.52 : 0.12 + 0.3 * M(5)); box(p, p + W, over, d - 1.5, 1, "glass"); if (up > 1 && !i) box(p - 0.4, Math.min(w, p + W + 2.4), 1.2, 4.6, 2, "win"); } deck(0, w, 0.1, 1);
  } else if (kind === 2) {   // two stacks with a glass hall between
    const W = Math.max(2.6, Math.min(3.4, w * 0.3)), a = Math.min(W, K.q0 - 0.2), top = Math.max(1, up); for (let f = 0; f <= top; f++) box(0, a, f ? 0.05 * f : 0, end - 1, f, f ? "win" : "doors"); const z = Math.max(K.q1 + 0.2, w - W), side = w - z > 1.3; rdhBox(K, a, side ? z : w, 0, end - 2, SB_G, lv(1) - 0.02, shade(tr, 0.96), "fbrt", b.roof); rdhDoor(K, shade(tr, 0.8)); rdhGlass(K, F, a + 0.1, K.q0 - 0.1, 0, SB_G + 0.1, lv(1) - 0.3, hot[1]); if (side) for (let f = 0; f < Math.max(1, top); f++) box(z, w, f ? 0.05 : 0, end - 1, f, f ? "glass" : "win"); deck(a, side ? z : w, 0.3, 1);
  } else if (kind === 3) {   // one box stands on its end like a tower
    const W = 2.6, p0 = Math.max(0, Math.min(K.q0 - W - 0.1, w * 0.3)), y = SB_G + 6.4 + up * 1.2; if (p0 + W < K.q0) K.skip = [[p0, p0 + W]]; lobby(0, w, "win"); if (p0 + W < K.q0) { rdhBox(K, p0, p0 + W, rdhOut(K, SB_G, -0.25), 2.4, SB_G, y, b.accent, "fblrt"); const o = -rdhOut(K, SB_G, -0.25); rdhGlass(K, F, p0 + 0.35, p0 + W - 0.35, o, y - 2.4, y - 0.4, tr); rdhFine(K, () => { for (let i = 1; i < 5; i++) sbQ(F, p0 + W * i / 5 - 0.06, p0 + W * i / 5 + 0.06, o + 0.012, SB_G, y - 2.6, shade(b.accent, 0.82)); }); } else rdhBox(K, 0, W, 1, 3.4, lv(1), y, b.accent, "fblrt"); if (up) box(Math.min(p0 + W + 0.05, w - 3), w, 0.8, end - 2, 1, "glass"); else deck(p0 + W, w, 0.1, 1); if (up > 1) box(p0 + W + 0.05, w - 1, 1.6, 6, 2, "win");
  } else if (kind === 4) {   // a box laid on two others over an open car port
    const a = Math.max(2.6, Math.min(K.q0 - 0.2, w * 0.42)); rdhBox(K, 0, a, 5, end - 1, SB_G, lv(1) - 0.02, shade(hot[2], 0.7), "flbt"); lobby(a, w, "win"); box(0, Math.max(a + 2, w * 0.86), over * 0.6, 3.6, 1, "glass"); mast([0.15], 0.3, lv(1)); if (a > 4) mast([a * 0.5], 0.3, lv(1)); if (up > 1) box(w * 0.2, w, 0.9, 5, 2, "win"); else deck(Math.max(a + 2, w * 0.86), w, 0.1, 1); rdhFine(K, () => sbFlat(F, 0.1, a - 0.1, -5, b.n0 - 0.05, SB_G + 0.016, 0xcfc8ba));
  } else if (kind === 5) {   // a pile of square ends, each its own colour
    const n = Math.max(2, Math.round(w / 2.9)), W = w / n; for (let f = 0; f <= Math.max(1, up); f++) for (let i = 0; i < n; i++) { if (f && (i + f + (b.model & 1)) % (up > 1 ? 4 : 3) === 0) { deck(W * i, W * (i + 1), 0.12, f); continue; } const a = W * i, z = W * (i + 1), set = f ? ((i * 2 + f + b.model) % 3) * 0.35 + 0.02 : 0; if (!f) { rdhBox(K, a, z, 0, end - 1, SB_G, lv(1) - 0.02, hot[(i + 1) % 3], "fbt" + (i ? "" : "l") + (i === n - 1 ? "r" : "")); const g = [Math.max(a, 0), Math.min(z, K.q0 - 0.05)], e = [Math.max(a, K.q1 + 0.05), z]; for (const [u, v] of [g, e]) if (v - u > 1) rdhGlass(K, F, u + 0.18, v - 0.18, 0, SB_G + 0.16, lv(1) - 0.25, tr); } else box(a, z, set, end - 1.5, f, "glass", hot[(i + f * 2) % 3]); } rdhDoor(K, 0x4a4e52, tr); rdhSides(K, 0, w, 0, end - 1, 1, RDH_WIDE);
  } else if (kind === 6) {   // a long one on another, under a tilted frame of panels
    lobby(0, w, "glass"); const y = lv(1 + (up ? 1 : 0)); if (up) box(0, w * 0.72, 0.03, 4.6, 1, "win"); if (up > 1) box(w * 0.3, w, 0.5, 5, 2, "glass"); const t = up > 1 ? lv(3) : y; rdcSun(F, 0.1, w - 0.1, -(end - 3), t + 2.2, 0.0 - Math.max(0, over + 0.6), t + 0.75, tr, 1.8, 0.18); for (const n of [0.6, end - 4]) for (const p of [w * 0.34, w * 0.68]) for (const e of [-0.4, 0.4]) rdhBar(K, [p, -n, up > 1 ? t : y], [p + e, -n, t + 0.75 + (n + 0) / (end - 3) * 1.45 - 0.16], 0.12, tr); if (up === 1) deck(w * 0.72, w, 0.1, 1);
  } else {   // two crossed at an angle in height: a low long one, and a short one up on posts beside it
    const a = Math.min(K.q0 - 0.2, Math.max(3, w * 0.42)); lobby(a, w, "win"); box(0, a + 1.2, over * 0.8, 5.4, 1, "glass", hot[1]); mast([0.16, a * 0.6], 0.2, lv(1)); mast([0.16], 4.8, lv(1)); if (up) box(a + 1.4, w, 0.6, 6, 1, "win"); else deck(a + 1.2, w, 0.1, 1); if (up > 1) box(0.6, a + 3, 0.2, 4.4, 2, "glass"); rdhYard(K, 0, a, 3.6, tr, 1.5);
  }
};

// ---- flats ------------------------------------------------------------------------------------------------------
// 1953-1980: flats on open galleries, with the street door in a bold stair tower.
const rdhGallery: SbDraw = (b, _g, s, rnd) => {
  const K = rdhStart(b, s, rnd), { M, Mi, F, w, d, up } = K, kind = Mi(3, 7), c = b.wall, hot = b.accent, tr = K.white, y1 = Math.max(SB_G + 3, K.ky + 0.05); K.y1 = y1; const Y = (f: number) => (f ? y1 + (f - 1) * RDH_FH : SB_G), top = Y(b.floors), g = 1.6, rail = Mi(4, 4), n = g + 0.2;
  let t0 = K.q0 - 0.5, t1 = K.q1 + 0.5; if (kind === 1 || kind === 4) { t0 -= 0.6; t1 += 0.6; } if (t0 < 0.8) t0 = 0; if (w - t1 < 1.6) t1 = w; t0 = Math.max(0, t0); t1 = Math.min(w, t1); const spans: [number, number][] = ([[0, t0], [t1, w]] as [number, number][]).filter(([a, z]) => z - a > 0.5), bay = 3.7 + M(5) * 0.7;
  rdhBox(K, 0, w, n, d, SB_G, top, c, "fblrt", b.roof); rdhSides(K, 0, w, n, d, b.floors, RDH_WIDE);
  const doors = K.hot.length && M(6) < 0.6 ? RDH_DOORS : [hot];
  for (const [i, [a, z]] of spans.entries()) {
    const k = sbRound((z - a) / bay, 1, 11), W = (z - a) / k; for (let f = 0; f < b.floors; f++) { for (let j = 0; j < k; j++) { const x = a + W * j, y = Y(f); if (W > 2.4) { rdhFine(K, () => sbQ(F, x + 0.3, x + 1.22, -n + 0.03, y + 0.02, y + 2.1, doors[(j + f * 2 + i + b.model) % doors.length])); sbPic(F, x + 1.6, x + W - 0.25, -n + 0.03, y + 0.75, y + 2.15, SB_TWO, 0xffffff, K.cell++, f); } else sbPic(F, x + 0.3, x + W - 0.3, -n + 0.03, y + 0.75, y + 2.15, SB_CASE, 0xffffff, K.cell++, f); } }
    for (let f = 1; f <= b.floors; f++) { const y = Y(f), roof = f === b.floors; rdhSlim(K, a + 0.013, z - 0.013, rdhOut(K, y - 0.2, roof ? -0.35 : 0), n, y - 0.2, y + (roof ? 0.18 : 0), roof ? hot : tr, "ulr", roof ? b.roof : shade(tr, 0.9), "ft"); if (roof) rdhBox(K, a + 0.013, z - 0.013, n - 0.1, n, y, y + 0.18, b.roof, "b");
      if (roof) continue; const ya = y + 0.08, h = 0.95; if (rail === 0) { const m = sbRound((z - a) / 0.95, 2, 40), V = (z - a - 0.03) / m; sbQ(F, a + 0.02, z - 0.02, 0.0, y + 0.95, y + 1.05, tr); rdhFine(K, () => { for (let j = 0; j < m; j++) { const x = a + 0.015 + V * j, e = j % 2 ? 1 : 0; sbSlope(F, [x, 0, ya + e * (h - 0.1)], [x + V, 0, ya + (1 - e) * (h - 0.1)], [x + V, 0, ya + (1 - e) * (h - 0.1) + 0.1], [x, 0, ya + e * (h - 0.1) + 0.1], [0, 1, 0], tr); } }); }
      else if (rail === 1) { const m = k * 2, V = (z - a) / m; sbQ(F, a + 0.02, z - 0.02, 0, ya, ya + h, tr); rdhFine(K, () => { for (let j = 0; j < m; j += 2) sbQ(F, a + V * j + 0.05, a + V * (j + 1) - 0.05, 0.012, ya + 0.03, ya + h - 0.03, hot); }); } else if (rail === 2) { sbQ(F, a + 0.02, z - 0.02, 0, ya, ya + h, hot); rdhFine(K, () => sbQ(F, a + 0.02, z - 0.02, 0.012, ya + 0.38, ya + 0.56, tr)); } else rdhRail(K, F, a + 0.02, z - 0.02, 0, y, tr, 0.6);
      if (rail !== 3) sbWall(F, a + 0.02, -0.02, z - 0.02, -0.02, 0, -1, rail ? ya : y + 0.95, rail ? ya + h : y + 1.05, shade(tr, 0.85)); }
    for (let j = 0; j <= k; j++) { const x = Math.max(a + 0.1, Math.min(z - 0.1, a + W * j)); if (M(7) < 0.35 && j < k && W > 2) { rdhBar(K, [x + W / 2, -0.12, SB_G], [x + 0.15, -0.12, Y(1) - 0.2], 0.13, tr); rdhBar(K, [x + W / 2, -0.12, SB_G], [Math.min(z - 0.15, x + W - 0.15), -0.12, Y(1) - 0.2], 0.13, tr); } else if (M(7) >= 0.35) rdhSlim(K, x - 0.07, x + 0.07, 0.04, 0.18, SB_G, Y(1) - 0.2, tr); rdhSlim(K, x - 0.07, x + 0.07, 0.04, 0.18, Y(1), top - 0.2, tr, j % k ? "lr" : "blr"); }
  }
  // The stair tower.
  const T = top + 1.6 + M(8) * 0.8, m = (t0 + t1) / 2, back = Math.max(n + 1.4, K.D + 1), tc = kind % 2 ? hot : lerpColor(tr, hot, 0.08);
  if (kind === 1) {   // a drum over a square foot, ringed with glass
    const r = Math.min((t1 - t0) / 2 - 0.02, 2), y = K.ky + 0.1; rdhBox(K, t0, t1, 0, back, SB_G, y, tc, "flrt"); const nn = b.n0 + Math.max(r + 0.04, 0.2); const L: [number, number][] = [[r, y]], q: number[] = []; for (let f = 1; f <= b.floors; f++) { const v = y + (T - y) * f / b.floors; L.push([r, v - 0.95], [r, v]); q.push(tc, f === b.floors ? tr : RDH_GLASS); } L.push([0, T + 0.05]); q.push(b.roof); rdcTurn(b, s, rdhA(K, m), nn, L, q, 12); rdhTop(K, T);
  } else {
    const slant = kind === 3 ? 1.5 : 0, A: RdhLine = kind === 5 ? rdhArc(t0, t1, T - (t1 - t0) / 2, (t1 - t0) / 2, 8) : [[t0, T - slant], [t1, T]], yb = kind === 5 ? T - (t1 - t0) / 2 : T - 1.5; rdhBox(K, t0, t1, 0, back, SB_G, yb, tc, "flrb"); if (kind === 5) rdhSolid(K, A, 0, back, { skin: tr, end: tc }); else { rdhFill(K, A, yb, 0, tc); rdhFill(K, A, yb, back, tc, -1); sbSlope(F, [t0, 0, T - slant], [t1, 0, T], [t1, -back, T], [t0, -back, T - slant], [-slant, 0, 4], tr); sbWall(F, t1, 0, t1, -back, 1, 0, yb, T, tc); if (!slant) sbWall(F, t0, 0, t0, -back, -1, 0, yb, T, tc); }
    const ya = K.ky + 0.15, z = yb - 0.1, W = t1 - t0 - 0.7; rdhTop(K, T);
    if (kind === 0) { const k = 3; for (let i = 0; i < k; i++) sbQ(F, t0 + 0.35 + W * i / k + 0.08, t0 + 0.35 + W * (i + 1) / k - 0.08, 0.02, ya, z + 0.8, 0xffffff, SB_GLASS[0], K.cell++, 1, 0.2, 0.75); }
    else if (kind === 2 || kind === 5) { const nx = 3, ny = sbRound((z - ya) / 0.85, 2, 8); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = t0 + 0.35 + W * (i + 0.5) / nx, y = ya + (z - ya) * (j + 0.5) / ny; for (let e = 0; e < 6; e++) { const P = (v: number): SbP3 => { const a = v / 6 * Math.PI * 2; return [x + Math.cos(a) * 0.29, 0.02, y + Math.sin(a) * 0.29]; }; rdhLit(F, [x, 0.02, y], P(e), P(e + 1), [0, 1, 0], kind === 5 ? RDH_CREAM : shade(hot, 0.7), (i + j * 2) % 3 ? -1 : RDH_LAMP); } } }
    else if (kind === 3) { const N = 2 * up + 1, h = (z - ya) / N; for (let i = 0; i < N; i++) { const e = i % 2; rdhBar(K, [t0 + 0.4 + e * W, 0.06, ya + h * i], [t0 + 0.4 + (1 - e) * W, 0.06, ya + h * (i + 1)], 0.24, tr); } }
    else if (kind === 4) { const nx = 4, ny = sbRound((T - 0.2 - ya) / 1.1, 3, 9), col = [hot, tr, K.hot[1], c]; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) sbQ(F, t0 + (t1 - t0) * i / nx + 0.04, t0 + (t1 - t0) * (i + 1) / nx - 0.04, 0.02, ya + (T - 0.1 - ya) * j / ny + 0.04, ya + (T - 0.1 - ya) * (j + 1) / ny - 0.04, col[(i * 3 + j * 2 + (i * j) % 3) % 4]); }
    else { rdhBox(K, m - 0.16, m + 0.16, rdhOut(K, SB_LOW, -0.7), back * 0.6, SB_LOW + 0.05, T + 1.4, tr, "flrtub"); for (const k of [-1, 1]) sbQ(F, m + k * (W * 0.27 + 0.1) - W * 0.17, m + k * (W * 0.27 + 0.1) + W * 0.17, 0.02, ya, z, 0xffffff, SB_GLASS[0], K.cell++, 1, 0.2, 0.75); }
  }
  rdhDoor(K, shade(tc, 0.8), tr);
};
// 1996-2023: flats under a lifted roof of sun panels.
const rdhCanopy: SbDraw = (b, _g, s, rnd) => {
  const K = rdhStart(b, s, rnd), { M, Mi, F, w, d } = K, kind = Mi(3, 7), c = b.wall, hot = b.accent, tr = K.white, y1 = Math.max(SB_G + 3.1, K.ky + 0.1); K.y1 = y1; const Y = (f: number) => (f ? y1 + (f - 1) * RDH_FH : SB_G), n = sbRound(w / (3.5 + M(4)), 3, 11), W = w / n, f0 = rdhOut(K, SB_LOW, -0.7), N = 1.5, rail = Mi(6, 3), wall2 = M(12) < 0.5 ? hot : shade(c, 0.88);
  const base = shade(c, M(5) < 0.5 ? 0.86 : 1); rdhBox(K, 0, w, 0, d, SB_G, y1, base, "fblr"); rdhDoor(K, shade(c, 0.8), tr); rdhWins(K, 0.2, w - 0.2, 0, SB_G, 1, { ...RDH_WIDE, w: 2.2, pitch: W }); rdhSides(K, 0, w, 0, d, 1, { ...RDH_WIDE, w: 2.2 });
  // Each bay's storeys, how far its wall stands back, and its colour.
  interface Bay { fl: number; back: number; c: number; gap?: boolean } const cut = Math.max(1, Math.min(n - 1, Math.round(n * (0.4 + 0.2 * M(11))))), gapAt = Math.max(1, Math.min(n - 2, Math.round(n * (0.25 + 0.4 * M(13)))));
  const B: Bay[] = Array.from({ length: n }, (_, i): Bay => {
    const q = { fl: b.floors, back: 0.03, c }; if (kind === 0) return { ...q, back: i % 2 ? 0.03 : N }; if (kind === 1) return i < cut ? { ...q, c: wall2 } : { ...q, fl: Math.max(1, b.floors - 1), back: i % 2 ? N : 0.03 };
    if (kind === 2) return i < cut ? { ...q, back: N } : { ...q, c: wall2 }; if (kind === 3) return { ...q, back: 0.6 }; if (kind === 4) return i === gapAt ? { ...q, back: 6, gap: true, c: hot } : { ...q, back: Math.abs(i - gapAt) === 1 ? 0.03 : N }; if (kind === 5) return { ...q, back: i % 3 === 1 ? N : 0.03 };
    return { ...q, fl: Math.max(1, b.floors - Math.floor(i * 3 / n)), back: i % 2 ? 0.03 : N, c: Math.floor(i * 3 / n) === 1 ? wall2 : c };
  });
  const same = (p: Bay, q: Bay) => p.fl === q.fl && p.back === q.back && p.c === q.c; for (let i = 0; i < n; ) { let j = i; while (j < n && same(B[j], B[i])) j++; const p0 = W * i, p1 = W * j, q = B[i], top = Y(q.fl), step = kind === 5 && q.fl > 2 ? 1 : 0; if (q.back > 0.3 || q.fl === 1) sbFlat(F, p0, p1, -(q.fl === 1 ? d : q.back), 0, y1 + 0.004, shade(tr, 0.9)); if (q.fl > 1) { rdhBox(K, p0, p1, q.back, d, y1, Y(q.fl - step), q.c, q.gap ? "flrt" : "fblrt", b.roof); if (q.gap) rdhBox(K, p0, p1, q.back, d, y1, Y(q.fl), c, "b"); if (step) rdhBox(K, p0 + (i ? 0 : 1.2), p1 - (j < n ? 0 : 1.2), 2.4, d - 1, Y(q.fl - 1), top, wall2, "fblrt", b.roof); } i = j; }
  for (const e of [0, 1] as const) if (K.st[e]) for (let f = 1; f < B[e ? n - 1 : 0].fl; f++) if (kind !== 5 || f < B[0].fl - 1 || B[0].fl < 3) rdhLights(K, rdhEnd(K, e), 0, B[e ? n - 1 : 0].back + 0.5, d - 0.5, Y(f), { ...RDH_WIDE, w: 2.2 });
  for (let i = 0; i < n; i++) {
    const p = W * i, q = B[i]; for (let f = 1; f < q.fl; f++) {
      const y = Y(f), ink = [hot, K.hot[1], tr][(i + f * 2 + b.model) % 3], terrace = kind === 5 && q.fl > 2 && f === q.fl - 1, nn = terrace ? 2.4 : q.back;
      if (terrace) { const a = p + (i ? 0.2 : 1.5), z = p + W - (i < n - 1 ? 0.2 : 1.5); if (z - a > 1) sbPic(F, a, z, -nn + 0.03, y + 0.1, y + 2.4, SB_GLASS, 0xffffff, K.cell++, f); continue; }
      if (q.back > 0.3) {
        sbPic(F, p + 0.3, p + W - 0.3, -nn + 0.03, y + 0.05, y + 2.35, SB_GLASS, 0xffffff, K.cell++, f); if (f > 1) rdhSlim(K, p + 0.013, p + W - 0.013, 0.02, Math.min(nn, 2), y - 0.18, y, tr, "ut");
        if (rail === 2) rdhRail(K, F, p + 0.05, p + W - 0.05, -0.05, y, tr, 1.1); else { sbQ(F, p + 0.05, p + W - 0.05, -0.05, y + 0.05, y + 1, rail ? ink : tr); rdhFine(K, () => sbWall(F, p + 0.05, -0.07, p + W - 0.05, -0.07, 0, -1, y + 0.05, y + 1, shade(tr, 0.85))); }
        if (kind === 3 && i % 2 === f % 2) { const v = y + 2.45; rdcSail(F, [[p + 0.1, -0.6, v + 0.3], [p + W - 0.1, -0.6, v + 0.3], [p + W * 0.5, -f0, v - 0.3]], i % 4 < 2 ? hot : tr, 0.05); }
      } else { sbPic(F, p + W * 0.18, p + W * 0.72, -nn + 0.028, y + 0.75, y + 2.2, SB_TWO, 0xffffff, K.cell++, f); const e = (i + f) % 2 ? 0.7 : 0.1; rdhSlim(K, p + W * e, p + W * (e + 0.26), -0.07, 0.03, y + 0.55, y + 2.4, q.c === hot ? tr : ink); }
    }
    if (q.fl < b.floors) rdhRail(K, F, p + 0.05, p + W - 0.05, -0.1, Y(q.fl), tr, 0.8);
  }
  // The roof: frames of panels on struts, one over each height of the house, tipped to the street or a little away from it.
  const lift = 0.8 + M(7) * 0.5, up = M(9) < 0.25, slope = up ? 0.7 : 1.3 + M(8) * 0.8, fr = M(10) < 0.5 ? tr : hot, back = d - 0.3;
  const over = (a: number, z: number, top: number) => {
    if (z - a < 2) return; const H = (nn: number) => top + lift + (up ? back - nn : nn - f0) / (back - f0) * slope; rdcSun(F, a, z, -back, H(back), -f0, H(f0), fr, 2.4, 0.24); rdhTop(K, H(up ? f0 : back)); const m = sbRound((z - a) / 6, 2, 6), n0 = kind === 5 && b.floors > 2 ? 2.8 : N + 0.4;
    for (let i = 0; i < m; i++) { const x = a + (z - a) * (i + 0.5) / m; for (const e of [-0.6, 0.6]) rdhBar(K, [x, -n0, top], [x + e, -n0, H(n0) - 0.2], 0.16, fr); rdhSlim(K, x - 0.08, x + 0.08, d - 2, d - 1.84, top, H(d - 2) - 0.2, fr, "blr"); }
    // (Its underside has two strips of lamps.)
    rdhFine(K, () => { for (const nn of [0.1, 3.2]) { const v = H(nn) - 0.262, u = H(nn + 0.3) - 0.262; rdhLit(F, [a + 0.5, -nn, v], [z - 0.5, -nn, v], [z - 0.5, -nn - 0.3, u], [0, 0, -1], RDH_CREAM, RDH_LAMP); rdhLit(F, [a + 0.5, -nn, v], [z - 0.5, -nn - 0.3, u], [a + 0.5, -nn - 0.3, u], [0, 0, -1], RDH_CREAM, RDH_LAMP); } });
  };
  for (let i = 0; i < n; ) { let j = i; while (j < n && B[j].fl === B[i].fl) j++; over(W * i + (i ? 0.1 : 0.05), W * j - (j < n ? 0.1 : 0.05), Y(B[i].fl)); i = j; }
};

const RDH_OLD: BuildingType["entries"] = [{ e: [ENTRY.recess, 2, 0, 1.9], w: 4 }, { e: [ENTRY.recess, 0, 0, 1.8], w: 3 }, { e: [ENTRY.stoop, 2, 1, 0.4], w: 2 }, { e: [ENTRY.porch, 2, 1, 0.9], w: 1.5 }, { e: [ENTRY.flush, 2], w: 1.5 }];
const RDH_PLAIN: BuildingType["entries"] = [{ e: [ENTRY.flush, 0], w: 3 }, { e: [ENTRY.flush, 3], w: 2.5 }, { e: [ENTRY.recess, 3, 0, 0.6], w: 2 }, { e: [ENTRY.stoop, 0, 1, 0.4], w: 1 }, { e: [ENTRY.flush, 2], w: 1 }];
const RDH_NEW: BuildingType["entries"] = [{ e: [ENTRY.flush, 1], w: 3 }, { e: [ENTRY.flush, 3], w: 3 }, { e: [ENTRY.recess, 1, 0, 0.8], w: 2 }, { e: [ENTRY.recess, 3, 0, 0.6], w: 1.5 }];
const RDH_HALL: BuildingType["entries"] = [{ e: [ENTRY.flush, 1], w: 3 }, { e: [ENTRY.recess, 1, 0, 0.8], w: 3 }, { e: [ENTRY.flush, 4], w: 2 }, { e: [ENTRY.recess, 4, 0, 0.9], w: 1.5 }];
export const ROADHOUSE_TYPES: Record<string, BuildingType> = {
  kitcottage: { draw: rdhKitCottage, years: [1907, 1941], width: [7, 14], depth: [9, 13], floors: [1, 2], mats: ["wood"], corner: "may", entries: RDH_OLD, done: [] },
  roadcabins: { draw: rdhCourt, years: [1926, 1953], width: [13, 42], depth: [11, 15], floors: [1, 2], mats: ["stucco", "wood"], corner: "may", mid: true, entries: [{ e: [ENTRY.flush, 2], w: 3 }, { e: [ENTRY.flush, 0], w: 2 }, { e: [ENTRY.stoop, 2, 1, 0.4], w: 1.5 }, { e: [ENTRY.recess, 2, 0, 0.5], w: 1 }], done: [] },
  linerhouse: { draw: rdhLiner, years: [1934, 1953], width: [8, 19], depth: [9, 14], floors: [1, 2], mats: ["stucco"], corner: "may", entries: RDH_PLAIN, done: [] },
  huthouse: { draw: rdhHut, years: [1946, 1966], width: [7, 19], depth: [9, 14], floors: [1, 2], mats: ["metal"], corner: "may", entries: RDH_PLAIN, done: [] },
  silvertrailer: { draw: rdhTrailers, years: [1948, 1976], width: [9, 19], depth: [9, 14], floors: [1, 1], mats: ["metal"], corner: "may", entries: RDH_PLAIN, done: [] },
  rangehouse: { draw: rdhRange, years: [1952, 1973], width: [8, 19], depth: [9, 14], floors: [1, 2], mats: ["concrete", "stucco", "metal"], corner: "may", entries: RDH_PLAIN, done: [] },
  aframe: { draw: rdhAframe, years: [1958, 1984], width: [8, 19], depth: [9, 14], floors: [1, 2], mats: ["wood", "metal"], corner: "may", entries: RDH_PLAIN, done: [] },
  domehouse: { draw: rdhDomes, years: [1966, 1994], width: [9, 19], depth: [9, 14], floors: [1, 2], mats: ["metal", "concrete", "wood"], corner: "may", entries: RDH_NEW, done: [] },
  sunroofhouse: { draw: rdhSunroof, years: [1994, 2023], width: [8, 19], depth: [9, 14], floors: [1, 2], mats: ["stucco", "metal", "wood"], corner: "may", entries: RDH_NEW, done: [] },
  boxhouse: { draw: rdhBoxes, years: [1999, 2023], width: [7, 19], depth: [9, 14], floors: [1, 3], mats: ["metal"], corner: "may", entries: RDH_NEW, done: [] },
  galleryflats: { draw: rdhGallery, years: [1953, 1980], width: [13, 42], depth: [12, 15], floors: [2, 3], mats: ["concrete", "stucco", "metal"], corner: "may", mid: true, entries: RDH_HALL, done: [] },
  canopyflats: { draw: rdhCanopy, years: [1996, 2023], width: [13, 42], depth: [12, 15], floors: [2, 4], mats: ["stucco", "metal"], corner: "may", mid: true, entries: RDH_HALL, done: [] },
};
