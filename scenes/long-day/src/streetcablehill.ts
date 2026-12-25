// The houses that stand on Twin Peaks Bay's slopes (contents.ts kind `hillHouse` with a `design`): corrugated iron, glazed tile, plaster and concrete in ships' paint, and a lookout wherever one fits. DRAW.hillHouse in city.ts lifts one to its ground.
//
// A house is drawn in lengths p along its front, n metres in from that front and y metres over the foot of its foundation, and may be mirrored along p. Its floor is at y = P.
// There are two sorts. A house of a stepped row (its recipe has a `stoop`) is 5.6 m wide, touches its neighbours at both ends and has its door at the front, up `stoop` metres of steps.
// A house on a bank stands alone and is 9 to 12 m wide. Its front looks downhill over a deck, its own door is at the back, and a foundation as tall as a storey has a second door at its foot in front.
// Paths lead to a bank house's doors (tools/housepaths.ts hpDoor), so where they stand is fixed.
//
// `design % CBL_KINDS` is the kind and the rest of the number is the model: its remainder by CBL_SHAPES picks the shape, and hashes of it pick the materials.
// A shape is drawn over a..b, which is the whole of a row house. On a bank some shapes take the whole width, and the others have a lower wing beside them (cblWing).
// What stays past Batch.fineFrom's distance is the walls, the roofs and the glass.
import type { Batch } from "./geom.ts";
import type { Recipe } from "./contents.ts";
import type { Rect } from "./shapes.ts";
import type { Rand } from "./rng.ts";
import type { SbFace, SbP3 } from "./streetblocks.ts";
import { seamRing } from "./streetcablehouses.ts";
import { lerpColor, shade } from "./colour.ts";
import { WALLS } from "./contents.ts";
import { BAY } from "./facade.ts";
import { FACADE } from "./facadetiles.ts";
import { PLACED, toTile } from "./placed.ts";
import { hash2 } from "./rng.ts";
import { sbFlat, sbPic, sbPt, sbSlope, sbTri, sbWall, sbWoodDoor } from "./streetblocks.ts";

export const CBL_KINDS = 8;
const CBL_SHAPES = 6;
type CblP = readonly [p: number, n: number, y: number];
type CblAt = readonly [p: number, n: number];
type CblR = readonly [p0: number, p1: number, n0: number, n1: number];
type CblLine = readonly (readonly [at: number, y: number])[];
type CblWinKind = "sash" | "tall" | "wide" | "arch" | "port";
interface CblKit {
  s: Batch; F: SbFace; w: number; d: number; P: number; H: number; fl: number; E: number;   // (H: metres a storey. E: the top of its storeys)
  a: number; b: number; end: number;       // the shape's two ends along p, and where the wing beside it ends (b: it has none)
  f: number; n1: number;                   // where the front wall and the back wall stand
  over: number;                            // how far a room above the ground floor may stand out from the front wall
  row: boolean; stoop: number;             // whether it is a row's house, and the height of its steps
  dn: number; up: number; walk: boolean;   // the middles of the front's door and the back's, and whether a bank house has the front one
  out: number; eave: number;               // how far a bank house's deck stands out over the slope, and how far a roof passes the ends of the walls
  low: number;                             // the top of the wing
  M: (k: number) => number; seed: number; cell: number;
  wall: number; alt: number; roof: number; trim: number; base: number; frame: number; door: number;   // (alt: its second colour)
}
const CBL_PAINTS = [0xd8a030, 0x3f8f9a, 0xc8503a, 0x6fa070, 0xe8c8a0, 0x4a6f9a, 0xd87a8a, 0xf0ead8, 0x8a5a7a, 0x9fc4c0], CBL_DOORS = [0xc8503a, 0x2f6f7a, 0xd8a030, 0x3f4a6a, 0x4f7f5a];
const CBL_WHITE = 0xf2ecdc, CBL_DARK = 0x2c3438, CBL_WARM = 0xb07a3c, CBL_GREY = 0xa8a49a, CBL_LEAF = 0x5f8a4a, CBL_RUBBLE = 0x8d8578;
// Two texels of glass in the atlas, as the tile's u and v and the tile, whose lamps after dark are all warm (facade.ts): a pale pane and a deep one.
const CBL_PANES = [[0.47, 0.61, FACADE.VICT_SHOPWIN], [0.33, 0.65, FACADE.VICT_GOTHIC]] as const;
const CBL_FRONT: CblAt = [0, -1], CBL_BACK: CblAt = [0, 1], CBL_LEFT: CblAt = [-1, 0], CBL_RIGHT: CblAt = [1, 0];   // (the ways a wall looks)
const cblRgb = (c: number) => [c >> 16 & 255, c >> 8 & 255, c & 255];
const cblLum = (c: number) => { const [r, g, b] = cblRgb(c); return (r * 0.3 + g * 0.59 + b * 0.11) / 255; };
const cblFar = (a: number, b: number) => { const p = cblRgb(a), q = cblRgb(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };

function cblStart(s: Batch, R: Recipe, b: Rect, rnd: Rand, wide: boolean): CblKit {
  const m = Math.floor((R.design as number) / CBL_KINDS), M = (k: number) => hash2(m, k, 0x7b, 0xb10c), of = (l: readonly number[], k: number) => l[Math.floor(M(k) * l.length)];
  const w = b.x1 - b.x0, d = b.z1 - b.z0, P = R.plinth as number, fl = R.floors as number, wall = R.wall as number, roof = (R.gable as number | undefined) ?? 0x6a7a80, row = typeof R.stoop === "number", bays = Math.max(1, Math.round(w / BAY)), H = 2.75 + 0.25 * M(3);
  const back = w * (Math.floor(bays / 2) + 0.5) / bays, walk = !row && P >= 2.7, flip = (!walk || bays % 2 === 1) && M(1) < 0.5;   // (A bank house is mirrored only where the front's door stays in the nearer half.)
  const F: SbFace = { s, side: 0, which: 0, a: (flip ? b.x1 : b.x0) - 9, n: b.z0 - 18, da: flip ? -1 : 1, dn: 0, oa: 0, on: -1, L: w, low: 9, high: 9, c0: false, c1: false };
  for (const [x, z] of [[b.x0, b.z1], [b.x1, b.z1], [b.x1, b.z0], [b.x0, b.z0]]) PLACED.foot.push(...toTile(x, z));
  WALLS.at = { ...b, top: P + fl * H };   // (what stands near asks where the walls are, as facadeBox would tell it)
  const paints = CBL_PAINTS.filter((c) => cblFar(c, wall) > 95 && cblFar(c, roof) > 60), alt = of(paints, 2), up = flip ? w - back : back, e = 0.3;
  // (The wing takes what is left of the width, and its joint with the house keeps clear of the back door.)
  let q = row ? w - 0.07 : w - e; if (!row && !wide) { q = Math.max(5.9, w * (0.58 + 0.08 * M(5))); if (Math.abs(q - up) < 1) q = up + 1; }
  return {
    s, F, w, d, P, H, fl, E: P + fl * H, a: row ? 0.07 : e, b: q, end: row ? q : w - e, f: row ? 0.12 : 1.25, n1: d - (row ? 0.1 : 0.12), over: row ? 0.75 : 0.85, row, stoop: row ? R.stoop as number : 0,
    dn: row || walk ? (flip ? back : w - back) : w * 0.34, up, walk, out: !row && P >= 1.8 ? 0.8 : 0, eave: row ? 0 : 0.28, low: P + (M(6) < 0.4 ? 2.55 : 2.9), M, seed: m, cell: Math.floor(rnd() * 40),
    wall, alt, roof, trim: cblLum(wall) > 0.72 ? of([0x3f7f8a, 0xb8503a, 0x4a6f9a], 4) : CBL_WHITE, base: of([CBL_RUBBLE, shade(wall, 0.72), lerpColor(alt, 0x8a8a84, 0.55), 0xb8b0a0], 7), frame: M(8) < 0.7 ? CBL_WHITE : CBL_DARK, door: of(CBL_DOORS.filter((c) => cblFar(c, wall) > 80), 9),
  };
}

// ---- pieces ------------------------------------------------------------------------------------------
// What `f` draws is dropped when the house is far off.
const cblFine = (K: CblKit, f: () => void) => { const m = K.s.mark(); f(); K.s.fineFrom(m); };
const cblO = (q: CblP): SbP3 => [q[0], -q[1], q[2]];
const cblTri = (K: CblKit, a: CblP, b: CblP, c: CblP, h: CblP, col: number) => sbTri(K.F, cblO(a), cblO(b), cblO(c), cblO(h), col);
const cblQuad = (K: CblKit, a: CblP, b: CblP, c: CblP, d: CblP, h: CblP, col: number) => sbSlope(K.F, cblO(a), cblO(b), cblO(c), cblO(d), cblO(h), col);
const cblMix = (a: CblP, b: CblP, u: number): CblP => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
// An upright quad over the line from A to B that looks the way h points (one long), `o` proud of that line.
const cblUp = (K: CblKit, A: CblAt, B: CblAt, h: CblAt, o: number, y0: number, y1: number, c: number, tile = -1, u = 0, v = 0) => sbWall(K.F, A[0] + h[0] * o, -A[1] - h[1] * o, B[0] + h[0] * o, -B[1] - h[1] * o, h[0], -h[1], y0, y1, c, tile, u, 0, v, 0);
// The same on a wall that looks to the front.
const cblBand = (K: CblKit, p0: number, p1: number, n: number, o: number, y0: number, y1: number, c: number) => cblUp(K, [p0, n], [p1, n], CBL_FRONT, o, y0, y1, c);
// A box over `r`. `parts`: "f" front, "b" back, "l" and "r" its ends at p0 and p1, "t" top, "u" underside.
function cblBox(K: CblKit, r: CblR, y0: number, y1: number, c: number, parts = "fblr", top = c) {
  const [p0, p1, n0, n1] = r; if (p1 - p0 < 0.01 || n1 - n0 < 0.01 || y1 - y0 < 0.01) return;
  for (const q of parts) {
    if (q === "f") cblUp(K, [p0, n0], [p1, n0], CBL_FRONT, 0, y0, y1, c); else if (q === "b") cblUp(K, [p0, n1], [p1, n1], CBL_BACK, 0, y0, y1, c);
    else if (q === "l") cblUp(K, [p0, n0], [p0, n1], CBL_LEFT, 0, y0, y1, c); else if (q === "r") cblUp(K, [p1, n0], [p1, n1], CBL_RIGHT, 0, y0, y1, c);
    else sbFlat(K.F, p0, p1, -n1, -n0, q === "t" ? y1 : y0, q === "t" ? top : shade(c, 0.6), q === "t" ? 1 : -1);
  }
  if (y1 - y0 > 1.5 && p1 - p0 > 1.5 && "fblr".split("").every((q) => parts.includes(q))) seamRing(K.F, p0, p1, -n1, -n0, y1);
}
// The same with only `far` of its parts seen from afar.
const cblSlim = (K: CblKit, r: CblR, y0: number, y1: number, c: number, far: string, near: string, top = c) => { cblBox(K, r, y0, y1, c, far, top); cblFine(K, () => cblBox(K, r, y0, y1, c, near, top)); };
// A triangle that carries the batch's aux, so that it glows after dark, and a warm ceiling of it seen from below.
function cblLit(K: CblKit, a: CblP, b: CblP, c: CblP, h: CblP, col: number) {
  const F = K.F, [A, B, C, O, H] = [a, b, c, [0, 0, 0], h].map((q) => sbPt(F, q[0], -q[1]));
  K.s.tri(A[0], a[2], A[1], B[0], b[2], B[1], C[0], c[2], C[1], col, [H[0] - O[0], h[2], H[1] - O[1]], true);
}
function cblCeil(K: CblKit, r: CblR, y: number) {
  const [p0, p1, n0, n1] = r; if (p1 - p0 < 0.05 || n1 - n0 < 0.05) return;
  cblFine(K, () => { K.s.aux.set(0, 0, -6); cblLit(K, [p0, n0, y], [p1, n0, y], [p1, n1, y], [0, 0, -1], CBL_WARM); cblLit(K, [p0, n0, y], [p1, n1, y], [p0, n1, y], [0, 0, -1], CBL_WARM); K.s.aux.set(0, 0, -1); });
}
// A sheet of glass on the line from A to B, `bars` panes across, and its frame when it has one. 2 triangles from afar, or 4 where it is wide.
function cblGlass(K: CblKit, A: CblAt, B: CblAt, h: CblAt, y0: number, y1: number, bars: number, frame = 0.09, cross = 0) {
  const l = Math.hypot(B[0] - A[0], B[1] - A[1]); if (l < 0.25 || y1 - y0 < 0.25) return;
  const at = (t: number): CblAt => [A[0] + (B[0] - A[0]) * t / l, A[1] + (B[1] - A[1]) * t / l], m = l > 2.6 ? 2 : 1;
  for (let i = 0; i < m; i++) { const [gu, gv, gt] = CBL_PANES[hash2(K.cell, K.seed, 3, 8) < 0.45 ? 0 : 1]; cblUp(K, at(l * i / m), at(l * (i + 1) / m), h, 0.055, y0, y1, 0xffffff, gt, K.cell++ + gu, gv); }
  cblFine(K, () => {
    if (frame) cblUp(K, at(-frame), at(l + frame), h, 0.036, y0 - frame, y1 + frame, K.frame);
    for (let i = 1; i < bars; i++) cblUp(K, at(l * i / bars - 0.035), at(l * i / bars + 0.035), h, 0.068, y0, y1, K.frame);
    if (cross) cblUp(K, A, B, h, 0.08, y0 + (y1 - y0) * cross, y0 + (y1 - y0) * cross + 0.07, K.frame);
  });
}
// A flat shape with many corners on the front at n, `o` proud of it: a colour, or (null) glass.
function cblShape(K: CblKit, pts: CblLine, n: number, o: number, c: number | null) {
  const at = (i: number): CblP => [pts[i][0], n - o, pts[i][1]], [gu, gv, gt] = CBL_PANES[1]; if (c === null) K.s.aux.set(K.cell++ + gu, gv, gt);
  for (let i = 1; i + 1 < pts.length; i++) if (c === null) cblLit(K, at(0), at(i), at(i + 1), [0, -1, 0], 0xffffff); else cblTri(K, at(0), at(i), at(i + 1), [0, -1, 0], c);
  K.s.aux.set(0, 0, -1);
}
const cblDisc = (p: number, y: number, r: number, N = 8): [number, number][] => Array.from({ length: N }, (_, i) => [p + Math.cos((i + 0.5) / N * Math.PI * 2) * r, y + Math.sin((i + 0.5) / N * Math.PI * 2) * r]);
// The line of an arch from (a, y) to (b, y), `rise` tall.
const cblBow = (a: number, b: number, y: number, rise = (b - a) / 2, N = 4): [number, number][] => Array.from({ length: N + 1 }, (_, i) => [(a + b) / 2 - Math.cos(i / N * Math.PI) * (b - a) / 2, y + Math.sin(i / N * Math.PI) * rise]);
// A round window in a ring of the trim's colour, and an opening with a round head, which is glass.
const cblPort = (K: CblKit, p: number, y: number, n: number, r = 0.45) => cblFine(K, () => { cblShape(K, cblDisc(p, y, r + 0.16), n, 0.036, K.trim); cblShape(K, cblDisc(p, y, r), n, 0.055, null); });
function cblArched(K: CblKit, p0: number, p1: number, n: number, y0: number, y1: number, ring = K.trim) {
  const r = Math.min((p1 - p0) / 2, y1 - y0 - 0.3); cblShape(K, [[p0, y0], ...cblBow(p0, p1, y1 - r, r), [p1, y0]], n, 0.055, null);
  cblFine(K, () => { cblShape(K, [[p0 - 0.15, y0 - 0.05], ...cblBow(p0 - 0.15, p1 + 0.15, y1 - r, r + 0.15), [p1 + 0.15, y0 - 0.05]], n, 0.036, ring); if (p1 - p0 > 1.3) cblBand(K, (p0 + p1) / 2 - 0.04, (p0 + p1) / 2 + 0.04, n, 0.068, y0, y1 - 0.12, K.frame); });
}
// `count` windows evenly over p0..p1 of a wall at n that looks to the front, on the storey whose floor is at y.
function cblWins(K: CblKit, p0: number, p1: number, n: number, y: number, kind: CblWinKind, count = Math.max(1, Math.round((p1 - p0) / 1.9))) {
  const q = (p1 - p0) / count; if (q < 0.7) return;
  for (let i = 0; i < count; i++) {
    const m = p0 + q * (i + 0.5), h = Math.min(kind === "wide" ? q * 0.42 : 0.48, q * 0.4), A: CblAt = [m - h, n], B: CblAt = [m + h, n];
    if (kind === "port") cblPort(K, m, y + 1.6, n); else if (kind === "arch") cblArched(K, m - h, m + h, n, y + 0.75, y + 2.3);
    else if (kind === "wide") cblGlass(K, A, B, CBL_FRONT, y + 0.95, y + 2.1, Math.max(2, Math.round(h * 1.7)));
    else if (kind === "sash") { cblGlass(K, A, B, CBL_FRONT, y + 0.8, y + 2.2, 1, 0.1, 0.5); cblFine(K, () => cblBand(K, m - h - 0.18, m + h + 0.18, n, 0.09, y + 2.26, y + 2.42, K.trim)); }
    else { cblGlass(K, A, B, CBL_FRONT, y + 0.12, y + 2.25, 2, 0.1); cblFine(K, () => { cblBox(K, [m - h - 0.15, m + h + 0.15, n - 0.24, n - 0.18], y + 0.85, y + 0.95, CBL_DARK, "ft"); for (let j = 0; j < 3; j++) { const t = m - h - 0.12 + (h * 2 + 0.24) * j / 2; cblBand(K, t - 0.03, t + 0.03, n - 0.19, 0, y + 0.02, y + 0.86, CBL_DARK); } cblBox(K, [m - h - 0.2, m + h + 0.2, n - 0.28, n], y - 0.1, y + 0.02, K.trim, "ftu"); }); }
  }
}
// The door of a row's house or of a path, and a glazed one from a room to its deck, which is seen from afar.
function cblDoor(K: CblKit, p: number, n: number, h: CblAt, y: number, far = false) {
  const F: SbFace = h === CBL_BACK ? { ...K.F, n: K.F.n + n, on: 1 } : { ...K.F, n: K.F.n + n }, pic = () => sbPic(F, p - 0.52, p + 0.52, 0.06, y, y + 2.14, sbWoodDoor(Math.floor(K.M(10) * 4)), K.door);
  if (far) pic(); else cblFine(K, pic); cblFine(K, () => cblUp(K, [p - 0.68, n], [p + 0.68, n], h, 0.04, y, y + 2.32, K.frame));
}
function cblGarden(K: CblKit, p: number, n: number, y = K.P) { cblGlass(K, [p - 0.55, n], [p + 0.55, n], CBL_FRONT, y + 0.05, y + 2.2, 2, 0.1, 0.4); }

// ---- roofs ---------------------------------------------------------------------------------------------
// A sloping slab over four points in order round it, which its underside lies on, `th` thick. `far` and `near` name its edges, each by the point it starts from. Ribs run over it from its first edge to its third (`ribs` of them).
function cblSlab(K: CblKit, q: readonly CblP[], th: number, c: number, far = "0", near = "123", ribs = 0, edge = shade(c, 0.74)) {
  const up = (v: CblP, k = th): CblP => [v[0], v[1], v[2] + k], mp = (q[0][0] + q[2][0]) / 2, mn = (q[0][1] + q[2][1]) / 2;
  const rim = (e: string) => { for (const k of e) { const A = q[Number(k)], B = q[(Number(k) + 1) % 4]; cblQuad(K, A, B, up(B), up(A), [(A[0] + B[0]) / 2 - mp, (A[1] + B[1]) / 2 - mn, 0], edge); } };
  cblQuad(K, up(q[0]), up(q[1]), up(q[2]), up(q[3]), [0, 0, 1], c); rim(far);
  cblFine(K, () => { cblQuad(K, q[0], q[1], q[2], q[3], [0, 0, -1], shade(c, 0.5)); rim(near); for (let i = 1; i <= ribs; i++) { const u = i / (ribs + 1), k = 0.05 / Math.max(0.3, Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1])), at = (A: CblP, B: CblP, t: number) => up(cblMix(A, B, t), th + 0.03); cblQuad(K, at(q[0], q[1], u - k), at(q[0], q[1], u + k), at(q[3], q[2], u + k), at(q[3], q[2], u - k), [0, 0, 1], shade(c, 0.82)); } });
}
// A roof of slabs under a line, drawn out from a0 to a1: along n when the line runs over p (its gable to the front), or along p when the line runs over n. Its line passes the walls by `e` at either end.
function cblRoof(K: CblKit, along: "n" | "p", a0: number, a1: number, line: CblLine, e: readonly [number, number] = [0, 0], c = K.roof, th = 0.16, ribs = Math.round((a1 - a0) / 2.4)) {
  const k = line.length - 1, sl = (i: number) => (line[i + 1][1] - line[i][1]) / (line[i + 1][0] - line[i][0]), L = line.map(([t, y], i): [number, number] => i === 0 ? [t - e[0], y - e[0] * sl(0)] : i === k ? [t + e[1], y + e[1] * sl(k - 1)] : [t, y]);
  const at = (i: number, a: number): CblP => along === "n" ? [L[i][0], a, L[i][1]] : [a, L[i][0], L[i][1]];
  for (let i = 0; i < k; i++) { const C = shade(c, L[i + 1][1] > L[i][1] ? 1.06 : 0.92); cblSlab(K, [at(i, a0), at(i, a1), at(i + 1, a1), at(i + 1, a0)], th, C, along === "n" ? "3" : i ? "" : "0", (along === "n" ? "1" : "13") + (along === "n" && i === 0 ? "0" : "") + (i === k - 1 ? "2" : ""), k < 4 ? ribs : 0); }
}
// The wall under such a line, from y0 up: it stands at `at` and looks to the front or the back ("n"), or to an end ("p"), by the sign of `h`.
function cblGable(K: CblKit, along: "n" | "p", at: number, h: number, y0: number, line: CblLine, c: number) {
  const q = (t: number, y: number): CblP => along === "n" ? [t, at, y] : [at, t, y], H: CblP = along === "n" ? [0, h, 0] : [h, 0, 0];
  for (let i = 0; i + 1 < line.length; i++) {
    const [a, y] = line[i], [b, z] = line[i + 1]; if (b - a < 0.01) continue;
    if (y - y0 < 0.01) { if (z - y0 > 0.01) cblTri(K, q(a, y0), q(b, y0), q(b, z), H, c); } else if (z - y0 < 0.01) cblTri(K, q(a, y0), q(b, y0), q(a, y), H, c); else cblQuad(K, q(a, y0), q(b, y0), q(b, z), q(a, y), H, c);
  }
}
const cblPitch = (a: number, b: number, y: number, rise: number, m = (a + b) / 2): [number, number][] => [[a, y], [m, y + rise], [b, y]];
// A hipped roof over `r` with its eaves at y, `e` out at the ends and `g` at the front and back. Its ridge is `ridge` long along p (0: a point).
function cblHip(K: CblKit, r: CblR, y: number, rise: number, e: number, g: number, ridge: number, c = K.roof) {
  const q: CblR = [r[0] - e, r[1] + e, r[2] - g, r[3] + g], m = (q[0] + q[1]) / 2, n = (q[2] + q[3]) / 2, z = y + 0.16, L: CblP = [m - ridge / 2, n, z + rise], T: CblP = [m + ridge / 2, n, z + rise], A = (p: number, k: number): CblP => [p, k, z];
  cblSlim(K, q, y, z, shade(c, 0.74), "f", "blru");
  for (const [k, h, u] of [[q[2], -1, 1.06], [q[3], 1, 0.92]] as const) if (ridge > 0.05) cblQuad(K, A(q[0], k), A(q[1], k), T, L, [0, h, 1], shade(c, u)); else cblTri(K, A(q[0], k), A(q[1], k), L, [0, h, 1], shade(c, u));
  cblTri(K, A(q[0], q[2]), A(q[0], q[3]), L, [-1, 0, 1], c); cblTri(K, A(q[1], q[2]), A(q[1], q[3]), T, [1, 0, 1], shade(c, 0.97));
}
// A room whose roof slopes one way: `y` holds the heights of its walls' tops at (p0, n0), (p1, n0) and (p0, n1), and `o` how far the roof passes the front, the back and the ends at p0 and p1.
function cblShed(K: CblKit, r: CblR, y0: number, y: readonly [number, number, number], c: number, o: readonly [number, number, number, number], parts = "fblr", roof = K.roof) {
  const [p0, p1, n0, n1] = r, sp = (y[1] - y[0]) / (p1 - p0), sn = (y[2] - y[0]) / (n1 - n0), at = (p: number, n: number): CblP => [p, n, y[0] + sp * (p - p0) + sn * (n - n0)], lo = (q: CblP): CblP => [q[0], q[1], y0];
  const side = (A: CblP, B: CblP, h: CblP) => cblQuad(K, lo(A), lo(B), B, A, h, c);
  if (parts.includes("f")) side(at(p0, n0), at(p1, n0), [0, -1, 0]); if (parts.includes("b")) side(at(p0, n1), at(p1, n1), [0, 1, 0]); if (parts.includes("l")) side(at(p0, n0), at(p0, n1), [-1, 0, 0]); if (parts.includes("r")) side(at(p1, n0), at(p1, n1), [1, 0, 0]);
  const q = [at(p0 - o[2], n0 - o[0]), at(p1 + o[3], n0 - o[0]), at(p1 + o[3], n1 + o[1]), at(p0 - o[2], n1 + o[1])]; if (Math.abs(sp) > Math.abs(sn)) cblSlab(K, [q[1], q[2], q[3], q[0]], 0.16, roof, "3", "012", 4); else cblSlab(K, q, 0.16, roof, "0", "123", Math.round((p1 - p0) / 1.5));
}

// ---- rooms with many sides -------------------------------------------------------------------------------
// The sides of a convex room, each from a corner to the next with the way it looks.
function cblSides(pts: readonly CblAt[]): { A: CblAt; B: CblAt; h: CblAt; l: number }[] {
  const mp = pts.reduce((t, q) => t + q[0], 0) / pts.length, mn = pts.reduce((t, q) => t + q[1], 0) / pts.length;
  return pts.map((A, i) => { const B = pts[(i + 1) % pts.length], l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, u: CblAt = [(B[1] - A[1]) / l, (A[0] - B[0]) / l], k = u[0] * ((A[0] + B[0]) / 2 - mp) + u[1] * ((A[1] + B[1]) / 2 - mn) < 0 ? -1 : 1; return { A, B, h: [u[0] * k, u[1] * k], l }; });
}
const cblNgon = (p: number, n: number, r: number, N: number, turn = 0): CblAt[] => Array.from({ length: N }, (_, i) => { const t = ((i + 0.5) / N + turn) * Math.PI * 2 - Math.PI / 2; return [p + Math.cos(t) * r, n + Math.sin(t) * r]; });
const cblGrow = (pts: readonly CblAt[], k: number): CblAt[] => { const mp = pts.reduce((t, q) => t + q[0], 0) / pts.length, mn = pts.reduce((t, q) => t + q[1], 0) / pts.length; return pts.map(([p, n]) => { const l = Math.hypot(p - mp, n - mn); return [p + (p - mp) / l * k, n + (n - mn) / l * k]; }); };
function cblPlan(K: CblKit, pts: readonly CblAt[], y0: number, y1: number, c: number, top: number | null = null) {
  for (const q of cblSides(pts)) if (q.l > 0.02) cblUp(K, q.A, q.B, q.h, 0, y0, y1, c);
  if (top !== null) cblFan(K, pts, y1, top);
}
function cblFan(K: CblKit, pts: readonly CblAt[], y: number, c: number, up = 1) { for (let i = 1; i + 1 < pts.length; i++) cblTri(K, [...pts[0], y], [...pts[i], y], [...pts[i + 1], y], [0, 0, up], c); }
// Bands round the sides of such a room that look to the front or an end, and a flat or pointed lid on it that stands out by `e`.
const cblHoops = (K: CblKit, pts: readonly CblAt[], ys: readonly number[], h: number, c: number, o = 0.03) => cblFine(K, () => { for (const q of cblSides(pts)) if (q.h[1] < 0.3 && q.l > 0.05) for (const y of ys) cblUp(K, q.A, q.B, q.h, o, y, y + h, c); });
function cblLid(K: CblKit, pts: readonly CblAt[], y: number, e: number, rise: number, c = K.roof, th = 0.18) {
  const q = cblGrow(pts, e), S = cblSides(q), edge = shade(c, 0.76), mp = q.reduce((t, v) => t + v[0], 0) / q.length, mn = q.reduce((t, v) => t + v[1], 0) / q.length;
  for (const v of S) { if (v.h[1] < 0.2) cblUp(K, v.A, v.B, v.h, 0, y, y + th, edge); else cblFine(K, () => cblUp(K, v.A, v.B, v.h, 0, y, y + th, edge)); if (rise) cblTri(K, [...v.A, y + th], [...v.B, y + th], [mp, mn, y + th + rise], [v.h[0], v.h[1], 0.6], c); }
  if (!rise) cblFan(K, q, y + th, c); cblFine(K, () => cblFan(K, q, y, shade(c, 0.5), -1));
}
// Glass in the sides of such a room that look to the front (or `all` round), over the middle `k` of each. A side that runs into a wall at n = `wall` has none.
function cblRound(K: CblKit, pts: readonly CblAt[], y0: number, y1: number, k = 0.8, all = false, wall = 99) {
  for (const q of cblSides(pts)) {
    if (q.l < 0.7 || (!all && q.h[1] > -0.25)) continue; const u = (1 - k) / 2, at = (t: number): CblAt => [q.A[0] + (q.B[0] - q.A[0]) * t, q.A[1] + (q.B[1] - q.A[1]) * t], f = () => cblGlass(K, at(u), at(1 - u), q.h, y0, y1, q.l > 1.6 ? 2 : 1, 0.06); if (Math.max(at(u)[1], at(1 - u)[1]) > wall - 0.08) continue;
    if (q.h[1] > -0.9 && q.l < 2.2) cblFine(K, f); else f();
  }
}
// The corners of `r` with its front corners rounded: `l` and `t` are the radii at p0 and p1.
function cblBent(r: CblR, l: number, t: number, N = 3): CblAt[] {
  const [p0, p1, n0, n1] = r, L = l ? Array.from({ length: N + 1 }, (_, i): CblAt => [p0 + l - Math.cos(i / N * Math.PI / 2) * l, n0 + l - Math.sin(i / N * Math.PI / 2) * l]) : [[p0, n0] as const], T = t ? Array.from({ length: N + 1 }, (_, i): CblAt => [p1 - t + Math.sin(i / N * Math.PI / 2) * t, n0 + t - Math.cos(i / N * Math.PI / 2) * t]) : [[p1, n0] as const];
  return [[p0, n1], ...L, ...T, [p1, n1]];
}

// ---- lookouts, terraces, rails and what stands on them ------------------------------------------------------
// A lookout: a small room over `r` from y0 to y1, its upper part from g0 glazed all round, under a hipped, flat or sloping roof.
function cblCabin(K: CblKit, r: CblR, y0: number, g0: number, y1: number, c: number, top: "hip" | "flat" | "shed" = "hip", roof = K.roof) {
  const [p0, p1, n0, n1] = r, u = 0.14, e = Math.min(0.28, K.row ? Math.max(0, Math.min(p0 - 0.05, K.w - 0.05 - p1)) : 0.28);
  cblBox(K, r, y0, y1, c); for (const [n, h] of [[n0, CBL_FRONT], [n1, CBL_BACK]] as const) cblGlass(K, [p0 + u, n], [p1 - u, n], h, g0, y1 - 0.14, Math.max(2, Math.round((p1 - p0) / 0.8)), 0.05);
  cblFine(K, () => { for (const [p, h] of [[p0, CBL_LEFT], [p1, CBL_RIGHT]] as const) cblGlass(K, [p, n0 + u], [p, n1 - u], h, g0, y1 - 0.14, 2, 0.05); });
  if (top === "hip") cblHip(K, r, y1, Math.min(p1 - p0, n1 - n0) * 0.42, e, 0.28, 0, roof); else cblSlab(K, [[p0 - e, n0 - 0.4, y1 + (top === "shed" ? 0.45 : 0)], [p1 + e, n0 - 0.4, y1 + (top === "shed" ? 0.45 : 0)], [p1 + e, n1 + 0.3, y1], [p0 - e, n1 + 0.3, y1]], 0.17, roof, "02", "13");
  if (top === "shed") { const at = (n: number) => y1 + 0.45 * (n1 + 0.3 - n) / (n1 - n0 + 0.7), l: CblLine = [[n0, at(n0)], [n1, at(n1)]]; cblGable(K, "n", n0, -1, y1, [[p0, at(n0)], [p1, at(n0)]], c); cblFine(K, () => { cblGable(K, "p", p0, -1, y1, l, c); cblGable(K, "p", p1, 1, y1, l, c); cblGable(K, "n", n1, 1, y1, [[p0, at(n1)], [p1, at(n1)]], c); }); }
}
// The deck of a flat roof over `r` at y, inside a parapet whose outer walls the house has drawn up to y + h.
function cblTerrace(K: CblKit, r: CblR, y: number, h: number, c: number, floor = lerpColor(K.roof, 0xb8b0a0, 0.45)) {
  const [p0, p1, n0, n1] = r, t = 0.16; sbFlat(K.F, p0, p1, -n1, -n0, y, floor);
  cblFine(K, () => {
    const s = shade(c, 0.88); cblUp(K, [p0 + t, n0 + t], [p1 - t, n0 + t], CBL_BACK, 0, y, y + h, s); cblUp(K, [p0 + t, n1 - t], [p1 - t, n1 - t], CBL_FRONT, 0, y, y + h, s); cblUp(K, [p0 + t, n0 + t], [p0 + t, n1 - t], CBL_RIGHT, 0, y, y + h, s); cblUp(K, [p1 - t, n0 + t], [p1 - t, n1 - t], CBL_LEFT, 0, y, y + h, s);
    for (const [a, b, m, n] of [[p0, p1, n0, n0 + t], [p0, p1, n1 - t, n1], [p0, p0 + t, n0 + t, n1 - t], [p1 - t, p1, n0 + t, n1 - t]]) sbFlat(K.F, a, b, -n, -m, y + h, K.trim);
  });
}
// A walled box with such a roof.
const cblFlatBox = (K: CblKit, r: CblR, y0: number, y1: number, c: number, h = 0.4, parts = "fblr") => { cblBox(K, r, y0, y1 + h, c, parts); cblTerrace(K, r, y1, h, c); };
// A rail along the front at n from p0 to p1, standing on y: iron bars, or painted boards.
function cblRail(K: CblKit, p0: number, p1: number, n: number, y: number, kind: "bars" | "boards" = "bars", c = kind === "bars" ? CBL_DARK : K.alt) {
  const z = y + 0.92, l = p1 - p0; if (l < 0.3) return;
  if (kind === "boards") { cblSlim(K, [p0, p1, n, n + 0.1], y, z, c, "f", "blrt", K.trim); return; }
  cblBox(K, [p0, p1, n, n + 0.08], z - 0.1, z, c, "f"); cblFine(K, () => { cblBox(K, [p0, p1, n, n + 0.08], z - 0.1, z, c, "bt"); cblBand(K, p0, p1, n, -0.02, y + 0.42, y + 0.48, c); const m = Math.max(1, Math.round(l / 1.7)); for (let i = 0; i <= m; i++) { const p = p0 + 0.04 + (l - 0.08) * i / m; cblBand(K, p - 0.035, p + 0.035, n, 0.01, y, z - 0.1, c); } });
}
// The same rail at an end p, from n0 back to n1.
const cblReturn = (K: CblKit, p: number, h: CblAt, n0: number, n1: number, y: number, c = CBL_DARK) => cblFine(K, () => { cblUp(K, [p, n0], [p, n1], h, 0, y + 0.82, y + 0.92, c); cblUp(K, [p, n0], [p, n1], h, 0, y + 0.42, y + 0.48, c); });
const cblPost = (K: CblKit, p: number, n: number, y0: number, y1: number, c = CBL_DARK, k = 0.07) => cblFine(K, () => cblBox(K, [p - k, p + k, n - k, n + k], y0, y1, c, "flr"));
// Struts from a wall at n up to the edge of what hangs out over it by `out` at y.
const cblStruts = (K: CblKit, ps: readonly number[], n: number, y: number, out: number, c = K.trim) => cblFine(K, () => { for (const p of ps) { const q = 0.07, g = out - 0.08; cblQuad(K, [p - q, n, y - out - 0.16], [p + q, n, y - out - 0.16], [p + q, n - g, y - 0.01], [p - q, n - g, y - 0.01], [0, -1, -1], c); for (const k of [-1, 1]) cblQuad(K, [p + k * q, n, y - out - 0.16], [p + k * q, n, y - out + 0.08], [p + k * q, n - g + 0.18, y - 0.01], [p + k * q, n - g, y - 0.01], [k, 0, 0], shade(c, 0.85)); } });
// What stands on a terrace about (p, n) at y: a parasol, a tub of green, a washing line, a water tank, a skylight or the head of a stair.
type CblThing = "parasol" | "tub" | "wash" | "tank" | "light" | "stair";
const CBL_THINGS: readonly CblThing[] = ["parasol", "tub", "wash", "tank", "light", "stair"];
function cblThing(K: CblKit, kind: CblThing, p: number, n: number, y: number) {
  if (kind === "stair") { cblShed(K, [p - 0.85, p + 0.85, n - 1.1, n + 1.1], y, [y + 1.3, y + 1.3, y + 2.25], K.alt, [0.12, 0.12, 0.1, 0.1]); return; }
  if (kind === "light") { cblSlim(K, [p - 0.8, p + 0.8, n - 0.9, n + 0.9], y, y + 0.35, K.trim, "", "fblr"); K.s.aux.set(K.cell++ + CBL_PANES[0][0], CBL_PANES[0][1], CBL_PANES[0][2]); for (const k of [-1, 1]) { const A: CblP = [p + k * 0.8, n - 0.9, y + 0.35], B: CblP = [p + k * 0.8, n + 0.9, y + 0.35], C: CblP = [p, n + 0.9, y + 0.85], D: CblP = [p, n - 0.9, y + 0.85]; cblLit(K, A, B, C, [k, 0, 1], 0xffffff); cblLit(K, A, C, D, [k, 0, 1], 0xffffff); } K.s.aux.set(0, 0, -1); cblFine(K, () => { for (const h of [-1, 1]) cblTri(K, [p - 0.8, n + h * 0.9, y + 0.35], [p + 0.8, n + h * 0.9, y + 0.35], [p, n + h * 0.9, y + 0.85], [0, h, 0], K.trim); }); return; }
  cblFine(K, () => {
    if (kind === "parasol") { cblPost(K, p, n, y, y + 2.1, K.trim, 0.04); const q = cblNgon(p, n, 1.15, 6); cblSides(q).forEach((v, i) => { const T: CblP = [p, n, y + 2.45]; cblTri(K, [...v.A, y + 1.95], [...v.B, y + 1.95], T, [v.h[0], v.h[1], 1], i % 2 ? CBL_WHITE : K.alt); }); cblFan(K, q, y + 1.95, shade(K.alt, 0.55), -1); }
    else if (kind === "tub") { cblBox(K, [p - 1, p + 1, n - 0.3, n + 0.3], y, y + 0.45, K.trim, "fblr"); cblHip(K, [p - 0.95, p + 0.95, n - 0.25, n + 0.25], y + 0.45, 0.5, 0.1, 0.1, 1.1, CBL_LEAF); }
    else if (kind === "tank") { const q = cblNgon(p, n, 0.72, 6); cblPlan(K, q, y + 0.4, y + 1.7, 0x9a8a72); cblLid(K, q, y + 1.7, 0.08, 0.35, shade(K.roof, 0.9), 0.05); cblBox(K, [p - 0.5, p + 0.5, n - 0.5, n + 0.5], y, y + 0.4, CBL_DARK, "fblr"); }
    else for (const [i, c] of [CBL_WHITE, K.alt, 0xd8a030, CBL_WHITE].entries()) { const t = p - 1.3 + i * 0.68; if (i === 0) for (const k of [-1.4, 1.4]) cblPost(K, p + k, n, y, y + 1.9, CBL_DARK, 0.04); for (const h of [CBL_FRONT, CBL_BACK]) cblUp(K, [t, n], [t + 0.56, n], h, 0.01, y + (i % 2 ? 0.95 : 0.7), y + 1.75, c); }
  });
}
const cblPick = (K: CblKit, k: number, of: readonly CblThing[] = CBL_THINGS) => of[Math.floor(K.M(k) * of.length)];

// ---- walls -------------------------------------------------------------------------------------------------
// The ribs of a sheet of iron on a wall that looks to the front, one every `k` m, up to a height or a line of heights. Drawn only near by, as all patterns are.
function cblRibs(K: CblKit, p0: number, p1: number, n: number, y0: number, y1: number | ((p: number) => number), c: number, k = p1 - p0 > 6 ? 0.95 : 0.62) {
  const m = Math.max(2, Math.round((p1 - p0) / k)), up = typeof y1 === "number" ? () => y1 : y1; cblFine(K, () => { for (let i = 0; i < m; i++) { const p = p0 + (p1 - p0) * (i + 0.5) / m, y = up(p) - 0.04; if (y - y0 > 0.3) cblBand(K, p - 0.06, p + 0.06, n, 0.014, y0, y, shade(c, 0.86)); } });
}
// Glazed tiles over p0..p1 and y0..y1 at n: chequers, bands, diamonds, zigzags, big lozenges or a border.
type CblTile = "check" | "bands" | "gems" | "zigzag" | "lozenge" | "border";
function cblTiles(K: CblKit, kind: CblTile, p0: number, p1: number, n: number, y0: number, y1: number, c: number) {
  const L = p1 - p0, h = y1 - y0; if (L < 0.5 || h < 0.3) return;
  cblFine(K, () => {
    if (kind === "check") { const m = Math.max(3, Math.round(L / 0.95)), k = Math.max(1, Math.round(h / 0.95)); for (let j = 0; j < k; j++) for (let i = j % 2; i < m; i += 2) cblBand(K, p0 + L * i / m, p0 + L * (i + 1) / m, n, 0.016, y0 + h * j / k, y0 + h * (j + 1) / k, c); }
    else if (kind === "bands") { const k = Math.max(1, Math.round(h / 0.7)); for (let j = 0; j < k; j++) cblBand(K, p0, p1, n, 0.016, y0 + h * (j + 0.3) / k, y0 + h * (j + 0.75) / k, c); }
    else if (kind === "border") { cblBand(K, p0, p1, n, 0.016, y0, y0 + 0.24, c); cblBand(K, p0, p1, n, 0.016, y1 - 0.24, y1, c); for (const p of [p0, p1 - 0.24]) cblBand(K, p, p + 0.24, n, 0.016, y0 + 0.24, y1 - 0.24, c); }
    else if (kind === "zigzag") { const m = Math.max(3, Math.round(L / 0.9)), q = L / m, k = Math.max(1, Math.round(h / 1.1)); for (let j = 0; j < k; j++) for (let i = 0; i < m; i++) { const p = p0 + q * i, y = y0 + h * j / k; cblTri(K, [p, n - 0.016, y], [p + q, n - 0.016, y], [p + q / 2, n - 0.016, y + h / k * 0.7], [0, -1, 0], c); } }
    else { const k = kind === "gems" ? L > 7 ? 1.25 : 0.95 : 1.8, m = Math.max(1, Math.round(L / k)), r = Math.max(1, Math.round(h / k)), q = L / m, z = h / r; for (let j = 0; j < r; j++) for (let i = 0; i < m; i++) { const p = p0 + q * (i + 0.5), y = y0 + z * (j + 0.5), A: CblP = [p - q * 0.42, n - 0.016, y], B: CblP = [p + q * 0.42, n - 0.016, y]; cblTri(K, A, B, [p, n - 0.016, y + z * 0.42], [0, -1, 0], c); cblTri(K, A, B, [p, n - 0.016, y - z * 0.42], [0, -1, 0], c); } }
  });
}
// The windows of a house's ends and back up to y1. From p = `step[0]` on, the back wall stands at `step[1]`, and its windows keep to `back`. An end's windows are drawn only near by, and in a row only over the ground floor, since a neighbour hides them. The wing hides the lower ones at b.
function cblRest(K: CblKit, y1: number, ends: readonly [number | null, number | null] = [K.a, K.b], n0 = K.f, n1 = K.n1, step?: CblAt, back: CblAt = [K.a, K.b]) {
  const L = n1 - n0; cblFine(K, () => {
    for (let i = K.row ? 1 : 0; K.P + (i + 1) * K.H < y1 + 0.35; i++) { const y = K.P + i * K.H, t = n0 + L * (0.2 + 0.12 * K.M(20 + i)); ends.forEach((p, e) => { if (p === null || (e && K.end > K.b && y < K.low + 0.3)) return; for (const u of K.row || i ? [t] : [t, t + L * 0.42]) cblGlass(K, [p, u], [p, u + 0.9], e ? CBL_RIGHT : CBL_LEFT, y + 0.85, y + 2.15, 1, 0.08); }); }
    if (n1 > K.n1 - 0.1) for (let i = 0; K.P + (i + 1) * K.H < y1 + 0.35; i++) { const y = K.P + i * K.H, c = Math.max(2, Math.round((back[1] - back[0]) / 3)); for (let j = 0; j < c; j++) { const u = back[0] + (back[1] - back[0]) * (j + 0.5) / c, on = step && u + 0.45 > step[0], m = on ? Math.max(u, step[0] + 0.5) : u, n = on ? step[1] : n1; if (K.row || i || Math.abs(u - K.up) > 1.25) cblGlass(K, [m - 0.45, n], [m + 0.45, n], CBL_BACK, y + 0.85, y + 2.15, 1, 0.08); } }
  });
}
// `count` windows more in a wall that looks to the back, over p0..p1 at n, for a room that cblRest does not know of.
const cblBacks = (K: CblKit, p0: number, p1: number, n: number, y: number, count = 2, h = 1.3) => cblFine(K, () => { for (let i = 0; i < count; i++) { const m = p0 + (p1 - p0) * (i + 0.5) / count; cblGlass(K, [m - 0.45, n], [m + 0.45, n], CBL_BACK, y, y + h, 1, 0.08); } });
// The ground floor's openings in its front: the door of a row's house or the glazed door to the deck, and windows beside it, which keep clear of the `joints` where the wall changes its colour and of what stands before the wall from `held[0]` to `held[1]`.
function cblGround(K: CblKit, kind: CblWinKind, n = K.f, joints: readonly number[] = [], held: CblAt = [0, 0]) {
  const { a, b, P } = K, g = a + (b - a) * (K.M(11) < 0.5 ? 0.25 : 0.72), p = K.row ? K.dn : g + 0.75 > held[0] && g - 0.75 < held[1] ? a + b - g : g; if (K.row) { cblDoor(K, p, n, CBL_FRONT, P, true); if (K.M(12) < 0.5) cblFine(K, () => cblSlab(K, [[p - 0.8, n - 0.6, P + 2.42], [p + 0.8, n - 0.6, P + 2.42], [p + 0.8, n + 0.01, P + 2.62], [p - 0.8, n + 0.01, P + 2.62]], 0.08, K.roof)); } else cblGarden(K, p, n);
  const at = [a, ...joints, b]; for (let i = 0; i + 1 < at.length; i++) if (at[i] !== held[0] || !held[1]) for (const [q, t] of [[at[i] + 0.15, Math.min(at[i + 1] - 0.15, p - 0.85)], [Math.max(at[i] + 0.15, p + 0.85), at[i + 1] - 0.15]]) if (t - q > 0.9) cblWins(K, q, t, n, P, kind === "tall" ? "sash" : kind);
}
// The plain body of a house: its walls up to y1, its ground floor and the windows of its ends and back.
function cblBody(K: CblKit, y1: number, c: number, kind: CblWinKind, parts = "fblr") { cblBox(K, [K.a, K.b, K.f, K.n1], K.P, y1, c, parts); cblGround(K, kind); cblRest(K, y1); }
const cblStoreys = (K: CblKit, from: number, to: number, f: (y: number, i: number) => void) => { for (let i = from; i < to; i++) f(K.P + i * K.H, i); };

// ---- what a house stands on, and its wing ---------------------------------------------------------------------
// Its foundation from the ground to the floor: painted with a stripe, rubble, or blind arches where it is tall enough. A row's house has steps to its door, and a bank house a deck over the slope.
function cblBase(K: CblKit) {
  const { P, w, d, dn, row } = K, r: CblR = row ? [0.02, w - 0.02, 0.02, d - 0.02] : [0.08, w - 0.08, 0.16, d - 0.08], c = K.base, y = P - 0.02, n = r[2], kind = P < 1.5 ? 0 : Math.floor(K.M(13) * 3), pale = lerpColor(c, CBL_WHITE, 0.4);
  cblBox(K, r, 0, y, c, "fblrt", lerpColor(c, CBL_WHITE, 0.3));
  const runs = row || K.walk ? [[r[0] + 0.1, dn - 0.95], [dn + 0.95, r[1] - 0.1]] : [[r[0] + 0.1, r[1] - 0.1]];
  for (const [p0, p1] of runs) {
    const l = p1 - p0; if (l < 1.2) continue;
    if (kind === 2) { const m = Math.max(1, Math.round(l / 2.6)), q = l / m, h = Math.min(0.9, q * 0.36), t = y - 0.4; cblFine(K, () => { for (let i = 0; i < m; i++) { const p = p0 + q * (i + 0.5), v = Math.max(0.2, t - 2.1), k = Math.min(h, (t - v) * 0.7); cblShape(K, [[p - h, v], ...cblBow(p - h, p + h, t - k, k), [p + h, v]], n, 0.03, hash2(i, K.seed, 5, 7) < 0.4 ? null : CBL_DARK); cblBand(K, p - h - 0.12, p + h + 0.12, n, 0.05, v - 0.12, v, pale); } }); }
    else if (kind === 1) cblFine(K, () => { for (let j = 0; j < 4 && j * 0.7 + 0.5 < y; j++) for (let i = 0; i < l / 2.1; i++) { const p = p0 + 0.2 + i * 2.1 + (j % 2) * 0.7; if (p + 0.8 < p1) cblBand(K, p, p + 0.55 + 0.25 * hash2(i, j, K.seed, 3), n, 0.014, y - 0.62 - j * 0.7, y - 0.24 - j * 0.7, shade(c, i % 2 ? 0.86 : 1.12)); } });
    else cblFine(K, () => cblBand(K, p0 - 0.1, p1 + 0.1, n, 0.014, y - 0.42, y - 0.16, pale));
  }
  if (row) { const N = Math.max(1, Math.ceil(K.stoop / 0.3)); cblFine(K, () => { for (let i = 0; i < N; i++) cblBox(K, [dn - 0.6, dn + 0.6, -1.4 * (i + 1) / N, -1.4 * i / N], P - K.stoop - 0.4, P + 0.02 - K.stoop * i / N, CBL_GREY, "flrt"); }); return; }
  if (K.walk) cblDoor(K, dn, n, CBL_FRONT, 0);
  const g = 0.04 - K.out; cblSlim(K, [0.1, w - 0.1, g, K.f - 0.02], y - 0.22, P + 0.02, lerpColor(K.trim, 0xb8a890, 0.5), "ft", "lru");
  if (K.out) cblStruts(K, [0.5, w * 0.33, w * 0.66, w - 0.5].filter((p) => !K.walk || Math.abs(p - dn) > 1.1), n, y - 0.22, K.out + 0.1);
  cblRail(K, 0.1, w - 0.1, g, P + 0.02, K.M(14) < 0.6 ? "bars" : "boards"); cblReturn(K, 0.1, CBL_LEFT, g + 0.1, K.f, P + 0.02); cblReturn(K, w - 0.1, CBL_RIGHT, g + 0.1, K.f, P + 0.02);
  cblDoor(K, K.up, K.n1, CBL_BACK, P);
}
// The low wing beside a bank house: a terrace over a room, a lean-to, a glazed room or a box in the second colour.
function cblWing(K: CblKit) {
  const { b, end, P, low } = K, l = end - b; if (l < 0.5) return;
  const n = K.f + 0.45 + 0.9 * K.M(15), kind = Math.floor(K.M(16) * 4), r: CblR = [b, end, n, K.n1 - 0.05], m = (b + end) / 2, c = kind === 0 ? K.wall : K.alt, deep = K.n1 - n;
  if (kind === 1) { cblShed(K, r, P, [low + 0.5, low - 0.55, low + 0.5], c, [0.35, 0.25, 0, 0.28], "fbr"); cblRibs(K, b + 0.1, end, n, P, low - 0.6, c); cblWins(K, b + 0.2, end - 0.15, n, P - 0.25, "wide", 1); }
  else if (kind === 2) { cblBox(K, r, P, low, K.frame, "f"); cblBox(K, r, P, low, lerpColor(K.alt, CBL_WHITE, 0.4), "br"); cblGlass(K, [b + 0.12, n], [end - 0.12, n], CBL_FRONT, P + 0.15, low - 0.12, Math.max(3, Math.round(l / 0.9)), 0, 0.7); cblGlass(K, [end, n + 0.12], [end, n + deep * 0.55], CBL_RIGHT, P + 0.15, low - 0.12, 4, 0, 0.7); cblSlab(K, [[b + 0.01, n - 0.4, low], [end + 0.28, n - 0.4, low], [end + 0.28, K.n1 + 0.2, low], [b + 0.01, K.n1 + 0.2, low]], 0.2, K.roof, "01", "2"); }
  else { cblFlatBox(K, r, P, low, c, kind ? 0.3 : 0.75, "fbr"); if (kind) cblRibs(K, b + 0.1, end, n, P, low, c); cblWins(K, b + 0.2, end - 0.2, n, P, kind ? "wide" : "arch"); if (l > 2.6) cblThing(K, cblPick(K, 17, kind ? ["light", "tank"] : ["parasol", "tub", "wash"]), m, n + deep * 0.45, low); }
  cblFine(K, () => cblUp(K, [b, n], [b, K.n1 - 0.05], CBL_LEFT, 0, P, low + [0.75, 0.5, 0, 0.3][kind], c));   // (A house whose front steps back shows this end.)
  if (kind !== 2) cblFine(K, () => cblGlass(K, [end, n + deep * 0.3], [end, n + deep * 0.3 + 1], CBL_RIGHT, P + 0.85, P + 1.95, 1, 0.08));
}

// ---- the kinds ----------------------------------------------------------------------------------------------
// 0: a house of ribbed iron with a lookout on its roof.
function cblTin(K: CblKit, v: number) {
  const { a, b, f, n1, P, H, fl, E, wall, alt, eave } = K, m = (a + b) / 2, L = b - a, mid = (f + n1) / 2, rise = Math.min(L * 0.4, 2.6), upper = (n: number, kind: CblWinKind, p0 = a + 0.2, p1 = b - 0.2) => cblStoreys(K, 1, fl, (y) => cblWins(K, p0, p1, n, y, kind));
  const corner = (y: number) => cblFine(K, () => { for (const p of [a, b - 0.16]) { cblBand(K, p, p + 0.16, f, 0.03, P, y, K.trim); cblUp(K, p === a ? [a, f - 0.03] : [b, f - 0.03], p === a ? [a, f] : [b, f], p === a ? CBL_LEFT : CBL_RIGHT, 0, P, y, shade(K.trim, 0.95)); } });
  if (v === 0) {   // its gable to the front, and a lookout astride the ridge
    const l = cblPitch(a, b, E, rise); cblBody(K, E, wall, "sash"); cblRibs(K, a, b, f, P + H * 0.96, (p) => E + rise * (1 - Math.abs(p - m) / (L / 2)), wall); cblGable(K, "n", f, -1, E, l, wall); cblGable(K, "n", n1, 1, E, l, wall); cblRoof(K, "n", f - 0.3, n1 + 0.2, l, [eave, eave]); upper(f, "sash"); cblPort(K, m, E + rise * 0.38, f, 0.42); corner(E);
    cblCabin(K, [m - 1.2, m + 1.2, mid - 1.5, mid + 0.9], E + rise * 0.45, E + rise + 0.45, E + rise + 1.65, alt);
  } else if (v === 1) {   // its ridge along the street, and a tower through the middle of its eaves
    const l = cblPitch(f, n1, E, 1.7), t = K.row ? (K.dn < m ? b - 1.35 : a + 1.35) : m, k = 1.25, o = f - 0.45; cblBody(K, E, wall, "sash"); cblRibs(K, a, b, f, P, E, wall); for (const [p, h] of [[a, -1], [b, 1]] as const) cblGable(K, "p", p, h, E, l, wall); cblRoof(K, "p", a - eave, b + eave, l, [0.35, 0.2]); corner(E);
    cblBox(K, [t - k, t + k, o, f + 2.6], P + H - 0.15, E + 2.3, alt); cblFine(K, () => cblBox(K, [t - k, t + k, o, f], P + H - 0.15, P + H, alt, "u")); cblStoreys(K, 1, fl, (y) => { cblWins(K, t - k + 0.1, t + k - 0.1, o, y, "wide", 1); for (const [p, q] of [[a + 0.2, t - k - 0.1], [t + k + 0.1, b - 0.2]]) if (q - p > 1) cblWins(K, p, q, f, y, "sash"); }); cblCabin(K, [t - k - 0.08, t + k + 0.02, o - 0.08, f + 2.68], E + 1.2, E + 1.6, E + 2.75, K.trim === CBL_WHITE ? CBL_WHITE : alt);
  } else if (v === 2) {   // one slope of roof, and the lookout at its high corner
    const hi = E + Math.min(1.9, L * 0.32), k = 2.3; cblShed(K, [a, b, f, n1], P, [E, hi, E], wall, [0.35, 0.2, eave, K.row ? 0 : 0.1]); cblGround(K, "wide"); cblRest(K, E); cblRibs(K, a, b, f, P, (p) => E + (hi - E) * (p - a) / L, wall); upper(f, "wide"); corner(E);
    cblCabin(K, [b - k, b - 0.01, f + 0.5, f + 3], hi - 1.2, hi + 0.75, hi + 1.95, alt, "shed");
  } else if (v === 3) {   // a hipped roof with a glazed lantern of six sides in its middle
    const q = cblNgon(m, mid, 1.45, 6), T = E + 3; cblBody(K, E, wall, "tall"); cblRibs(K, a, b, f, P, E, wall); upper(f, "tall"); corner(E); cblHip(K, [a, b, f, n1], E, 1.7, eave, 0.35, Math.max(0, L - 5)); cblPlan(K, q, E + 0.7, T, alt); cblRound(K, q, E + 1.98, T - 0.15, 0.86, true); cblLid(K, q, T, 0.3, 1.25);
  } else if (v === 4) {   // a whole storey of glass set back on a flat roof, with a walk round it
    const y = E + 0.05, r: CblR = [a + (K.row ? 0.55 : 1), b - (K.row ? 0.55 : 1), f + 1.25, n1 - 2]; cblBody(K, y, wall, "sash"); cblRibs(K, a, b, f, P, y, wall); upper(f, "sash"); corner(y); sbFlat(K.F, a, b, -n1, -f, y, lerpColor(K.roof, 0xb8b0a0, 0.45)); cblRail(K, a + 0.02, b - 0.02, f + 0.03, y, "bars", K.trim); cblReturn(K, a + 0.03, CBL_LEFT, f, n1 - 0.05, y, K.trim); cblReturn(K, b - 0.03, CBL_RIGHT, f, n1 - 0.05, y, K.trim);
    cblCabin(K, r, y, y + 0.75, y + 2.35, alt, "hip"); cblFine(K, () => cblBand(K, a, b, f, 0.05, y - 0.35, y - 0.1, K.trim));
  } else {   // a crooked gable, and a lookout on stilts over its long slope
    const x = a + L * 0.32, l = cblPitch(a, b, E - 0.5, rise + 0.7, x), t = b - 1.45, n = mid + 0.4, y = E + 2; cblBox(K, [a, b, f, n1], P, E - 0.5, wall); cblGround(K, "sash"); cblRest(K, E - 0.5); cblGable(K, "n", f, -1, E - 0.5, l, wall); cblGable(K, "n", n1, 1, E - 0.5, l, wall); cblRoof(K, "n", f - 0.3, n1 + 0.2, l, [eave, eave]); corner(E - 0.5);
    cblRibs(K, a, b, f, P, (p) => E - 0.5 + (rise + 0.7) * (p < x ? (p - a) / (x - a) : (b - p) / (b - x)), wall); cblStoreys(K, 1, fl, (z) => cblWins(K, a + 0.2, b - 0.2, f, z - 0.2, "sash")); cblPort(K, x, E + 0.75, f, 0.38);
    for (const p of [t - 1, t + 1]) for (const k of [n - 1, n + 1]) cblPost(K, p, k, E - 0.4, y, CBL_DARK, 0.08); cblBox(K, [t - 1.3, t + 1.3, n - 1.7, n + 1.3], y, y + 0.16, K.trim, "fblrtu"); cblCabin(K, [t - 1.15, t + 1.15, n - 1.1, n + 1.15], y + 0.16, y + 0.85, y + 2.1, alt); cblRail(K, t - 1.28, t + 1.28, n - 1.68, y + 0.16, "bars", K.trim);
  }
}
// A glazed gallery standing out from the front over `r`, from y0 to y1, a storey of glass every H: a floor, a band of panels, glass and a lintel.
function cblGallery(K: CblKit, r: CblR, y0: number, rows: number, c = K.frame) {
  const [p0, p1, n0, n1] = r, y1 = y0 + rows * K.H, bars = Math.max(3, Math.round((p1 - p0) / 0.95)); cblBox(K, r, y0 - 0.14, y1, c, "flr"); cblFine(K, () => cblBox(K, r, y0 - 0.14, y1, c, "u"));
  for (let i = 0; i < rows; i++) { const y = y0 + i * K.H; cblGlass(K, [p0 + 0.1, n0], [p1 - 0.1, n0], CBL_FRONT, y + 0.85, y + K.H - 0.3, bars, 0, 0.68); cblFine(K, () => { cblBand(K, p0 + 0.12, p1 - 0.12, n0, 0.02, y + 0.14, y + 0.68, K.alt); for (const [p, h] of [[p0, CBL_LEFT], [p1, CBL_RIGHT]] as const) if (n1 - n0 > 0.55) cblGlass(K, [p, n0 + 0.1], [p, n1 - 0.08], h, y + 0.85, y + K.H - 0.3, 1, 0); }); }
}
// 1: a glazed gallery over an arched ground floor.
function cblGalleried(K: CblKit, v: number) {
  const { a, b, f, n1, P, H, fl, E, wall, eave } = K, m = (a + b) / 2, L = b - a, o = f - Math.min(K.over, 0.7), Y = P + H, up = fl - 1, ps = [a + 0.3, m, b - 0.3];
  if (v === 0) {   // the top storey's gallery from end to end, under a low hipped roof
    cblBody(K, E, wall, "arch"); cblStoreys(K, 1, fl - 1, (y) => cblWins(K, a + 0.2, b - 0.2, f, y, "tall")); cblGallery(K, [a, b, o, f], E - H, 1); cblStruts(K, ps, f, E - H - 0.14, f - o); cblHip(K, [a, b, o, n1], E, 1.5, eave, 0.25, Math.max(0, L - 4)); cblCabin(K, [m - 0.8, m + 0.8, 5, 6.6], E + 0.8, E + 1.7, E + 2.5, K.alt);
  } else if (v === 1) {   // a tall narrow gallery under a round hood that stands over the parapet
    const k = Math.min(1.75, L * 0.32), z = E + 0.35, l = cblBow(m - k, m + k, z, 1.1); cblBody(K, E + 0.55, wall, "arch"); cblTerrace(K, [a, b, f, n1], E, 0.55, wall); cblGallery(K, [m - k, m + k, o, f], Y, up); cblBox(K, [m - k, m + k, o, f + 1.4], E, z, K.frame, "flr"); cblGable(K, "n", o, -1, z, l, K.alt); cblRoof(K, "n", o - 0.2, f + 1.5, l, [0, 0]); cblGable(K, "n", f + 1.38, 1, E, l, K.alt); cblStruts(K, [m - k + 0.15, m + k - 0.15], f, Y - 0.14, f - o);
    cblPort(K, m, z + 0.45, o, 0.3); cblStoreys(K, 1, fl, (y) => { for (const [p, q] of [[a + 0.05, m - k - 0.05], [m + k + 0.05, b - 0.05]]) if (q - p > 0.85) cblWins(K, p, q, f, y, "sash"); }); cblThing(K, cblPick(K, 21), m, 6.6, E); cblFine(K, () => cblBand(K, a, b, f, 0.05, E + 0.2, E + 0.4, K.trim));
  } else if (v === 2) {   // a glazed bay with slanting cheeks up the front, under a pointed roof of its own
    const k = Math.min(1.9, L * 0.34), q: CblAt[] = [[m - k, f + 0.9], [m - k, f], [m - k * 0.5, o], [m + k * 0.5, o], [m + k, f], [m + k, f + 0.9]]; cblBody(K, E, wall, "arch"); cblPlan(K, q, Y - 0.14, E + 0.7, K.frame); cblFine(K, () => cblFan(K, q, Y - 0.14, shade(K.trim, 0.7), -1)); cblStoreys(K, 1, fl, (y) => cblRound(K, q, y + 0.8, y + H - 0.25, 0.84)); cblHoops(K, q, Array.from({ length: up }, (_, i) => Y + i * H + 0.12), 0.45, K.alt); cblLid(K, q, E + 0.7, 0.2, 1.7);
    cblRoof(K, "p", a - eave, b + eave, cblPitch(f, n1, E, 1.7), [0.2, 0.2]); for (const [p, h] of [[a, -1], [b, 1]] as const) cblGable(K, "p", p, h, E, cblPitch(f, n1, E, 1.7), wall); cblStoreys(K, 1, fl, (y) => { for (const [p, t] of [[a + 0.05, m - k - 0.05], [m + k + 0.05, b - 0.05]]) if (t - p > 0.85) cblWins(K, p, t, f, y, "sash"); });
  } else if (v === 3) {   // a gallery under a row of small gables
    const N = Math.max(3, Math.round(L / 2)), q = L / N, r = q * 0.52, l = Array.from({ length: N * 2 + 1 }, (_, i): [number, number] => [a + q * i / 2, E + (i % 2 ? r : 0)]); cblBody(K, E, wall, "arch"); cblStoreys(K, 1, fl - 1, (y) => cblWins(K, a + 0.2, b - 0.2, f, y, "sash", N)); cblGallery(K, [a, b, o, f], E - H, 1); cblStruts(K, ps, f, E - H - 0.14, f - o); cblRoof(K, "n", o - 0.2, n1 + 0.2, l, [0, 0]); cblGable(K, "n", o, -1, E, l, K.alt); cblGable(K, "n", n1, 1, E, l, wall); cblFine(K, () => { for (let i = 0; i < N; i++) cblBand(K, a + q * (i + 0.5) - 0.16, a + q * (i + 0.5) + 0.16, o, 0.05, E + 0.15, E + r * 0.5, K.trim); });
  } else if (v === 4) {   // each storey stands out over the one below, and the roof falls to the front
    const k = (f - o) / up; cblBox(K, [a, b, f, n1], P, E, wall, "fblr"); cblGround(K, "arch"); cblRest(K, E); for (let i = 1; i <= up; i++) cblGallery(K, [a + 0.015 * (i - 1), b - 0.015 * (i - 1), f - k * i, f], P + i * H, 1, i % 2 ? K.frame : lerpColor(K.frame, K.alt, 0.5)); const hi = E + Math.min(2.6, 0.32 * (n1 - o)); cblStruts(K, ps, f, Y - 0.14, k + 0.05);
    cblShed(K, [a, b, o, n1], E, [E + 0.02, E + 0.02, hi], wall, [0.3, 0.15, eave, eave], "blr"); cblFine(K, () => { cblGlass(K, [m - 1.2, n1], [m + 1.2, n1], CBL_BACK, E + 0.6, hi - 0.5, 3); });
  } else {   // a top storey all of glass under two slopes that fall to a valley
    const y = E - H, l: CblLine = [[a, E + 0.95], [m + L * 0.12, E - 0.05], [b, E + 0.7]], r: CblR = [a, b, o + 0.15, n1]; cblBody(K, y - 0.14, wall, "arch"); cblStoreys(K, 1, fl - 1, (z) => cblWins(K, a + 0.2, b - 0.2, f, z, "arch")); cblBox(K, r, y - 0.14, E - 0.05, K.frame, "fblr"); cblFine(K, () => cblBox(K, [a, b, o + 0.15, f], y - 0.14, y, K.frame, "u")); cblGable(K, "n", r[2], -1, E - 0.05, l, K.alt); cblGable(K, "n", n1, 1, E - 0.05, l, K.alt); for (const [p, h, z] of [[a, CBL_LEFT, l[0][1]], [b, CBL_RIGHT, l[2][1]]] as const) cblUp(K, [p, r[2]], [p, n1], h, 0, E - 0.05, z, K.alt);
    cblRoof(K, "n", o - 0.35, n1 + 0.2, l, [eave, eave]); cblGlass(K, [a + 0.12, r[2]], [b - 0.12, r[2]], CBL_FRONT, y + 0.55, E - 0.2, Math.round(L / 0.9), 0, 0.62); cblGlass(K, [a, r[2] + 0.15], [a, r[2] + 3], CBL_LEFT, y + 0.55, E - 0.2, 3, 0); cblBacks(K, a, b, n1, y + 0.7, 3, 1.5); cblStruts(K, ps, f, y - 0.14, f - o - 0.15); cblFine(K, () => cblBand(K, a + 0.1, b - 0.1, r[2], 0.02, y, y + 0.42, K.alt));
  }
}
// A front that stands over a flat roof: a sheet from y0 up to a line of points, with a coping along it and a back. Its ends show from `ends` up, where the walls behind it stop.
function cblCrest(K: CblKit, n: number, y0: number, line: CblLine, c: number, ends: number, cap = K.trim, th = 0.24) {
  cblGable(K, "n", n, -1, y0, line, c); cblGable(K, "n", n + th, 1, y0, line, shade(c, 0.84));
  for (let i = 0; i + 1 < line.length; i++) { const [p, y] = line[i], [q, z] = line[i + 1], flat = Math.abs(q - p) < 0.01, up: CblP = flat ? [z > y ? -1 : 1, 0, 0] : [-(z - y) / (q - p), 0, 1], f = () => cblQuad(K, [p, n - 0.07, y], [q, n - 0.07, z], [q, n + th, z], [p, n + th, y], up, cap); f(); if (!flat) cblFine(K, () => cblQuad(K, [p, n - 0.07, y - 0.16], [q, n - 0.07, z - 0.16], [q, n - 0.07, z], [p, n - 0.07, y], [0, -1, 0], shade(cap, 0.92))); }
  cblFine(K, () => { for (const [q, h] of [[line[0], CBL_LEFT], [line[line.length - 1], CBL_RIGHT]] as const) if (q[1] > ends + 0.02) cblUp(K, [q[0], n], [q[0], n + th], h, 0, ends, q[1], c); });
}
// 2: a front of glazed tile with a shaped top.
function cblTiled(K: CblKit, v: number) {
  const { a, b, f, n1, P, H, fl, E, wall, alt } = K, m = (a + b) / 2, L = b - a, y = E + 0.1, z = E + 0.55, kinds: readonly CblTile[] = ["check", "gems", "bands", "zigzag", "lozenge", "border"], kind = kinds[(v + Math.floor(K.seed / 6)) % 6], pale = cblLum(wall) > 0.6 ? alt : lerpColor(wall, CBL_WHITE, 0.72);
  cblBox(K, [a, b, f, n1], P, y, wall, "f"); cblBox(K, [a, b, f, n1], P, z, lerpColor(wall, CBL_WHITE, 0.45), "blr"); cblGround(K, "arch"); cblRest(K, E); cblTerrace(K, [a, b, f, n1], y, z - y, wall);
  cblTiles(K, kind, a + 0.06, b - 0.06, f, P + H + 0.05, E - 0.12, pale); cblFine(K, () => { cblBand(K, a, b, f, 0.05, P + H - 0.24, P + H - 0.02, K.trim); cblBox(K, [a, b, f - 0.12, f], E - 0.08, y, K.trim, "ftu"); });
  cblStoreys(K, 1, fl, (q) => cblWins(K, a + 0.25, b - 0.25, f, q, v % 3 === 1 ? "arch" : "tall", Math.max(2, Math.round(L / 2.3))));
  let line: [number, number][];
  if (v === 0) { const N = 3, q = L / N; line = Array.from({ length: N }, (_, i) => cblBow(a + q * i, a + q * (i + 1), z, q * 0.5)).flatMap((l, i) => i ? l.slice(1) : l); }   // scallops
  else if (v === 1) { const s = L / 7, h = 0.62; line = [[a, z], [a + s, z], [a + s, z + h], [a + s * 2, z + h], [a + s * 2, z + h * 2], [a + s * 3, z + h * 2], [a + s * 3, z + h * 3]]; line = [...line, ...line.map(([p, q]): [number, number] => [2 * m - p, q]).reverse()]; }   // steps
  else if (v === 2) line = [[a, z - 0.1], [a + L * 0.1, z - 0.1], ...cblBow(a + L * 0.1, b - L * 0.1, z, Math.min(2.2, L * 0.34), 6).slice(0, 7), [b - L * 0.1, z - 0.1], [b, z - 0.1]];   // one great bow
  else if (v === 3) line = [[a, z + 1.5], [a + L * 0.14, z + 0.75], [a + L * 0.34, z + 0.35], [m, z + 0.25], [b - L * 0.34, z + 0.35], [b - L * 0.14, z + 0.75], [b, z + 1.5]];   // two horns
  else if (v === 4) { const N = L > 7 ? 5 : 3, q = L / N; line = Array.from({ length: N }, (_, i): [number, number][] => [[a + q * i, z], [a + q * (i + 0.5), z + (i === (N - 1) / 2 ? 2.1 : 1.15)]]).flat(); line.push([b, z]); }   // teeth
  else line = [[a, z + 1.9], [a + L * 0.24, z + 1.9], [a + L * 0.36, z + 1.3], [a + L * 0.55, z + 0.95], [a + L * 0.75, z + 0.85], [b, z + 0.2]];   // a wave that falls to one side
  cblCrest(K, f, y, line, wall, z); if (v === 2 || v === 1) cblPort(K, m, z + 0.75, f, 0.42); else if (v === 5) cblPort(K, a + L * 0.13, z + 0.95, f, 0.34); if (v === 3) cblFine(K, () => cblShape(K, cblDisc(m, y + 0.02 + 0.33, 0.28), f, 0.03, pale));
  const back = cblPick(K, 22, v % 2 ? ["stair", "wash", "tank"] : ["light", "parasol", "stair"]); cblThing(K, back, m + (K.M(23) - 0.5) * 1.6, 5.8, y);
}
// 3: boxes in two colours, stacked and shifted.
function cblStacked(K: CblKit, v: number) {
  const { a, b, f, n1, P, H, fl, E, wall, alt } = K, m = (a + b) / 2, L = b - a, Y = P + H, o = f - K.over, third = lerpColor(alt, CBL_WHITE, 0.55), under = (p0: number, p1: number, n0: number, y: number, n = f) => cblFine(K, () => { cblBox(K, [p0, p1, n0, n], y, y + 0.1, wall, "u"); });
  const ground = (c: number, y1 = Y) => { cblBox(K, [a, b, f, n1], P, y1, c); cblGround(K, "wide"); };
  const lights = (p0: number, p1: number, n: number, y0: number, y1: number, kind: CblWinKind) => { for (let y = y0; y + H < y1 + 0.3; y += H) cblWins(K, p0 + 0.2, p1 - 0.2, n, y, kind); };
  if (v === 0) {   // a box out over the front, shorter than the one it stands on, with a terrace beside it
    const q = b - Math.min(1.7, L * 0.28); ground(alt); cblRest(K, Y); cblFlatBox(K, [a, q, o, n1 - 1], Y, E + 0.1, wall, 0.3); under(a, q, o, Y); sbFlat(K.F, a, b, -n1, -f, Y - 0.004, third); cblRibs(K, a, q, o, Y, E + 0.35, wall); lights(a, q, o, Y, E, "wide"); cblStoreys(K, 1, fl, (y) => cblBacks(K, a, q, n1 - 1, y + 0.85)); cblRail(K, q + 0.02, b - 0.02, f + 0.03, Y, "boards"); cblReturn(K, b - 0.03, CBL_RIGHT, f + 0.1, n1, Y); cblGlass(K, [q, f + 0.7], [q, f + 2.6], CBL_RIGHT, Y + 0.1, Y + 2.2, 2); cblThing(K, cblPick(K, 24, ["light", "tank", "tub"]), (a + q) / 2, 5, E + 0.1);
  } else if (v === 1) {   // three boxes, each shifted the other way
    const s = Math.min(1.3, L * 0.22), T = E + 2.1; ground(wall); cblRest(K, Y); sbFlat(K.F, a, b, -n1, -f, Y - 0.004, third); cblFlatBox(K, [a + s, b, f - 0.5, n1 - 0.6], Y, E, alt, 0.06); under(a + s, b, f - 0.5, Y); lights(a + s, b, f - 0.5, Y, E, "wide"); cblStoreys(K, 1, fl, (y) => cblBacks(K, a + s, b, n1 - 0.6, y + 0.85)); cblFlatBox(K, [a, b - s * 1.5, f + 0.7, n1 - 2.2], E + 0.06, T, third, 0.25); cblBox(K, [a, a + s, f + 0.7, n1 - 2.2], E - 0.1, E + 0.06, third, "u"); cblPost(K, a + 0.12, f + 0.9, Y, E, CBL_DARK); cblPost(K, a + 0.12, n1 - 2.5, Y, E, CBL_DARK); cblWins(K, a + 0.2, b - s * 1.5 - 0.2, f + 0.7, E - 0.25, "wide", 1); cblRail(K, a + 0.02, a + s - 0.04, f + 0.03, Y); cblRibs(K, a, b - s * 1.5, f + 0.7, E + 0.06, T + 0.2, third);
  } else if (v === 2) {   // the top box turned on the one below
    const y = E - H, h = Math.min(L, n1 - f) / 2, t = 0.2, k = h * 0.98 / (Math.cos(t) + Math.sin(t)), n = f + h - 0.35, q: CblAt[] = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => [m + k * (x * Math.cos(t) - z * Math.sin(t)), n + k * (x * Math.sin(t) + z * Math.cos(t))]); cblBox(K, [a, b, f, n1], P, y + 0.35, wall); cblGround(K, "wide"); cblRest(K, y); cblTerrace(K, [a, b, f, n1], y, 0.35, wall, third); lights(a, b, f, Y, y, "wide");
    cblPlan(K, q, y, E + 0.4, alt, lerpColor(K.roof, 0xb8b0a0, 0.45)); cblFine(K, () => cblFan(K, q, y + 0.01, shade(alt, 0.5), -1)); cblRound(K, q, y + 0.75, y + 2.1, 0.72); cblHoops(K, q, [E + 0.2], 0.24, K.trim); cblThing(K, cblPick(K, 25, ["light", "tank", "parasol"]), m, n, E + 0.4); if (n1 - n > h + 1.2) cblThing(K, "tub", m, n1 - 0.9, y);
  } else if (v === 3) {   // a hollow frame, its glass set back behind a balcony
    const g = f + 0.75, t = 0.32, r: CblR = [a, b, o, n1 - 0.4]; ground(alt); cblRest(K, E, [a, b], f, n1 - 0.4); sbFlat(K.F, a, b, -n1, -n1 + 0.4, Y, third); cblBox(K, r, Y, E + 0.2, wall, "blrt", lerpColor(K.roof, 0xb8b0a0, 0.45)); under(a, b, o, Y); cblStoreys(K, 1, fl, (y) => cblBacks(K, a, b, n1 - 0.4, y + 0.85)); for (const [p0, p1, y0, y1] of [[a, a + t, Y, E + 0.2], [b - t, b, Y, E + 0.2], [a + t, b - t, Y, Y + t], [a + t, b - t, E + 0.2 - t, E + 0.2]]) cblBand(K, p0, p1, o, 0, y0, y1, wall);
    cblFine(K, () => { for (const [p, h] of [[a + t, CBL_RIGHT], [b - t, CBL_LEFT]] as const) cblUp(K, [p, o], [p, g], h, 0, Y + t, E + 0.2 - t, shade(wall, 0.85)); }); sbFlat(K.F, a + t, b - t, -g, -o, Y + t, third); cblCeil(K, [a + t, b - t, o, g], E + 0.2 - t); cblBand(K, a + t, b - t, g, 0, Y + t, E + 0.2 - t, K.frame); cblGlass(K, [a + t + 0.1, g], [b - t - 0.1, g], CBL_FRONT, Y + t + 0.1, E + 0.1 - t, Math.round(L / 1.1), 0, fl > 2 ? 0.47 : 0.75); if (fl > 2) cblSlim(K, [a + t, b - t, o + 0.2, g], Y + H, Y + H + 0.16, K.trim, "f", "tu"); cblRail(K, a + t, b - t, o + 0.02, Y + t, "bars", K.trim); cblThing(K, cblPick(K, 26, ["stair", "light", "tank"]), m, 6, E + 0.2);
  } else if (v === 4) {   // a tall slim box beside a low one with a terrace on it
    const left = K.row ? K.dn > m : true, k = Math.min(3, L * 0.48), t: CblR = left ? [a, a + k, f - 0.35, n1 - 1.4] : [b - k, b, f - 0.35, n1 - 1.4], u: CblR = left ? [a + k, b, f, n1] : [a, b - k, f, n1], y = E - H + 0.1, T = E + 1.7; ground(wall, Y); cblRest(K, Y); cblBox(K, u, Y, y + 0.5, wall, left ? "fbr" : "fbl"); cblBox(K, [t[0], t[1], t[3], n1], Y, y + 0.5, wall, "blr"); cblTerrace(K, [a, b, f, n1], y, 0.5, wall, third); lights(u[0], u[1], f, Y, y, "wide");
    cblFlatBox(K, t, Y, T, alt, 0.3); under(t[0], t[1], t[2], Y); cblRibs(K, t[0], t[1], t[2], Y, T + 0.25, alt); lights(t[0], t[1], t[2], Y, T, "wide"); cblWins(K, t[0] + 0.2, t[1] - 0.2, t[2], T - 2.35, "tall", 1); cblThing(K, cblPick(K, 27, ["parasol", "wash"]), (u[0] + u[1]) / 2, 3.6, y);
  } else {   // a low box in front and a high one behind, bridged by a third laid across them
    const g = f + 2.6, T = E + 0.9, y = E - H + 0.05; cblBox(K, [a, b, f, n1], P, y, wall); cblGround(K, "wide"); cblRest(K, y); lights(a, b, f, Y, y, "wide"); sbFlat(K.F, a, b, -g, -f, y, third); cblFlatBox(K, [a, b, g, n1], y, T, alt, 0.3); cblGlass(K, [a + 0.3, g], [b - 0.3, g], CBL_FRONT, y + 0.1, y + 2.1, Math.round(L / 1.2), 0.08); cblBacks(K, a, b, n1, y + 0.85, 2); cblRail(K, a + 0.02, b - 0.02, f + 0.03, y, "boards", K.trim); const p = K.M(28) < 0.5 ? a + 0.02 : b - Math.min(2.6, L * 0.45) - 0.02, q = p + Math.min(2.6, L * 0.45); cblBox(K, [p, q, f - 0.4, n1 - 3], T - 0.05, T + 1.75, third, "fblrtu", lerpColor(K.roof, 0xb8b0a0, 0.45)); for (const u of [p + 0.15, q - 0.15]) cblPost(K, u, f + 0.15, y, T - 0.05, CBL_DARK, 0.08); cblWins(K, p + 0.1, q - 0.1, f - 0.4, T - 0.35, "wide", 1);
  }
}
// 4: plaster drawn round like a ship: keels, drums, bridges and portholes.
function cblKeel(K: CblKit, v: number) {
  const { a, b, f, n1, P, H, fl, E, wall, alt } = K, m = (a + b) / 2, L = b - a, Y = P + H, o = f - K.over, z = E + 0.55, plaster = lerpColor(wall, CBL_WHITE, 0.12), deck = lerpColor(K.roof, 0xb8b0a0, 0.5), belts = (q: readonly CblAt[], from: number, to: number) => cblStoreys(K, from, to, (y) => cblHoops(K, q, [y + 0.45], 0.16, K.trim));
  const under = (q: readonly CblAt[], y = Y) => cblFine(K, () => cblFan(K, q, y, shade(plaster, 0.6), -1)), mast = (p: number, n: number, y: number) => cblFine(K, () => { cblBox(K, [p - 0.05, p + 0.05, n - 0.05, n + 0.05], y, y + 3, K.trim, "fblr"); cblBox(K, [p - 0.8, p + 0.8, n - 0.03, n + 0.03], y + 2, y + 2.08, K.trim, "fbt"); });
  const inner = (q: readonly CblAt[], y: number, h: number) => { cblFan(K, q, y, deck); cblFine(K, () => { for (const s of cblSides(cblGrow(q, -0.16))) if (s.l > 0.05) cblUp(K, s.A, s.B, [-s.h[0], -s.h[1]], 0, y, y + h, shade(plaster, 0.85)); }); cblHoops(K, q, [y + h - 0.2], 0.22, K.trim, 0.05); };
  if (v === 0) {   // a ship's bow: its keel climbs out from over the door to a point at the rail
    const lo = f - 0.12, N = 2, A: CblP[] = [[a, f + 1.1, Y], [m, lo, Y], [b, f + 1.1, Y]], g = f + 1.1 + (o - 0.1 - lo) * (z - Y) / (z + 0.45 - Y), B: CblP[] = [[a, g, z], [m, o - 0.1, z + 0.45], [b, g, z]], G = B.map((q, i) => cblMix(A[i], q, (E + 0.05 - Y) / (q[2] - Y))), e: CblAt[] = G.map((q) => [q[0], q[1]]); cblBox(K, [a, b, f, n1], P, Y, alt);   // (g: where the two sides end, each in one plane. G, e: where the deck meets them)
    cblGround(K, "port"); cblRest(K, E, [a, b], f + 1.2); sbFlat(K.F, a, b, -f - 1.1, -f, Y - 0.004, K.trim); cblBox(K, [a, b, f + 1.1, n1], Y, z, plaster, "blr"); cblFan(K, [[a, n1], ...e, [b, n1]], E + 0.05, deck); cblFine(K, () => { const y = E + 0.05, C = shade(plaster, 0.88); cblUp(K, [a, n1], [b, n1], CBL_FRONT, 0, y, z, C); for (const [i, h] of [[0, 1], [2, -1]]) cblQuad(K, G[i], [G[i][0], n1, y], [G[i][0], n1, z], B[i], [h, 0, 0], C); }); for (const [q, h] of [[a, -1], [b, 1]] as const) cblTri(K, [q, f + 1.1, Y], [q, f + 1.1, z], [q, g, z], [h, 0, 0], plaster);
    for (const i of [0, 1]) { const h: CblP = [i ? 0.4 : -0.4, -1, 0], at = (u: number, t: number, k: number): CblP => { const g = cblMix(cblMix(A[i], A[i + 1], u), cblMix(B[i], B[i + 1], u), t); return [g[0] + h[0] * k, g[1] - k, g[2]]; }, strip = (u0: number, u1: number, t0: number, t1: number, k: number, c: number) => cblQuad(K, at(u0, t0, k), at(u1, t0, k), at(u1, t1, k), at(u0, t1, k), h, c); cblQuad(K, A[i], A[i + 1], B[i + 1], B[i], h, plaster); cblFine(K, () => { strip(0, 1, 0.93, 1, 0.03, K.trim); for (let j = 1; j < fl; j++) strip(0, 1, (j - 1) / (fl - 0.8) + 0.03, (j - 1) / (fl - 0.8) + 0.08, 0.03, alt); cblQuad(K, B[i], B[i + 1], G[i + 1], G[i], [-h[0], 1, 0], shade(plaster, 0.85)); });
      for (let j = 1; j < fl; j++) for (let q = 0; q < N; q++) { const u0 = 0.12 + q * 0.42, u1 = u0 + 0.3, t0 = (j - 1) / (fl - 0.8) + 0.3 / (fl - 1) * 0.9, t1 = t0 + 0.42 / (fl - 1) * 0.9, [gu, gv, gt] = CBL_PANES[q]; K.s.aux.set(K.cell++ + gu, gv, gt); cblLit(K, at(u0, t0, 0.05), at(u1, t0, 0.05), at(u1, t1, 0.05), h, 0xffffff); cblLit(K, at(u0, t0, 0.05), at(u1, t1, 0.05), at(u0, t1, 0.05), h, 0xffffff); K.s.aux.set(0, 0, -1); } }
    mast(m, f + 1.2, E + 0.05); cblThing(K, "stair", m, 6.6, E + 0.05);
  } else if (v === 1) {   // one round corner, with bands and a row of glass that runs round it
    const r = Math.min(2.6, L * 0.45), left = K.row ? K.dn < m : true, q = cblBent([a, b, f - 0.4, n1], left ? 0 : r, left ? r : 0, 4); cblBox(K, [a, b, f, n1], P, Y, lerpColor(plaster, alt, 0.6)); cblGround(K, "wide"); cblRest(K, E, [a, b], f + 1.5); under(q); sbFlat(K.F, a, b, -f - r, -f, Y - 0.004, K.trim); cblPlan(K, q, Y, z, plaster); inner(q, E + 0.05, z - E - 0.05); belts(q, 1, fl); cblStoreys(K, 1, fl, (y) => cblRound(K, q, y + 0.85, y + 1.95, 0.92)); const p = left ? a + 1.4 : b - 1.4; cblCabin(K, [p - 1, p + 1, 4, 6.4], E + 0.05, E + 1, E + 2.2, alt, "flat");
  } else if (v === 2) {   // the whole front one half drum, and a smaller drum on its roof
    const q: CblAt[] = [[a, n1], [a, f + 1.2], [a + L * 0.13, f + 0.15], [a + L * 0.36, o + 0.05], [b - L * 0.36, o + 0.05], [b - L * 0.13, f + 0.15], [b, f + 1.2], [b, n1]], t = cblNgon(m, 4.2, Math.min(1.75, L * 0.3), 8); cblBox(K, [a, b, f, n1], P, Y, alt); cblGround(K, "port"); cblRest(K, E, [a, b], f + 1.5); under(q); sbFlat(K.F, a, b, -f - 1.2, -f, Y - 0.004, K.trim); cblPlan(K, q, Y, z, plaster); inner(q, E + 0.05, z - E - 0.05); belts(q, 1, fl); cblStoreys(K, 1, fl, (y) => cblRound(K, q, y + 0.85, y + 2.05, 0.8)); cblPlan(K, t, E + 0.05, E + 2.35, plaster); cblRound(K, t, E + 1.15, E + 2.15, 0.9); cblLid(K, t, E + 2.35, 0.25, 0, K.trim);
  } else if (v === 3) {   // a drum at one corner that stands over the roof under a flat brim
    const r = Math.min(1.6, L * 0.29), left = K.row ? K.dn > m : true, p = left ? a + r + 0.27 : b - r - 0.27, T = E + 2.3, q = cblNgon(p, f + r - (K.row ? 0.6 : 0.5), r, 10); cblBox(K, [a, b, f + 0.02, n1], P, z, plaster); cblGround(K, "sash", f + 0.02); cblRest(K, E, [left ? null : a, left ? b : null]); cblTerrace(K, [a, b, f + 0.02, n1], E, z - E, plaster, deck); cblPlan(K, q, Y - 0.1, T, alt); under(q, Y - 0.1); belts(q, 1, fl); cblStoreys(K, 1, fl, (y) => { cblRound(K, q, y + 0.8, y + 2.1, 0.9, false, f); const l = left ? p + r + 0.1 : a + 0.15, e = left ? b - 0.15 : p - r - 0.1; cblWins(K, l, e, f + 0.02, y, "port", 1); }); cblRound(K, q, T - 1.5, T - 0.35, 0.9, true); cblLid(K, q, T, 0.3, 0, K.trim); mast(p, f + r, T + 0.18);
  } else if (v === 4) {   // a ship's bridge: storeys with round fronts, each set back behind the deck of the last
    let n = o, y = Y; cblBox(K, [a, b, f, n1], P, Y, alt); cblGround(K, "port"); cblRest(K, Y); const T = fl > 2 ? [H, H, 2.2] : [H, 2.3]; T.forEach((h, i) => { const s = i * Math.min(0.55, L * 0.07), q = cblBent([a + s, b - s, n, n1 - i * 1.4], 1.3, 1.3, 2); if (i === 0) under(q); else { cblRail(K, a + s + 0.7, b - s - 0.7, n - 1.45, y, "bars", K.trim); } cblPlan(K, q, y, y + h, i % 2 ? lerpColor(plaster, alt, 0.25) : plaster, deck); cblBacks(K, a + s, b - s, n1 - i * 1.4, y + 0.85, 2, 1.1); cblRound(K, q, y + 0.8, y + h - 0.5, 0.86); cblHoops(K, q, [y + h - 0.26], 0.28, K.trim, K.row ? 0.05 : 0.12); n += 1.5; y += h; }); const F = cblNgon(m, n + 1.4, 0.62, 6); cblPlan(K, F, y - 0.1, y + 1.7, alt, CBL_DARK); cblHoops(K, F, [y + 1.1], 0.3, K.trim);
  } else {   // both corners round, a tall fin up the middle and portholes in a column beside it
    const r = Math.min(1.5, L * 0.26), q = cblBent([a, b, f - 0.35, n1], r, r, 3), t = m + (K.dn < m ? 0.35 : -0.35), T = E + 2.6; cblBox(K, [a, b, f, n1], P, Y, plaster); cblGround(K, "wide"); cblRest(K, E, [a, b], f + 1.5); under(q); cblPlan(K, q, Y, z, plaster); inner(q, E + 0.05, z - E - 0.05); belts(q, 1, fl); cblSlim(K, [t - 0.17, t + 0.17, o - 0.05, f + 1.5], Y - 0.2, T, alt, "flrbt", "u"); cblFine(K, () => { for (let y = T - 0.7; y > E + 0.7; y -= 0.6) cblBox(K, [t - 0.6, t + 0.6, o + 0.1, o + 0.25], y, y + 0.14, K.trim, "flrtub"); });
    cblStoreys(K, 1, fl, (y) => { for (const [p, e] of [[a + r - 0.1, t - 0.25], [t + 0.25, b - r + 0.1]]) cblWins(K, p, e, f - 0.35, y, e - p > 1.4 ? "wide" : "port", 1); cblSides(q).forEach((s) => { if (Math.abs(s.h[0]) > 0.6 && s.h[1] < -0.3) cblFine(K, () => cblGlass(K, s.A, s.B, s.h, y + 0.95, y + 2.1, 1, 0)); }); }); cblThing(K, cblPick(K, 29, ["parasol", "wash", "stair"]), m, 5.6, E + 0.05);
  }
}
// A flight of stairs across the front from (p0, y0) to (p1, y1) between n0 and n1: a solid slope with steps on it, and a sloping rail of boards.
function cblFlight(K: CblKit, p0: number, y0: number, p1: number, y1: number, n0: number, n1: number, c: number, rail = K.trim) {
  const t = 0.32, h = 0.95, up: CblP = [p1 > p0 ? -1 : 1, 0, 1]; cblQuad(K, [p0, n0, y0 - t], [p1, n0, y1 - t], [p1, n0, y1 + h], [p0, n0, y0 + h], [0, -1, 0], c);
  cblFine(K, () => { cblQuad(K, [p0, n0 + 0.1, y0 - t], [p1, n0 + 0.1, y1 - t], [p1, n1, y1 - t], [p0, n1, y0 - t], [-up[0], 0, -1], shade(c, 0.6)); cblQuad(K, [p0, n0 + 0.1, y0], [p1, n0 + 0.1, y1], [p1, n0 + 0.1, y1 + h], [p0, n0 + 0.1, y0 + h], [0, 1, 0], shade(c, 0.85)); cblQuad(K, [p0, n0 - 0.04, y0 + h], [p1, n0 - 0.04, y1 + h], [p1, n0 + 0.14, y1 + h], [p0, n0 + 0.14, y0 + h], up, rail); const N = Math.max(3, Math.round((y1 - y0) / 0.42)); for (let i = 0; i < N; i++) { const a = p0 + (p1 - p0) * i / N, b = p0 + (p1 - p0) * (i + 1) / N, y = y0 + (y1 - y0) * (i + 1) / N; sbFlat(K.F, Math.min(a, b), Math.max(a, b), -n1, -n0 - 0.1, y, CBL_GREY); cblUp(K, [a, n0 + 0.1], [a, n1], p1 > p0 ? CBL_LEFT : CBL_RIGHT, 0, y - (y1 - y0) / N, y, shade(CBL_GREY, 0.8)); } });
}
// 5: a house whose outside stair gives it its shape.
function cblStairs(K: CblKit, v: number) {
  const { a, b, f, n1, P, H, fl, E, wall, alt } = K, m = (a + b) / 2, L = b - a, Y = P + H, z = E + 0.5, left = K.row ? K.dn < m : true, near = left ? a : b, off = left ? b : a, k = left ? 1 : -1, door = K.row ? K.dn : near + k * 1.4, lob = door + k * 0.95;   // (near: the end by the door. lob: where the door's own room ends)
  const g = f + 1.15, span = (p: number, q: number): [number, number] => [Math.min(p, q), Math.max(p, q)], ribbon = lerpColor(alt, CBL_WHITE, 0.2);
  // The house set back behind its stair, with a small room about its door that stands out to the front.
  const lobby = (y1: number) => { const [p0, p1] = span(near, lob); cblBox(K, [a, b, g, n1], P, y1, wall); cblBox(K, [p0, p1, f, g], P, Y - 0.02, wall, "flrt", CBL_GREY); if (K.row) cblDoor(K, door, f, CBL_FRONT, P, true); else cblGarden(K, door, f); cblRest(K, E, [a, b], g); return [p0, p1] as const; };
  const landing = () => { const [p, q] = span(off - k * 0.3, off - k * 1.15); cblGlass(K, [p, g], [q, g], CBL_FRONT, P + 1.35, P + 2.3, 1, 0.1, 0.5); };   // (a window over the foot of the flight, whose slope it clears)
  if (v === 0) {   // flights that zigzag up the front to the roof
    const [p0, p1] = lobby(z), e = off - k * 0.95; cblTerrace(K, [a, b, g, n1], E, z - E, wall); cblFlight(K, off, P, lob, Y, f + 0.1, g, ribbon); cblRail(K, p0, p1, f, Y - 0.02, "boards", ribbon);
    for (let i = 1; i < fl; i++) { const y = P + i * H, [s, t] = i % 2 ? [near + k * 0.95, e] : [e, near + k * 0.95], [q0, q1] = i % 2 ? span(e, off) : span(near, near + k * 0.95), top = y + H; cblFlight(K, s, y, t, top, f - (i % 2 ? 0.02 : -0.03), g, i % 2 ? alt : ribbon); cblSlim(K, [q0, q1, f - 0.02, g], top - 0.2, top, K.trim, "f", "tlru"); cblRail(K, q0, q1, f - 0.02, top, "boards", i % 2 ? alt : ribbon); cblFine(K, () => cblGlass(K, [q0 + 0.1, g], [q1 - 0.1, g], CBL_FRONT, y + 0.4, y + 2.1, 1)); } landing(); cblThing(K, cblPick(K, 30, ["wash", "parasol", "tub"]), m, 5.5, E);
  } else if (v === 1) {   // a spiral in a drum at the corner, its windows climbing the front, and a lookout over the roof
    const r = Math.min(1.35, L * 0.24), p = off - k * (r + 0.16), T = E + 1.9, q = cblNgon(p, f + r - 0.5, r, 8), held = span(p - r - 0.05, p + r + 0.05); cblBox(K, [a, b, f, n1], P, E, wall); cblGround(K, "sash", f, held, held); cblRest(K, E); cblRoof(K, "p", a - K.eave, b + K.eave, cblPitch(f, n1, E, 1.3), [0.2, 0.2]); for (const [u, h] of [[a, -1], [b, 1]] as const) cblGable(K, "p", u, h, E, cblPitch(f, n1, E, 1.3), wall); cblPlan(K, q, K.row ? P + 0.02 : P, T, alt); cblLid(K, q, T, 0.2, 1.5); cblFine(K, () => cblSides(q).forEach((s, i) => { if (s.h[1] > 0.3) return; const j = (i + 3) % 8, before = s.h[1] < -0.9; for (let y = before ? P + 0.5 + j * 0.42 : E + 0.8; y + 0.9 < T; y += 2.5) { const u = 0.22, at = (t: number): CblAt => [s.A[0] + (s.B[0] - s.A[0]) * t, s.A[1] + (s.B[1] - s.A[1]) * t]; cblGlass(K, at(u), at(1 - u), s.h, y, y + 0.9, 1, 0.07); } }));
    cblStoreys(K, 1, fl, (y) => cblWins(K, ...span(near + k * 0.15, p - k * r), f, y, "sash"));
  } else if (v === 2) {   // a flight behind a wall with one great arch, and a roof terrace over it
    const [p0, p1] = span(lob, off), y = Y + 0.95, r = Math.min((p1 - p0) / 2 - 0.35, 1.5), c = (p0 + p1) / 2; lobby(z); cblTerrace(K, [a, b, g, n1], E, z - E, wall); cblFlight(K, off - k * 0.03, P, lob, Y - 0.05, f + 0.35, g, ribbon); const s = Y - r - 0.05, l = cblBow(c - r, c + r, s, r); cblBand(K, p0, c - r, f, 0, P, y, alt); cblBand(K, c + r, p1, f, 0, P, y, alt); for (let i = 0; i < 4; i++) cblQuad(K, [l[i][0], f, l[i][1]], [l[i + 1][0], f, l[i + 1][1]], [l[i + 1][0], f, y], [l[i][0], f, y], [0, -1, 0], alt);
    cblFine(K, () => { cblUp(K, [p0, f + 0.25], [p1, f + 0.25], CBL_BACK, 0, Y, y, shade(alt, 0.85)); cblUp(K, [off + k * 0.01, f + 0.25], [off + k * 0.01, g], left ? CBL_LEFT : CBL_RIGHT, 0, Y, y, shade(alt, 0.85)); sbFlat(K.F, p0, p1, -f - 0.25, -f, y, K.trim); for (const [q, h] of [[c - r, CBL_RIGHT], [c + r, CBL_LEFT]] as const) cblUp(K, [q, f], [q, f + 0.3], h, 0, P, s, shade(alt, 0.8)); }); cblUp(K, [off, f], [off, g], left ? CBL_RIGHT : CBL_LEFT, 0, P, y, alt); cblRail(K, ...span(near, lob), f, Y - 0.02, "boards", alt); cblStoreys(K, 1, fl, (q) => cblWins(K, a + 0.2, b - 0.2, g, q, "tall")); cblThing(K, "stair", m, 5.5, E);
  } else if (v === 3) {   // one long straight flight to a door on the second floor, its rail a slash of colour, and a tall slab of wall at its head
    const [p0, p1] = lobby(E), T = E + 1.7, l: CblLine = [[a, E + (left ? 1.5 : 0)], [b, E + (left ? 0 : 1.5)]]; cblFlight(K, off, P, lob, Y, f + 0.1, g, alt, CBL_WHITE); cblRail(K, p0, p1, f, Y - 0.02, "boards", alt); cblGable(K, "n", g, -1, E, l, wall); cblGable(K, "n", n1, 1, E, l, wall); cblUp(K, [near, g], [near, n1], left ? CBL_LEFT : CBL_RIGHT, 0, E, E + 1.5, wall); cblRoof(K, "n", g - 0.4, n1 + 0.2, l, [K.eave, K.eave]); cblSlim(K, [...span(near + k * 0.02, near + k * 0.4), f + 0.03, g + 2.5], Y, T + 0.4, alt, "flrbt", "", K.trim);
    cblGarden(K, near + k * 1.3, g, Y); cblStoreys(K, 1, fl, (y, i) => cblWins(K, ...span(near + k * (i > 1 ? 0.5 : 2.1), off), g, y, "wide")); cblRibs(K, a, b, g, Y, E, wall); landing();
  } else if (v === 4) {   // a narrow house with the stair climbing back beside it from the front to its roof
    const e = off - k * 1.3, [q0, q1] = span(e, off), [w0, w1] = span(near, e), N = fl > 2 ? 6 : 5; cblBox(K, [w0, w1, f, n1], P, z, wall); cblTerrace(K, [w0, w1, f, n1], E, z - E, wall); cblRest(K, E, [left ? w0 : null, left ? null : w1], f, n1 - 0.03, undefined, [w0, w1]); if (K.row) { cblDoor(K, door, f, CBL_FRONT, P, true); } else cblGarden(K, door, f); cblStoreys(K, 1, fl, (y) => cblWins(K, w0 + 0.15, w1 - 0.15, f, y, "tall")); if (Math.abs(e - door) > 2) cblWins(K, ...span(door + k * 0.85, e - k * 0.1), f, P, "sash", 1);
    for (let i = 0; i < N; i++) { const n = f + 0.35 + (n1 - f - 0.5) * i / N, y = P + (E - P) * (i + 1) / N; cblBox(K, [q0, q1, n, n1 - 0.05], i ? P + (E - P) * i / N : P, y, i % 2 ? alt : ribbon, i ? "f" : "f"); sbFlat(K.F, q0, q1, -n - (n1 - f - 0.5) / N, -n, y, CBL_GREY); } cblGable(K, "p", off, k, P, Array.from({ length: N }, (_, i): [number, number][] => { const n = f + 0.35 + (n1 - f - 0.5) * i / N, y = P + (E - P) * (i + 1) / N; return [[n, y], [n + (n1 - f - 0.5) / N, y]]; }).flat(), alt); cblUp(K, [q0, f + 0.35 + n1 - f - 0.5], [q1, f + 0.35 + n1 - f - 0.5], CBL_BACK, 0, P, E, alt); cblThing(K, cblPick(K, 31, ["parasol", "wash", "tank"]), (w0 + w1) / 2, 4.5, E);
  } else {   // the stair is the roof's edge: stepped walls that climb from one end to a lookout at the other
    const N = 4, s = (L - 2.2) / N, T = (i: number) => E + 0.3 + i * 0.35, at = (i: number) => span(near + k * s * i, near + k * s * (i + 1)); cblBody(K, E, wall, "arch"); cblStoreys(K, 1, fl, (y) => cblWins(K, a + 0.2, b - 0.2, f, y, "arch")); sbFlat(K.F, a, b, -n1, -f, E, lerpColor(K.roof, 0xb8b0a0, 0.45)); for (let i = 0; i < N; i++) { const [p0, p1] = at(i); cblBox(K, [p0, p1, f, f + 1.1], E, T(i), wall, "fbt", CBL_GREY); cblUp(K, [near + k * s * i, f], [near + k * s * i, f + 1.1], left ? CBL_LEFT : CBL_RIGHT, 0, i ? T(i - 1) : E, T(i), wall); cblFine(K, () => cblBox(K, [p0, p1, f - 0.05, f + 0.1], T(i), T(i) + 0.14, K.trim, "fblrt")); }
    const [p0, p1] = span(off - k * 2.2, off); cblCabin(K, [p0, p1, f, f + 3.2], E, E + 1.6, E + 2.8, alt); cblThing(K, cblPick(K, 32, ["wash", "tub", "tank"]), m, 6.6, E); cblTiles(K, "bands", a + 0.05, b - 0.05, f, P + H - 0.3, P + H + 0.1, alt);
  }
}
// 6: trays of concrete with glass between them, and a terrace on the roof.
function cblTray(K: CblKit, v: number) {
  const { a, b, f, n1, P, H, fl, E, wall, alt } = K, m = (a + b) / 2, L = b - a, Y = P + H, o = f - K.over, pale = lerpColor(0xc4bfb2, wall, 0.18), deck = lerpColor(pale, 0x8a8478, 0.35);
  // One tray over `r` with its floor at y: a slab with an upstand along its front and ends, and green in it.
  const tray = (r: CblR, y: number, c = pale, green = 0, h = 0.75) => { cblSlim(K, r, y - 0.24, y + h, c, "f", ""); cblFine(K, () => { cblUp(K, [r[0], r[2]], [r[0], r[3]], CBL_LEFT, 0, y - 0.24, y + h, c); cblUp(K, [r[1], r[2]], [r[1], r[3]], CBL_RIGHT, 0, y - 0.24, y + h, c); cblBox(K, r, y - 0.24, y, c, "u"); cblUp(K, [r[0], r[2] + 0.14], [r[1], r[2] + 0.14], CBL_BACK, 0, y, y + h, shade(c, 0.85)); cblUp(K, [r[0] - 0.01, r[2] + 0.14], [r[0] - 0.01, r[3]], CBL_RIGHT, 0, y, y + h, shade(c, 0.88)); cblUp(K, [r[1] + 0.01, r[2] + 0.14], [r[1] + 0.01, r[3]], CBL_LEFT, 0, y, y + h, shade(c, 0.88)); if (r[3] === n1) cblBox(K, r, y - 0.24, y, c, "b"); sbFlat(K.F, r[0], r[1], -r[2] - 0.14, -r[2], y + h, shade(c, 1.08)); if (green) cblHip(K, [m + green * L * 0.22 - 1, m + green * L * 0.22 + 1, r[2] + 0.2, r[2] + 0.55], y + h - 0.12, 0.45, 0.05, 0.05, 1.4, CBL_LEAF); }); sbFlat(K.F, r[0], r[1], -r[3], -r[2] - 0.14, y, deck); };
  const glass = (p0: number, p1: number, n: number, y: number, top = y + H - 0.35) => cblGlass(K, [p0 + 0.15, n], [p1 - 0.15, n], CBL_FRONT, y + 0.1, top, Math.max(3, Math.round((p1 - p0) / 1.2)), 0.06, 0.76), pergola = (r: CblR, y: number) => cblFine(K, () => { for (const p of [r[0] + 0.1, r[1] - 0.1]) for (const n of [r[2] + 0.1, r[3] - 0.1]) cblBox(K, [p - 0.07, p + 0.07, n - 0.07, n + 0.07], y, y + 2.2, alt, "fblr"); for (const n of [r[2] + 0.1, r[3] - 0.1]) cblBox(K, [r[0], r[1], n - 0.05, n + 0.05], y + 2.02, y + 2.2, alt, "fb"); const N = Math.max(4, Math.round((r[1] - r[0]) / 0.7)); for (let i = 0; i <= N; i++) { const p = r[0] + (r[1] - r[0] - 0.1) * i / N; cblBox(K, [p, p + 0.1, r[2] - 0.2, r[3] + 0.2], y + 2.2, y + 2.38, alt, "flrt"); } });
  if (v === 0) {   // storeys that step back up the slope, each behind the terrace of the one below, their walls starting a little behind its edge
    let n = f, y = P; for (let i = 0; i < fl; i++) { const r: CblR = [a + i * 0.02, b - i * 0.02, n, n1 - i * 0.02]; cblBox(K, r, y - (i ? 0.05 : 0), y + H - 0.24, i % 2 ? alt : wall); if (i) glass(r[0], r[1], n, y); else cblGround(K, "wide"); cblBacks(K, r[0], r[1], r[3], y + 0.85, i ? 3 : 0); const top: CblR = [r[0], r[1], n - (i || !K.row ? 0.45 : 0.6), n + 1.9]; tray(top, y + H, pale, i % 2 ? 0.8 : -0.8); if (i === fl - 1) sbFlat(K.F, r[0], r[1], -r[3], -top[3], y + H, deck); cblFine(K, () => cblBox(K, [r[0], r[1], n + 1.9, r[3]], y + H - 0.24, y + H, pale, "blr")); n += 1.9; y += H; } cblRest(K, Y, [a, b]); pergola([a + 0.5, b - 0.5, n + 0.1, n + 2.4], E);
  } else if (v === 1) {   // trays that stand out by turns to the left and the right
    const s = L * 0.24; cblBox(K, [a, b, f, n1], P, E, wall); cblGround(K, "wide"); cblRest(K, E); cblStoreys(K, 1, fl + 1, (y, i) => { const [p0, p1] = i % 2 ? [a, b - s] : [a + s, b]; tray([p0, p1, o, i > fl - 1 ? f + 0.01 : f], y, i % 2 ? pale : lerpColor(pale, alt, 0.6), i % 2 ? -0.4 : 0.4); if (i < fl) glass(p0, p1, f, y); if (i < fl) cblWins(K, ...(i % 2 ? [b - s + 0.05, b - 0.05] as const : [a + 0.05, a + s - 0.05] as const), f, y, "sash", 1); }); sbFlat(K.F, a, b, -n1, -f - 0.01, E, deck); cblThing(K, "parasol", m + 0.4, 3, E); cblThing(K, "stair", m - 0.5, 6.8, E);
  } else if (v === 2) {   // a canopy like two wings, on posts over the roof
    const l: CblLine = [[a, E + 3.1], [m, E + 2.35], [b, E + 3.1]]; cblBox(K, [a, b, f, n1], P, E - 0.24, wall); cblGround(K, "wide"); cblRest(K, E); cblStoreys(K, 1, fl, (y) => { glass(a + 0.2, b - 0.2, f, y); tray([a, b, o, f], y, pale, 0, 0.5); }); tray([a, b, f - 0.3, n1], E, pale, 0.7, 0.6); for (const n of [f + 1, n1 - 2.4]) cblBox(K, [m - 0.12, m + 0.12, n, n + 0.24], E, E + 2.35, alt, "fblr"); cblRoof(K, "n", f - 0.3, n1 - 1.4, l, [0, 0], alt, 0.18, 0); cblBox(K, [m - 1.3, m + 1.3, 4, n1 - 2.6], E, E + 2.2, K.frame); cblGlass(K, [m - 1.15, 4], [m + 1.15, 4], CBL_FRONT, E + 0.1, E + 2.05, 3, 0);
  } else if (v === 3) {   // tall fins at its sides, and all between them set back
    const g = f + 0.9, T = E + 1.1, t = 0.3; for (const [p, q] of [[a, a + t], [b - t, b]]) cblBox(K, [p, q, o + 0.1, n1], K.row ? Y - 0.2 : P, T, alt, "fblrtu", K.trim); if (K.row) for (const [p, q] of [[a, a + t], [b - t, b]]) cblBox(K, [p, q, f, n1], P, Y - 0.2, alt, p === a ? "fbl" : "fbr"); cblBox(K, [a + t, b - t, f, n1 - 0.05], P, Y, wall, "fb"); cblGround(K, "wide", f, [a + t, b - t]); cblBox(K, [a + t, b - t, g, n1 - 0.05], Y, E, wall, "fb"); cblStoreys(K, 1, fl, (y) => { tray([a + t, b - t, o + 0.25, g], y, pale, K.M(33) < 0.5 ? 0.5 : -0.5, 0.6); glass(a + t, b - t, g, y); }); cblSlim(K, [a + t, b - t, o + 0.5, n1 - 0.05], E, E + 0.22, pale, "ft", "bu", deck); cblRest(K, E, [null, null], f, n1); pergola([a + t + 0.05, b - t - 0.05, f + 0.4, f + 3.2], E + 0.22); cblThing(K, "light", m, 6.6, E + 0.22);
  } else if (v === 4) {   // trays whose fronts lean out like flower boxes
    const lean = (y: number, n: number, c: number) => { const h = 1, e = 0.55, F: CblP[] = [[a, n, y - 0.2], [b, n, y - 0.2], [b, n - e, y + h], [a, n - e, y + h]]; cblQuad(K, F[0], F[1], F[2], F[3], [0, -1, -0.4], c); cblFine(K, () => { cblQuad(K, [a, n + 0.12, y], [b, n + 0.12, y], [b, n - e + 0.14, y + h], [a, n - e + 0.14, y + h], [0, 1, 0.4], shade(c, 0.85)); sbFlat(K.F, a, b, e - n - 0.14, e - n, y + h, shade(c, 1.1)); for (const [p, q] of [[a, -1], [b, 1]] as const) cblTri(K, [p, n, y - 0.2], [p, n - e, y + h], [p, f, y - 0.2], [q, 0, 0], c); cblHip(K, [m - L * 0.36, m + L * 0.36, n - e + 0.2, n - e + 0.6], y + h - 0.12, 0.4, 0, 0, L * 0.5, CBL_LEAF); }); };
    cblBox(K, [a, b, f, n1], P, E, wall); cblGround(K, "wide"); cblRest(K, E); cblStoreys(K, 1, fl + 1, (y, i) => { const n = f - 0.3; sbFlat(K.F, a, b, -f, -n, y, deck); lean(y, n, i % 2 ? pale : lerpColor(pale, alt, 0.65)); if (i < fl) glass(a, b, f, y); }); sbFlat(K.F, a, b, -n1, -f, E, deck); cblCabin(K, [m - 1.4, m + 1.4, 4.4, n1 - 1.8], E, E + 0.7, E + 2.2, alt, "flat", pale);
  } else {   // a roof terrace under a thin round vault
    const r: CblR = [a + 0.15, b - 0.15, f + 1.3, n1 - 0.8], h = Math.min(1.5, L * 0.24), l = cblBow(r[0], r[1], E + 1.75, h, 6); cblBox(K, [a, b, f, n1], P, E - 0.24, wall); cblGround(K, "wide"); cblRest(K, E); cblStoreys(K, 1, fl, (y) => { glass(a + 0.2, b - 0.2, f, y); tray([a, b, f - 0.55, f], y, lerpColor(pale, alt, 0.5), 0, 0.65); }); tray([a, b, f - 0.55, n1], E, pale, -0.7); cblRoof(K, "n", r[2] - 0.7, r[3] + 0.3, l, [0, 0], lerpColor(alt, CBL_WHITE, 0.25), 0.14); cblBox(K, r, E, E + 1.75, K.frame, "blr"); cblGable(K, "n", r[3], 1, E + 1.75, l, K.frame); cblGable(K, "n", r[2], -1, E + 1.75, l, K.frame); cblBand(K, r[0], r[1], r[2], 0, E, E + 1.75, K.frame); cblGlass(K, [r[0] + 0.1, r[2]], [r[1] - 0.1, r[2]], CBL_FRONT, E + 0.15, E + 1.85, Math.round(L / 1.1), 0);
  }
}
// 7: rooms under lean-to roofs, shuffled at three heights.
function cblShuffled(K: CblKit, v: number) {
  const { a, b, f, n1, P, H, fl, E, wall, alt, eave: e } = K, m = (a + b) / 2, L = b - a, Y = P + H, third = lerpColor(wall, CBL_WHITE, 0.55), z = E - 0.35, ribs = (p0: number, p1: number, n: number, y0: number, ya: number, yb: number, c: number) => cblRibs(K, p0, p1, n, y0, (p) => ya + (yb - ya) * (p - p0) / (p1 - p0), c);
  const lights = (p0: number, p1: number, n: number, top: number, kind: CblWinKind, from = 1) => { for (let y = P + from * H; y + 2.45 < top; y += H) cblWins(K, p0 + 0.12, p1 - 0.12, n, y, kind); };
  if (v === 0) {   // two strips that lean apart, a tall one and a low one
    const x = a + L * 0.56, t = z + 2.4; cblShed(K, [a, x, f, n1], P, [t - 1.5, t, t - 1.5], wall, [0.35, 0.2, e, 0], "fblr"); cblShed(K, [x, b, f, n1 - 0.6], P, [z + 0.15, z - 0.75, z + 0.15], alt, [0.25, 0.2, 0, e], "fbr", shade(K.roof, 0.88)); cblGround(K, "wide", f, [x]); cblRest(K, Y, [a, b], f, n1, [x, n1 - 0.6]); ribs(a, x, f, P, t - 1.5, t, wall); ribs(x, b, f, P, z + 0.15, z - 0.75, alt); lights(a, x, f, t - 0.8, "wide"); lights(x, b, f, z - 0.4, "sash"); cblGlass(K, [x, f + 0.6], [x, f + 3.4], CBL_RIGHT, z + 0.6, t - 0.3, 3); cblGlass(K, [a + 0.5, f], [x - 0.4, f], CBL_FRONT, t - 2.05, t - 1.4, 3);
  } else if (v === 1) {   // three rooms that climb back from the front, every roof falling to it
    const d = (n1 - f) / 3, y0 = z - H * (fl > 2 ? 1 : 0.55); [[f, y0, wall], [f + d, z + 0.35, alt], [f + 2 * d, z + 2.1, third]].forEach(([n, y, c], i) => { const s = i * 0.02; cblShed(K, [a + s, b - s, n, n + d], i ? P + 0.01 : P, [y, y, y + 0.95], c, [0.35, i === 2 ? 0.2 : 0, e, e], i === 2 ? "fblr" : "flr", i === 1 ? shade(K.roof, 0.86) : K.roof); }); cblGround(K, "sash"); cblRest(K, z, [a, b], f + d); ribs(a, b, f, P, y0, y0, wall); lights(a, b, f, y0, "wide"); const y1 = y0 + 0.95; cblGlass(K, [a + 0.3, f + d], [b - 0.3, f + d], CBL_FRONT, y1 + 0.35, z + 0.2, Math.round(L / 1.1)); cblGlass(K, [a + 0.3, f + 2 * d], [b - 0.3, f + 2 * d], CBL_FRONT, z + 1.6, z + 2, Math.round(L / 1.1));
  } else if (v === 2) {   // three strips side by side, the middle one tall and thin
    const k = K.row ? 1.42 : L * 0.3, p0 = m - k / 2, p1 = m + k / 2, T = z + 2.6; cblShed(K, [a, p0, f, n1], P, [z - 0.8, z + 0.1, z - 0.8], wall, [0.3, 0.2, e, 0], "fbl"); cblShed(K, [p1, b, f, n1], P, [z + 0.7, z - 0.3, z + 0.7], alt, [0.3, 0.2, 0, e], "fbr", shade(K.roof, 0.88)); cblShed(K, [p0, p1, f - 0.4, n1 - 2], Y - 0.1, [T - 0.7, T - 0.7, T + 0.3], third, [0.35, 0.2, 0.1, 0.1]); cblBox(K, [p0, p1, f, n1 - 0.03], P, Y - 0.1, third, "fb"); cblBox(K, [p0, p1, n1 - 2, n1 - 0.03], Y - 0.1, z - 0.2, third, "bt"); cblFine(K, () => { cblBox(K, [p0, p1, f - 0.4, f], Y - 0.1, Y, third, "u"); cblUp(K, [p1, n1 - 2], [p1, n1], CBL_LEFT, 0, z - 0.2, z + 0.7, alt); cblUp(K, [p0, n1 - 2], [p0, n1], CBL_RIGHT, 0, z - 0.2, z + 0.1, wall); }); cblGround(K, "sash", f, [p0, p1]); cblRest(K, Y); ribs(a, p0, f, P, z - 0.8, z + 0.1, wall); ribs(p1, b, f, P, z + 0.7, z - 0.3, alt); lights(a, p0, f, z - 0.4, "sash"); lights(p1, b, f, z, "sash"); lights(p0, p1, f - 0.4, T - 0.9, "wide"); cblWins(K, p0 + 0.1, p1 - 0.1, f - 0.4, T - 2.95, "wide", 1);
  } else if (v === 3) {   // four quarters whose roofs run round like a pinwheel's
    const n = (f + n1) / 2, Q: [CblR, [number, number, number], number][] = [[[a, m, f, n], [z - 0.6, z - 0.6, z + 1.2], wall], [[m, b, f, n], [z + 1.9, z + 0.4, z + 1.9], alt], [[m, b, n, n1], [z + 2.1, z + 2.1, z + 0.3], third], [[a, m, n, n1], [z + 0.6, z + 2.6, z + 0.6], wall]]; Q.forEach(([r, y, c], i) => cblShed(K, r, P, y, c, [r[2] === f ? 0.3 : 0, r[3] === n1 ? 0.2 : 0, r[0] === a ? e : 0, r[1] === b ? e : 0], (r[2] === f ? "f" : "") + (r[3] === n1 ? "b" : "") + (r[0] === a ? "l" : "") + (r[1] === b ? "r" : ""), i % 2 ? shade(K.roof, 0.87) : K.roof));
    // (The walls between them, each from the lower roof up to the higher.)
    cblQuad(K, [m, f, z - 0.7], [m, n, z - 0.7], [m, n, z + 1.9], [m, f, z + 1.9], [-1, 0, 0], alt); cblQuad(K, [a, n, z], [m, n, z], [m, n, z + 2.6], [a, n, z + 0.6], [0, -1, 0], third); cblQuad(K, [m, n, z], [b, n, z], [b, n, z + 2.1], [m, n, z + 2.1], [0, -1, 0], third); cblQuad(K, [m, n, z], [m, n1, z], [m, n1, z + 2.6], [m, n, z + 2.6], [1, 0, 0], wall); cblGround(K, "wide", f, [m]); cblRest(K, z); lights(a, m, f, z - 0.5, "wide"); lights(m, b, f, z + 0.9, "wide"); cblGlass(K, [m + 0.4, f], [b - 0.4, f], CBL_FRONT, z - 0.05, z + 0.4, 3); ribs(a, m, f, P, z - 0.6, z - 0.6, wall); ribs(m, b, f, P, z + 1.9, z + 0.4, alt);
  } else if (v === 4) {   // a roof that falls to the back, over a high band of glass and a lean-to porch
    const t = z + 2.1, n = f + 2.2, y = Y + (fl - 2) * H; cblShed(K, [a, b, n, n1], P, [t, t, z - 0.3], wall, [0.7, 0.2, e, e], "fblr"); cblShed(K, [a, b, f, n], P, [y - 0.05, y - 0.05, y + 0.85], alt, [0.35, 0, e, e], "flr", shade(K.roof, 0.88)); cblGround(K, "sash"); cblRest(K, y, [a, b], n); lights(a, b, f, y - 0.1, "sash"); ribs(a, b, f, P, y, y, alt); cblGlass(K, [a + 0.25, n], [b - 0.25, n], CBL_FRONT, y + 1.35, t - 0.2, Math.round(L / 1), 0.06, 0.6); cblBox(K, [a + 0.4, a + 1.05, n1 - 3, n1 - 2.35], z, t + 0.7, third, "fblrt", CBL_DARK);
  } else {   // a tall lean-to in front with its high side to one end, and two low ones behind it that lean the other way
    const n = f + (n1 - f) * 0.46, t = z + 2.2, g = K.row && K.dn < m; cblShed(K, [a, b, f, n], P, g ? [z, t, z] : [t, z, t], wall, [0.35, 0, e, e], "fblr"); cblShed(K, [a, m, n, n1], P, [z - 0.7, z - 0.7, z - 1.6], alt, [0, 0.2, e, 0], "bl", shade(K.roof, 0.88)); cblShed(K, [m, b, n, n1 - 0.5], P, [z + 0.9, z + 0.9, z - 0.2], third, [0, 0.2, 0, e], "br"); cblQuad(K, [m, n, z - 1.7], [m, n1 - 0.5, z - 1.7], [m, n1 - 0.5, z - 0.2], [m, n, z + 0.9], [-1, 0, 0], third); cblUp(K, [m, n1 - 0.5], [m, n1], CBL_RIGHT, 0, P, z - 1.6, alt); if (!g) cblBox(K, [m, b, n + 0.01, n1], z - 0.1, z + 0.9, third, "f"); cblGround(K, "wide"); cblRest(K, z - 1, [a, b], f, n1, [m, n1 - 0.5]); lights(a, b, f, z + 0.2, "wide"); const p = g ? b - 1.2 : a + 1.2; cblGlass(K, [p - 0.48, f], [p + 0.48, f], CBL_FRONT, t - 1.95, t - 0.95, 1, 0.1, 0.5); ribs(a, b, f, P, g ? z : t, g ? t : z, wall);
    cblFine(K, () => { for (const q of [a + 0.4, a + L * 0.25, m - 0.3]) cblBand(K, q - 0.1, q + 0.1, f, 0.03, P + 2.55, P + 2.75, K.trim); });
  }
}

// Each kind, and which of its shapes take the whole width of a bank house.
const CBL_DRAW: readonly (readonly [draw: (K: CblKit, v: number) => void, wide: readonly number[]])[] = [[cblTin, [1, 3]], [cblGalleried, [0, 3, 5]], [cblTiled, [0, 4]], [cblStacked, [0, 1, 3]], [cblKeel, [1, 4]], [cblStairs, [0, 5]], [cblTray, [0, 1, 4]], [cblShuffled, [0, 2, 3]]];
export function cblHouse(s: Batch, R: Recipe, b: Rect, rnd: Rand) {
  const [draw, wide] = CBL_DRAW[(R.design as number) % CBL_KINDS], v = Math.floor((R.design as number) / CBL_KINDS) % CBL_SHAPES, K = cblStart(s, R, b, rnd, wide.includes(v)); cblBase(K); draw(K, v); cblWing(K);
}
