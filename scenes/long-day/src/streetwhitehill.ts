// The houses that stand on Seacliff's slopes (contents.ts kind `hillHouse` with a `design`): whitewashed cubes, vaults, domes, dovecotes and mills, the captains' coloured fronts, and slabs of sea glass. DRAW.hillHouse in city.ts lifts one to its ground.
//
// A house is drawn in lengths p along its downhill front, n metres in from that front and y metres over the foot of its foundation, and may be mirrored along p.
// Its floor is at y = P. The house's own door is at the back, on that floor, and a foundation as tall as a storey has a second door at its foot in front.
// Paths lead to both doors (tools/housepaths.ts hpDoor), so where they stand is fixed.
//
// `design % WHL_KINDS` is the kind and the rest of the number is the model: its remainder by WHL_SHAPES picks the shape, and hashes of it pick the colours and the foundation.
// What stays past Batch.fineFrom's distance is the walls, the roofs, the domes and the glass.
import type { Batch } from "./geom.ts";
import type { Recipe } from "./contents.ts";
import type { Rect } from "./shapes.ts";
import type { Rand } from "./rng.ts";
import type { SbFace, SbP3 } from "./streetblocks.ts";
import { lerpColor, shade } from "./colour.ts";
import { WALLS } from "./contents.ts";
import { BAY } from "./facade.ts";
import { FACADE } from "./facadetiles.ts";
import { PLACED, toTile } from "./placed.ts";
import { hash2 } from "./rng.ts";
import { sbFlat, sbPt, sbQ, sbSlope, sbTri, sbWall } from "./streetblocks.ts";

export const WHL_KINDS = 8;
const WHL_SHAPES = 6;
type WhlP = readonly [p: number, n: number, y: number];
type WhlLine = readonly (readonly [at: number, y: number])[];
interface WhlKit {
  s: Batch; F: SbFace; w: number; d: number; P: number;
  a: number; b: number; m: number; n1: number;   // where the end walls stand, the middle, and where the back wall stands
  L: number; E: number;                          // the tops of the first storey and of the last
  M: (k: number) => number; v: number; seed: number; cell: number;
  dn: number; up: number; walk: boolean;         // the middles of the front's door and the back's, and whether the front has one
  out: number;                                   // how far a terrace may stand out over the slope
  piers?: number[];                              // the middles of the piers between a foundation's arches, where a terrace's corbels stand
  wall: number; blue: number; hue: number; roof: number; stone: number; bloom: number;   // (hue: a captain's colour. roof: a flat roof's)
}
const WHL_H = 2.9;   // m a storey
const WHL_WHITE = 0xfffaec, WHL_CREAM = 0xe6dcc6, WHL_CLAY = 0xc8703f, WHL_REED = 0xc9a868, WHL_WOOD = 0x8a6844, WHL_WARM = 0xb07a3c, WHL_DARK = 0x3a4048, WHL_LEAF = 0x5f8a4a;
const WHL_BLUES = [0x1f5fae, 0x2f86c8, 0x1c8a8a], WHL_BLOOMS = [0xd6317e, 0xe85a9a, 0xd6317e, 0xb04ac8], WHL_STONES = [0xb09a78, 0xa08a6c, 0xbfa682], WHL_HUES = [0xdd9384, 0xe2b25c, 0x7fb0cc, 0xd98a68];
// Two texels of glass in the atlas, as the tile's u and v and the tile, whose lamps after dark are all warm (facade.ts): a pale pane and a deep one.
const WHL_PANES = [[0.47, 0.61, FACADE.VICT_SHOPWIN], [0.33, 0.65, FACADE.VICT_GOTHIC]] as const;

function whlStart(s: Batch, R: Recipe, b: Rect, rnd: Rand): WhlKit {
  const seed = Math.floor((R.design as number) / WHL_KINDS), M = (k: number) => hash2(seed, k, 0x6d, 0xb10c), of = (l: readonly number[], k: number) => l[Math.floor(M(k) * l.length)];
  const w = b.x1 - b.x0, d = b.z1 - b.z0, P = R.plinth as number, fl = Math.max(2, Math.min(3, R.floors as number)), bays = Math.max(1, Math.round(w / BAY)), wall = R.wall as number, gable = (R.gable as number | undefined) ?? 0;
  const back = w * (Math.floor(bays / 2) + 0.5) / bays, walk = P >= 2.7, flip = (!walk || bays % 2 === 1) && M(1) < 0.5;   // (Mirrored only where the front's door stays in the nearer half.)
  const F: SbFace = { s, side: 0, which: 0, a: (flip ? b.x1 : b.x0) - 9, n: b.z0 - 18, da: flip ? -1 : 1, dn: 0, oa: 0, on: -1, L: w, low: 9, high: 9, c0: false, c1: false }, r = wall >> 16 & 255, u = wall & 255;
  for (const [x, z] of [[b.x0, b.z1], [b.x1, b.z1], [b.x1, b.z0], [b.x0, b.z0]]) PLACED.foot.push(...toTile(x, z)); WALLS.at = { ...b, top: P + fl * WHL_H };   // (what stands near asks where the walls are, as facadeBox would tell it)
  return {
    s, F, w, d, P, a: 0.3, b: w - 0.3, m: w / 2, n1: d - 0.12, L: P + WHL_H, E: P + fl * WHL_H, M, v: seed % WHL_SHAPES, seed, cell: Math.floor(rnd() * 40),
    dn: walk ? (flip ? back : w - back) : w * 0.34, up: flip ? w - back : back, walk, out: P >= 1.8 ? 0.8 : 0, wall,
    blue: (gable & 255) > (gable >> 16 & 255) + 50 ? gable : of(WHL_BLUES, 2),   // (a roof's tile colour is no colour for a door)
    hue: r - u > 40 ? lerpColor(wall, r - (wall >> 8 & 255) > 26 ? WHL_HUES[0] : WHL_HUES[1], 0.75) : u > r + 12 ? WHL_HUES[2] : of(WHL_HUES, 3), roof: of([WHL_CREAM, 0xdccdb0, 0xe9dfca], 4), stone: of(WHL_STONES, 5), bloom: of(WHL_BLOOMS, 6),
  };
}

// ---- pieces ------------------------------------------------------------------------------------------
// What `f` draws is dropped when the house is far off.
const whlFine = (K: WhlKit, f: () => void) => { const m = K.s.mark(); f(); K.s.fineFrom(m); };
const whlO = (q: WhlP): SbP3 => [q[0], -q[1], q[2]];
// One side of the house, 0 the front, 1 the end at p = 0, 2 the end at p = w and 3 the back, moved in by `pos` m. Its t is p on the front and back and n on the ends.
function whlSide(K: WhlKit, side: number, pos: number): SbFace {
  const F = K.F, da = F.da; if (side === 0) return { ...F, n: F.n + pos }; if (side === 3) return { ...F, n: F.n + K.d - pos, on: 1 };
  return { ...F, a: side === 1 ? F.a + da * pos : F.a + da * (K.w - pos), da: 0, dn: 1, oa: side === 1 ? -da : da, on: 0, L: K.d };
}
// A box. `parts`: "f" front, "b" back, "l" and "r" its ends at p0 and p1, "t" top, "u" underside.
function whlBox(K: WhlKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c: number, parts = "fblr", top = c) {
  const F = K.F; if (p1 - p0 < 0.01 || n1 - n0 < 0.01 || y1 - y0 < 0.01) return;
  for (const q of parts) {
    if (q === "f") sbQ(F, p0, p1, -n0, y0, y1, c); else if (q === "b") sbWall(F, p0, -n1, p1, -n1, 0, -1, y0, y1, c);
    else if (q === "l") sbWall(F, p0, -n0, p0, -n1, -1, 0, y0, y1, c); else if (q === "r") sbWall(F, p1, -n0, p1, -n1, 1, 0, y0, y1, c);
    else sbFlat(F, p0, p1, -n1, -n0, q === "t" ? y1 : y0, q === "t" ? top : shade(c, 0.6), q === "t" ? 1 : -1);
  }
}
// The same with only `far` of its parts seen from afar.
const whlSlim = (K: WhlKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c: number, far: string, near: string, top = c) => { whlBox(K, p0, p1, n0, n1, y0, y1, c, far, top); whlFine(K, () => whlBox(K, p0, p1, n0, n1, y0, y1, c, near, top)); };
// A whitewashed cube with a flat roof: a pale rim round a floor of clay plaster.
function whlCube(K: WhlKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c = K.wall, parts = "fblr") {
  whlBox(K, p0, p1, n0, n1, y0, y1, c, parts + "t", lerpColor(c, WHL_WHITE, 0.6)); whlFine(K, () => sbFlat(K.F, p0 + 0.3, p1 - 0.3, -n1 + 0.3, -n0 - 0.3, y1 + 0.02, K.roof));
}
// A low wall round three sides of a roof terrace, or only those that `sides` names.
function whlRim(K: WhlKit, p0: number, p1: number, n0: number, n1: number, y: number, c = K.wall, sides = "flr", h = 0.75) {
  const t = 0.24; if (sides.includes("f")) { whlBox(K, p0, p1, n0, n0 + t, y, y + h, c, "f"); whlFine(K, () => whlBox(K, p0, p1, n0, n0 + t, y, y + h, c, "blrt", WHL_WHITE)); }
  for (const [q, p] of [["l", p0], ["r", p1 - t]] as const) if (sides.includes(q)) { whlBox(K, p, p + t, n0 + t, n1, y, y + h, c, q); whlFine(K, () => whlBox(K, p, p + t, n0 + t, n1, y, y + h, c, (q === "l" ? "r" : "l") + "t" + (sides.includes("f") ? "" : "f"), WHL_WHITE)); }
}
// A triangle that carries the batch's aux, so that it glows after dark, and a level ceiling of it seen from below.
function whlLit(K: WhlKit, p: WhlP, q: WhlP, r: WhlP, h: SbP3, c: number) {
  const F = K.F, P = sbPt(F, p[0], -p[1]), Q = sbPt(F, q[0], -q[1]), R = sbPt(F, r[0], -r[1]), O = sbPt(F, 0, 0), H = sbPt(F, h[0], h[1]);
  K.s.tri(P[0], p[2], P[1], Q[0], q[2], Q[1], R[0], r[2], R[1], c, [H[0] - O[0], h[2], H[1] - O[1]], true);
}
function whlCeil(K: WhlKit, p0: number, p1: number, n0: number, n1: number, y: number) {
  whlFine(K, () => { K.s.aux.set(0, 0, -6); whlLit(K, [p0, n0, y], [p1, n0, y], [p1, n1, y], [0, 0, -1], WHL_WARM); whlLit(K, [p0, n0, y], [p1, n1, y], [p0, n1, y], [0, 0, -1], WHL_WARM); K.s.aux.set(0, 0, -1); });
}
// A wall of glass on the front at n, `count` panes between bars.
function whlPanes(K: WhlKit, p0: number, p1: number, n: number, y0: number, y1: number, count = Math.max(2, Math.round((p1 - p0) / 1.3)), bar = WHL_WHITE, side = 0) {
  if (p1 - p0 < 0.3 || y1 - y0 < 0.3) return; const F = whlSide(K, side, n), m = p1 - p0 > 3 ? 2 : 1, q = (p1 - p0) / m;
  for (let i = 0; i < m; i++) { const [gu, gv, gt] = WHL_PANES[hash2(K.cell, K.seed, 3, 8) < 0.6 ? 0 : 1]; sbQ(F, p0 + q * i, p0 + q * (i + 1), 0.03, y0, y1, 0xffffff, gt, K.cell++ + gu, 0, gv, 0); }
  whlFine(K, () => { for (let i = 1; i < count; i++) { const p = p0 + (p1 - p0) * i / count; sbQ(F, p - 0.04, p + 0.04, 0.05, y0, y1, bar); } });
}
// The line of an arch from (a, y) to (b, y) in N stretches.
const whlBow = (a: number, b: number, y: number, rise = (b - a) / 2, N = 4): [number, number][] => Array.from({ length: N + 1 }, (_, i) => [(a + b) / 2 - Math.cos(i / N * Math.PI) * (b - a) / 2, y + Math.sin(i / N * Math.PI) * rise]);
// An upright shape on a side under such a line, `o` proud of it: a flat colour, or glass.
function whlPanel(K: WhlKit, F: SbFace, t0: number, t1: number, y0: number, line: WhlLine, o: number, c: number | null) {
  const y = line[0][1], fan = (f: (a: SbP3, b: SbP3, d: SbP3) => void) => { for (let i = 1; i + 1 < line.length; i++) f([line[0][0], o, y], [line[i][0], o, line[i][1]], [line[i + 1][0], o, line[i + 1][1]]); };
  if (c !== null) { if (y - y0 > 0.02) sbQ(F, t0, t1, o, y0, y, c); fan((a, b, e) => sbTri(F, a, b, e, [0, 1, 0], c)); return; }
  const [gu, gv, gt] = WHL_PANES[1], u = K.cell++ + gu, O = sbPt(F, 0, 0), H = sbPt(F, 0, 1); if (y - y0 > 0.02) sbQ(F, t0, t1, o, y0, y, 0xffffff, gt, u, 0, gv, 0);
  K.s.aux.set(u, gv, gt); fan((a, b, e) => { const [A, B, E] = [a, b, e].map((q) => sbPt(F, q[0], q[1])); K.s.tri(A[0], a[2], A[1], B[0], b[2], B[1], E[0], e[2], E[1], 0xffffff, [H[0] - O[0], 0, H[1] - O[1]], true); }); K.s.aux.set(0, 0, -1);
}
// A window about t on a side, `h` m to either side: "shut" has blue shutters, "arch" a round head, and "slot" is bare. 2 triangles from afar.
type WhlHead = "shut" | "arch" | "slot";
function whlWin(K: WhlKit, side: number, pos: number, t: number, h: number, y0: number, y1: number, head: WhlHead = "shut", wall = K.wall) {
  const F = whlSide(K, side, pos), rim = shade(wall, 0.74); if (h < 0.15 || y1 - y0 < 0.3) return;
  if (head === "arch") { const r = Math.min(h, (y1 - y0) * 0.6), y = y1 - r; whlFine(K, () => whlPanel(K, F, t - h - 0.13, t + h + 0.13, y0 - 0.08, whlBow(t - h - 0.13, t + h + 0.13, y, r + 0.13), 0.02, rim)); whlPanel(K, F, t - h, t + h, y0, whlBow(t - h, t + h, y, r, 3), 0.04, null); }
  else { const [gu, gv, gt] = WHL_PANES[1]; sbQ(F, t - h, t + h, 0.04, y0, y1, 0xffffff, gt, K.cell++ + gu, 0, gv, 0); whlFine(K, () => { sbQ(F, t - h - 0.09, t + h + 0.09, 0.02, y0 - 0.09, y1 + 0.09, rim); if (head === "shut") for (const k of [-1, 1]) sbQ(F, t + k * h * 1.5 + k * 0.05 - h * 0.5, t + k * h * 1.5 + k * 0.05 + h * 0.5, 0.06, y0 - 0.04, y1 + 0.04, K.blue); }); }
  if (h > 0.4) whlFine(K, () => sbQ(F, t - 0.035, t + 0.035, 0.055, y0, y1 - 0.06, side === 0 ? K.blue : WHL_WHITE));
}
// `count` of them evenly over p0..p1 of a front.
function whlWins(K: WhlKit, p0: number, p1: number, n: number, count: number, y0: number, y1: number, head: WhlHead = "shut", h = 0.42, wall = K.wall) { const q = (p1 - p0) / count; for (let i = 0; i < count; i++) whlWin(K, 0, n, p0 + q * (i + 0.5), Math.min(h, q * (head === "shut" ? 0.2 : 0.36)), y0, y1, head, wall); }
// The pathway's door, and one from a room to its terrace, which is blue, may have a round head and is seen from afar.
function whlDoor(K: WhlKit, side: number, pos: number, t: number, y: number) { const F = whlSide(K, side, pos); whlFine(K, () => { sbQ(F, t - 0.72, t + 0.72, 0.03, y, y + 2.36, WHL_WHITE); sbQ(F, t - 0.52, t + 0.52, 0.05, y, y + 2.14, K.blue); for (const [p, q] of [[0.2, 0.95], [1.15, 1.94]]) sbQ(F, t - 0.34, t + 0.34, 0.065, y + p, y + q, shade(K.blue, 0.72)); }); }
function whlGarden(K: WhlKit, n: number, t: number, y = K.P, round = false, side = 0) {
  const F = whlSide(K, side, n), [gu, gv, gt] = WHL_PANES[0]; if (round) whlPanel(K, F, t - 0.5, t + 0.5, y + 0.03, whlBow(t - 0.5, t + 0.5, y + 1.75, 0.5), 0.04, K.blue); else sbQ(F, t - 0.5, t + 0.5, 0.04, y + 0.03, y + 2.1, K.blue);
  whlFine(K, () => sbQ(F, t - 0.3, t + 0.3, 0.06, y + 0.9, y + 1.8, 0xffffff, gt, K.cell++ + gu, 0, gv, 0));
}
// What every house has at its back and its ends: the door, a window on either side of it, and a window in each end wall (`e0`, `e1`: how far in it stands, below 0: none) between n0 and the back.
function whlRest(K: WhlKit, e0: number, e1: number, n0: number, c = K.wall, back0 = 0.3, back1 = back0) {
  const { P, up, n1, w } = K, y = P + 0.95, q = n0 + (n1 - n0) * (0.35 + 0.2 * K.M(20)); whlDoor(K, 3, K.d - n1, up, P);
  if (e0 >= 0) whlWin(K, 1, e0, q, 0.4, y, y + 1.15, "slot", c); if (e1 >= 0) whlWin(K, 2, e1, n1 + n0 - q, 0.4, y, y + 1.15, "slot", c);
  whlFine(K, () => { for (const t of [up - 2.3, up + 2.3]) if (t - 0.7 > back0 && t + 0.7 < w - back1) whlWin(K, 3, K.d - n1, t, 0.36, y, y + 1.1, "slot", c); });
}
// A window in the back or in an end of an upper room, drawn only near by.
const whlEye = (K: WhlKit, side: number, pos: number, t: number, y: number, h = 0.36, tall = 1.1, c = K.wall) => whlFine(K, () => whlWin(K, side, pos, t, h, y, y + tall, "slot", c));

// ---- vaults, domes, mills and roofs ----------------------------------------------------------------------
// A round or square thing about (p, n), its half-width r at each height y of `prof`, with N sides, one of them square to the front. Each stretch has its own colour. `half` leaves out the sides that look into the hill.
function whlTurn(K: WhlKit, p: number, n: number, prof: WhlLine, N: number, c: number | readonly number[], half = false) {
  const at = (i: number, r: number, y: number): SbP3 => { const a = Math.PI / 2 + (i - 0.5) / N * Math.PI * 2, q = r / Math.cos(Math.PI / N); return [p + Math.cos(a) * q, -n + Math.sin(a) * q, y]; };
  for (let i = 0; i < N; i++) { const a = Math.PI / 2 + i / N * Math.PI * 2, h: SbP3 = [Math.cos(a), Math.sin(a), 0]; if (half && h[1] < -0.35) continue; for (let j = 0; j + 1 < prof.length; j++) { const [r, y] = prof[j], [q, z] = prof[j + 1], C = typeof c === "number" ? c : c[j % c.length], H: SbP3 = [h[0] * (z - y), h[1] * (z - y), r - q]; if (q < 0.01) sbTri(K.F, at(i, r, y), at(i + 1, r, y), [p, -n, z], H, C); else if (r < 0.01) sbTri(K.F, [p, -n, y], at(i, q, z), at(i + 1, q, z), H, C); else sbSlope(K.F, at(i, r, y), at(i + 1, r, y), at(i + 1, q, z), at(i, q, z), H, C); } }
}
// A window on its side `i` (0 looks to the front, 1 and -1 to either side of it) over the middle `k` of that side, where it is r wide.
function whlTurnWin(K: WhlKit, p: number, n: number, r: number, N: number, i: number, y0: number, y1: number, k = 0.5, c: number | null = null) {
  const a = Math.PI / 2 + i / N * Math.PI * 2, u = Math.cos(a), v = Math.sin(a), t = k * r * Math.tan(Math.PI / N), R = r + 0.04, [gu, gv, gt] = WHL_PANES[1];
  const wall = (R: number, t: number, y0: number, y1: number, c: number, glass = false) => sbWall(K.F, p + u * R - v * t, -n + v * R + u * t, p + u * R + v * t, -n + v * R - u * t, u, v, y0, y1, c, ...(glass ? [gt, K.cell++ + gu, 0, gv, 0] as const : []));
  if (c !== null) wall(R, t, y0, y1, c); else { wall(R, t, y0, y1, 0xffffff, true); whlFine(K, () => wall(R - 0.02, t + 0.1, y0 - 0.1, y1 + 0.1, K.blue)); }
}
// A dome of radius r on a drum of N sides from y0 to y: blue on white, with a point on top. `h` is its height as a share of r, and `half` leaves out the drum's sides that look into the hill.
function whlDome(K: WhlKit, p: number, n: number, r: number, y0: number, y: number, c = K.blue, N = 8, h = 1, drum = K.wall, half = false) {
  whlTurn(K, p, n, [[r, y0], [r, y]], N, drum, half); if (r > 1.4) whlFine(K, () => { whlTurn(K, p, n, [[r + 0.12, y - 0.18], [r + 0.12, y + 0.02]], N, WHL_WHITE); whlTurn(K, p, n, [[r + 0.12, y + 0.02], [r - 0.1, y + 0.03]], N, WHL_WHITE); });
  whlTurn(K, p, n, r > 1.8 ? [[r * 0.98, y], [r * 0.86, y + r * h * 0.48], [r * 0.52, y + r * h * 0.84], [0, y + r * h]] : [[r * 0.98, y], [r * 0.7, y + r * h * 0.68], [0, y + r * h]], N, c); whlFine(K, () => whlTurn(K, p, n, [[0.13, y + r * h - 0.08], [0, y + r * h + 0.6]], 4, WHL_WHITE));
}
// A barrel vault from its springing at y, over p0..p1 and n0..n1, running in from the front ("n") or along it ("p"). `ends` draws the walls under its two ends: "f" the first and "b" the last.
function whlVault(K: WhlKit, along: "n" | "p", p0: number, p1: number, n0: number, n1: number, y: number, c = WHL_WHITE, wall = K.wall, rise?: number, ends = "fb", N = (along === "n" ? p1 - p0 : n1 - n0) < 4 ? 5 : 6) {
  const F = K.F, x = along === "n", l = whlBow(x ? p0 : n0, x ? p1 : n1, y, rise, N), a = x ? n0 : p0, b = x ? n1 : p1, at = (i: number, q: number): SbP3 => x ? [l[i][0], -q, l[i][1]] : [q, -l[i][0], l[i][1]], mid = (l[0][0] + l[N][0]) / 2;
  for (let i = 0; i < N; i++) { const h = (l[i][0] + l[i + 1][0]) / 2 - mid, u = Math.max(0.02, (l[i][1] + l[i + 1][1]) / 2 - y); sbSlope(F, at(i, a), at(i + 1, a), at(i + 1, b), at(i, b), x ? [h, 0, u] : [0, -h, u], c); }
  for (const [e, q, k] of [["f", a, x ? 1 : -1], ["b", b, x ? -1 : 1]] as const) if (ends.includes(e)) for (let i = 1; i < N; i++) sbTri(F, at(0, q), at(i, q), at(i + 1, q), x ? [0, k, 0] : [k, 0, 0], wall);
}
// A raised band round such a vault's end on the front at n.
const whlHoop = (K: WhlKit, p0: number, p1: number, n: number, y: number, rise = (p1 - p0) / 2, c = WHL_WHITE, t = 0.2) => whlFine(K, () => { const N = p1 - p0 < 4 ? 5 : 6, l = whlBow(p0, p1, y, rise, N), g = whlBow(p0 + t, p1 - t, y, rise - t, N), o = 0.07 - n; for (let i = 0; i < N; i++) sbSlope(K.F, [l[i][0], o, l[i][1]], [l[i + 1][0], o, l[i + 1][1]], [g[i + 1][0], o, g[i + 1][1]], [g[i][0], o, g[i][1]], [0, 1, 0], c); });
// A mill: a round white tower from y0 to y under a cone of thatch. `sails` hangs its wheel, which stands still, on the front.
function whlMill(K: WhlKit, p: number, n: number, r: number, y0: number, y: number, sails: boolean, h = r * 1.15, N = 8) {
  const top = r * 0.86; whlTurn(K, p, n, [[r, y0], [top, y]], N, K.wall === WHL_WHITE ? K.wall : lerpColor(K.wall, WHL_WHITE, 0.5)); whlTurn(K, p, n, [[top + 0.3, y - 0.12], [0, y + h]], N, WHL_REED);
  whlFine(K, () => { whlTurn(K, p, n, [[top + 0.02, y - 0.13], [top + 0.3, y - 0.12]], N, shade(WHL_REED, 0.55)); });
  if (!sails) return; const o = -(n - top - 0.62), Y = y - 0.15, R = Math.min(2.5, p - 0.05, K.w - p - 0.05), F = K.F;
  whlFine(K, () => { whlBox(K, p - 0.09, p + 0.09, -o - 0.1, n - top + 0.2, Y - 0.09, Y + 0.09, WHL_WOOD, "flrt");
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + 0.2, u = Math.cos(a), v = Math.sin(a), k = 0.045, e = a + 0.55, B: SbP3 = [p + u * R, o, Y + v * R]; for (const q of [1, -1]) { sbTri(F, [p - v * k, o, Y + u * k], [p + v * k, o, Y - u * k], B, [0, q, 0], WHL_WOOD); if (i % 2) sbTri(F, [p + u * R * 0.25, o + 0.01 * q, Y + v * R * 0.25], [B[0], o + 0.01 * q, B[2]], [p + Math.cos(e) * R * 0.72, o + 0.01 * q, Y + Math.sin(e) * R * 0.72], [0, q, 0], WHL_WHITE); } } });
}
// A roof of clay tiles behind a pediment: its front's triangle over p0..p1 at n0, from y up, between raking bands.
function whlPediment(K: WhlKit, p0: number, p1: number, n0: number, n1: number, y: number, rise: number, c: number, eye = true) {
  const F = K.F, m = (p0 + p1) / 2, e = 0.22, k = rise / (m - p0), f = n0 - 0.2, g = n1 + 0.1, t = 0.1, lo = y - e * k + t, hi = y + rise + t; sbTri(F, [p0, -n0, y], [p1, -n0, y], [m, -n0, y + rise], [0, 1, 0], c); sbTri(F, [p0, -n1, y], [p1, -n1, y], [m, -n1, y + rise + t - 0.02], [0, -1, 0], c);
  for (const [q, h] of [[p0 - e, -1], [p1 + e, 1]] as const) {
    sbSlope(F, [q, -f, lo], [m, -f, hi], [m, -g, hi], [q, -g, lo], [h, 0, 1], h < 0 ? WHL_CLAY : shade(WHL_CLAY, 0.94));
    whlFine(K, () => { sbSlope(F, [q, -f, lo - 0.34], [m, -f, hi - 0.34], [m, -f, hi], [q, -f, lo], [0, 1, 0], WHL_WHITE); sbSlope(F, [q, -f, lo - 0.34], [m, -f, hi - 0.34], [m, -n0, hi - 0.34], [q, -n0, lo - 0.34], [-h, 0, -1], shade(WHL_WHITE, 0.7)); sbWall(F, q, -f, q, -g, h, 0, lo - 0.14, lo, shade(WHL_CLAY, 0.7)); sbSlope(F, [q, -g, lo - 0.26], [m, -g, hi - 0.26], [m, -g, hi], [q, -g, lo], [0, -1, 0], WHL_WHITE); });
  }
  whlFine(K, () => { whlBox(K, p0 - 0.1, p1 + 0.1, n0 - 0.16, n0, y - 0.22, y, WHL_WHITE, "flrtu"); if (eye) { const r = Math.min(0.42, rise * 0.24), q = y + rise * 0.38; whlPanel(K, whlSide(K, 0, n0), m - r, m + r, q, whlBow(m - r, m + r, q, r), 0.03, null); whlPanel(K, whlSide(K, 0, n0), m - r, m + r, q, whlBow(m - r, m + r, q, -r), 0.03, null); } });
}
// A hipped roof of clay tiles over a room.
function whlHip(K: WhlKit, p0: number, p1: number, n0: number, n1: number, y: number, rise: number, r: number) {
  const a = p0 - 0.24, b = p1 + 0.24, f = n0 - 0.3, g = n1 + 0.1, m = (a + b) / 2, k = (f + g) / 2, th = 0.16, F = K.F, A = (p: number, n: number): SbP3 => [p, -n, y + th], L: SbP3 = [m - r / 2, -k, y + th + rise], R: SbP3 = [m + r / 2, -k, y + th + rise];
  whlSlim(K, a, b, f, g, y, y + th, WHL_WHITE, "f", "blru"); sbSlope(F, A(a, f), A(b, f), R, L, [0, 1, 1], WHL_CLAY); sbSlope(F, A(a, g), A(b, g), R, L, [0, -1, 1], shade(WHL_CLAY, 0.92)); sbTri(F, A(a, f), A(a, g), L, [-1, 0, 1], shade(WHL_CLAY, 1.05)); sbTri(F, A(b, f), A(b, g), R, [1, 0, 1], shade(WHL_CLAY, 0.96));
}
// A shade of reeds on white posts that stand on y0, its top at y. `posts` lists where along its front they stand.
function whlReeds(K: WhlKit, p0: number, p1: number, n0: number, n1: number, y0: number, y: number, posts: readonly number[], post = WHL_WHITE) {
  whlBox(K, p0, p1, n0, n1, y - 0.14, y, WHL_REED, "ft"); whlFine(K, () => { whlBox(K, p0, p1, n0, n1, y - 0.14, y, WHL_REED, "blr"); const m = Math.max(3, Math.round((p1 - p0) / 0.8)); for (let i = 0; i < m; i++) { const p = p0 + (p1 - p0) * (i + 0.5) / m; sbFlat(K.F, p - 0.11, p + 0.11, -n1 + 0.04, -n0 - 0.04, y + 0.02, shade(WHL_REED, i % 2 ? 0.72 : 1.16)); } });
  whlCeil(K, p0, p1, n0, n1, y - 0.14); for (const p of posts) whlSlim(K, p - 0.11, p + 0.11, n0 + 0.12, n0 + 0.34, y0, y - 0.14, post, "f", "blr");
}

// ---- what grows and what hangs ---------------------------------------------------------------------------
// Blossom that tumbles down a front from (t, y), `k` its size: a ragged patch and a lighter one on it.
const WHL_SPRAY: WhlLine = [[-1.25, -0.02], [-0.7, 0.2], [0, 0.12], [0.6, 0.24], [1.1, 0.04], [0.95, -0.42], [0.62, -0.5], [0.5, -1.55], [0.08, -0.62], [-0.3, -1.05], [-0.62, -0.42], [-1, -0.3]];
const whlBloom = (K: WhlKit, n: number, t: number, y: number, k = 1, c = K.bloom) => whlFine(K, () => { const F = whlSide(K, 0, n), l = WHL_SPRAY.map(([q, z]): SbP3 => [t + q * k, 0.1, y + z * k]); l.forEach((q, i) => sbTri(F, q, l[(i + 1) % l.length], [t, 0.1, y - 0.12 * k], [0, 1, 0], shade(c, [1, 0.9, 1.06][i % 3]))); });
// A pot of clay with a plant.
const whlPot = (K: WhlKit, p: number, n: number, y: number, k = 1) => whlFine(K, () => { whlTurn(K, p, n, [[0.17 * k, y], [0.27 * k, y + 0.5 * k]], 4, WHL_CLAY); whlTurn(K, p, n, [[0.38 * k, y + 0.42 * k], [0, y + 1.4 * k]], 4, WHL_LEAF); });
// A line of washing between two poles.
function whlWash(K: WhlKit, p0: number, p1: number, n: number, y: number) {
  whlFine(K, () => { const F = K.F, cs = [WHL_WHITE, K.blue, 0xf0b23c, 0xe58a78]; for (const p of [p0, p1]) whlBox(K, p - 0.04, p + 0.04, n - 0.04, n + 0.04, y, y + 1.75, WHL_WOOD, "fb"); const m = Math.max(2, Math.floor((p1 - p0) / 0.75)), q = (p1 - p0) / m; for (let i = 0; i < m; i++) { const t = p0 + q * (i + 0.18), c = cs[Math.floor(hash2(i, K.seed, 9, 2) * 4)], h = 0.6 + 0.5 * hash2(i, K.seed, 7, 2); for (const k of [1, -1]) sbWall(F, t, -n, t + q * 0.66, -n, 0, k, y + 1.65 - h, y + 1.65, c); } });
}
const whlParasol = (K: WhlKit, p: number, n: number, y: number, c = K.M(12) < 0.5 ? K.blue : 0xf0b23c) => whlFine(K, () => { whlBox(K, p - 0.04, p + 0.04, n - 0.04, n + 0.04, y, y + 2, WHL_WOOD, "flrb"); whlTurn(K, p, n, [[1.15, y + 1.9], [0, y + 2.45]], 6, c); whlTurn(K, p, n, [[0, y + 1.92], [1.15, y + 1.9]], 6, shade(c, 0.7)); });
// A chimney like a little tower: a white shaft, a dark neck and a cap.
function whlStack(K: WhlKit, p: number, n: number, y0: number, y1: number, r = 0.32) { whlBox(K, p - r, p + r, n - r, n + r, y0, y1, WHL_WHITE, "fblrt"); whlFine(K, () => { whlBox(K, p - r * 0.6, p + r * 0.6, n - r * 0.6, n + r * 0.6, y1, y1 + 0.28, WHL_DARK); whlBox(K, p - r - 0.08, p + r + 0.08, n - r - 0.08, n + r + 0.08, y1 + 0.28, y1 + 0.42, WHL_WHITE, "flrbt"); }); }

// ---- arches, stairs, terraces and foundations --------------------------------------------------------------
// A flight of white steps from (pa, y0) up to (pb, y1), between n0 and n1. It is solid, with a dark arch under its high end where there is room. `free`: no wall stands behind it, so that it has a back.
function whlStair(K: WhlKit, pa: number, pb: number, n0: number, n1: number, y0: number, y1: number, c = K.wall, arch = true, free = false) {
  const F = K.F, k = Math.sign(pb - pa), l = Math.abs(pb - pa), m = Math.max(3, Math.round((y1 - y0) / 0.41)), r = (y1 - y0) / m, q = (pb - pa) / m;
  sbTri(F, [pa, -n0, y0], [pb, -n0, y0], [pb, -n0, y1], [0, 1, 0], c); sbSlope(F, [pa, -n0, y0], [pb, -n0, y1], [pb, -n1, y1], [pa, -n1, y0], [-k, 0, 1], WHL_CREAM); sbWall(F, pb, -n0, pb, -n1, k, 0, y0, y1, c);
  whlFine(K, () => { if (free) sbTri(F, [pa, -n1, y0], [pb, -n1, y0], [pb, -n1, y1], [0, -1, 0], shade(c, 0.86)); for (let i = 0; i < m; i++) { const p = pa + q * i, y = y0 + r * i; sbTri(F, [p, -n0, y], [p, -n0, y + r], [p + q, -n0, y + r], [0, 1, 0], c); sbWall(F, p, -n0, p, -n1, -k, 0, y, y + r, shade(c, 0.86)); sbFlat(F, Math.min(p, p + q), Math.max(p, p + q), -n1, -n0, y + r, WHL_WHITE); } if (arch && l > 2.4) { const h = Math.min(0.62, l * 0.17), t = pb - k * (h + 0.3); whlPanel(K, whlSide(K, 0, n0), t - h, t + h, y0 + 0.03, whlBow(t - h, t + h, y0 + 0.95, h), 0.03, WHL_DARK); } });
}
// A wall with `count` open arches over p0..p1 at n, `th` deep: they spring at ys, and it reaches y1.
function whlArcade(K: WhlKit, p0: number, p1: number, n: number, y0: number, ys: number, y1: number, count: number, c = K.wall, k = 0.42, th = 0.4, ends = "lr") {
  const F = whlSide(K, 0, n), bay = (p1 - p0 - k) / count, rise = Math.min((bay - k) / 2, y1 - ys - 0.2), b = -th;
  for (let i = 0; i <= count; i++) { const p = p0 + bay * i; sbQ(F, p, p + k, 0, y0, y1, c); whlFine(K, () => { if (i) sbWall(F, p, 0, p, b, -1, 0, y0, ys, shade(c, 0.86)); if (i < count) sbWall(F, p + k, 0, p + k, b, 1, 0, y0, ys, shade(c, 0.86)); }); }
  for (let i = 0; i < count; i++) {
    const l = whlBow(p0 + bay * i + k, p0 + bay * (i + 1), ys, rise), at = (j: number): SbP3 => [l[j][0], 0, l[j][1]], L: SbP3 = [l[0][0], 0, y1], R: SbP3 = [l[4][0], 0, y1]; for (const [A, B, C] of [[L, at(0), at(1)], [L, at(1), at(2)], [L, at(2), R], [R, at(2), at(3)], [R, at(3), at(4)]]) sbTri(F, A, B, C, [0, 1, 0], c);
    whlFine(K, () => { for (let j = 0; j < 4; j++) { const [p, y] = l[j], [q, z] = l[j + 1]; sbSlope(F, [p, 0, y], [q, 0, z], [q, b, z], [p, b, y], [(p + q) / 2 < (l[0][0] + l[4][0]) / 2 ? 1 : -1, 0, -1], shade(c, 0.7)); } });
  }
  for (const [p, h, e] of [[p0, -1, "l"], [p1, 1, "r"]] as const) if (ends.includes(e)) sbWall(F, p, 0, p, b, h, 0, y0, y1, c);
}
// A terrace over p0..p1 from the wall at n1 out over the slope, on corbels, with a parapet: "wall" is white with a row of openings, "iron" a blue railing, "balls" low piers with a bar between, "glass" a sheet of sea glass.
type WhlRail = "wall" | "iron" | "piers" | "glass" | "none";
function whlDeck(K: WhlKit, p0: number, p1: number, n1: number, rail: WhlRail, c = K.wall, y = K.P, out = K.out) {
  const F = K.F, f = 0.04 - out, th = 0.24, g = f + 0.2, v = y + 0.02, z = y + 0.88; whlSlim(K, p0, p1, f, n1, y - th, v, WHL_WHITE, "ft", "lru", K.roof);
  if (out > 0.3) whlFine(K, () => { const m = Math.max(3, Math.round((p1 - p0) / 3)), o = 0.1 - f - 0.2; for (const p of K.piers ?? Array.from({ length: m }, (_, i) => p0 + 0.15 + (p1 - p0 - 0.6) * i / (m - 1))) { if (K.walk && Math.abs(p + 0.15 - K.dn) < 1.1) continue; sbSlope(F, [p, -0.17, y - 1], [p + 0.3, -0.17, y - 1], [p + 0.3, o, y - th], [p, o, y - th], [0, 1, -1], shade(WHL_WHITE, 0.92)); for (const [q, k] of [[p, -1], [p + 0.3, 1]] as const) sbTri(F, [q, -0.17, y - 1], [q, -0.17, y - th], [q, o, y - th], [k, 0, 0], shade(WHL_WHITE, 0.86)); } });
  if (rail === "none") return;
  if (rail === "wall") {
    whlBox(K, p0, p1, f, g, v, z, c, "f"); whlFine(K, () => { whlBox(K, p0, p1, f, g, v, z, c, "bt", WHL_WHITE); for (const [p, e] of [[p0, "l"], [p1 - 0.2, "r"]] as const) whlBox(K, p, p + 0.2, g, n1, v, z, c, "lrt", WHL_WHITE); sbWall(F, p0, -f, p0, -g, -1, 0, v, z, c); sbWall(F, p1, -f, p1, -g, 1, 0, v, z, c);
      const m = Math.round((p1 - p0) / 1.25), q = (p1 - p0) / m, tri = K.M(13) < 0.5; for (let i = 0; i < m; i++) { const t = p0 + q * (i + 0.5); if (tri) sbTri(F, [t - 0.24, 0.02 - f, y + 0.28], [t + 0.24, 0.02 - f, y + 0.28], [t, 0.02 - f, y + 0.66], [0, 1, 0], shade(c, 0.5)); else sbQ(F, t - 0.16, t + 0.16, 0.02 - f, y + 0.3, y + 0.64, shade(c, 0.5)); } });
  } else if (rail === "glass") { whlBox(K, p0 + 0.05, p1 - 0.05, f + 0.05, f + 0.07, v, z - 0.05, 0x9fd0d4, "f"); whlFine(K, () => { whlBox(K, p0 + 0.05, p1 - 0.05, f + 0.05, f + 0.07, v, z - 0.05, 0x9fd0d4, "b"); whlBox(K, p0, p1, f + 0.02, f + 0.1, z - 0.05, z + 0.02, WHL_WHITE, "fbt"); for (const [p, e] of [[p0, "l"], [p1 - 0.08, "r"]] as const) whlBox(K, p, p + 0.08, f + 0.1, n1, z - 0.05, z + 0.02, WHL_WHITE, e + "t"); }); }
  else if (rail === "piers") { const m = Math.max(3, Math.round((p1 - p0) / 2)), q = (p1 - p0 - 0.34) / m; for (let i = 0; i <= m; i++) whlSlim(K, p0 + q * i, p0 + q * i + 0.34, f, f + 0.3, v, z, c, "f", "blrt", WHL_WHITE); whlFine(K, () => { for (const h of [0.42, 0.7]) whlBox(K, p0 + 0.1, p1 - 0.1, f + 0.12, f + 0.18, y + h, y + h + 0.07, K.blue, "fbt"); for (const [p, e] of [[p0 + 0.1, "l"], [p1 - 0.17, "r"]] as const) whlBox(K, p, p + 0.07, f + 0.3, n1, y + 0.7, y + 0.77, K.blue, e + "t"); }); }
  else { const n = Math.max(4, Math.round((p1 - p0) / 0.8)), q = (p1 - p0 - 0.07) / n; whlBox(K, p0, p1, f, f + 0.08, z - 0.09, z, K.blue, "f"); whlFine(K, () => { whlBox(K, p0, p1, f, f + 0.08, z - 0.09, z, K.blue, "bt"); for (let i = 0; i <= n; i++) sbQ(F, p0 + q * i, p0 + q * i + 0.07, -f - 0.03, y + 0.02, z - 0.09, K.blue); for (const [p, e] of [[p0, "l"], [p1 - 0.08, "r"]] as const) whlBox(K, p, p + 0.08, f + 0.08, n1, z - 0.09, z, K.blue, e + "t"); }); }
}
// The foundation from the ground to the floor: "arches" has a row of deep arches with cellar lights in some, "stone" courses of rubble, "piers" leaning buttresses, and "foot" a painted foot and a band of dovecote holes.
type WhlFoot = "arches" | "stone" | "piers" | "foot";
function whlBase(K: WhlKit, kind = (["arches", "stone", "piers", "foot"] as const)[Math.floor(K.M(7) * 4)], c = kind === "stone" ? K.stone : lerpColor(K.wall, 0xe2d3b4, kind === "foot" ? 0.1 : 0.45)) {
  const { P, w, d, dn, F } = K, y = P - 0.02, a = 0.08, b = w - 0.08, f = kind === "piers" ? 0.5 : 0.16, runs = K.walk ? [[a, dn - 0.95], [dn + 0.95, b]] : [[a, b]], lo = Math.min(0.45, P * 0.3); whlBox(K, a, b, f, d - 0.08, 0, y, c, "flrbt", K.roof);
  for (const [t0, t1] of runs) {
    const l = t1 - t0, S = whlSide(K, 0, f); if (l < 1) continue;
    if (kind === "arches") { const m = Math.max(1, Math.round(l / 2.8)), q = l / m, h = Math.min(q * 0.34, 1), r = Math.min(h, (y - 0.3 - lo) * 0.62), ys = y - 0.42 - r; K.piers ??= []; if (q > 1.8) for (let i = 0; i <= m; i++) K.piers.push(Math.max(a + 0.02, Math.min(b - 0.32, t0 + q * i - 0.15))); for (let i = 0; i < m; i++) { const p = t0 + q * (i + 0.5), light = hash2(i, K.seed, t0 > 1 ? 7 : 6, 41) < 0.35; whlFine(K, () => { whlPanel(K, S, p - h - 0.16, p + h + 0.16, lo - 0.1, whlBow(p - h - 0.16, p + h + 0.16, ys, r + 0.16), 0.02, WHL_WHITE); whlPanel(K, S, p - h, p + h, lo, whlBow(p - h, p + h, ys, r), 0.035, light ? null : i % 2 ? K.blue : WHL_DARK); }); } }
    else if (kind === "piers") { const m = Math.max(2, Math.round(l / 2.6) + 1), u = 0.6, z = y - 0.28; for (let i = 0; i < m; i++) { const p = t0 + (l - u) * i / (m - 1); whlFine(K, () => { sbSlope(F, [p, -0.03, 0], [p + u, -0.03, 0], [p + u, -0.42, z], [p, -0.42, z], [0, 1, 0.1], WHL_WHITE); for (const [q, k] of [[p, -1], [p + u, 1]] as const) sbSlope(F, [q, -0.03, 0], [q, -0.5, 0], [q, -0.5, z], [q, -0.42, z], [k, 0, 0], shade(WHL_WHITE, 0.84)); sbFlat(F, p, p + u, -0.5, -0.42, z, WHL_WHITE); }); } }
    else if (kind === "foot") whlFine(K, () => { sbQ(S, t0, t1, 0.02, 0, lo + 0.25, K.blue); if (y > 1.9) { const m = Math.max(2, Math.round(l / 0.9)), q = l / m; for (let i = 0; i < m; i++) sbTri(S, [t0 + q * (i + 0.24), 0.02, y - 0.95], [t0 + q * (i + 0.76), 0.02, y - 0.95], [t0 + q * (i + 0.5), 0.02, y - 0.5], [0, 1, 0], shade(c, 0.5)); } });
    else whlRubble(K, S, t0, t1, 0.15, y - 0.3, c);
  }
  if (K.walk) whlDoor(K, 0, f, dn, 0);
}
// Stones of two shades scattered in the courses of a wall.
function whlRubble(K: WhlKit, S: SbFace, t0: number, t1: number, y0: number, y1: number, c: number) { whlFine(K, () => { const m = Math.max(1, Math.round((y1 - y0) / 0.62)), h = (y1 - y0) / m; for (let j = 0; j < m; j++) { const n = Math.max(1, Math.round((t1 - t0) / 2.4)), q = (t1 - t0) / n; for (let i = 0; i < n; i++) { const u = hash2(i, j, K.seed, 31), t = t0 + q * (i + 0.05 + 0.45 * u); sbQ(S, t, t + 0.45 + 0.4 * u, 0.018, y0 + h * (j + 0.12), y0 + h * (j + 0.8), shade(c, u < 0.5 ? 0.8 : 1.16)); } } }); }
// Rows of pierced triangles, diamonds or squares on a side, as a dovecote has them. The first row is seen from afar.
function whlPierce(K: WhlKit, side: number, pos: number, t0: number, t1: number, y0: number, y1: number, c = K.wall, k = 0.72, kind = Math.floor(K.M(14) * 3)) {
  const F = whlSide(K, side, pos), n = Math.max(2, Math.round((t1 - t0) / k)), q = (t1 - t0) / n, m = Math.max(1, Math.round((y1 - y0) / 0.62)), h = (y1 - y0) / m, C = shade(c, 0.42), up = (t: number, a: number, b: number, o: number) => sbTri(F, [t - o, 0.03, a], [t + o, 0.03, a], [t, 0.03, b], [0, 1, 0], C);
  const row = (j: number) => { const y = y0 + h * j; if (kind === 2 && j % 2) { sbQ(F, t0 + 0.1, t1 - 0.1, 0.03, y + h * 0.38, y + h * 0.52, C); return; } for (let i = 0; i < n; i++) { const t = t0 + q * (i + 0.5); if (kind === 1 && j % 2 === 0) { up(t, y + h * 0.45, y + h * 0.92, q * 0.36); up(t, y + h * 0.45, y, q * 0.36); } else if ((i + j) % 2 || kind !== 0) up(t, y + h * 0.12, y + h * 0.82, q * 0.38); else up(t, y + h * 0.82, y + h * 0.12, q * 0.38); } };
  for (let j = 0; j < m; j++) if (j === m - 1 && side === 0) row(j); else whlFine(K, () => row(j));
}
// Little pinnacles along the top of a wall from p0 to p1.
const whlPins = (K: WhlKit, p0: number, p1: number, n: number, y: number, count: number, c = WHL_WHITE) => whlFine(K, () => { for (let i = 0; i < count; i++) { const p = count < 2 ? (p0 + p1) / 2 : p0 + 0.2 + (p1 - p0 - 0.4) * i / (count - 1); whlTurn(K, p, n, [[0.2, y], [0, y + 0.85]], 4, c); } });

// A porch: `count` arches before a room, whose own front wall stands 1.6 m behind them, under one flat roof from n0 to n1.
function whlPorch(K: WhlKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, count: number, c = K.wall) {
  const q = (p1 - p0 - 0.42) / count, n = n0 + 1.6, h = Math.min(0.6, q * 0.22); whlArcade(K, p0, p1, n0, y0, y0 + 1.5, y1, count, c, 0.42, 0.4, ""); whlCube(K, p0, p1, n0, n1, y0, y1, c, "blr"); whlBox(K, p0, p1, n, n1, y0, y1, shade(c, 0.82), "f"); whlCeil(K, p0, p1, n0 + 0.4, n, y1 - 0.1); whlFine(K, () => { for (const [p, h] of [[p0 + 0.02, 1], [p1 - 0.02, -1]]) sbWall(K.F, p, -n0 - 0.02, p, -n, h, 0, y0, y1 - 0.1, shade(c, 0.84)); });
  for (let i = 0; i < count; i++) { const t = p0 + 0.21 + q * (i + 0.5); if (i === count >> 1) whlGarden(K, n, t, y0); else whlWin(K, 0, n, t, h, y0 + 0.7, y0 + 2.1, "slot", shade(c, 0.82)); }
}
// A room of a dovecote: its walls pierced in patterns above y, with pinnacles on its front corners and its back ones.
function whlCote(K: WhlKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, y: number, c = K.wall, pins = 3, parts = "fblr") {
  whlCube(K, p0, p1, n0, n1, y0, y1, c, parts); whlPierce(K, 0, n0, p0 + 0.2, p1 - 0.2, y, y1 - 0.25, c); whlFine(K, () => { whlPierce(K, 1, p0, n0 + 0.25, n1 - 0.25, y1 - 1.45, y1 - 0.25, c); whlPierce(K, 2, K.w - p1, n0 + 0.25, n1 - 0.25, y1 - 1.45, y1 - 0.25, c); sbQ(whlSide(K, 0, n0), p0, p1, 0.05, y - 0.2, y - 0.06, WHL_WHITE); });
  if (pins) { whlPins(K, p0, p1, n0 + 0.22, y1, pins); whlPins(K, p0, p1, n1 - 0.22, y1, 2); }
}
// A thin white slab: a roof or a floor that stands out past its walls.
const whlSlab = (K: WhlKit, p0: number, p1: number, n0: number, n1: number, y: number, th = 0.3, c = WHL_WHITE) => { whlSlim(K, p0, p1, n0, n1, y, y + th, c, "ft", "blru"); whlFine(K, () => sbFlat(K.F, p0 + 0.25, p1 - 0.25, -n1 + 0.25, -n0 - 0.25, y + th + 0.02, K.roof)); };
// A white frame round glass that stands `rec` m back in it.
function whlFrame(K: WhlKit, p0: number, p1: number, n0: number, rec: number, n1: number, y0: number, y1: number, t = 0.36, c = WHL_WHITE, panes?: number) {
  const g = n0 + rec, F = K.F; whlCube(K, p0, p1, n0, n1, y0, y1, c, "blr"); for (const [a, b, y, z] of [[p0, p1, y1 - t, y1], [p0, p1, y0, y0 + t], [p0, p0 + t, y0 + t, y1 - t], [p1 - t, p1, y0 + t, y1 - t]]) sbQ(F, a, b, -n0, y, z, c);
  whlPanes(K, p0 + t, p1 - t, g, y0 + t, y1 - t, panes, WHL_DARK); whlFine(K, () => { sbWall(F, p0 + t, -n0, p0 + t, -g, 1, 0, y0 + t, y1 - t, shade(c, 0.86)); sbWall(F, p1 - t, -n0, p1 - t, -g, -1, 0, y0 + t, y1 - t, shade(c, 0.86)); sbFlat(F, p0 + t, p1 - t, -g, -n0, y0 + t, WHL_CREAM); sbFlat(F, p0, p1, -n1, -n0, y0, shade(c, 0.6), -1); }); whlCeil(K, p0 + t, p1 - t, n0, g, y1 - t);
}
// The foundation and a terrace over the whole front.
const whlHull = (K: WhlKit, D: number, rail: WhlRail, foot?: WhlFoot, c?: number) => { whlBase(K, foot); whlDeck(K, 0.1, K.w - 0.1, D, rail, c); };

// ---- the kinds -------------------------------------------------------------------------------------------
// 0: white cubes one on another, and the stair that climbs them.
function whlCubes(K: WhlKit) {
  const { a, b, m, n1, P, L, E, v, wall } = K, W = b - a, up = lerpColor(wall, WHL_WHITE, 0.7), k = n1 - 0.04, y = P + 0.02;
  if (v === 0) {   // an upper cube at one side, with a shade of reeds beside it
    const D = 2.3, x = a + W * 0.55, s = Math.min(b - 3.7, x); whlHull(K, D, "wall"); whlCube(K, a, b, D, n1, P, L); whlCube(K, a + 0.04, x, 4, k, L, E, up); whlStair(K, b - 0.2, s, D - 1.05, D, y, L);
    whlGarden(K, D, a + 1, P); whlWins(K, a + 1.7, s, D, 1, P + 0.9, P + 2); whlWins(K, a, x, 4, 2, L + 0.9, L + 2.1, "shut", 0.42, up); whlReeds(K, x + 0.02, b - 0.1, 3.9, k, L, L + 2.35, [b - 0.3]); whlGarden(K, K.w - x, 6, L, false, 2); whlStack(K, a + 0.9, k - 0.8, E, E + 1.2); whlRest(K, a, a, D); whlEye(K, 3, K.d - k, a + 1.6, L + 0.9);
  } else if (v === 1) {   // three cubes, each smaller than the one below
    const D = 1.7; whlHull(K, D, "iron"); whlCube(K, a, b, D, n1, P, L); whlCube(K, a + 1.2, b - 1.2, 3.8, k, L, E, up); whlCube(K, m - 1.3, m + 1.3, 5.4, k - 0.5, E, E + 1.9); whlStair(K, b - 0.2, b - 3.7, 2.75, 3.8, L, E, up, true, true); whlWins(K, a, m - 0.8, D, 1, P + 0.9, P + 2.1); whlWins(K, m + 0.8, b, D, 1, P + 0.9, P + 2.1); whlGarden(K, D, m, P, true);
    whlWins(K, a + 1.2, b - 3.7, 3.8, 2, L + 0.9, L + 2.1, "shut", 0.4, up); whlWin(K, 0, 5.4, m, 0.4, E + 0.6, E + 1.5, "arch"); whlWash(K, m + 1.5, b - 1.4, 5.2, E); whlRest(K, a, a, D); for (const t of [m - 1.4, m + 1.4]) whlEye(K, 3, K.d - k, t, L + 0.9); whlBloom(K, D, a + 1, L + 0.1);
  } else if (v === 2) {   // a tall narrow cube and a low one, with the stair between terrace and roof
    const x = a + W * 0.42, D = 3.2; whlHull(K, D, "wall"); whlCube(K, a, x, 1.2, n1, P, E + 0.8); whlCube(K, x, b, D, k, P, L, up, "fbr"); whlRim(K, x, b, D + 0.02, k, L, up, "fr"); whlStair(K, b - 0.1, Math.max(x + 0.02, b - 3.9), D - 1.05, D, y, L, up); whlGarden(K, 1.2, a + 1, P); whlWin(K, 0, 1.2, a + 2.4, 0.36, P + 0.9, P + 2); whlWins(K, a, x, 1.2, 2, L + 0.7, L + 1.9); whlWins(K, a, x, 1.2, 3, E - 0.1, E + 0.4, "slot", 0.22);
    whlWash(K, x + 0.8, b - 0.6, 5.6, L); whlStack(K, a + 0.8, 6.8, E + 0.8, E + 1.8); whlRest(K, a, a, D); whlEye(K, 3, K.d - n1, a + 1.6, L + 0.9); whlEye(K, 1, a, 4.4, L + 0.9);
  } else if (v === 3) {   // three cubes side by side that climb like steps
    const q = W / 3, x = a + q, z = a + 2 * q; whlHull(K, 2.7, "iron"); whlCube(K, z, b, 1.1, n1, P, E + 0.6, wall); whlCube(K, x, z, 1.9, k, P, L + 1.3, up, "fbl"); whlCube(K, a, x, 2.7, k - 0.04, P, P + 2.5, wall, "fbl"); whlStair(K, a + 0.1, x, 4.4, 5.5, P + 2.5, L + 1.3, up, false, true); whlRim(K, a, x, 2.72, 4.3, P + 2.5, wall, "fl", 0.6);
    whlGarden(K, 2.7, a + q * 0.5, P); whlWins(K, x, z, 1.9, 1, P + 0.8, P + 2, "arch", 0.5); whlWins(K, x, z, 1.9, 2, L - 0.1, L + 0.8, "slot", 0.3, up); whlWins(K, z, b, 1.1, 1, P + 0.8, P + 2.1); whlWins(K, z, b, 1.1, 1, L + 0.6, L + 1.9); whlWins(K, z, b, 1.1, 3, E - 0.3, E + 0.2, "slot", 0.2); whlDome(K, m, 6.2, 1.05, L + 1.3, L + 1.6, K.blue, 6); whlRest(K, a, a, 2.7); whlBloom(K, 1.9, z - 0.8, L + 1.3, 0.9);
  } else if (v === 4) {   // arches under a roof terrace, and an upper cube that comes forward over the slope
    const x = a + W * 0.56; whlHull(K, 1.5, "wall"); whlPorch(K, a, x, 1.4, n1, P, L, 2); whlCube(K, x, b, 1.7, k, P, L, wall, "fbr"); whlSlim(K, x, b, 0.75, k - 0.04, L, E, up, "fblrt", "u"); whlFine(K, () => { for (const p of [x + 0.3, b - 0.55]) whlBox(K, p, p + 0.25, 0.8, 1.8, L - 0.3, L, WHL_WOOD, "flru"); }); whlRim(K, a, x, 1.42, k, L, wall, "fl"); whlWins(K, x, b, 1.7, 1, P + 0.8, P + 2.1, "arch", 0.7); whlWins(K, x, b, 0.75, 2, L + 0.8, L + 2, "shut", 0.4, up);
    whlGarden(K, x, 5, L, false, 1); whlParasol(K, a + 2, 4, L); whlPot(K, x - 0.7, 2.2, L); whlStack(K, b - 0.8, 6.6, E, E + 1.1); whlRest(K, a, a, 3); whlEye(K, 3, K.d - k + 0.04, b - 1.5, L + 0.9); whlEye(K, 2, a, 4.4, L + 0.9); whlBloom(K, 1.4, a + 0.9, L + 0.75);
  } else {   // two flights that meet before the upper room's door
    const D = 2.4, i = 1.1; whlHull(K, D - 0.8, "iron"); whlCube(K, a, b, D, n1, P, L); whlCube(K, a + i, b - i, 3.6, k, L, E, up); whlCube(K, m - 0.75, m + 0.75, D - 1.1, D, P, L, up, "f"); whlStair(K, a + 0.3, m - 0.75, D - 1.05, D, y, L, wall, false); whlStair(K, b - 0.3, m + 0.75, D - 1.05, D, y, L, wall, false); whlPanel(K, whlSide(K, 0, D - 1.1), m - 0.5, m + 0.5, y, whlBow(m - 0.5, m + 0.5, P + 1.7, 0.5), 0.03, WHL_DARK);
    whlGarden(K, 3.6, m, L, true); for (const t of [m - W * 0.24, m + W * 0.24]) whlWin(K, 0, 3.6, t, 0.42, L + 0.8, L + 2, "shut", up); for (const t of [a + 0.75, b - 0.75]) whlWin(K, 0, D, t, 0.34, P + 1, P + 2.1, "arch"); whlDome(K, m, 5.8, 1.35, E, E + 0.4); whlPot(K, a + 0.7, 2.9, L); whlPot(K, b - 0.7, 2.9, L); whlRest(K, a, a, D); whlEye(K, 3, K.d - k, m - 1.7, L + 0.9);
  }
}
// 1: a blue dome on a drum over a terrace.
function whlDomes(K: WhlKit) {
  const { a, b, m, n1, P, L, E, v, wall } = K, W = b - a, up = lerpColor(wall, WHL_WHITE, 0.7), k = n1 - 0.04;
  if (v === 0) {   // one great dome in the middle of the roof
    const D = 1.7, r = 2.3, n = (D + n1) / 2; whlHull(K, D, "wall"); whlCube(K, a, b, D, n1, P, L); whlDome(K, m, n, r, L, L + 1.35, K.blue, 8, 0.95, up); for (const i of [-1, 0, 1]) whlTurnWin(K, m, n, r, 8, i, L + 0.4, L + 1.05, 0.55); whlRim(K, a, b, D + 0.02, k, L, wall, "flr", 0.5); whlGarden(K, D, m, P, true); for (const t of [m - W * 0.31, m + W * 0.31]) whlWin(K, 0, D, t, 0.62, P + 0.7, P + 2.2, "arch"); whlRest(K, a, a, D); whlBloom(K, D, a + 0.9, L + 0.4);
  } else if (v === 1) {   // a domed tower at a corner and a shaded terrace beside it
    const r = 1.75, x = a + 3.7; whlHull(K, 3, "iron"); whlCube(K, a, x, 1.1, 4.8, P, L + 1.4, up); whlCube(K, a + 0.04, b, 3, n1, P, L); whlDome(K, a + 1.85, 2.95, r, L + 1.4, L + 2.1); whlWin(K, 0, 1.1, a + 1.85, 0.8, P + 0.6, P + 2.5, "arch", up); whlWins(K, a, x, 1.1, 2, L - 0.1, L + 0.9, "arch", 0.34, up); whlReeds(K, x + 0.02, b - 0.05, 1, 3, P, P + 2.55, [x + (b - x) * 0.5, b - 0.2]); whlGarden(K, 3, x + 0.9, P); whlWins(K, x + 1.6, b, 3, 1, P + 0.8, P + 2); whlRim(K, x, b, 3.02, k, L, wall, "fr", 0.6); whlRest(K, a, a, 4.8); whlParasol(K, b - 2, 5.4, L);
  } else if (v === 2) {   // three small domes over three arches
    const D = 1.3, q = W / 3, r = Math.min(q * 0.4, 1.35); whlHull(K, D, "iron"); whlPorch(K, a, b, D, n1, P, L + 0.2, 3); for (const i of [0, 1, 2]) whlDome(K, a + q * (i + 0.5), 3.1, r, L + 0.2, L + (i === 1 ? 1.3 : 0.65), K.blue, 6, 1, up, i === 1); whlCube(K, a + 0.7, b - 0.7, 5, k, L + 0.2, L + 2.3, up); whlEye(K, 3, K.d - k, m - 1.4, L + 1); whlEye(K, 3, K.d - k, m + 1.4, L + 1); whlRest(K, a, a, D + 1.6); whlBloom(K, D, b - 0.6, L + 0.1, 0.8);
  } else if (v === 3) {   // a round bay under half a dome
    const D = 3.1, r = 2.05; whlHull(K, D, "wall"); whlCube(K, a, b, D, n1, P, L); whlCube(K, a + 0.9, b - 0.9, D + 0.04, k, L, E, up); whlTurn(K, m, D, [[r, P], [r, L]], 8, up, true); whlTurn(K, m, D, [[r * 0.98, L], [r * 0.86, L + r * 0.48], [r * 0.52, L + r * 0.84], [0, L + r]], 8, K.blue, true); whlFine(K, () => whlTurn(K, m, D, [[r, L - 0.25], [r + 0.13, L - 0.2], [r + 0.13, L], [r - 0.1, L + 0.02]], 8, WHL_WHITE, true)); for (const i of [-1, 0, 1]) whlTurnWin(K, m, D, r, 8, i, P + 0.5, P + 2.2, 0.62);
    for (const t of [a + 1.3, b - 1.3]) { whlWin(K, 0, D, t, 0.4, P + 0.9, P + 2.1, "arch"); whlWin(K, 0, D + 0.04, t + (t < m ? 0.4 : -0.4), 0.38, L + 0.9, L + 2.1, "shut", up); } whlStack(K, b - 1.7, 7, E, E + 1.1); whlRest(K, a, a, D); whlEye(K, 3, K.d - k, m - 1.6, L + 0.9); whlEye(K, 3, K.d - k, m + 1.6, L + 0.9);
  } else if (v === 4) {   // a round house under a wide dome, with a low wing
    const r = Math.min(3, (n1 - 1.4) / 2.2), p = a + r * 1.09, n = 1 + r * 1.09; whlHull(K, 3, "piers"); whlCube(K, a + 2.4, b, 2.9, n1, P, P + 2.7); whlDome(K, p, n, r, P, L + 0.7, K.blue, 8, 0.72, up); for (const i of [-1, 0, 1]) whlTurnWin(K, p, n, r, 8, i, P + 0.6, P + 2.2, 0.55); whlFine(K, () => { for (const i of [-1, 0, 1]) whlTurnWin(K, p, n, r, 8, i, L, L + 0.4, 0.4); }); const room = b - p - r; whlGarden(K, 2.9, room > 3.3 ? b - 2.7 : b - room / 2, P); if (room > 3.3) whlWin(K, 0, 2.9, b - 1.2, 0.42, P + 0.9, P + 2); whlRim(K, p + r, b, 2.92, k, P + 2.7, wall, "fr", 0.55); whlWash(K, p + r + 0.9, b - 0.4, 6, P + 2.7); whlRest(K, -1, a, 2.9, wall, 2.8, 0.4); whlBloom(K, 2.9, b - 0.7, P + 2.9, 0.9);
  } else {   // a dome over stepped cubes, and a wall with a bell's arch
    const D = 1.9, n = 5.6; whlHull(K, D, "wall"); whlCube(K, a, b, D, n1, P, L); whlCube(K, m - 2.1, b - 0.5, 3.4, k, L, L + 1.4, up); const p = (m - 2.1 + b - 0.5) / 2; whlDome(K, p, n, 1.75, L + 1.4, L + 2.2); for (const i of [-1, 0, 1]) whlFine(K, () => whlTurnWin(K, p, n, 1.75, 8, i, L + 1.55, L + 1.95, 0.4)); whlWins(K, m - 2.1, b - 0.5, 3.4, 3, L + 0.4, L + 1.1, "arch", 0.34, up);
    const x = a + 0.3, z = D + 0.05; for (const p of [x, x + 1.2]) whlSlim(K, p, p + 0.4, z, z + 0.5, L, L + 1.92, up, "fb", "lr"); whlSlim(K, x - 0.04, x + 1.64, z - 0.03, z + 0.53, L + 1.9, L + 2.5, WHL_WHITE, "fblr", "tu"); whlFine(K, () => whlTurn(K, x + 0.8, z + 0.25, [[0.26, L + 1.1], [0.1, L + 1.7]], 6, 0xb08a3c));
    whlGarden(K, D, m, P, true); for (const t of [m - W * 0.3, m + W * 0.3]) whlWin(K, 0, D, t, 0.42, P + 0.9, P + 2.1); whlRest(K, a, a, D);
  }
}
// 2: barrel vaults: side by side, crossed, in a row and one on another.
function whlVaults(K: WhlKit) {
  const { a, b, m, n1, P, L, v, wall } = K, W = b - a, up = lerpColor(wall, WHL_WHITE, 0.8), k = n1 - 0.04;
  // (A vaulted room with its end to the front, its great arch full of glass.)
  const nave = (p0: number, p1: number, n0: number, ys: number, c: number, parts = "fblr", rise = (p1 - p0) / 2, back = n1, big = 0.3) => { const q = (p0 + p1) / 2, h = (p1 - p0) * big; whlBox(K, p0, p1, n0, back, P, ys, c, parts); whlVault(K, "n", p0, p1, n0, back, ys, up, c, rise); whlHoop(K, p0, p1, n0, ys, rise); whlWin(K, 0, n0, q, h, P + 0.12, Math.min(ys + rise - 0.5, P + 2 + h), "arch", c); whlFine(K, () => { if (h > 0.7) { const F = whlSide(K, 0, n0); sbQ(F, q - h, q + h, 0.07, P + 2.05, P + 2.17, K.blue); for (const t of [-0.5, 0.5]) sbQ(F, q + h * t - 0.03, q + h * t + 0.03, 0.055, P + 0.12, P + 2.05, K.blue); } }); };
  if (v === 0) { const x = a + W * 0.58; whlHull(K, 2.6, "wall"); nave(a, x, 1.4, P + 2.6, wall); nave(x, b, 2.6, P + 1.9, up, "fbr", (b - x) / 2, k); whlStack(K, x + 0.4, 6.4, P + 2.8, P + 5.4); whlPot(K, x + 0.5, 2, P + 0.02); whlRest(K, a, a, 2.6); whlEye(K, 3, K.d - n1, (a + x) / 2, P + 3); }   // two of them, a great one and a small one
  else if (v === 1) {   // two that cross
    const D = 2.3, h = Math.min(2.2, W * 0.23); whlHull(K, D, "iron"); whlBox(K, a, b, D, n1, P, P + 2.5, wall); whlVault(K, "p", a, b, D, n1, P + 2.5, up, wall, 2.35); nave(m - h, m + h, D - 1.1, P + 2.7, up, "flr", h, n1 - 0.06, 0.29); for (const t of [a + (m - h - a) / 2, b - (m - h - a) / 2]) whlWin(K, 0, D, t, 0.42, P + 0.8, P + 2, "arch"); whlRest(K, a, a, D); whlFine(K, () => { for (const [e, q] of [[1, a], [2, a]] as const) whlWin(K, e, q, (D + n1) / 2, 0.5, P + 2.9, P + 3.9, "arch"); }); whlStack(K, a + 0.7, 7, P + 2.6, P + 3.2 + 2.35 * Math.sqrt(Math.max(0, 1 - ((14 - D - n1) / (n1 - D)) ** 2)));   // (the chimney stands 0.7 above the vault there)
  } else if (v === 2) {   // a long one along the slope with a small porch before it
    const D = 2.7, x = a + W * 0.12; whlHull(K, D, "wall"); whlBox(K, a, b, D, n1, P, P + 3, wall); whlVault(K, "p", a, b, D, n1, P + 3, up, wall, 2); whlCube(K, x, x + 3, 1.1, D, P, P + 2, up, "flr"); whlVault(K, "n", x, x + 3, 1.1, 5, P + 2, up, up, 1.5, "f"); whlHoop(K, x, x + 3, 1.1, P + 2, 1.5); whlGarden(K, 1.1, x + 1.5, P, true); whlWins(K, x + 3.1, b, D, 2, P + 0.9, P + 2.1, "arch", 0.5); whlFine(K, () => { for (const e of [1, 2]) whlWin(K, e, a, (D + n1) / 2, 0.6, P + 3.1, P + 4.2, "arch"); }); whlStack(K, b - 0.9, 6.9, P + 3.4, P + 6); whlRest(K, a, a, D); whlParasol(K, b - 2.4, 1.3, P);
  } else if (v === 3) { const q = W / 3; whlHull(K, 2.3, "piers"); for (const i of [0, 1, 2]) nave(a + q * i, a + q * (i + 1), 2.3 - i * 0.55, P + 2 + i * 0.95, i % 2 ? up : wall, i ? "fblr" : "fbl", q / 2, n1 - i * 0.04, 0.27); whlWin(K, 0, 1.2, b - q / 2, 0.4, P + 3.3, P + 4.5, "arch"); whlRest(K, a, a, 2.3); whlBloom(K, 2.3, a + 0.6, P + 2.2, 0.8); }   // three in a row that climb
  else if (v === 4) {   // one upon a terrace over arches
    const D = 1.3, h = Math.min(2.5, W * 0.27), n = 3.6, y = L + 1.5; whlHull(K, D - 0.1, "iron"); whlPorch(K, a, b, D, n1, P, L, 3); whlBox(K, m - h, m + h, n, k, L, y, up, "fblr"); whlVault(K, "n", m - h, m + h, n, k, y, up, up, h * 0.86); whlHoop(K, m - h, m + h, n, y, h * 0.86); whlWin(K, 0, n, m, h * 0.55, L + 0.1, y + h * 0.5, "arch", up); whlRim(K, a, b, D + 0.02, k, L, wall, "flr", 0.7); whlEye(K, 3, K.d - k, m, L + 0.9); whlRest(K, a, a, 3); whlParasol(K, a + 1.3, 3.2, L); whlPot(K, b - 0.8, 2.4, L); whlBloom(K, D, b - 1, L + 0.6);
  } else {   // a tall one between two halves
    const h = Math.min(2.5, W * 0.27), x = m - h, e = 2 * x - a, g = 2 * (m + h) - b; whlHull(K, 2, "wall"); nave(x, m + h, 1.2, P + 3.2, up, "fblr", h, n1, 0.28); for (const [p, q, r, s] of [[a, x, a, e], [m + h, b, g, b]]) { whlBox(K, p, q, 2, k, P, P + 1.9, wall, p === a ? "fbl" : "fbr"); whlVault(K, "n", r, s, 2, k, P + 1.9, up, wall, 1.3, "fb", 4); whlWin(K, 0, 2, p === a ? x - 0.95 : m + h + 0.95, 0.4, P + 0.8, P + 2.1, "arch"); }
    whlWin(K, 0, 1.2, m, 0.45, P + 4, P + 4.7, "arch", up); whlEye(K, 3, K.d - n1, m, P + 3.3); whlRest(K, a, a, 2);
  }
}
// 3: a captain's tall coloured front with white trim, shutters and a pediment.
function whlCaptains(K: WhlKit) {
  const { a, b, m, n1, P, L, E, v, hue } = K, W = b - a, k = n1 - 0.04, H = WHL_H;
  // (White pilasters at a front's corners, a band under each upper floor, and rows of shuttered windows.)
  const front = (p0: number, p1: number, n: number, count: number, y0 = P, door = -1) => { const F = whlSide(K, 0, n), q = (p1 - p0) / count; whlFine(K, () => { for (const [p, e, h] of [[p0, p0, -1], [p1 - 0.32, p1, 1]]) { sbQ(F, p, p + 0.32, 0.05, y0, E - 0.02, WHL_WHITE); sbWall(F, e, 0, e, 0.05, h, 0, y0, E - 0.02, WHL_WHITE); } for (let y = y0 + H; y < E - 1; y += H) sbQ(F, p0, p1, 0.08, y - 0.12, y + 0.14, WHL_WHITE); }); for (let y = y0, j = 0; y < E - 1; y += H, j++) for (let i = 0; i < count; i++) { const t = p0 + q * (i + 0.5); if (i === door) { if (j) whlGarden(K, n, t, y); else whlGarden(K, n, t, y, true); } else { whlWin(K, 0, n, t, Math.min(0.42, q * 0.2), y + 0.8, y + 2.25, "shut", hue); if (j) whlFine(K, () => sbQ(F, t - 0.6, t + 0.6, 0.07, y + 2.42, y + 2.6, WHL_WHITE)); } } };
  const balcony = (p0: number, p1: number, n: number, y: number) => { whlSlim(K, p0, p1, n - 0.85, n, y - 0.16, y + 0.04, WHL_WHITE, "f", "lrtu"); const f = n - 0.85; whlFine(K, () => { for (const [g, h] of [[y + 0.88, y + 0.97], [y + 0.14, y + 0.2]]) whlBox(K, p0, p1, f + 0.03, f + 0.09, g, h, K.blue, "fb"); const c = Math.round((p1 - p0) / 0.4); for (let i = 0; i <= c; i++) { const p = p0 + (p1 - p0 - 0.06) * i / c; sbQ(K.F, p, p + 0.06, -f - 0.01, y + 0.04, y + 0.88, K.blue); } for (const [p, e] of [[p0, "l"], [p1 - 0.06, "r"]] as const) whlBox(K, p, p + 0.06, f + 0.09, n, y + 0.88, y + 0.97, K.blue, e + "t"); }); };
  const sides = (n: number, e1 = a) => { for (let y = L; y < E - 1; y += H) { whlEye(K, 1, a, (n + n1) / 2, y + 0.9, 0.4, 1.2, hue); if (e1 >= 0) whlEye(K, 2, e1, (n + n1) / 2, y + 0.9, 0.4, 1.2, hue); } };
  if (v === 0) { const D = 1.9; whlHull(K, D, "iron", undefined, hue); whlBox(K, a, b, D, n1, P, E, hue); whlPediment(K, a, b, D, n1, E, Math.min(2, W * 0.19), hue); front(a, b, D, 3, P, 1); balcony(m - 1.3, m + 1.3, D, L); whlRest(K, a, a, D, hue); sides(D); whlEye(K, 3, K.d - n1, m - 2, L + 0.9); whlEye(K, 3, K.d - n1, m + 2, L + 0.9); }   // the whole front under one pediment
  else if (v === 1) {   // a narrow house beside a white wing with a terrace
    const x = a + W * 0.52; whlHull(K, 3, "wall", undefined, K.wall); whlBox(K, a, x, 1.2, n1, P, E, hue); whlPediment(K, a, x, 1.2, n1, E, 1.5, hue); front(a, x, 1.2, 2, P, 0); balcony(a + 0.3, x - 0.3, 1.2, L); const c = lerpColor(K.wall, WHL_WHITE, 0.8); whlCube(K, x, b, 3, k, P, L, c, "fbr"); whlRim(K, x, b, 3.02, k, L, c, "fr"); whlGarden(K, 3, x + 1, P, true); whlWins(K, x + 1.7, b, 3, 1, P + 0.8, P + 2, "arch"); whlReeds(K, x + 0.3, b - 0.3, 4.4, k - 0.3, L, L + 2.3, [x + 0.5, b - 0.5]); whlRest(K, a, a, 3, c); sides(1.2, -1); whlEye(K, 3, K.d - n1, a + 2, L + 0.9); whlBloom(K, 3, b - 0.8, L + 0.7);
  } else if (v === 2) {   // a hipped roof with a lookout on it
    const D = 2, n = (D + n1) / 2; whlHull(K, D, "piers", undefined, K.wall); whlBox(K, a, b, D, n1, P, E, hue); whlHip(K, a, b, D, n1, E, 1.5, W * 0.4); front(a, b, D, 4, P, 1); whlBox(K, m - 1.25, m + 1.25, n - 1.1, n + 1.1, E + 0.6, E + 2.7, WHL_WHITE); whlHip(K, m - 1.25, m + 1.25, n - 1.1, n + 1.1, E + 2.7, 0.8, 0); whlPanes(K, m - 0.95, m + 0.95, n - 1.1, E + 1.65, E + 2.45, 3, K.blue); whlFine(K, () => whlPanes(K, m - 0.8, m + 0.8, K.d - n - 1.1, E + 1.65, E + 2.45, 2, K.blue, 3)); balcony(a + W * 0.25 + 0.1, a + W * 0.5 - 0.1, D, L); whlRest(K, a, a, D, hue); sides(D); whlEye(K, 3, K.d - n1, m - 2, L + 0.9); whlEye(K, 3, K.d - n1, m + 2, L + 0.9);
  } else if (v === 3) {   // two pediments with open arches between them
    const x = a + W * 0.33, z = b - W * 0.33; whlHull(K, 2.9, "wall", undefined, K.wall); for (const [p, q] of [[a, x], [z, b]]) { whlBox(K, p, q, 1.2, n1, P, E, hue); whlPediment(K, p, q, 1.2, n1, E, 1.25, hue, false); front(p, q, 1.2, 1); } whlCube(K, x, z, 1.7, k, P, E - 0.3, WHL_WHITE, "b"); const y = E - H - 0.02; whlArcade(K, x, z, 1.7, P, P + 1.6, y, 1, WHL_WHITE, 0.4, 0.4, ""); whlArcade(K, x, z, 1.7, y, y + 1.6, E - 0.3, 2, WHL_WHITE, 0.3, 0.4, ""); whlBox(K, x, z, 3, k, P, E - 0.3, K.wall, "f"); whlSlim(K, x, z, 1.74, 3, y - 0.2, y + 0.02, WHL_CREAM, "t", "u"); whlCeil(K, x, z, 2.1, 3, E - 0.42); whlGarden(K, 3, m, P); whlWin(K, 0, 3, m, 0.55, y + 0.7, y + 2, "slot"); whlRest(K, a, a, 1.4, hue); sides(1.4); whlFine(K, () => sbQ(whlSide(K, 0, 1.7), x + 0.02, z - 0.02, 0.04, y + 0.3, y + 0.42, K.blue));
  } else if (v === 4) {   // a middle bay under a pediment and a roof terrace round it
    const D = 2.2, x = m - Math.min(1.9, W * 0.2), z = 2 * m - x; whlHull(K, D, "iron", undefined, hue); whlCube(K, a, b, D, n1, P, E, hue); whlRim(K, a, b, D + 0.02, k, E, WHL_WHITE, "flr", 0.6); whlBox(K, x, z, 1.3, 5.6, P, E + 0.62, hue); whlPediment(K, x, z, 1.3, 5.6, E + 0.62, 1.15, hue, false); front(x, z, 1.3, 1, P, 0); balcony(x + 0.3, z - 0.3, 1.3, L); whlFine(K, () => whlWin(K, 0, 1.3, m, 0.3, E - 0.25, E + 0.35, "arch", hue)); for (const [p, q] of [[a, x], [z, b]]) front(p, q, D, 1); whlPins(K, a, a + 0.3, D + 0.14, E + 0.6, 1); whlPins(K, b - 0.3, b, D + 0.14, E + 0.6, 1); whlRest(K, a, a, D, hue); sides(D); whlEye(K, 3, K.d - n1, m - 2, L + 0.9); whlEye(K, 3, K.d - n1, m + 2, L + 0.9);
  } else {   // white arches below, and a coloured floor under a bowed roof of tiles
    const D = 1.3, n = 2.6; whlHull(K, D, "none", undefined, K.wall); whlPorch(K, a, b, D, n1, P, L, 3, WHL_WHITE); whlRim(K, a, b, D + 0.02, n, L, WHL_WHITE, "flr", 0.7); whlBox(K, a + 0.04, b - 0.04, n, k, L, E, hue); whlVault(K, "n", a - 0.12, b + 0.12, n - 0.25, n1, E, WHL_CLAY, hue, 1.35); whlHoop(K, a - 0.12, b + 0.12, n - 0.25, E, 1.35, WHL_WHITE, 0.26); whlFine(K, () => { sbQ(whlSide(K, 0, n - 0.25), a - 0.1, b + 0.1, 0.05, E - 0.02, E + 0.2, WHL_WHITE); whlWin(K, 0, n - 0.25, m, 0.45, E + 0.32, E + 0.95, "arch", hue); }); front(a + 0.04, b - 0.04, n, 3, L, -1); whlRest(K, a, a, 3, WHL_WHITE); for (const e of [1, 2]) whlEye(K, e, a + 0.04, 5.4, L + 0.9, 0.4, 1.2, hue); whlEye(K, 3, K.d - k, m, L + 0.9, 0.4, 1.2, hue);
  }
}
// 4: a house with a dovecote, whose upper walls are pierced in patterns.
function whlDoves(K: WhlKit) {
  const { a, b, m, n1, P, L, E, v, wall } = K, W = b - a, up = lerpColor(wall, WHL_WHITE, 0.8), k = n1 - 0.04;
  if (v === 0) {   // a tower at one corner
    const x = a + 3.6; whlHull(K, 2.6, "wall"); whlCote(K, a, x, 1.2, 4.8, P, E + 0.9, L + 0.9, up); whlCube(K, a + 0.04, b, 2.6, n1, P, L); whlWin(K, 0, 1.2, a + 1.8, 0.6, P + 0.7, P + 2.3, "arch", up); whlGarden(K, 2.6, x + 0.9, P); whlWins(K, x + 1.6, b, 2.6, W > 9.6 ? 2 : 1, P + 0.9, P + 2.05); whlRim(K, x, b, 2.62, k, L, wall, "fr", 0.65); whlWash(K, x + 0.8, b - 0.6, 6, L); whlRest(K, a, a, 4.8); whlBloom(K, 2.6, b - 0.9, L + 0.6);
  } else if (v === 1) {   // a stepped one in the middle of the roof
    const D = 1.8, h = Math.min(2.6, W * 0.28); whlHull(K, D, "piers"); whlCube(K, a, b, D, n1, P, L); whlCote(K, m - h, m + h, 3.2, k - 0.6, L, E - 0.1, L + 0.8, up, 0); whlCube(K, m - h * 0.55, m + h * 0.55, 3.26, k - 0.7, E - 0.1, E + 0.8, up); whlPierce(K, 0, 3.26, m - h * 0.5, m + h * 0.5, E, E + 0.6, up); whlPins(K, m - h * 0.55, m + h * 0.55, 3.48, E + 0.8, 2); for (const s of [-1, 1]) whlPins(K, m + s * h * 0.8 - 0.1, m + s * h * 0.8 + 0.1, 3.44, E - 0.1, 1); whlGarden(K, D, m, P, true); whlWins(K, a, m - 0.8, D, W > 9.6 ? 2 : 1, P + 0.9, P + 2.05); whlWins(K, m + 0.8, b, D, W > 9.6 ? 2 : 1, P + 0.9, P + 2.05); whlRest(K, a, a, D); whlPot(K, a + 0.8, 2.6, L); whlPot(K, b - 0.8, 2.6, L);
  } else if (v === 2) {   // two towers and an arch between them
    const q = Math.min(2.9, W * 0.32), x = a + q, z = b - q; whlHull(K, 2.8, "wall"); whlCote(K, a, x, 1.2, 4.4, P, E + 0.2, L + 0.6, up, 2); whlCote(K, z, b, 1.2, 4.4, P, E + 0.2, L + 0.6, up, 2); whlCube(K, a + 0.04, b - 0.04, 3, n1, P, L); whlArcade(K, x, z, 1.7, P, P + 1.7, L + 0.5, 1, wall, 0.3, 0.45, ""); whlBox(K, x, z, 1.7, 2.15, L + 0.4, L + 0.5, wall, "t", WHL_WHITE); whlFine(K, () => { const F = K.F, l = whlBow(x + 0.3, z - 0.3, P + 1.7, Math.min((z - x) / 2 - 0.3, 1.5)).map(([p, y]): SbP3 => [p, -2.15, y]), A: SbP3 = [x + 0.3, -2.15, L + 0.5], B: SbP3 = [z - 0.3, -2.15, L + 0.5]; for (const [p, q, r] of [[A, l[0], l[1]], [A, l[1], l[2]], [A, l[2], B], [B, l[2], l[3]], [B, l[3], l[4]]]) sbTri(F, p, q, r, [0, -1, 0], wall); for (const p of [x, z - 0.3]) sbWall(F, p, -2.15, p + 0.3, -2.15, 0, -1, P + 1.7, L + 0.5, wall); });   // (the arch's back)
    whlGarden(K, 3, m, P); for (const p of [(a + x) / 2, (z + b) / 2]) whlWin(K, 0, 1.2, p, 0.45, P + 0.7, P + 2.1, "arch", up); whlParasol(K, m, 5.4, L); whlRest(K, a, a, 4.4);
  } else if (v === 3) {   // a whole pierced floor over arches
    const D = 1.4; whlHull(K, D, "none"); whlPorch(K, a, b, D, n1, P, L, 3); whlCote(K, a + 0.5, b - 0.5, 2.2, k, L, E, L + 1.5, up, 5); whlWins(K, a + 0.5, b - 0.5, 2.2, 3, L + 0.4, L + 1.1, "slot", 0.32, up); whlRest(K, a, a, 3); whlEye(K, 3, K.d - k, m, L + 0.8); whlStack(K, b - 1.4, 7, E, E + 0.9); whlBloom(K, D, a + 0.8, L);
  } else if (v === 4) {   // one with a sheltered sloping roof, and cubes that descend from it
    const q = W * 0.38, x = a + q, z = x + W * 0.32, yf = E - 0.5, yb = E + 1.1; whlHull(K, 2.5, "iron"); whlBox(K, a, x, 1.3, n1, P, yf, up); const F = K.F, n0 = 1.3, g = 5.2;
    for (const [p, h] of [[a, -1], [x, 1]] as const) { sbSlope(F, [p, -g, yf], [p, -n0, yf], [p, -n0, yf + 0.3], [p, -g, yb], [h, 0, 0], up); whlFine(K, () => { const i = p - h * 0.3; sbSlope(F, [i, -g, yf], [i, -n0, yf], [i, -n0, yf + 0.3], [i, -g, yb], [-h, 0, 0], shade(up, 0.86)); sbSlope(F, [p, -n0, yf + 0.3], [i, -n0, yf + 0.3], [i, -g, yb], [p, -g, yb], [0, 0, 1], WHL_WHITE); sbQ(F, Math.min(p, i), Math.max(p, i), -n0, yf, yf + 0.3, up); }); }
    sbSlope(F, [a, -n0, yf], [x, -n0, yf], [x, -g, yb - 0.5], [a, -g, yb - 0.5], [0, 1, 1], K.roof); whlBox(K, a, x, g - 0.3, g, yf, yb, up, "bt", WHL_WHITE); whlFine(K, () => whlBox(K, a + 0.3, x - 0.3, g - 0.3, g, yf, yb, up, "f")); sbFlat(F, a, x, -n1, -g, yf, K.roof); whlPierce(K, 0, 1.3, a + 0.2, x - 0.2, L + 0.7, yf - 0.1, up); whlPins(K, a, x, g - 0.15, yb, 3);
    whlCube(K, x, z, 2, k, P, L + 1, wall, "fbr"); whlCube(K, z, b, 2.7, k - 0.04, P, P + 2.6, up, "fbr"); whlWin(K, 0, 1.3, a + q / 2, 0.55, P + 0.7, P + 2.2, "arch", up); whlGarden(K, 2, (x + z) / 2, P, true); whlWins(K, x, z, 2, 2, L - 0.15, L + 0.6, "slot", 0.28); whlWins(K, z, b, 2.7, 1, P + 0.8, P + 2); whlRest(K, a, a, 2.7); whlPot(K, b - 0.8, 3.6, P + 2.6);
  } else {   // an eight-sided tower
    const r = 1.75, p = b - r * 1.09, n = 1.1 + r, t = E + 0.6; whlHull(K, 3, "wall"); whlCube(K, a, b, 3.1, n1, P, L); whlCube(K, a + 0.04, a + W * 0.5, 4.4, k, L, L + 2.2, up); whlTurn(K, p, n, [[r, P], [r * 0.94, t]], 8, up); whlTurn(K, p, n, [[r * 0.94, t], [0, t + 0.5]], 8, K.roof); whlFine(K, () => { whlTurn(K, p, n, [[r + 0.02, L + 0.5], [r + 0.1, L + 0.55], [r + 0.1, L + 0.7], [r * 0.96, L + 0.72]], 8, WHL_WHITE); for (let i = -2; i <= 2; i++) for (let j = 0; j < 3; j++) whlTurnWin(K, p, n, r * 0.98 + 0.01, 8, i, L + 1.1 + j * 0.75, L + 1.45 + j * 0.75, j % 2 ? 0.28 : 0.6, shade(up, 0.42)); for (let i = 0; i < 8; i++) { const q = i * Math.PI / 4 + Math.PI / 8; whlTurn(K, p + Math.cos(q) * r * 0.92, n - Math.sin(q) * r * 0.92, [[0.17, t - 0.05], [0, t + 0.8]], 4, WHL_WHITE); } });
    whlTurnWin(K, p, n, r, 8, 0, P + 0.6, P + 2.2, 0.6); whlGarden(K, 3.1, a + 1.1, P, true); whlWins(K, a + 1.9, p - r, 3.1, 2, P + 0.9, P + 2.05); whlWins(K, a, a + W * 0.5, 4.4, 2, L + 0.6, L + 1.6, "shut", 0.36, up); whlRest(K, a, a, 5); whlWash(K, a + W * 0.55, p - r * 0.2, 6.6, L);
  }
}
// 5: a round mill under thatch, made into a house.
function whlMills(K: WhlKit) {
  const { a, b, m, n1, P, L, E, v, wall } = K, W = b - a, up = lerpColor(wall, WHL_WHITE, 0.7), k = n1 - 0.04;
  const eyes = (p: number, n: number, r: number, y: number, rows: number) => { for (let j = 0; j < rows; j++) for (const i of [-1, 0, 1]) { const go = () => whlTurnWin(K, p, n, r * (1 - 0.14 * j / rows), 8, i, y + j * 2.3 + (j ? 0.35 : 0.5), y + j * 2.3 + (j ? 1.2 : 1.7), j ? 0.42 : 0.55); if (i) whlFine(K, go); else go(); } };
  if (v === 0) {   // the mill at one end of the house
    const r = 2.15, p = a + r * 1.09, n = 1.2 + r; whlHull(K, 2.8, "wall"); whlCube(K, p, b, 2.8, n1, P, L); whlCube(K, b - W * 0.36, b - 0.04, 4, k, L, L + 2.3, up); whlMill(K, p, n, r, P, E + 0.1, true); eyes(p, n, r, P, 2); whlGarden(K, 2.8, p + r + 0.8, P); whlWins(K, p + r + 1.5, b, 2.8, 1, P + 0.9, P + 2.05); whlWins(K, b - W * 0.36, b - 0.04, 4, 1, L + 0.7, L + 1.7, "arch", 0.5, up); whlRest(K, -1, a, 2.8, wall, p); whlBloom(K, 2.8, b - 0.8, L + 0.1); whlStack(K, b - 0.8, 7, L + 2.3, L + 3.2);
  } else if (v === 1) {   // the mill in the middle, before a low house
    const r = 2.1, n = 1.1 + r; whlHull(K, 3.2, "piers"); whlCube(K, a, b, 3.4, n1, P, L); whlRim(K, a, b, 3.42, k, L, wall, "flr", 0.6); whlMill(K, m, n, r, P, E - 0.1, true); eyes(m, n, r, P, 2); whlWins(K, a, m - r, 3.4, 1, P + 0.8, P + 2.05); whlGarden(K, 3.4, m + r + (b - m - r) / 2, P, true); whlRest(K, a, a, 3.4); whlPot(K, a + 0.8, 2.6, P + 0.02); whlWash(K, a + 0.5, m - 1, 7, L);
  } else if (v === 2) {   // the mill on the house's roof
    const D = 1.7, r = 1.95, p = b - 2.7, n = 4.4; whlHull(K, D, "iron"); whlCube(K, a, b, D, n1, P, L); whlRim(K, a, b, D + 0.02, k, L, wall, "flr", 0.7); whlMill(K, p, n, r, L, E + 0.7, true, 1.9); whlTurnWin(K, p, n, r, 8, 0, L + 0.85, L + 1.85, 0.5); whlTurnWin(K, p, n, r, 8, 1, L + 0.1, L + 2, 0.65, K.blue); whlGarden(K, D, m, P); whlWins(K, a, m - 0.7, D, W > 9.6 ? 2 : 1, P + 0.8, P + 2.05); whlWins(K, m + 0.7, b, D, W > 9.6 ? 2 : 1, P + 0.8, P + 2.05); whlParasol(K, a + 1.8, 3.6, L); whlRest(K, a, a, D); whlPot(K, a + 0.7, 5.6, L); whlBloom(K, D, a + 1, L + 0.6);
  } else if (v === 3) {   // a mill without its cap: a round terrace in the shade of reeds
    const r = 2.35, p = a + r * 1.09, n = 1.1 + r, y = L + 1.6, N = 8; whlHull(K, 2.8, "wall"); whlTurn(K, p, n, [[r, P], [r * 0.9, y]], N, up); whlTurn(K, p, n, [[r * 0.9, y], [r * 0.8, y]], N, WHL_WHITE); whlTurn(K, p, n, [[r * 0.8, y - 0.6], [0, y - 0.6]], N, K.roof); whlFine(K, () => { for (const e of [0, 1, 2, 3, 4, 5, 6, 7]) { const q = Math.PI / 2 + e / N * Math.PI * 2, u = Math.cos(q), w = Math.sin(q), R = r * 0.8, t = R * Math.tan(Math.PI / N); sbWall(K.F, p + u * R - w * t, -n + w * R + u * t, p + u * R + w * t, -n + w * R - u * t, -u, -w, y - 0.6, y, shade(up, 0.86)); } });
    whlReeds(K, p - 1.5, p + 1.5, n - 1.4, n + 1.4, y - 0.6, y + 1.7, [p - 1.3, p + 1.3]); whlFine(K, () => { for (const t of [p - 1.41, p + 1.19]) whlBox(K, t, t + 0.22, n + 1.05, n + 1.27, y - 0.6, y + 1.56, WHL_WHITE); }); eyes(p, n, r, P, 2); whlCube(K, p, b, 2.8, n1, P, L); whlCube(K, p + r * 0.6, b - 1.2, 4.4, k, L, E - 0.4, up); whlGarden(K, 2.8, p + r + 0.8, P); whlWins(K, p + r + 1.5, b, 2.8, 1, P + 0.9, P + 2.05); whlWins(K, p + r, b - 1.2, 4.4, 1, L + 0.7, L + 1.8, "shut", 0.4, up); whlRest(K, -1, a, 2.8, wall, p); whlBloom(K, 2.8, b - 0.7, L);
  } else if (v === 4) {   // a great mill and a little one, and a low house between them
    const r = 2.05, g = 1.45, p = a + r * 1.09, q = b - g * 1.09, n = 1.1 + r, o = 1.5 + g; whlHull(K, 3.3, "iron"); whlCube(K, p, q, 3.3, n1, P, P + 2.7); whlMill(K, p, n, r, P, E, false, 2.7); whlMill(K, q, o, g, P, L + 0.5, false, 1.9); eyes(p, n, r, P, 2); whlTurnWin(K, q, o, g, 8, 0, P + 0.7, P + 2, 0.55); whlGarden(K, 3.3, (p + r + q - g) / 2, P, true); whlParasol(K, (p + q) / 2 + 0.4, 5.6, P + 2.7); whlRim(K, p, q, 3.32, k, P + 2.7, wall, "fr", 0.6); whlRest(K, -1, K.w - q, 4.4, wall, p, K.w - q);
  } else {   // a low broad mill with a ring of glass under its thatch, and a vaulted wing
    const r = Math.min(2.8, (n1 - 1.3) / 2.2), p = a + r * 1.09, n = 1 + r * 1.09, x = p, h = (b - x) / 2, y = L - 0.1; whlHull(K, 3, "glass"); whlTurn(K, p, n, [[r, P], [r * 0.95, y], [r * 0.78, y + 0.02], [r * 0.78, y + 1.05]], 8, up); for (const i of [-1, 0, 1, 2]) { const go = () => whlTurnWin(K, p, n, r * 0.78, 8, i, y + 0.15, y + 0.95, i < 0 ? 0.5 : 0.88); if (Math.abs(i) > 1) whlFine(K, go); else go(); } whlTurn(K, p, n, [[r * 1.08, y + 0.98], [0, y + 3.1]], 8, WHL_REED); whlFine(K, () => whlTurn(K, p, n, [[r * 0.78, y + 1.05], [r * 1.08, y + 0.98]], 8, shade(WHL_REED, 0.55)));
    whlBox(K, p, b, 2.9, n1, P, P + 2.1, wall); whlVault(K, "n", x, b, 2.9, n1, P + 2.1, up, wall, Math.min(h, 2)); whlFine(K, () => whlHoop(K, x, b, 2.9, P + 2.1, Math.min(h, 2))); eyes(p, n, r, P, 1); whlWin(K, 0, 2.9, b - Math.min(h, (b - p - r) / 2), Math.min(1, (b - p - r) * 0.34), P + 0.1, P + 2.6, "arch"); whlRest(K, -1, a, 2.9, wall, p);
  }
}
// 6: white slabs and long sheets of sea glass.
function whlSlabs(K: WhlKit) {
  const { a, b, m, n1, P, L, E, v, wall } = K, W = b - a, c = lerpColor(wall, WHL_WHITE, 0.7), k = n1 - 0.04, y = P + 0.02;
  // (A room with a front of glass from end to end.)
  const room = (p0: number, p1: number, n: number, back: number, y0: number, y1: number, w = c, parts = "blr") => { whlBox(K, p0, p1, n, back, y0, y1, w, parts); sbQ(K.F, p0, p1, -n, y0, y0 + 0.12, w); sbQ(K.F, p0, p1, -n, y1 - 0.2, y1, w); for (const p of [p0, p1 - 0.25]) sbQ(K.F, p, p + 0.25, -n, y0 + 0.12, y1 - 0.2, w); whlFine(K, () => sbQ(whlSide(K, 0, n), p0, p1, -0.02, y0, y1, WHL_DARK)); whlPanes(K, p0 + 0.25, p1 - 0.25, n, y0 + 0.12, y1 - 0.2, undefined, WHL_DARK); };
  if (v === 0) {   // two storeys that slip past each other
    whlHull(K, 2.5, "glass", "stone"); room(a + 0.2, b - 1.4, 2.5, n1, y, L - 0.1); whlSlab(K, a, b, 0.9, n1, L - 0.1); room(a + 2.4, b - 0.1, 2, k, L + 0.2, E); whlSlab(K, a + 1.6, b, 0.8, n1, E, 0.26); whlBox(K, b - 0.4, b - 0.14, 1.2, 2.2, y, L - 0.1, WHL_WHITE, "flrb"); whlParasol(K, a + 1.1, 4, L + 0.2); whlFine(K, () => whlBox(K, b - 0.05, b, 0.9, 5.5, L + 0.2, L + 1, lerpColor(c, 0xa8d8dc, 0.7), "lrt")); whlRest(K, a + 0.2, b - 1.4 > 0 ? a + 1.4 : a, 2.5, c, 0.5, 1.7); whlEye(K, 3, K.d - k, m + 1, L + 1.1, 1.1, 0.7);
  } else if (v === 1) {   // a floating frame over a room of glass
    whlHull(K, 3.1, "glass"); room(a + 1, b - 1, 3.1, n1, y, L); whlFrame(K, a, b, 1, 1.2, k, L, E + 0.2); whlFine(K, () => whlBox(K, a + 0.36, b - 0.36, 1.12, 1.18, L + 1.2, L + 1.27, WHL_WHITE, "fbt")); whlRest(K, a + 1, a + 1, 3.1, c, 1.3); whlStack(K, b - 1.5, 6.6, E + 0.2, E + 1); whlEye(K, 3, K.d - k, m - 1.8, L + 1.2, 1.1, 0.7); whlEye(K, 3, K.d - k, m + 1.8, L + 1.2, 1.1, 0.7); whlPot(K, a + 0.5, 2.4, y);
  } else if (v === 2) {   // a round end of glass between round trays
    const r = 2.3, p = a + r * 1.2, n = 1.1 + r * 1.1; whlHull(K, 3, "iron", "foot"); whlTurn(K, p, n, [[r, P], [r, E]], 8, c); for (const q of [P, L]) for (const i of q === P ? [-1, 0, 1, 2] : [-2, -1, 0, 1, 2]) { const go = () => whlTurnWin(K, p, n, r, 8, i, q + 0.45, q + 2.3, i < -1 ? 0.38 : 0.9); if (Math.abs(i) > 1) whlFine(K, go); else go(); } for (const q of [L - 0.12, E]) { whlTurn(K, p, n, [[r + 0.35, q], [r + 0.35, q + 0.26]], 8, WHL_WHITE); const lid = () => whlTurn(K, p, n, [[r + 0.35, q + 0.26], [0, q + 0.27]], 8, WHL_WHITE); if (q === E) lid(); else whlFine(K, lid); whlFine(K, () => whlTurn(K, p, n, [[r - 0.05, q - 0.01], [r + 0.35, q]], 8, shade(WHL_WHITE, 0.6))); }
    whlCube(K, p, b, 3, n1, P, L + 0.1, c); whlPanes(K, p + r + 0.3, b - 0.4, 3, P + 0.15, P + 2.3, undefined, K.blue); whlCube(K, p, b - W * 0.2, 4.2, k, L + 0.1, E - 0.1, c); whlPanes(K, p + r, b - W * 0.2 - 0.3, 4.2, L + 1, L + 2, undefined, K.blue); whlRim(K, p + r, b, 3.02, k, L + 0.1, c, "fr", 0.7); whlRest(K, -1, a, 3, c, p, 0.4); whlEye(K, 3, K.d - k, m, L + 1, 0.9, 0.8);
  } else if (v === 3) {   // three trays that draw back up the slope beside a tall wall
    whlHull(K, 1.9, "glass"); const x = b - 0.3; for (const [i, y0, y1] of [[0, y, L - 0.1], [1, L + 0.18, E - 0.1], [2, E + 0.18, E + 2.1]] as const) { const p = a + i * W * 0.17, n = 1.9 + i * 1.45, z = n1 - i * 0.04; room(p + 0.25, x, n, z, y0, y1, c, "bl"); whlSlab(K, p, x, n - 0.9, z + 0.03, y1, 0.28); } whlBox(K, x, b, 0.8, n1, P, E + 2.7, WHL_WHITE, "fblrt"); whlRest(K, a + 0.25, a, 1.9, c, 0.6, 0.5); whlPot(K, a + 0.7, 2.6, L + 0.18); whlPot(K, a + W * 0.17 + 0.6, 4, E + 0.18); whlEye(K, 3, K.d - n1, m + 1.6, L + 1, 0.9, 0.7);
  } else if (v === 4) {   // a tall blade with sun slats on one side of it and a terrace on the other
    const x = a + W * 0.52; whlHull(K, 2.4, "wall", "piers"); room(a, x, 2.1, n1, y, E, c, "bl"); whlSlab(K, a - 0.08, x, 1.1, n1 + 0.03, E, 0.28); const s = Math.round((E - L) / 0.48); whlFine(K, () => { for (let i = 0; i < s; i++) whlBox(K, a + 0.05, x, 1.2, 1.36, L + 0.35 + i * 0.44, L + 0.48 + i * 0.44, WHL_WHITE, "ftub"); }); whlSlab(K, a - 0.08, x, 1.1, 2.4, L, 0.2); whlBox(K, x, x + 0.34, 0.8, n1 - 0.02, P, E + 1.2, K.blue, "fblrt"); room(x + 0.34, b, 2.4, k, y, L, c, "br"); whlSlab(K, x + 0.34, b, 1.5, k + 0.03, L, 0.25); whlSlab(K, x + 0.34, b - 0.4, 3.6, k, L + 2.55, 0.16); whlSlim(K, b - 0.8, b - 0.62, 3.9, 4.08, L + 0.25, L + 2.55, WHL_WHITE, "f", "blr"); whlParasol(K, b - 1.6, 2.7, L + 0.25); whlRest(K, a, a, 2.4, c); whlEye(K, 3, K.d - n1, a + 2, L + 0.9, 0.9, 0.8);
  } else {   // one white sheet folded from the ground over the roof and down
    const x = a + W * 0.55, line: [number, number][] = [[a, y], [a + 0.5, P + 2], [x, E + 1], [b - 0.5, E - 0.6], [b, y]], F = K.F, f = 1, g = 2.2, mid = (a + b) / 2, inn = (i: number): [number, number] => [line[i][0] + [0.4, 0.42, 0, -0.42, -0.4][i], line[i][1] - [0, 0.1, 0.42, 0.38, 0][i]]; whlHull(K, 2.2, "iron");
    for (let i = 0; i < 4; i++) { const [p, q] = line[i], [r, s] = line[i + 1], [t, u] = inn(i), [e, z] = inn(i + 1), h: SbP3 = [(s - q) * -1, 0, r - p]; sbSlope(F, [p, -f, q], [r, -f, s], [r, -n1, s], [p, -n1, q], h, WHL_WHITE); sbSlope(F, [p, -f, q], [r, -f, s], [e, -f, z], [t, -f, u], [0, 1, 0], WHL_WHITE); whlFine(K, () => sbSlope(F, [t, -f, u], [e, -f, z], [e, -g, z], [t, -g, u], [-h[0], 0, -h[2]], shade(WHL_WHITE, 0.72))); }
    const l = [0, 1, 2, 3, 4].map(inn); whlPanel(K, whlSide(K, 0, g), a + 0.03, b - 0.03, y, line.map(([p, q], i): [number, number] => [p + [0.03, 0.03, 0, -0.03, -0.03][i], q - (i % 4 ? 0.05 : 0)]), 0, null); for (let i = 1; i < 4; i++) sbTri(F, [line[0][0], -n1, y], [line[i][0], -n1, line[i][1]], [line[i + 1][0], -n1, line[i + 1][1]], [0, -1, 0], c); whlFine(K, () => { const S = whlSide(K, 0, g); sbQ(S, a + 0.6 + (x - a - 0.5) * (WHL_H - 1.84) / (E - P - 1), l[3][0], 0.05, L - 0.12, L + 0.16, WHL_WHITE); for (const [t, z] of [[a + W * 0.22, P + 2.6], [mid - 0.2, E - 0.2], [a + W * 0.78, E - 0.6]]) sbQ(S, t - 0.05, t + 0.05, 0.04, y, z, WHL_DARK); }); whlBox(K, mid - 1.6, mid + 1.6, 1.3, g, L - 0.12, L + 0.16, WHL_WHITE, "flrtu"); whlFine(K, () => { whlBox(K, mid - 1.6, mid + 1.6, 1.3, 1.36, L + 0.9, L + 0.98, K.blue, "fbt"); for (let i = 0; i <= 8; i++) sbQ(F, mid - 1.6 + 0.3925 * i, mid - 1.54 + 0.3925 * i, -1.29, L + 0.16, L + 0.9, K.blue); }); whlRest(K, -1, -1, 2.2, c, 0.6); whlEye(K, 3, K.d - n1, m, L + 0.9, 0.7, 1);
  }
}
// 7: a house of brown stone with a white cube on it and a roof of reeds.
function whlStones(K: WhlKit) {
  const { a, b, m, n1, P, L, E, v, wall, stone } = K, W = b - a, up = lerpColor(wall, WHL_WHITE, 0.7), k = n1 - 0.04, y = P + 0.02;
  const face = (p0: number, p1: number, n: number, y0: number, y1: number) => whlRubble(K, whlSide(K, 0, n), p0, p1, y0, y1, stone);
  if (v === 0) {   // a stone storey, half of its roof under reeds
    const D = 1.7, x = a + W * 0.52; whlHull(K, D, "wall"); whlCube(K, a, b, D, n1, P, L, stone); face(a, b, D, P + 0.1, L - 0.2); whlCube(K, a + 0.04, x, 2.7, k, L, E, up); whlRim(K, a, b, D + 0.02, k, L, up, "fr", 0.6); whlReeds(K, x, b - 0.2, 2.9, k, L, L + 2.45, [x + (b - x) * 0.5, b - 0.45]); whlGarden(K, D, m, P); for (const t of [m - W * 0.3, m + W * 0.3]) whlWin(K, 0, D, t, 0.44, P + 0.8, P + 2.05, "shut", stone); whlWins(K, a, x, 2.7, 2, L + 0.9, L + 2.1, "shut", 0.4, up); whlRest(K, a, a, D, stone); whlEye(K, 3, K.d - k, a + 2, L + 0.9); whlStack(K, a + 0.9, 7, E, E + 1.1);
  } else if (v === 1) {   // a stone tower with a white parapet, and a reed porch before the low house
    const x = b - 3.7, t = E + 0.3; whlHull(K, 3.2, "piers"); whlCube(K, a, b - 0.04, 3.2, n1, P, L, up); whlBox(K, x, b, 1.2, 5.4, P, t, stone); face(x, b, 1.2, P + 0.1, t - 0.1); whlCube(K, x - 0.1, b + 0.1, 1.1, 5.5, t, t + 0.75, WHL_WHITE); whlWins(K, x, b, 1.2, 1, P + 0.7, P + 2.2, "arch", 0.55, stone); whlWins(K, x, b, 1.2, 1, L + 0.8, L + 2, "shut", 0.45, stone); whlFine(K, () => { whlWins(K, x, b, 1.2, 1, t - 0.85, t - 0.3, "slot", 0.22, stone); }); whlReeds(K, a, x - 0.02, 0.9, 3.2, y, P + 2.55, [a + 0.2, (a + x) / 2]); whlGarden(K, 3.2, x - 0.9, P); whlWins(K, a, x - 1.6, 3.2, 1, P + 0.8, P + 2, "shut", 0.45, up); whlRim(K, a, x, 3.22, k, L, up, "fl", 0.6); whlWash(K, a + 0.6, x - 0.6, 6, L); whlRest(K, a, a + 0.04, 5.4, up);
  } else if (v === 2) {   // leaning stone walls, a white cube in the middle and reeds on either side of it
    const f = 1, g = 1.9, F = K.F, h = Math.min(2.1, W * 0.23); whlHull(K, g, "none"); sbSlope(F, [a, -f, P], [b, -f, P], [b, -g, L], [a, -g, L], [0, 1, 0.2], stone); for (const [p, s] of [[a, -1], [b, 1]] as const) sbSlope(F, [p, -f, P], [p, -n1, P], [p, -n1, L], [p, -g, L], [s, 0, 0], stone); whlBox(K, a, b, g, n1, P, L, stone, "bt", K.roof);
    whlFine(K, () => { for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) { const u = hash2(i, j, K.seed, 37), t = a + W / 6 * (i + 0.1 + 0.3 * u), y0 = P + 0.2 + j * 0.66, o = (q: number) => 0.03 - f - (g - f) * (q - P) / WHL_H; if (Math.abs(t + 0.3 - m) < 1.2) continue; sbSlope(F, [t, o(y0), y0], [t + 0.7, o(y0), y0], [t + 0.7, o(y0 + 0.42), y0 + 0.42], [t, o(y0 + 0.42), y0 + 0.42], [0, 1, 0.2], shade(stone, u < 0.5 ? 0.8 : 1.16)); } }); whlBox(K, m - 1.1, m + 1.1, 0.7, g, P, L - 0.3, WHL_WHITE, "flrt"); whlGarden(K, 0.7, m, P, true);
    whlCube(K, m - h, m + h, 2.8, k, L, E, up); whlRim(K, a, b, g + 0.02, k, L, WHL_WHITE, "flr", 0.6); whlReeds(K, a + 0.3, m - h, 3.4, k - 0.6, L, L + 2.3, [a + 0.5]); whlReeds(K, m + h, b - 0.3, 3.4, k - 0.6, L, L + 2.3, [b - 0.5]); whlWins(K, m - h, m + h, 2.8, 2, L + 0.9, L + 2.1, "shut", 0.4, up); whlRest(K, a, a, 3, stone); whlEye(K, 3, K.d - k, m - 1, L + 0.9);
  } else if (v === 3) {   // stone arches, and one great roof of reeds over the whole terrace
    const D = 1.3, x = a + W * 0.4; whlHull(K, D, "none"); whlPorch(K, a, b, D, n1, P, L, 3, stone); whlCube(K, x, b - 0.6, 4.2, k, L, L + 2.4, up); whlRim(K, a, b, D + 0.02, k, L, up, "flr", 0.7); whlReeds(K, a - 0.1, b + 0.1, D + 0.1, k - 0.2, L, L + 2.75, [a + 0.2, a + W / 3, b - W / 3, b - 0.2]); whlFine(K, () => whlBox(K, a + 0.1, a + 0.32, k - 0.6, k - 0.38, L, L + 2.61, WHL_WHITE)); whlGarden(K, 4.2, x + 1, L); whlWins(K, x + 1.7, b - 0.6, 4.2, 1, L + 0.8, L + 1.9, "shut", 0.45, up); whlRest(K, a, a, 3, stone); whlEye(K, 3, K.d - k, m + 1, L + 0.9); whlPot(K, a + 0.9, 3, L); whlBloom(K, D, a + 1, L + 0.6);
  } else if (v === 4) {   // a round tower of stone and white cubes that climb behind it
    const r = 2, p = a + r * 1.1, n = 1.1 + r, t = E - 0.2; whlHull(K, 2.9, "iron"); whlCube(K, p, b, 2.9, n1, P, L); whlCube(K, p + 0.5, b - W * 0.22, 4.6, k, L, E + 0.3, up); whlTurn(K, p, n, [[r, P], [r * 0.93, t]], 8, stone); whlTurn(K, p, n, [[r + 0.08, t - 0.02], [r + 0.08, t + 0.65]], 8, WHL_WHITE); whlTurn(K, p, n, [[r + 0.08, t + 0.65], [0, t + 0.66]], 8, WHL_WHITE); whlFine(K, () => { whlTurn(K, p, n, [[r - 0.2, t + 0.685], [0, t + 0.69]], 8, K.roof); whlTurn(K, p, n, [[r * 0.9, t - 0.01], [r + 0.08, t - 0.02]], 8, shade(WHL_WHITE, 0.7)); }); whlFine(K, () => { for (let j = 0; j < 6; j++) for (const i of [-2, -1, 1, 2]) if ((i + j) % 2) whlTurnWin(K, p, n, r - 0.02 - j * 0.02, 8, i, P + 0.3 + j * 0.85, P + 0.75 + j * 0.85, 0.5, shade(stone, j % 3 ? 0.8 : 1.16)); });
    whlTurnWin(K, p, n, r, 8, 0, P + 0.7, P + 2.1, 0.55); whlTurnWin(K, p, n, r * 0.97, 8, 0, L + 0.6, L + 1.6, 0.5); whlReeds(K, p + r + 0.05, b, 0.9, 2.9, y, P + 2.5, [b - 0.2]); whlGarden(K, 2.9, p + r + 0.9, P); whlWins(K, p + r + 1.6, b, 2.9, 1, P + 0.9, P + 2.05); whlWins(K, p + r * 0.9, b - W * 0.22, 4.6, 1, L + 0.9, L + 2.1, "shut", 0.42, up); whlRest(K, -1, a, 2.9, wall, p); whlEye(K, 3, K.d - k, m + 0.6, L + 0.9);
  } else {   // a white cube that stands forward on stone piers, and two roofs of reeds
    const x = a + W * 0.6; whlHull(K, 3.2, "wall"); whlCube(K, a, b, 3.2, n1, P, L, stone); face(x, b, 3.2, P + 0.1, L - 0.2); whlSlim(K, a + 0.1, x, 0.8, k, L, E, up, "fblrt", "u"); whlFine(K, () => sbFlat(K.F, a + 0.4, x - 0.3, -k + 0.3, -1.1, E + 0.02, K.roof)); for (const p of [a + 0.2, x - 0.7]) whlBox(K, p, p + 0.6, 0.95, 1.55, y, L, stone); whlCeil(K, a + 0.1, x, 0.8, 3.2, L - 0.02); whlReeds(K, x + 0.02, b, 1, 3.2, y, P + 2.5, [b - 0.2]); whlReeds(K, x, b - 0.3, 3.9, k - 0.3, L, L + 2.3, [b - 0.5]); whlRim(K, x, b, 3.22, k, L, up, "fr", 0.6); whlGarden(K, 3.2, a + W * 0.3, P); whlWins(K, x, b, 3.2, 1, P + 0.8, P + 2, "shut", 0.42, stone); whlWins(K, a + 0.1, x, 0.8, W > 9.6 ? 3 : 2, L + 0.9, L + 2.1, "shut", 0.42, up); whlRest(K, a, a, 3.2, stone); whlEye(K, 3, K.d - k, a + 2, L + 0.9); whlEye(K, 1, a + 0.1, 4, L + 0.9);
  }
}

const WHL_DRAW = [whlCubes, whlDomes, whlVaults, whlCaptains, whlDoves, whlMills, whlSlabs, whlStones];
export function whlHouse(s: Batch, R: Recipe, b: Rect, rnd: Rand) { WHL_DRAW[(R.design as number) % WHL_KINDS](whlStart(s, R, b, rnd)); }
