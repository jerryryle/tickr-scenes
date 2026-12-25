// The houses that stand on Millbrook's slopes (contents.ts kind `hillHouse` with a `design`): painted clapboard over granite, under steep and varied roofs. DRAW.hillHouse in city.ts lifts one to its ground.
//
// A house is drawn in lengths p along its downhill front, n metres in from that front and y metres over the foot of its foundation, and may be mirrored along p.
// Its floor is at y = P. The house's own door is at the back, on that floor, and a foundation as tall as a storey has a second door at its foot in front.
// Paths lead to both doors (tools/housepaths.ts hpDoor), so where they stand is fixed.
//
// `design % SDL_KINDS` is the kind and the rest of the number is the model: its remainder by the kind's count of shapes picks the shape, and hashes of it pick the materials.
// A house of three storeys in a kind that is drawn with two stands on a storey of granite (sdlCellar).
// What stays past Batch.fineFrom's distance is the walls, the roofs with their pale edges, the glass and the fronts of the porches.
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
import { sbFlat, sbPic, sbPt, sbQ, sbSlope, sbTri, sbVar, sbWall, sbWoodDoor } from "./streetblocks.ts";

export const SDL_KINDS = 8;
type SdlP = readonly [p: number, n: number, y: number];
type SdlR = readonly [p0: number, p1: number, n0: number, n1: number];
type SdlLine = readonly (readonly [at: number, y: number])[];
type SdlRail = "sticks" | "boards" | "cross" | "wire";
interface SdlKit {
  s: Batch; F: SbFace; w: number; d: number; P: number; fl: number; h: number; n1: number;   // (h: metres a storey. n1: where the back wall stands)
  a: number; b: number; m: number;         // the ends of the walls and the middle, along p
  M: (k: number) => number; seed: number; cell: number;
  dn: number; up: number; walk: boolean;   // the middles of the front's door and the back's, and whether the front has one
  out: number;                             // how far a deck may stand out over the slope
  wall: number; roof: number; trim: number; stone: number; field: number; barn: number; shutter: number; door: number; frame: number;   // (stone: granite. field: fieldstone)
  round: boolean; rail: SdlRail;           // whether its columns are round, and what its porches' rails are
}
const SDL_H = 2.9;   // m a storey
const SDL_GRANITES = [0x9b9d99, 0x8b9093, 0xa8a398, 0x858a88], SDL_FIELDS = [0x8f8474, 0x7f7a70], SDL_SHUTTERS = [0x2f4a3e, 0x2c3b4e, 0x3a3436, 0x6e2e2a, 0x9fb09a], SDL_DOORS = [0x8e2f2c, 0x2f5a4a, 0x2f4a6e, 0xc29a3a, 0x33363a];
const SDL_WHITE = 0xf3efe4, SDL_BRICK = 0x8a4c3e, SDL_DARK = 0x2a2e32, SDL_WARM = 0xb07a3c, SDL_GOLD = 0xc8a040;
// Two texels of glass in the atlas, as the tile's u and v and the tile, whose lamps after dark are all warm (facade.ts): a pale pane and a deep one.
const SDL_PANES = [[0.47, 0.61, FACADE.VICT_SHOPWIN], [0.33, 0.65, FACADE.VICT_GOTHIC]] as const;
const sdlLum = (c: number) => ((c >> 16 & 255) * 0.3 + (c >> 8 & 255) * 0.59 + (c & 255) * 0.11) / 255;

function sdlStart(s: Batch, R: Recipe, b: Rect, rnd: Rand): SdlKit {
  const m = Math.floor((R.design as number) / SDL_KINDS), M = (k: number) => hash2(m, k, 0x5d, 0xb10c), of = (l: readonly number[], k: number) => l[Math.floor(M(k) * l.length)];
  const w = b.x1 - b.x0, d = b.z1 - b.z0, P = R.plinth as number, fl = R.floors as number, bays = Math.max(1, Math.round(w / BAY)), wall = R.wall as number, lum = sdlLum(wall);
  const back = w * (Math.floor(bays / 2) + 0.5) / bays, walk = P >= 2.7, flip = (!walk || bays % 2 === 1) && M(1) < 0.5;   // (Mirrored only where the front's door stays in the nearer half.)
  const F: SbFace = { s, side: 0, which: 0, a: (flip ? b.x1 : b.x0) - 9, n: b.z0 - 18, da: flip ? -1 : 1, dn: 0, oa: 0, on: -1, L: w, low: 9, high: 9, c0: false, c1: false };
  for (const [x, z] of [[b.x0, b.z1], [b.x1, b.z1], [b.x1, b.z0], [b.x0, b.z0]]) PLACED.foot.push(...toTile(x, z));
  WALLS.at = { ...b, top: P + fl * SDL_H };   // (what stands near asks where the walls are, as facadeBox would tell it)
  const trim = lum > 0.83 && M(4) < 0.5 ? of([0x5a6a70, 0x4c6656, 0x86544a], 5) : SDL_WHITE, red = wall >> 16 > (wall >> 8 & 255) * 1.6;
  return {
    s, F, w, d, P, fl, h: SDL_H, n1: d - 0.1, a: 0.3, b: w - 0.3, m: w / 2, M, seed: m, cell: Math.floor(rnd() * 40), dn: walk ? (flip ? back : w - back) : w * 0.34, up: flip ? w - back : back, walk, out: P >= 1.8 ? 0.8 : 0,
    wall, roof: (R.gable as number | undefined) ?? 0x4a5560, trim, stone: of(SDL_GRANITES, 2), field: of(SDL_FIELDS, 3), barn: red ? 0x8d8678 : of([0x8f3d31, 0x8f3d31, 0x8d8678, 0x6d5646], 6),
    shutter: of(SDL_SHUTTERS.filter((c) => Math.abs(sdlLum(c) - lum) > 0.12), 7), door: of(SDL_DOORS, 8), frame: SDL_WHITE, round: M(9) < 0.5, rail: (["sticks", "sticks", "cross", "boards"] as const)[Math.floor(M(10) * 4)],
  };
}

// ---- pieces ------------------------------------------------------------------------------------------
// What `f` draws is dropped when the house is far off.
const sdlFine = (K: SdlKit, f: () => void) => { const m = K.s.mark(); f(); K.s.fineFrom(m); };
const sdlPt = (q: SdlP): SbP3 => [q[0], -q[1], q[2]];
const sdlMix = (a: SdlP, b: SdlP, u: number): SdlP => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
const sdlGrow = (r: SdlR, e: number, f = e): SdlR => [r[0] - e, r[1] + e, r[2] - f, r[3] + f];
// One side of the house, 0 the front, 1 the end at p = 0, 2 the end at p = w and 3 the back, moved in by `pos` m. Its t is p on the front and back and n on the ends.
function sdlSide(K: SdlKit, side: number, pos: number): SbFace {
  const F = K.F, da = F.da;
  if (side === 0) return { ...F, n: F.n + pos };
  if (side === 3) return { ...F, n: F.n + K.d - pos, on: 1 };
  return { ...F, a: side === 1 ? F.a + da * pos : F.a + da * (K.w - pos), da: 0, dn: 1, oa: side === 1 ? -da : da, on: 0, L: K.d };
}
// A box over `r`. `parts`: "f" front, "b" back, "l" and "r" its ends at p0 and p1, "t" top, "u" underside. `skin` lays clapboard or coursed stone from the atlas on its walls.
type SdlSkin = "plain" | "laps" | "stone";
function sdlBox(K: SdlKit, r: SdlR, y0: number, y1: number, c: number, parts = "fblr", skin: SdlSkin = "plain", top = c) {
  const F = K.F, [p0, p1, n0, n1] = r; if (p1 - p0 < 0.01 || n1 - n0 < 0.01 || y1 - y0 < 0.01) return;
  const wall = (t0: number, o0: number, t1: number, o1: number, ht: number, ho: number) => {
    const l = Math.abs(t1 - t0) + Math.abs(o1 - o0);
    if (skin === "laps") sbWall(F, t0, o0, t1, o1, ht, ho, y0, y1, c, sbVar(FACADE.SIDING, 2), 0.05, 0.14, y0 / 2.4, (y1 - y0) / 2.4);
    else if (skin === "stone") sbWall(F, t0, o0, t1, o1, ht, ho, y0, y1, c, sbVar(FACADE.VICT_PLAIN, 2), 0, Math.max(1, Math.round(l / 3)), 0, (y1 - y0) / 3);
    else sbWall(F, t0, o0, t1, o1, ht, ho, y0, y1, c);
  };
  for (const q of parts) {
    if (q === "f") wall(p0, -n0, p1, -n0, 0, 1); else if (q === "b") wall(p0, -n1, p1, -n1, 0, -1); else if (q === "l") wall(p0, -n0, p0, -n1, -1, 0); else if (q === "r") wall(p1, -n0, p1, -n1, 1, 0);
    else sbFlat(F, p0, p1, -n1, -n0, q === "t" ? y1 : y0, q === "t" ? top : shade(c, 0.6), q === "t" ? 1 : -1);
  }
}
// The same with only `far` of its parts seen from afar.
const sdlSlim = (K: SdlKit, r: SdlR, y0: number, y1: number, c: number, far: string, near: string, top = c) => { sdlBox(K, r, y0, y1, c, far, "plain", top); sdlFine(K, () => sdlBox(K, r, y0, y1, c, near, "plain", top)); };
// The sloping sides between a rectangle at y0 and a smaller or larger one at y1, which may be a line or a point.
function sdlFrust(K: SdlKit, r: SdlR, y0: number, q: SdlR, y1: number, c: number, parts = "fblr") {
  const F = K.F, h = y1 - y0, side = (A: SbP3, B: SbP3, C: SbP3, D: SbP3, H: SbP3, k: number) => { if (Math.hypot(C[0] - D[0], C[1] - D[1]) < 0.02) sbTri(F, A, B, C, H, shade(c, k)); else sbSlope(F, A, B, C, D, H, shade(c, k)); };
  if (parts.includes("f")) side([r[0], -r[2], y0], [r[1], -r[2], y0], [q[1], -q[2], y1], [q[0], -q[2], y1], [0, h, q[2] - r[2]], 1.05);
  if (parts.includes("b")) side([r[0], -r[3], y0], [r[1], -r[3], y0], [q[1], -q[3], y1], [q[0], -q[3], y1], [0, -h, r[3] - q[3]], 0.93);
  if (parts.includes("l")) side([r[0], -r[2], y0], [r[0], -r[3], y0], [q[0], -q[3], y1], [q[0], -q[2], y1], [-h, 0, q[0] - r[0]], 1);
  if (parts.includes("r")) side([r[1], -r[2], y0], [r[1], -r[3], y0], [q[1], -q[3], y1], [q[1], -q[2], y1], [h, 0, r[1] - q[1]], 0.97);
}
// A triangle that carries the batch's aux, so that it glows after dark, and a level board of it seen from below: a porch's warm ceiling.
function sdlLit(K: SdlKit, p: SdlP, q: SdlP, r: SdlP, h: SbP3, c: number) {
  const F = K.F, P = sbPt(F, p[0], -p[1]), Q = sbPt(F, q[0], -q[1]), R = sbPt(F, r[0], -r[1]), O = sbPt(F, 0, 0), H = sbPt(F, h[0], h[1]);
  K.s.tri(P[0], p[2], P[1], Q[0], q[2], Q[1], R[0], r[2], R[1], c, [H[0] - O[0], h[2], H[1] - O[1]], true);
}
// (over: it has an upper side, for a roof whose ends are open.)
function sdlCeil(K: SdlKit, p0: number, p1: number, n0: number, n1: number, y: number, over = false) {
  if (p1 - p0 < 0.05 || n1 - n0 < 0.05) return;
  sdlFine(K, () => { K.s.aux.set(0, 0, -6); sdlLit(K, [p0, n0, y], [p1, n0, y], [p1, n1, y], [0, 0, -1], SDL_WARM); sdlLit(K, [p0, n0, y], [p1, n1, y], [p0, n1, y], [0, 0, -1], SDL_WARM); K.s.aux.set(0, 0, -1); if (over) sbFlat(K.F, p0, p1, -n1, -n0, y + 0.01, shade(SDL_WHITE, 0.7)); });
}
// The height of a line of points at t.
const sdlAt = (l: SdlLine, t: number) => { for (let i = 0; i + 1 < l.length; i++) if (t <= l[i + 1][0]) return l[i][1] + (l[i + 1][1] - l[i][1]) * (t - l[i][0]) / Math.max(0.001, l[i + 1][0] - l[i][0]); return l[l.length - 1][1]; };
// A wall of glass between four corners in order round it, the first two its foot, facing the way h points: `n` panes between bars, and bars across at the shares `cross` of its height.
function sdlGlass(K: SdlKit, A: SdlP, B: SdlP, C: SdlP, D: SdlP, n: number, h: SbP3, cross: readonly number[] = [], bar = K.frame) {
  const l = Math.hypot(...h), off = (q: SdlP, k: number): SdlP => [q[0] + h[0] / l * k, q[1] - h[1] / l * k, q[2] + h[2] / l * k], m = Math.min(3, Math.ceil(n / 2));
  for (let i = 0; i < m; i++) {
    const [gu, gv, gt] = SDL_PANES[hash2(K.cell, K.seed, 3, 8) < 0.6 ? 0 : 1], a = sdlMix(A, B, i / m), b = sdlMix(A, B, (i + 1) / m), c = sdlMix(D, C, (i + 1) / m), e = sdlMix(D, C, i / m);
    K.s.aux.set(K.cell++ + gu, gv, gt);
    if (c[2] - b[2] > 0.05) sdlLit(K, a, b, c, h, 0xffffff);
    if (e[2] - a[2] > 0.05) sdlLit(K, a, c, e, h, 0xffffff);
  }
  K.s.aux.set(0, 0, -1);
  const k = 0.05 / Math.hypot(B[0] - A[0], B[1] - A[1]), q = (a: SdlP, b: SdlP, c: SdlP, e: SdlP, o: number) => sbSlope(K.F, sdlPt(off(a, o)), sdlPt(off(b, o)), sdlPt(off(c, o)), sdlPt(off(e, o)), h, bar);
  sdlFine(K, () => {
    for (let i = 0; i <= n; i++) { const u = Math.max(0, i / n - k), v = Math.min(1, i / n + k), a = sdlMix(A, B, u), e = sdlMix(D, C, u); if (e[2] - a[2] > 0.3) q(a, sdlMix(A, B, v), sdlMix(D, C, v), e, 0.03); }
    for (const x of cross) { const u = x + 0.1 / Math.max(1, D[2] - A[2]); q(sdlMix(A, D, x), sdlMix(B, C, x), sdlMix(B, C, u), sdlMix(A, D, u), 0.05); }
  });
}
// The same upright on the front, over p0..p1 at n.
const sdlPanes = (K: SdlKit, p0: number, p1: number, n: number, y0: number, y1: number, count = Math.max(2, Math.round((p1 - p0) / 1.1)), cross: readonly number[] = [0.7], bar = K.frame) => sdlGlass(K, [p0, n, y0], [p1, n, y0], [p1, n, y1], [p0, n, y1], count, [0, 1, 0], cross, bar);
// The line of a round arch from (a, y) to (b, y).
const sdlBow = (a: number, b: number, y: number, rise = (b - a) / 2): [number, number][] => [0, 1, 2, 3, 4].map((i) => [(a + b) / 2 - Math.cos(i * Math.PI / 4) * (b - a) / 2, y + Math.sin(i * Math.PI / 4) * rise]);
// An upright shape on a side from y0 up to such a line, `o` proud of it: a flat colour, or (null) glass.
function sdlPanel(K: SdlKit, F: SbFace, y0: number, line: SdlLine, o: number, c: number | null) {
  const [t0, y] = line[0], t1 = line[line.length - 1][0], fan = (f: (a: SbP3, b: SbP3, d: SbP3) => void) => { for (let i = 1; i + 1 < line.length; i++) f([t0, o, y], [line[i][0], o, line[i][1]], [line[i + 1][0], o, line[i + 1][1]]); };
  if (c !== null) { if (y - y0 > 0.02) sbQ(F, t0, t1, o, y0, y, c); fan((a, b, e) => sbTri(F, a, b, e, [0, 1, 0], c)); return; }
  const [gu, gv, gt] = SDL_PANES[1], u = K.cell++ + gu, O = sbPt(F, 0, 0), H = sbPt(F, 0, 1);
  if (y - y0 > 0.02) sbQ(F, t0, t1, o, y0, y, 0xffffff, gt, u, 0, gv, 0);
  sdlFine(K, () => { K.s.aux.set(u, gv, gt); fan((a, b, e) => { const [A, B, E] = [a, b, e].map((q) => sbPt(F, q[0], q[1])); K.s.tri(A[0], a[2], A[1], B[0], b[2], B[1], E[0], e[2], E[1], 0xffffff, [H[0] - O[0], 0, H[1] - O[1]], true); }); K.s.aux.set(0, 0, -1); });
}
// A sash window on a side: a sheet of glass in a frame with a cap, small panes and, on the front, dark shutters. An "arch" one has a round head. It is 2 triangles from afar.
interface SdlSash { shut?: boolean; arch?: boolean; panes?: number; leaf?: number }   // (leaf: the most a shutter may be wide)
function sdlWin(K: SdlKit, side: number, pos: number, t0: number, t1: number, y0: number, y1: number, o: SdlSash = {}) {
  const F = sdlSide(K, side, pos), w = t1 - t0, front = side === 0; if (w < 0.3 || y1 - y0 < 0.3) return;
  const top = o.arch ? y1 - w / 2 : y1;
  if (o.arch) sdlPanel(K, F, y0, sdlBow(t0, t1, top), 0.055, null);
  else { const [gu, gv, gt] = SDL_PANES[1]; sbQ(F, t0, t1, 0.055, y0, y1, 0xffffff, gt, K.cell++ + gu, 0, gv, 0); }
  sdlFine(K, () => {
    if (o.arch) sdlPanel(K, F, y0 - 0.1, sdlBow(t0 - 0.13, t1 + 0.13, top), 0.036, K.frame); else sbQ(F, t0 - 0.1, t1 + 0.1, 0.036, y0 - 0.1, y1 + (front ? 0.24 : 0.1), K.frame);
    if (!front) return;
    const n = o.panes ?? (w < 0.6 ? 1 : 2), y = y0 + (top - y0) * 0.52;
    for (let i = 1; i < n; i++) sbQ(F, t0 + w * i / n - 0.035, t0 + w * i / n + 0.035, 0.068, y0, top, K.frame);
    if (y1 - y0 > 0.9) sbQ(F, t0, t1, 0.08, y, y + 0.08, K.frame);
    const l = Math.min(w * 0.42, o.leaf ?? 9); if (o.shut && l > 0.12) for (const t of [t0 - 0.12 - l, t1 + 0.12]) sbQ(F, t, t + l, 0.05, y0 - 0.02, top + 0.02, K.shutter);
  });
}
// `n` windows evenly over p0..p1 of the front at n0, each `half` to either side of its middle, and no wider with its shutters than its share of the wall.
function sdlRow(K: SdlKit, p0: number, p1: number, n0: number, n: number, y0: number, y1: number, half = 0.42, o: SdlSash = { shut: true }) { const u = (p1 - p0) / n / 2, h = Math.min(half, u - 0.12); for (let i = 0; i < n; i++) { const m = p0 + (p1 - p0) * (i + 0.5) / n; sdlWin(K, 0, n0, m - h, m + h, y0, y1, { ...o, leaf: u - h - 0.14 }); } }
// A door: the pathway's, with a cap on it, or a glazed one from a room to its porch, which is seen from afar.
function sdlDoor(K: SdlKit, side: number, pos: number, t: number, y: number, c = K.door) {
  const F = sdlSide(K, side, pos);
  sdlFine(K, () => { sbQ(F, t - 0.7, t + 0.7, 0.04, y, y + 2.36, K.frame); sbQ(F, t - 0.82, t + 0.82, 0.075, y + 2.2, y + 2.42, K.frame); sbPic(F, t - 0.52, t + 0.52, 0.06, y, y + 2.14, sbWoodDoor(Math.floor(K.M(11) * 4)), c); });
}
function sdlPorchDoor(K: SdlKit, n: number, t: number, y: number) {
  const F = sdlSide(K, 0, n), [gu, gv, gt] = SDL_PANES[0]; sbQ(F, t - 0.48, t + 0.48, 0.055, y + 0.02, y + 2.1, K.door);
  sdlFine(K, () => { sbQ(F, t - 0.66, t + 0.66, 0.04, y + 0.02, y + 2.34, K.frame); sbQ(F, t - 0.3, t + 0.3, 0.07, y + 0.95, y + 1.85, 0xffffff, gt, K.cell++ + gu, 0, gv, 0); });
}
// The windows of the two ends and the back, `rows` storeys of them from y, and the house's own door. The ends' walls are at p = e0 and e1 (null: none), from n0 to the back, and the windows of their upper storeys stand in the front part. The back wall runs over `span`.
function sdlRest(K: SdlKit, e0: number | null, e1: number | null, n0: number, y: number, rows: number, back = rows, span: readonly [number, number] = [e0 ?? 0, e1 ?? K.w], from = 0, joints: readonly number[] = []) {   // (`from`: where a tower at e1's end of the front leaves that side clear. `joints`: where one part's back wall meets the next one's, which no window crosses)
  const L = K.n1 - n0;
  for (let i = 0; i < Math.max(rows, back); i++) {
    const a = y + i * K.h + 0.85, b = a + 1.35, k = 0.06 * K.M(20 + i), two = L > 5 && i === 0;
    if (i < rows) {
      const ends = () => { if (e0 !== null) sdlWin(K, 1, e0, n0 + L * (0.16 + k), n0 + L * (0.16 + k) + 0.9, a, b); if (e1 !== null) { const n = Math.max(from, n0 + L * (0.18 + k)); sdlWin(K, 2, K.w - e1, n, n + 0.9, a, b); } };
      if (i) sdlFine(K, ends); else ends();
      if (two) sdlFine(K, () => { if (e0 !== null) sdlWin(K, 1, e0, n0 + L * 0.6, n0 + L * 0.6 + 0.9, a, b); if (e1 !== null) sdlWin(K, 2, K.w - e1, n0 + L * 0.62, n0 + L * 0.62 + 0.9, a, b); });
    }
    if (i < back) sdlFine(K, () => { for (const m of [K.up - 2.1, K.up + 2.1]) if (m - 0.7 > span[0] && m + 0.7 < span[1] && !joints.some((j) => Math.abs(m - j) < 0.65)) sdlWin(K, 3, K.d - K.n1, m - 0.45, m + 0.45, a, b); });
  }
  sdlDoor(K, 3, K.d - K.n1, K.up, K.P);
}

// `count` windows more in the back wall, over p0..p1.
const sdlBack = (K: SdlKit, p0: number, p1: number, count: number, y: number, h = 1.4) => sdlFine(K, () => { for (let i = 0; i < count; i++) { const p = p0 + (p1 - p0) * (i + 0.5) / count; sdlWin(K, 3, K.d - K.n1 - 0.03, p - 0.45, p + 0.45, y, y + h); } });

// ---- roofs and rooms -----------------------------------------------------------------------------------
// A sloping slab over four points in order round it, which its underside lies on, `th` thick, with edges of the trim's colour. `far` and `near` name its edges, each by the point it starts from.
function sdlSlab(K: SdlKit, q: readonly SdlP[], th: number, c: number, far = "02", near = "13", edge = K.trim) {
  const F = K.F, lo = q.map(sdlPt), hi = q.map((v): SbP3 => [v[0], -v[1], v[2] + th]), mt = (lo[0][0] + lo[2][0]) / 2, mo = (lo[0][1] + lo[2][1]) / 2;
  const rim = (e: string) => { for (const k of e) { const i = Number(k), j = (i + 1) % 4; sbSlope(F, lo[i], lo[j], hi[j], hi[i], [(lo[i][0] + lo[j][0]) / 2 - mt, (lo[i][1] + lo[j][1]) / 2 - mo, 0], edge); } };
  sbSlope(F, hi[0], hi[1], hi[2], hi[3], [0, 0, 1], c); rim(far);
  sdlFine(K, () => { sbSlope(F, lo[0], lo[1], lo[2], lo[3], [0, 0, -1], shade(edge, 0.62)); rim(near); });
}
// Roof lines from a to b with their eaves at E: a plain pitch with its ridge at m, a gambrel, and a barn's bow.
const sdlPitch = (a: number, b: number, E: number, rise: number, m = (a + b) / 2): [number, number][] => [[a, E], [m, E + rise], [b, E]];
const sdlGambrel = (a: number, b: number, E: number, rise: number, k = 0.34, v = 0.68): [number, number][] => { const h = (b - a) / 2; return [[a, E], [a + h * k, E + rise * v], [a + h, E + rise], [b - h * k, E + rise * v], [b, E]]; };
// The wall under such a line on a side, from y0 up.
function sdlEnd(K: SdlKit, side: number, pos: number, y0: number, line: SdlLine, c: number) {
  const F = sdlSide(K, side, pos);
  for (let i = 0; i + 1 < line.length; i++) {
    const [a, y] = line[i], [b, z] = line[i + 1], H: SbP3 = [0, 1, 0]; if (b - a < 0.01) continue;
    if (y - y0 < 0.01) { if (z - y0 > 0.01) sbTri(F, [a, 0, y0], [b, 0, y0], [b, 0, z], H, c); } else if (z - y0 < 0.01) sbTri(F, [a, 0, y0], [b, 0, y0], [a, 0, y], H, c); else sbSlope(F, [a, 0, y0], [b, 0, y0], [b, 0, z], [a, 0, y], H, c);
  }
}
// A roof of slabs under a line, drawn out from a0 to a1: along n when the line runs over p (its gable to the front), or along p when the line runs over n. Its line passes the walls by `e` at either end, and `rows` lays courses of slate on it.
function sdlRoof(K: SdlKit, along: "n" | "p", a0: number, a1: number, wall: SdlLine, e: readonly [number, number], c: number, th = 0.2, rows = 2.1, small = false) {
  const k = wall.length - 1, slope = (i: number) => (wall[i + 1][1] - wall[i][1]) / (wall[i + 1][0] - wall[i][0]), line = wall.map(([t, y], i): [number, number] => i === 0 ? [t - e[0], y - e[0] * slope(0)] : i === k ? [t + e[1], y + e[1] * slope(k - 1)] : [t, y]);
  const at = (i: number, a: number, o = 0): SdlP => along === "n" ? [line[i][0], a, line[i][1] + o] : [a, line[i][0], line[i][1] + o];
  for (let i = 0; i < k; i++) {
    const rise = line[i + 1][1] - line[i][1], C = shade(c, rise > 0 ? 1.08 : 0.92), first = i === 0 ? "3" : "", last = i === k - 1 ? "1" : "", q = [at(i, a0), at(i + 1, a0), at(i + 1, a1), at(i, a1)];
    if (along === "n") sdlSlab(K, q, th, C, small ? "" : "0", (small ? "0" : "2") + first + last); else sdlSlab(K, q, th, C, small ? "" : first, (small ? first : "") + "02" + last);
    if (rows && !small) sdlFine(K, () => {
      const L = Math.hypot(line[i + 1][0] - line[i][0], rise), n = Math.round(L / rows), h = 0.13 / L, up = th + 0.025 * L / Math.abs(line[i + 1][0] - line[i][0]), on = (u: number, a: number) => sdlPt(sdlMix(at(i, a, up), at(i + 1, a, up), u));
      for (let j = 1; j < n; j++) sbSlope(K.F, on(j / n - h, a0 + 0.02), on(j / n + h, a0 + 0.02), on(j / n + h, a1 - 0.02), on(j / n - h, a1 - 0.02), [0, 0, 1], shade(C, 0.86));
    });
  }
}
// A room under a gabled roof: its walls over `r` from y0, the two walls under the roof's line, and the roof. The line runs over p ("n": a gable to the front) or over n ("p"), from wall to wall.
interface SdlRoomOpts {
  parts?: string;                          // the walls it has, as sdlBox's (all)
  e?: number | readonly [number, number];  // how far its eaves pass the walls (0.35)
  over?: readonly [number, number];        // how far its roof passes its first and second gable (0.35, 0.3)
  fore?: number;                           // how far its front gable stands out over a porch, before its front wall
  gable?: number;                          // the colour of the wall under the roof (its walls')
  skin?: SdlSkin; small?: boolean; boards?: boolean; rows?: number;   // (small: a dormer, which keeps only its front from afar. boards: whether it has corner boards)
}
function sdlRoom(K: SdlKit, r: SdlR, y0: number, along: "n" | "p", line: SdlLine, c: number, o: SdlRoomOpts = {}) {
  const parts = o.parts ?? "fblr", [p0, p1, n0, n1] = r, L = line[0][1], H = line[line.length - 1][1], lo = Math.min(L, H), e = o.e ?? 0.35, eaves = typeof e === "number" ? [e, e] as const : e, [f, g] = o.over ?? [0.35, 0.3], fore = o.fore ?? 0, skin = o.skin ?? "laps", gable = o.gable ?? shade(c, 0.97);
  const [first, second, end0, end1] = along === "n" ? ["l", "r", "f", "b"] : ["f", "b", "l", "r"], near = o.small ? sdlFine : (_: SdlKit, f: () => void) => f();
  const has = (q: string) => parts.includes(q) ? q : "";
  near(K, () => { sdlBox(K, r, y0, L, c, has(first), skin); sdlBox(K, r, y0, H, c, has(second), skin); });
  sdlBox(K, r, y0, lo, c, has(end0) + has(end1), skin);
  const [s0, s1, x0, x1] = along === "n" ? [0, 3, n0 - fore, K.d - n1] : [1, 2, p0, K.w - p1];
  if (has(end0)) sdlEnd(K, s0, x0, lo, line, gable);
  if (has(end1)) sdlEnd(K, s1, x1, lo, line, shade(gable, 0.96));
  near(K, () => sdlRoof(K, along, along === "n" ? n0 - fore - f : p0 - f, along === "n" ? n1 + g : p1 + g, line, eaves, K.roof, o.small ? 0.14 : 0.2, o.rows ?? 2.1, o.small));
  if (o.small || o.boards === false) return;
  sdlFine(K, () => {   // (boards of the trim's colour at the front's corners, and on the ends' front corners)
    const h = (x: number, y: number) => along === "n" ? y : L, F = sdlSide(K, 0, n0);
    if (has("f")) { sbQ(F, p0, p0 + 0.2, 0.014, y0, h(p0, L), K.trim); sbQ(F, p1 - 0.2, p1, 0.014, y0, h(p1, H), K.trim); }
    if (has("l")) sbQ(sdlSide(K, 1, p0), n0, n0 + 0.2, 0.014, y0, L, K.trim);
    if (has("r")) sbQ(sdlSide(K, 2, K.w - p1), n0, n0 + 0.2, 0.014, y0, along === "n" ? H : L, K.trim);
  });
}
// A hipped roof over `r` with its eaves, `e` out, at y. Its ridge is `ridge` long, along p (0: a point), or it ends in a flat top that is `flat` m deep.
function sdlHip(K: SdlKit, r: SdlR, y: number, rise: number, e: number, ridge: number, flat = 0) {
  const q = sdlGrow(r, e, Math.min(e, 0.5)), m = (r[0] + r[1]) / 2, n = (r[2] + r[3]) / 2, top: SdlR = [m - ridge / 2, m + ridge / 2, n - flat / 2, n + flat / 2], z = y + 0.2 + rise;
  sdlSlim(K, q, y, y + 0.2, K.trim, "fb", "lru"); sdlFrust(K, q, y + 0.2, top, z, K.roof); if (flat) { sbFlat(K.F, top[0], top[1], -top[3], -top[2], z, shade(K.roof, 0.86)); sdlWalk(K, top, z); }
}
// A mansard over `r` from its cornice at y: steep sides of slate `h` tall in one of three curves, two bands of a paler slate, and a flat top with a curb round it. It returns the top's height.
type SdlCurve = "straight" | "flare" | "bulge";
const SDL_CURVES: Record<SdlCurve, SdlLine> = { straight: [[0.12, 0], [-0.7, 1]], flare: [[0.38, 0], [-0.32, 0.42], [-0.72, 1]], bulge: [[0.12, 0], [0, 0.5], [-0.75, 1]] };   // (how far out it is, and at what share of its height)
function sdlMansard(K: SdlKit, r: SdlR, y: number, h: number, curve: SdlCurve) {
  const c = K.roof, l = SDL_CURVES[curve], b = y + 0.3, T = b + h, pale = lerpColor(c, 0xb9a99a, 0.4);
  sdlSlim(K, sdlGrow(r, 0.42), y, b, K.trim, "f", "lrbtu");
  // (The slopes start at the walls' top, behind the cornice, and end behind the curb, so that no gap shows where those are dropped.)
  for (let i = 0; i + 1 < l.length; i++) sdlFrust(K, sdlGrow(r, l[i][0]), i ? b + l[i][1] * h : y, sdlGrow(r, l[i + 1][0]), i + 2 < l.length ? b + l[i + 1][1] * h : T + 0.15, c);
  const e = l[l.length - 1][0], q = sdlGrow(r, e), wide = (u: number) => { for (let i = 0; i + 1 < l.length; i++) if (u <= l[i + 1][1]) return l[i][0] + (l[i + 1][0] - l[i][0]) * (u - l[i][1]) / (l[i + 1][1] - l[i][1]); return e; }, k = l.length > 2 ? l[1][1] : 0;
  sdlSlim(K, sdlGrow(q, 0.1), T, T + 0.16, K.trim, "ft", "lrbu", shade(c, 0.86));
  sdlFine(K, () => { for (const [u, v] of [[k + 0.1, k + 0.24], [k + 0.36, k + 0.5]]) sdlFrust(K, sdlGrow(r, wide(u) + 0.03), b + u * h, sdlGrow(r, wide(v) + 0.03), b + v * h, pale, "flr"); });
  return T + 0.16;
}
// A railing round a roof's flat top: a widow's walk.
function sdlWalk(K: SdlKit, r: SdlR, y: number) {
  const [p0, p1, n0, n1] = r, k = 0.09, u = y + 0.6, v = y + 0.72; sdlBox(K, [p0, p1, n0, n0 + k], u, v, K.trim, "f");
  sdlFine(K, () => {
    sdlBox(K, [p0, p1, n0, n0 + k], u, v, K.trim, "bt"); sdlBox(K, [p0, p1, n1 - k, n1], u, v, K.trim, "fbt"); for (const p of [p0, p1 - k]) sdlBox(K, [p, p + k, n0 + k, n1 - k], u, v, K.trim, "lr");
    for (const p of [p0, (p0 + p1 - k) / 2, p1 - k]) sdlBox(K, [p, p + k, n0 + 0.01, n0 + k], y, u, K.trim, "f"); for (const p of [p0, p1 - k]) sdlBox(K, [p, p + k, n1 - k, n1 - 0.01], y, u, K.trim, p === p0 ? "bl" : "br");
  });
}
// A round or many-sided thing about (p, n), its half-width r at each height y of `prof`, with N sides, one of them square to the front. `keep` says which sides it has, by the way they face.
function sdlTurn(K: SdlKit, p: number, n: number, prof: SdlLine, N: number, c: number, keep: (t: number, o: number) => boolean = () => true) {
  const at = (i: number, r: number, y: number): SbP3 => { const a = Math.PI / 2 + (i - 0.5) / N * Math.PI * 2, q = r / Math.cos(Math.PI / N); return [p + Math.cos(a) * q, -n + Math.sin(a) * q, y]; };
  for (let i = 0; i < N; i++) {
    const a = Math.PI / 2 + i / N * Math.PI * 2, t = Math.cos(a), o = Math.sin(a), C = shade(c, i % 2 ? 0.95 : 1.03); if (!keep(t, o)) continue;
    for (let j = 0; j + 1 < prof.length; j++) {
      const [r, y] = prof[j], [q, z] = prof[j + 1], H: SbP3 = [t * (z - y), o * (z - y), r - q];
      if (q < 0.01) sbTri(K.F, at(i, r, y), at(i + 1, r, y), [p, -n, z], H, C); else if (r < 0.01) sbTri(K.F, [p, -n, y], at(i, q, z), at(i + 1, q, z), H, C); else sbSlope(K.F, at(i, r, y), at(i + 1, r, y), at(i + 1, q, z), at(i, q, z), H, C);
    }
  }
}
// The edge and the slopes of a roof on such a thing: `prof` starts at its eaves' foot, whose edge is `th` tall, over walls r wide.
function sdlTurnRoof(K: SdlKit, p: number, n: number, r: number, prof: SdlLine, th: number, N: number, keep?: (t: number, o: number) => boolean, c = K.roof) {
  const [[e, y], ...up] = prof; sdlTurn(K, p, n, [[e, y], [e, y + th]], N, K.trim, (u, o) => o > -0.1 && (!keep || keep(u, o))); sdlTurn(K, p, n, [[e, y + th], ...up], N, c, keep);
  sdlFine(K, () => { sdlTurn(K, p, n, [[e, y], [e, y + th]], N, K.trim, (u, o) => o <= -0.1 && (!keep || keep(u, o))); sdlTurn(K, p, n, [[r - 0.03, y - 0.02], [e, y]], N, shade(SDL_WHITE, 0.7), keep); });
}
// A window on such a thing's side `i` (0 looks to the front, 1 and -1 to either side of it), where it is r wide, over the middle `k` of that side.
function sdlTurnWin(K: SdlKit, p: number, n: number, r: number, N: number, i: number, y0: number, y1: number, k = 0.5, panes = 2) {
  const a = Math.PI / 2 + i / N * Math.PI * 2, u = Math.cos(a), v = Math.sin(a), q = (y: number, e: number, o: number): SdlP => { const t = e * r * Math.tan(Math.PI / N); return [p + u * (r + o) - v * t, n - v * (r + o) - u * t, y]; };
  sdlGlass(K, q(y0, k, 0.05), q(y0, -k, 0.05), q(y1, -k, 0.05), q(y1, k, 0.05), panes, [u, v, 0], y1 - y0 > 1.2 && panes > 1 && Math.abs(i) < 2 ? [0.5] : []);
}
// A chimney with a cap.
function sdlStack(K: SdlKit, p: number, n: number, y0: number, y1: number, c = SDL_BRICK, half = 0.42, deep = half) {
  const r: SdlR = [p - half, p + half, n - deep, n + deep]; sdlBox(K, r, y0, y1, c); sdlSlim(K, sdlGrow(r, 0.1), y1, y1 + 0.22, shade(c, 0.8), "t", "flrbu", SDL_DARK);
}
// A cupola on a roof at y: a glazed box or eight-sided room, `k` to either side of (p, n) and `h` tall, under a hipped, domed or swept cap with a gilt vane.
type SdlCap = "hip" | "dome" | "bell";
function sdlCupola(K: SdlKit, p: number, n: number, y: number, k: number, h: number, cap: SdlCap, o: { N?: number; c?: number; wall?: number; foot?: number } = {}) {
  const N = o.N ?? 4, T = y + h, c = o.c ?? K.roof, e = k + 0.25, prof: Record<SdlCap, SdlLine> = { hip: [[e, T + 0.14], [0, T + 0.14 + k * 1.1]], dome: [[e, T + 0.14], [k * 0.8, T + k * 0.75], [0, T + k * 1.2]], bell: [[e, T + 0.14], [k * 0.5, T + k * 0.7], [0, T + k * 2.3]] }, z = prof[cap][prof[cap].length - 1][1];
  sdlTurn(K, p, n, [[k, y - (o.foot ?? 0.8)], [k, T]], N, o.wall ?? K.frame); sdlTurn(K, p, n, prof[cap], N, c);
  sdlFine(K, () => sdlTurn(K, p, n, [[k - 0.02, T], [e, T + 0.01], [e, T + 0.14]], N, K.trim));
  for (let i = 0; i < N; i++) { if (i && N > 4 && i % 2) continue; const f = () => sdlTurnWin(K, p, n, k, N, i, y + 0.3, T - 0.18, 0.68, i || N > 4 ? 1 : 2); if (i) sdlFine(K, f); else f(); }
  sdlVane(K, p, n, z);
}
function sdlVane(K: SdlKit, p: number, n: number, y: number) { sdlFine(K, () => { const F = K.F; sdlTurn(K, p, n, [[0.05, y - 0.1], [0.03, y + 1.1]], 3, SDL_GOLD); for (const o of [1, -1]) sbTri(F, [p - 0.5, -n + o * 0.01, y + 0.75], [p + 0.45, -n + o * 0.01, y + 0.55], [p + 0.45, -n + o * 0.01, y + 0.95], [0, o, 0], SDL_GOLD); }); }
// A dormer in a roof that falls to the front: a small room from its front at n0 back into the roof at n1, its foot at y0 and its eaves at y1.
function sdlDormer(K: SdlKit, m: number, half: number, n0: number, n1: number, y0: number, y1: number, kind: "gable" | "shed" | "arch" = "gable", c = K.wall, wins = 1) {
  const r: SdlR = [m - half, m + half, n0, n1];
  if (kind === "shed") { sdlBox(K, r, y0, y1, c, "f"); sdlFine(K, () => { sdlBox(K, r, y0, y1, c, "lr"); for (const [p, k] of [[r[0], -1], [r[1], 1]]) sbTri(K.F, [p, -n0, y1], [p, -n1, y1], [p, -n1, y1 + (n1 - n0) * 0.22], [k, 0, 0], c); }); sdlSlab(K, [[r[0] - 0.2, n0 - 0.3, y1], [r[1] + 0.2, n0 - 0.3, y1], [r[1] + 0.2, n1, y1 + (n1 - n0) * 0.22], [r[0] - 0.2, n1, y1 + (n1 - n0) * 0.22]], 0.16, shade(K.roof, 1.1), "0", "13"); }
  else sdlRoom(K, r, y0, "n", kind === "arch" ? [[r[0], y1], [m - half * 0.62, y1 + half * 0.62], [m + half * 0.62, y1 + half * 0.62], [r[1], y1]] : sdlPitch(r[0], r[1], y1, half * 0.95), c, { parts: "flr", small: true, e: kind === "arch" ? 0 : 0.18, over: [0.2, 0], skin: "plain" });
  sdlRow(K, r[0] + 0.06, r[1] - 0.06, n0, wins, y0 + 0.35, y1 - 0.12 + (kind === "arch" ? half * 0.5 : 0), Math.min(0.42, half / wins * 0.6), { arch: kind === "arch" });
}

// ---- porches and what a house stands on ------------------------------------------------------------------
// A column or a square post from y0 to y1, with a cap and a foot.
function sdlPost(K: SdlKit, p: number, n: number, y0: number, y1: number, half = 0.13, round = false, c = SDL_WHITE, trim = true) {
  const r: SdlR = [p - half, p + half, n - half, n + half];
  if (round) { const l: SdlLine = [[half, y0], [half * 0.84, y1]]; sdlTurn(K, p, n, l, 6, c, (_, o) => o > 0.9); sdlFine(K, () => sdlTurn(K, p, n, l, 6, c, (_, o) => o < 0.9)); } else sdlSlim(K, r, y0, y1, c, "f", "lrb");
  if (trim && half > 0.12) sdlFine(K, () => { sdlBox(K, sdlGrow(r, 0.07), y1 - 0.2, y1, c); if (half > 0.18) sdlBox(K, sdlGrow(r, 0.07), y0, y0 + 0.24, c); });
}
// A rail along the front at n from p0 to p1, standing on y: sticks, crossed bars, boards or a modern one of wires.
function sdlRailing(K: SdlKit, p0: number, p1: number, n: number, y: number, kind = K.rail, c = SDL_WHITE) {
  const F = K.F, l = p1 - p0, z = y + 0.92; if (l < 0.3) return;
  if (kind === "boards") { sdlBox(K, [p0, p1, n, n + 0.1], y, z, K.wall, "f", "laps"); sdlFine(K, () => { sdlBox(K, [p0, p1, n, n + 0.1], y, z, shade(K.wall, 0.9), "b", "laps"); sdlBox(K, [p0 + 0.012, p1 - 0.012, n + 0.005, n + 0.095], y, z, shade(K.wall, 0.9), "lr"); sdlBox(K, [p0, p1, n - 0.04, n + 0.12], z, z + 0.08, c, "ftb"); }); return; }
  const b = kind === "wire" ? SDL_DARK : c; sdlBox(K, [p0, p1, n, n + 0.09], z - 0.1, z, b, "f");
  sdlFine(K, () => {
    sdlBox(K, [p0, p1, n, n + 0.09], z - 0.1, z, b, "tb");
    if (kind === "wire") { for (const v of [0.22, 0.5]) sbQ(F, p0, p1, -n - 0.01, y + v, y + v + 0.05, b); const m = Math.max(1, Math.round(l / 1.8)); for (let i = 0; i <= m; i++) { const p = p0 + (l - 0.07) * i / m; sbQ(F, p, p + 0.07, -n - 0.03, y, z - 0.1, b); } return; }
    sbQ(F, p0, p1, -n - 0.01, y + 0.1, y + 0.18, b); const m = Math.max(1, Math.round(l / (kind === "cross" ? 2.2 : 0.9))), q = l / m;
    if (kind === "cross") for (let i = 0; i < m; i++) for (const [u, v, o] of [[y + 0.18, z - 0.18, 0.02], [z - 0.18, y + 0.18, 0.035]]) sbSlope(F, [p0 + q * i, -n - o, u], [p0 + q * (i + 1), -n - o, v], [p0 + q * (i + 1), -n - o, v + 0.08], [p0 + q * i, -n - o, u + 0.08], [0, 1, 0], b);
    else for (let i = 0; i < m; i++) sbQ(F, p0 + q * (i + 0.5) - 0.04, p0 + q * (i + 0.5) + 0.04, -n - 0.02, y + 0.18, z - 0.1, b);
  });
}
// The short rail at a porch's end, from n0 back to n1 at p, looking out along p to the side `e` (-1 or 1) and in to the porch.
const sdlReturn = (K: SdlKit, p: number, e: number, n0: number, n1: number, y: number, c = K.rail === "boards" ? K.wall : SDL_WHITE) => sdlFine(K, () => { for (const k of [e, -e]) { const q = k === e ? p : p - e * 0.02, C = k === e ? c : shade(c, 0.9); sbWall(K.F, q, -n0, q, -n1, k, 0, y + (K.rail === "boards" ? 0 : 0.82), y + 0.92, C); if (K.rail !== "boards") sbWall(K.F, q, -n0, q, -n1, k, 0, y + 0.3, y + 0.4, C); } });
// A row of `n` posts over p0..p1 at depth f, on y, and rails between them, but for the gap `gap`.
function sdlPosts(K: SdlKit, p0: number, p1: number, f: number, y: number, top: number, n: number, o: { half?: number; round?: boolean; rail?: boolean; c?: number } = {}) {
  const h = o.half ?? 0.12; for (let i = 0; i < n; i++) sdlPost(K, p0 + h + (p1 - p0 - 2 * h) * i / (n - 1), f + h, y, top, h, o.round, o.c);
  if (o.rail !== false) sdlRailing(K, p0 + 2 * h, p1 - 2 * h, f + h - 0.03, y);
}
// A porch's floor or roof over `r`: a slab whose front edge is seen from afar.
const sdlFloor = (K: SdlKit, r: SdlR, y0: number, y1: number, c = SDL_WHITE, top = 0x8f8b80) => { sdlSlim(K, r, y0, y1, c, "ft", "lru", top); };
// A deck at the house's floor over p0..p1, from the wall at n1 out over the slope, on brackets, with a rail.
function sdlDeck(K: SdlKit, p0: number, p1: number, n1: number, kind: SdlRail | "none" = K.rail) {
  const f = 0.04 - K.out, y = K.P, F = K.F; sdlFloor(K, [p0, p1, f, n1], y - 0.22, y + 0.02);
  if (K.out > 0.3) sdlFine(K, () => { for (let i = 0; i < 4; i++) { const p = p0 + 0.15 + (p1 - p0 - 0.55) * i / 3, z = y - 0.22; if (K.walk && Math.abs(p + 0.12 - K.dn) < 1) continue; sbSlope(F, [p + 0.03, -0.17, z - 0.85], [p + 0.21, -0.17, z - 0.85], [p + 0.24, -f - 0.15, z], [p, -f - 0.15, z], [0, 1, -1], SDL_WHITE); for (const [q, k] of [[p, -1], [p + 0.24, 1]] as const) sbTri(F, [q - k * 0.03, -0.17, z - 0.85], [q, -0.17, z], [q, -f - 0.15, z], [k, 0, 0], shade(SDL_WHITE, 0.85)); } });
  if (kind === "none") return;
  const rail = K.rail; K.rail = kind; sdlRailing(K, p0, p1, f, y + 0.02, kind); if (K.out > 0) for (const [p, e] of [[p0, -1], [p1, 1]]) sdlReturn(K, p, e, f, n1, y + 0.02, kind === "wire" ? SDL_DARK : undefined); K.rail = rail;
}
// The foundation from the ground to the floor, of coursed granite: "arches" and "squares" have a row of openings, some of them lit, "posts" great granite posts and lintels with boards between, "lights" a long row of small cellar lights, and "piers" leaning piers of fieldstone.
type SdlFoot = "arches" | "squares" | "posts" | "lights" | "piers";
function sdlBase(K: SdlKit, kind: SdlFoot) {
  const { P, w, d, dn } = K, field = kind === "piers", c = field ? K.field : K.stone, y = P - 0.02, a = 0.08, b = w - 0.08, front = field ? 0.5 : 0.16, runs = K.walk ? [[a, dn - 0.98], [dn + 0.98, b]] : [[a, b]], pale = shade(c, 1.2), F = sdlSide(K, 0, front), lo = Math.min(0.55, P * 0.3);
  sdlBox(K, [a, b, front, d - 0.08], 0, y, c, "fblr", "stone"); sbFlat(K.F, a, b, 0.08 - d, -front, y, pale);
  sdlFine(K, () => { sbQ(F, a, b, 0.06, y - 0.24, y, pale); for (const e of [1, 2]) sbQ(sdlSide(K, e, a), front, d - 0.08, 0.014, y - 0.24, y, pale); });
  runs.forEach(([t0, t1], run) => {
    const l = t1 - t0, lit = (i: number) => hash2(i, K.seed, run, 41) < 0.45; if (l < 1) return;
    if (kind === "arches") {
      const m = Math.max(1, Math.round(l / 2.9)), q = l / m, h = Math.min(q * 0.34, 1), r = Math.min(h, (y - 0.36 - lo) * 0.6), z = y - 0.5 - r;
      for (let i = 0; i < m; i++) { const p = t0 + q * (i + 0.5); sdlFine(K, () => { sdlPanel(K, F, lo - 0.1, sdlBow(p - h - 0.2, p + h + 0.2, z, r + 0.2), 0.02, pale); sdlPanel(K, F, lo, sdlBow(p - h, p + h, z, r), 0.035, lit(i) ? null : SDL_DARK); if (lit(i)) for (const u of [-0.33, 0.33]) sbQ(F, p + h * u - 0.03, p + h * u + 0.03, 0.05, lo, z, K.frame); }); }
    } else if (kind === "squares" || kind === "lights") {
      const m = Math.max(1, Math.round(l / (kind === "lights" ? 2 : 2.5))), q = l / m, h = kind === "lights" ? 0.36 : Math.min(q * 0.3, 0.7), z = y - 0.5, u = Math.max(lo - 0.15, z - (kind === "lights" ? 0.6 : 1.5));
      for (let i = 0; i < m; i++) { const p = t0 + q * (i + 0.5); if (z - u < 0.2) continue; sdlFine(K, () => { if (lit(i)) sdlWin(K, 0, front, p - h, p + h, u, z, { panes: kind === "lights" ? 1 : 2 }); else sbQ(F, p - h, p + h, 0.055, u, z, SDL_DARK); sbQ(F, p - h - 0.22, p + h + 0.22, 0.1, z + 0.02, z + 0.22, pale); }); }
    } else if (kind === "posts") {
      const m = Math.max(2, Math.round(l / 2.2) + 1), u = 0.4; sbQ(F, t0 + 0.02, t1 - 0.02, 0.02, Math.min(0.3, P * 0.2), y - 0.56, lerpColor(K.wall, SDL_DARK, 0.6));
      for (let i = 0; i < m; i++) { const p = t0 + (l - u) * i / (m - 1); sdlSlim(K, [p, p + u, 0.04, front], 0, y - 0.56, pale, "f", "lr"); }
      sdlSlim(K, [t0, t1, 0.05, front], y - 0.56, y - 0.26, shade(pale, 0.94), "f", "lrtu");
      sdlFine(K, () => { for (let i = 0; i + 1 < m; i++) if (lit(i)) { const p = t0 + u + (l - u) * (i + 0.5) / (m - 1) - u / 2; sdlWin(K, 0, front, p - 0.45, p + 0.45, Math.min(lo + 0.2, y - 1), y - 0.75); } });
    } else {
      const m = Math.max(2, Math.round(l / 2.4) + 1), u = 0.66, z = y - 0.28, G = K.F;
      for (let i = 0; i < m; i++) { const p = t0 + (l - u) * i / (m - 1), k = i % 2 ? 1.1 : 1.2; sdlFine(K, () => { sbSlope(G, [p, -0.03, 0], [p + u, -0.03, 0], [p + u, -0.42, z], [p, -0.42, z], [0, 1, 0.1], shade(c, k)); for (const [q, e] of [[p, -1], [p + u, 1]] as const) sbSlope(G, [q, -0.03, 0], [q, -0.5, 0], [q, -0.5, z], [q, -0.42, z], [e, 0, 0], shade(c, 0.86)); }); }
      const q = (l - u) / (m - 1); if (y > 1.1) for (let i = 0; i + 1 < m; i++) { const p0 = t0 + u + q * i + 0.2, p1 = t0 + q * (i + 1) - 0.2; if (lit(i) && y > 1.8) sdlWin(K, 0, front, p0 + 0.05, p1 - 0.05, y - 1.75, y - 0.65); else sbQ(F, p0, p1, 0.03, 0.2, y - 0.5, SDL_DARK); }
    }
  });
  if (K.walk) sdlDoor(K, 0, front, dn, 0);
}
// The granite storey under a house of three storeys, over `r`. It returns the height the timber starts at, which is the floor in a house of two.
function sdlCellar(K: SdlKit, r: SdlR, wins = 4) {
  if (K.fl < 3) return K.P;
  const Y = K.P + SDL_H, c = shade(K.stone, 1.06), n = r[2]; sdlBox(K, r, K.P, Y - 0.02, c, "fblr", "stone"); sbFlat(K.F, r[0], r[1], -r[3], -n, Y - 0.02, shade(c, 1.1));
  sdlFine(K, () => sbQ(sdlSide(K, 0, n), r[0], r[1], 0.05, Y - 0.26, Y - 0.02, shade(c, 1.16))); sdlRow(K, r[0] + 0.2, r[1] - 0.2, n, wins, K.P + 0.7, Y - 0.6, 0.45, {});
  return Y;
}

// ---- the kinds -----------------------------------------------------------------------------------------
type SdlShape = (K: SdlKit) => void;
const sdlFeet = (K: SdlKit, l: readonly SdlFoot[]) => sdlBase(K, l[Math.floor(K.M(12) * l.length)]);

// 0: a saltbox over a granite cellar: two storeys on one side, and a roof that runs down to one on the other.
const SDL_SALTBOX: readonly SdlShape[] = [
  (K) => {   // two tall storeys to the valley, the long slope behind, and one great chimney in the middle
    const { a, b, m, n1 } = K, D = 0.5, r: SdlR = [a, b, D, n1], Y = sdlCellar(K, r), E = Y + 5.35, n = D + (n1 - D) * 0.33, wide = K.w > 11 ? 5 : 4; sdlFeet(K, ["squares", "arches", "lights"]);
    sdlRoom(K, r, Y, "p", [[D, E], [n, E + 2.1], [n1, Y + 2.6]], K.wall);
    sdlRow(K, a, b, D, wide, Y + 3.45, Y + 4.95, 0.42); sdlRow(K, a, b, D, wide, Y + 0.7, Y + 2.3, 0.42);
    sdlFine(K, () => sbQ(sdlSide(K, 0, D), a, b, 0.05, E - 0.34, E - 0.02, K.trim)); sdlStack(K, m, n + 0.25, E + 1.2, E + 3.3, SDL_BRICK, 0.75, 0.55); sdlRest(K, a, b, D, Y, 2, 1);
  },
  (K) => {   // its end to the valley, so that the front has the long slope's own outline
    const { a, b, n1 } = K, D = 1.1, r: SdlR = [a, b, D, n1], Y = sdlCellar(K, r), hi = Y + 5.3, m = a + (b - a) * 0.67, T = hi + 2.4; sdlFeet(K, ["posts", "arches"]);
    sdlRoom(K, r, Y, "n", [[a, Y + 2.55], [m, T], [b, hi]], K.wall, { e: [0.4, 0.35] });
    sdlRow(K, m - 2.1, b - 0.2, D, 2, Y + 3.45, Y + 4.95); sdlWin(K, 0, D, m - 0.45, m + 0.45, Y + 5.8, Y + 6.9, { arch: true }); sdlRow(K, a + 0.2, K.m - 0.9, D, 2, Y + 0.75, Y + 2.2, 0.42, {}); sdlRow(K, K.m + 0.9, b - 0.2, D, 2, Y + 0.75, Y + 2.2, 0.42, {});
    sdlPorchDoor(K, D, K.m, Y); sdlStack(K, m - 0.6, 4.6, T - 1.4, T + 1.3, SDL_BRICK, 0.5, 0.8); if (K.fl < 3) sdlDeck(K, 0.1, K.w - 0.1, D - 0.02); sdlRest(K, a, b, D, Y, 1); sdlBack(K, m - 1.8, m + 1.8, 2, Y + 3.5);
  },
  (K) => {   // an upper storey that stands out over the lower, and two steep gables cut into its roof
    const { a, b, m, n1 } = K, D = 1.15, u = 0.55, Y = sdlCellar(K, [a, b, D, n1]), E = Y + 5.2, n = D + (n1 - D) * 0.36, g = (b - a) * 0.21, t = Math.min(2.35, g * 1.35); sdlFeet(K, ["lights", "squares"]);
    sdlBox(K, [a, b, D, n1], Y, Y + 2.55, K.wall, "fblr", "laps"); sdlRoom(K, [a, b, u, n1], Y + 2.55, "p", [[u, E], [n, E + 2.5], [n1, Y + 2.62]], K.wall); sdlSlim(K, [a - 0.03, b + 0.03, u - 0.05, D], Y + 2.4, Y + 2.62, K.trim, "f", "ulr");
    for (const c of [a + (b - a) * 0.25, b - (b - a) * 0.25]) { sdlRoom(K, [c - g, c + g, u - 0.04, n], E - 0.3, "n", sdlPitch(c - g, c + g, E - 0.1, t), K.wall, { parts: "f", skin: "plain", rows: 0, e: 0.2, over: [0.3, 0], boards: false }); sdlWin(K, 0, u - 0.04, c - 0.36, c + 0.36, E + 0.35, E + 1.5, { panes: 2 }); sdlRow(K, c - g, c + g, u, 2, Y + 3.35, Y + 4.65, 0.36, {}); }
    sdlFine(K, () => { for (const p of [a + 0.12, m, b - 0.12]) sdlTurn(K, p, u + 0.12, [[0.03, Y + 1.95], [0.14, Y + 2.15], [0.1, Y + 2.42]], 4, K.trim); });
    sdlRow(K, a, m - 0.8, D, 2, Y + 0.8, Y + 2.05, 0.45, {}); sdlRow(K, m + 0.8, b, D, 2, Y + 0.8, Y + 2.05, 0.45, {}); sdlStack(K, m, n + 0.2, E + 1.5, E + 4, SDL_BRICK, 0.6, 0.6); sdlRest(K, a, b, D, Y, 2, 1);
  },
  (K) => {   // the long slope towards the valley, over a porch, with a long low dormer in it
    const { a, b, m, n1 } = K, D = 2.1, f = 0.35, Y = sdlCellar(K, [a, b, f - 0.1, n1]), n = n1 - 2.5, T = Y + 7.1, k = (T - Y - 2.5) / (n - f), at = (x: number) => Y + 2.5 + k * (x - f); sdlFeet(K, ["arches", "posts", "squares"]);
    sdlRoom(K, [a, b, D, n1], Y, "p", [[D, at(D)], [n, T], [n1, Y + 5.1]], K.wall, { e: [D - f + 0.2, 0.35] }); sdlFloor(K, [a, b, f - 0.12, D], Y - 0.01, Y + 0.14);
    sdlPosts(K, a, b, f, Y + 0.14, at(f), 5, { round: K.round }); sdlSlim(K, [a + 0.03, b - 0.03, f + 0.06, f + 0.18], Y + 2.3, Y + 2.52, K.trim, "f", "tblr"); sdlCeil(K, a + 0.1, b - 0.1, f + 0.25, D, Y + 2.5, true);
    sdlDormer(K, m, (b - a) * 0.3, 2.5, Math.min(n, 2.5 + 1.8 / (k - 0.22)), at(2.5) + 0.1, at(2.5) + 1.75, "shed", K.wall, 4); sdlPorchDoor(K, D, m, Y + 0.12); sdlRow(K, a, m - 0.8, D, 2, Y + 0.85, Y + 2.2); sdlRow(K, m + 0.8, b, D, 2, Y + 0.85, Y + 2.2);
    sdlStack(K, b - 1.6, n - 0.1, T - 0.6, T + 1.5); sdlStack(K, a + 1.6, n - 0.1, T - 0.6, T + 1.5); sdlRest(K, a, b, D, Y, 1, 2);
  },
  (K) => {   // half a house, tall and narrow with a chimney wall of stone at its end, and a low wing beside it
    const { b, n1, w } = K, a = 1.05, D = 0.5, q = a + (b - a) * 0.52, Y = sdlCellar(K, [a, b, D, n1]), E = Y + 5.3, n = D + (n1 - D) * 0.36, D2 = D + 1.3, E2 = Y + 2.55; sdlFeet(K, ["lights", "arches", "posts"]);
    sdlRoom(K, [a, q, D, n1], Y, "p", [[D, E], [n, E + 2.3], [n1, Y + 2.6]], K.wall); sdlRoom(K, [q, b, D2, n1 - 0.02], Y, "p", sdlPitch(D2, n1 - 0.02, E2, 2.2, D2 + 2.6), K.wall, { parts: "fbr", over: [-0.02, 0.3] });
    sdlBox(K, [0.35, a + 0.01, 1.5, 5], K.P, Y + 3.2, K.field, "fbl", "stone"); sdlFrust(K, [0.35, a + 0.01, 1.5, 5], Y + 3.2, [0.45, a + 0.01, 2.3, 4], Y + 4.4, K.field, "fbl"); sdlBox(K, [0.45, 1.45, 2.3, 4], Y + 4.4, E + 3.4, K.field, "fblr"); sdlSlim(K, [0.35, 1.55, 2.2, 4.1], E + 3.4, E + 3.65, shade(K.field, 0.85), "t", "flrbu", SDL_DARK);
    sdlRow(K, a, q, D, 3, Y + 3.45, Y + 4.95, 0.4, { shut: w > 10.5 }); sdlRow(K, a, q, D, 2, Y + 0.7, Y + 2.3, 0.5); sdlRow(K, q, b, D2, 2, Y + 0.8, Y + 2.1);
    sdlDormer(K, (q + b) / 2, 0.6, D2 + 0.5, D2 + 2.55, E2 + 0.45, E2 + 1.5); sdlStack(K, b - 0.85, D2 + 2.6, E2 + 1.6, E2 + 3.4); sdlRest(K, null, b, D2, Y, 1);
  },
];

// 1: a cottage with a temple's front on a high porch.
const SDL_TEMPLE: readonly SdlShape[] = [
  (K) => {   // four great columns from end to end under a pediment
    const { a, b, m, n1 } = K, f = 0.35, D = 2.2, Y = sdlCellar(K, [a, b, f - 0.12, n1]), E = Y + 5.7, C = E - 0.75, r = (b - a) * 0.235; sdlFeet(K, ["arches", "squares"]);
    sdlRoom(K, [a, b, D, n1], Y, "n", sdlPitch(a, b, E, r), K.wall, { fore: D - f - 0.12, over: [0.4, 0.3], gable: shade(K.wall, 1.04), boards: false }); sdlFloor(K, [a, b, f - 0.12, D], Y - 0.01, Y + 0.16);
    sdlSlim(K, [a, b, f + 0.02, D], C, E, SDL_WHITE, "flr", "tu"); sdlFine(K, () => { sbQ(sdlSide(K, 0, f), a - 0.02, b + 0.02, 0.05, C + 0.4, C + 0.5, K.trim); });
    sdlPosts(K, a + 0.05, b - 0.05, f + 0.05, Y + 0.16, C, 4, { half: 0.24, round: K.round }); sdlPanel(K, sdlSide(K, 0, f + 0.12), E + 0.35, sdlBow(m - 0.85, m + 0.85, E + 0.36, 0.7), 0.05, null);
    sdlPorchDoor(K, D, m, Y + 0.14); for (const y of [0.8, 3.5]) for (const k of [-1, 1]) sdlWin(K, 0, D, m + k * (b - a) * 0.3 - 0.45, m + k * (b - a) * 0.3 + 0.45, Y + y, Y + y + 1.45, { shut: true }); sdlWin(K, 0, D, m - 0.5, m + 0.5, Y + 3.5, Y + 4.8); sdlRest(K, a, b, D, Y, 2);
  },
  (K) => {   // a tall temple in the middle between two low wings
    const { a, b, m, n1 } = K, c = (b - a) * 0.27, f = 0.35, D = 1.9, G = 2.7, Y = sdlCellar(K, [a, b, f - 0.12, n1]), E = Y + 5.8, C = E - 0.7, y = Y + 2.75; sdlFeet(K, ["posts", "arches", "squares"]);
    sdlRoom(K, [m - c, m + c, D, n1], Y, "n", sdlPitch(m - c, m + c, E, c * 0.52), K.wall, { fore: D - f - 0.12, boards: false }); sdlSlim(K, [m - c, m + c, f + 0.02, D], C, E, SDL_WHITE, "flr", "tu"); sdlFloor(K, [a, b, f - 0.12, G], Y - 0.01, Y + 0.16);
    for (const [p0, p1, e] of [[a, m - c, "l"], [m + c, b, "r"]] as const) { sdlRoom(K, [p0, p1, G, n1 - 0.02], Y, "p", sdlPitch(G, n1 - 0.02, y, 1.7, G + 2.4), K.wall, { parts: "fb" + e, over: e === "l" ? [0.35, -0.02] : [-0.02, 0.35] }); sdlRow(K, p0, p1, G, 1, Y + 0.8, Y + 2.3, 0.62, { shut: true, panes: 3 }); }
    sdlPosts(K, m - c, m + c, f + 0.05, Y + 0.16, C, 4, { half: 0.19, round: K.round, rail: false }); for (const [p0, p1] of [[a, m - c], [m + c, b]]) sdlRailing(K, p0, p1, f + 0.05, Y + 0.16);
    sdlPorchDoor(K, D, m, Y + 0.14); for (const k of [-1, 1]) sdlWin(K, 0, D, m + k * c * 0.62 - 0.36, m + k * c * 0.62 + 0.36, Y + 0.8, Y + 2.3); sdlRow(K, m - c, m + c, D, 3, Y + 3.4, Y + 4.8, 0.36, {}); for (const p of [a + 0.9, b - 0.9]) sdlStack(K, p, G + 2.4, y + 0.9, y + 2.8); sdlRest(K, a, b, G, Y, 1); sdlBack(K, m - c, m + c, 2, Y + 3.6);
  },
  (K) => {   // a steep gable over a deep porch, its rooms in the gable
    const { a, b, m, n1 } = K, f = 0.35, D = 2.3, Y = sdlCellar(K, [a, b, f - 0.12, n1]), E = Y + 3.5, r = (b - a) * 0.46, C = Y + 2.7; sdlFeet(K, ["arches", "lights", "posts"]);
    sdlRoom(K, [a, b, D, n1], Y, "n", sdlPitch(a, b, E, r), K.wall, { fore: D - f - 0.12, over: [0.45, 0.3] }); sdlSlim(K, [a, b, f + 0.02, D], C, E, K.wall, "flr", "tu"); sdlFine(K, () => sbQ(sdlSide(K, 0, f + 0.02), a, b, 0.05, C, C + 0.34, SDL_WHITE));
    sdlFloor(K, [a, b, f - 0.12, D], Y - 0.01, Y + 0.16); sdlPosts(K, a, b, f + 0.05, Y + 0.16, C, 5, { half: 0.17, round: K.round }); sdlCeil(K, a + 0.1, b - 0.1, f + 0.1, D, C - 0.02);
    sdlRow(K, m - 2.5, m + 2.5, f + 0.12, 3, E + 0.3, E + 1.75, 0.42); sdlWin(K, 0, f + 0.12, m - 0.42, m + 0.42, E + 2.4, E + 3.55, { arch: true }); sdlPorchDoor(K, D, m, Y + 0.14); sdlRow(K, a, m - 0.8, D, 2, Y + 0.7, Y + 2.3); sdlRow(K, m + 0.8, b, D, 2, Y + 0.7, Y + 2.3);
    sdlStack(K, m, 5.6, E + r - 0.7, E + r + 1.3); sdlRest(K, a, b, D, Y, 1, 1); sdlBack(K, m - 2, m + 2, 2, Y + 3.7);
  },
  (K) => {   // a colonnade along the whole front under the roof's eaves, small windows in its frieze and a pediment in the middle
    const { a, b, m, n1 } = K, f = 0.35, D = 2.2, Y = sdlCellar(K, [a, b, f - 0.12, n1]), C = Y + 3.6, E = C + 0.95, r = 2.1, n = (f + n1) / 2, k = r / (n - f), N = K.w > 10.6 ? 6 : 4; sdlFeet(K, ["squares", "arches"]);
    sdlRoom(K, [a, b, D, n1], Y, "p", [[D, E + k * (D - f)], [n, E + r], [n1, E]], K.wall, { e: [D - f + 0.4, 0.35], boards: false }); sdlFloor(K, [a, b, f - 0.12, D], Y - 0.01, Y + 0.16); sdlSlim(K, [a, b, f + 0.02, f + 0.4], C, E, SDL_WHITE, "flr", "ub");
    sdlPosts(K, a, b, f + 0.05, Y + 0.16, C, N, { half: 0.2, round: K.round }); sdlCeil(K, a + 0.1, b - 0.1, f + 0.42, D, C + 0.4, true);
    const c = 1.7; sdlRoom(K, [m - c, m + c, f - 0.08, n], E - 0.02, "n", sdlPitch(m - c, m + c, E + 0.1, 1.05), SDL_WHITE, { parts: "f", skin: "plain", rows: 0, over: [0.2, 0], boards: false });
    for (let i = 0; i < N - 1; i++) { const p = a + (b - a) * (i + 0.5) / (N - 1); sdlFine(K, () => sdlWin(K, 0, f + 0.02, p - 0.42, p + 0.42, C + 0.26, C + 0.72)); if (Math.abs(p - m) > 0.9) sdlWin(K, 0, D, p - 0.46, p + 0.46, Y + 0.5, Y + 2.75, { shut: true }); }
    sdlPorchDoor(K, D, m, Y + 0.14); for (const p of [a + 0.7, b - 0.7]) sdlStack(K, p, n, E + r - 0.7, E + r + 1.3); sdlRest(K, a, b, D, Y, 1);
  },
  (K) => {   // a round portico with a balcony on it, before a hipped house with a rail round its top
    const { a, b, m, n1 } = K, D = 2.55, R = 2.15, Y = sdlCellar(K, [a, b, 0.3, n1]), E = Y + 5.4, C = Y + 2.75, N = 10; sdlFeet(K, ["arches", "lights"]); if (K.fl < 3) sdlFloor(K, [a, b, 0.2, D], Y - 0.01, Y + 0.12);
    sdlBox(K, [a, b, D, n1], Y, E, K.wall, "fblr", "laps"); sdlHip(K, [a, b, D, n1], E, 1.35, 0.45, (b - a) * 0.42, 1.7);
    const ring = (r: number, y0: number, y1: number, c: number) => sdlTurn(K, m, D, [[r, y0], [r, y1]], N, c, (_, o) => o > -0.1); ring(R, C, C + 0.5, SDL_WHITE); sdlTurn(K, m, D, [[R, C + 0.5], [0, C + 0.52]], N, 0x8f8b80, (_, o) => o > -0.1);
    sdlFine(K, () => { ring(R + 0.12, C + 0.36, C + 0.5, K.trim); sdlTurn(K, m, D, [[0, C - 0.01], [R, C]], N, shade(SDL_WHITE, 0.7), (_, o) => o > -0.1); ring(R - 0.1, C + 1.2, C + 1.32, SDL_WHITE); for (let i = -3; i <= 3; i++) { const t = i * Math.PI / 6 + 0.26; if (i < 3) sdlPost(K, m + Math.sin(t) * (R - 0.12), D - Math.cos(t) * (R - 0.12), C + 0.5, C + 1.42, 0.07, false, SDL_WHITE, false); } });
    for (const t of [-1.3, -0.62, 0.62, 1.3]) sdlPost(K, m + Math.sin(t) * (R - 0.2), D - Math.cos(t) * (R - 0.2), K.fl < 3 ? Y + 0.12 : Y, C, 0.17, true); if (K.fl < 3) for (const [p, q] of [[a, m - R - 0.1], [m + R + 0.1, b]]) sdlRailing(K, p, q, 0.24, Y + 0.12);
    sdlPorchDoor(K, D, m, Y + 0.12); sdlWin(K, 0, D, m - 0.6, m + 0.6, Y + 3.4, Y + 5, { arch: true }); for (const k of [-1, 1]) for (const y of [0.75, 3.45]) sdlWin(K, 0, D, m + k * (R + 1) - 0.45, m + k * (R + 1) + 0.45, Y + y, Y + y + 1.5, { shut: true });
    for (const p of [a + 0.8, b - 0.8]) sdlStack(K, p, n1 - 2.2, E + 0.3, E + 3); sdlRest(K, a, b, D, Y, 2);
  },
];

// 2: a mansard with a square tower. The mansard is the house's top storey.
const SDL_TOWERED: readonly SdlShape[] = [
  (K) => {   // the tower in the middle of the front, under a tall curved cap
    const { a, b, m, n1, P } = K, D = 1.6, E = P + (K.fl - 1) * SDL_H + 0.1, c = 1.5, t: SdlR = [m - c, m + c, 0.3, 3.4], T = E + 3.3; sdlFeet(K, ["squares", "arches"]); sdlFloor(K, [a, b, 0.2, D], P - 0.01, P + 0.12);
    sdlBox(K, [a, b, D, n1], P, E, K.wall, "fblr", "laps"); sdlMansard(K, [a, b, D, n1], E, 2.5, "flare"); sdlBox(K, t, P, T, K.wall, "fblr", "laps"); sdlFine(K, () => { for (const p of [m - c, m + c - 0.2]) sbQ(sdlSide(K, 0, 0.3), p, p + 0.2, 0.014, P + 0.12, T, K.trim); });
    sdlVane(K, m, 1.85, sdlMansard(K, t, T, 2.3, "bulge"));
    for (let i = 0; i < K.fl - 1; i++) for (const [p, q] of [[a, m - c], [m + c, b]]) sdlRow(K, p, q, D, 2, P + i * SDL_H + 0.75, P + i * SDL_H + 2.3, 0.4, { shut: false, arch: i > 0 });
    sdlPorchDoor(K, 0.3, m, P + 0.1); for (let i = 1; i < K.fl - 1; i++) sdlWin(K, 0, 0.3, m - 0.62, m + 0.62, P + i * SDL_H + 0.6, P + i * SDL_H + 2.3, { arch: true }); sdlRow(K, m - c, m + c, 0.3, 2, T - 2.3, T - 0.5, 0.42, { arch: true });
    for (const p of [(a + m - c) / 2, (b + m + c) / 2]) sdlDormer(K, p, 0.62, D - 0.1, D + 1, E + 0.6, E + 1.95, "arch", K.trim); sdlStack(K, b - 1.4, n1 - 2, E + 2, E + 4.3); for (const [p, q] of [[a, m - c], [m + c, b]]) sdlRailing(K, p, q, 0.25, P + 0.12); sdlRest(K, a, b, D, P, K.fl - 1);
  },
  (K) => {   // a tower with a tall flared spire at one corner, and a porch along the rest
    const { a, b, m, n1, P } = K, D = 2, q = b - 3, E = P + (K.fl - 1) * SDL_H + 0.1, T = E + 2.9, t: SdlR = [q, b, 0.3, 3.3], x = (q + b) / 2; sdlFeet(K, ["arches", "posts"]);
    sdlBox(K, [a, b - 0.25, D, n1], P, E, K.wall, "fblr", "laps"); sdlMansard(K, [a, b - 0.25, D, n1], E, 2.4, "straight"); sdlBox(K, t, P, T + 0.21, K.wall, "fblr", "laps"); sdlSlim(K, sdlGrow(t, 0.4), T, T + 0.22, K.trim, "f", "lrbu");
    sdlFrust(K, sdlGrow(t, 0.4), T + 0.22, sdlGrow(t, -0.55), T + 1.3, K.roof); sdlFrust(K, sdlGrow(t, -0.55), T + 1.3, [x, x, 1.8, 1.8], T + 5, K.roof); sdlVane(K, x, 1.8, T + 4.9);
    for (let i = 0; i < K.fl - 1; i++) sdlRow(K, q, b, 0.3, 2, P + i * SDL_H + 0.7, P + i * SDL_H + 2.3, 0.42, { arch: true }); sdlRow(K, q, b, 0.3, 3, T - 2, T - 0.5, 0.3, { arch: true });
    const y = P + 2.75; sdlFloor(K, [a, q, 0.25, D], P - 0.01, P + 0.12); sdlPosts(K, a, q, 0.4, P + 0.12, y, 4, { half: 0.11 }); sdlCeil(K, a + 0.1, q - 0.05, 0.5, D, y - 0.02); sdlSlab(K, [[a - 0.15, 0.2, y], [q, 0.2, y], [q, D, y + 0.45], [a - 0.15, D, y + 0.45]], 0.16, K.roof, "0", "3");
    sdlPorchDoor(K, D, m - 0.6, P + 0.1); sdlRow(K, a, m - 1.4, D, 2, P + 0.75, P + 2.3, 0.4, {}); if (K.fl > 2) sdlRow(K, a, q, D, 3, P + 3.75, P + 5.2); for (const u of [0.27, 0.73]) sdlDormer(K, a + (q - a) * u, 0.65, D - 0.12, D + 1, E + 0.5, E + 1.9, "gable", K.trim);
    sdlStack(K, a + 1.6, n1 - 2.2, E + 2, E + 4.2); sdlRest(K, a, b - 0.25, D, P, K.fl - 1);
  },
  (K) => {   // a wing out in front, and in its corner a tower with an open lookout under a wide flat roof
    const { a, b, n1, P } = K, q = a + (b - a) * 0.42, G = 0.5, D = 2.7, E = P + (K.fl - 1) * SDL_H + 0.1, T = E + 2.7, t: SdlR = [q - 0.15, q + 2.45, 1.7, 4.4], x = q + 1.15; sdlFeet(K, ["squares", "lights"]);
    sdlBox(K, [a, q, G, n1 - 0.05], P, E, K.wall, "fblr", "laps"); sdlMansard(K, [a, q, G, n1 - 0.05], E, 2.3, "bulge"); sdlBox(K, [q, b, D, n1], P, E - 0.12, K.wall, "fbr", "laps"); sdlMansard(K, [q - 0.1, b, D, n1], E - 0.12, 2.1, "bulge");
    sdlBox(K, t, P, T, K.wall, "fblr", "laps"); sdlSlim(K, sdlGrow(t, 0.12), T, T + 0.2, K.trim, "ft", "lrb", 0x8f8b80); for (const p of [t[0] + 0.16, t[1] - 0.16]) sdlPost(K, p, t[2] + 0.16, T + 0.2, T + 2.1, 0.13);
    for (const p of [t[0] + 0.16, t[1] - 0.16]) sdlSlim(K, [p - 0.13, p + 0.13, t[3] - 0.29, t[3] - 0.03], T + 0.2, T + 2.1, SDL_WHITE, "b", "flr"); sdlRailing(K, t[0], t[1], t[2] + 0.1, T + 0.2); sdlHip(K, t, T + 2.1, 0.9, 0.6, 0);
    const y0 = P + 0.4, B: SdlR = [a + 0.7, q - 0.85, G - 0.45, G]; sdlBox(K, B, P + 0.02, P + 2.65, SDL_WHITE, "flr"); sdlFine(K, () => { sdlBox(K, sdlGrow(B, 0.1), P + 2.65, P + 2.85, K.trim, "flrt"); for (const s of [1, 2]) sdlWin(K, s, s === 1 ? B[0] : K.w - B[1], B[2] + 0.08, B[3] - 0.04, y0 + 0.3, P + 2.4); }); sdlPanes(K, B[0] + 0.14, B[1] - 0.14, B[2] - 0.05, y0 + 0.3, P + 2.4, 3);
    for (let i = 1; i < K.fl - 1; i++) sdlRow(K, a, q, G, 2, P + i * SDL_H + 0.7, P + i * SDL_H + 2.3, 0.4, { shut: true }); sdlDormer(K, (a + q) / 2, 0.75, G - 0.1, G + 1, E + 0.55, E + 1.85, "arch", K.trim); sdlRow(K, q, t[1], 1.7, 1, E - 2.4, E - 0.6, 0.5, { arch: true }); if (K.fl > 2) sdlPorchDoor(K, 1.7, x, P); sdlRow(K, t[0], t[1], 1.7, 2, E + 0.5, E + 2.1, 0.34, { arch: true });
    if (b - t[1] > 1.4) { for (let i = 0; i < K.fl - 1; i++) sdlRow(K, t[1], b, D, 1, P + i * SDL_H + 0.75, P + i * SDL_H + 2.25, 0.45, { shut: true }); sdlDormer(K, (t[1] + b) / 2, 0.6, D - 0.1, D + 1, E + 0.35, E + 1.6, "arch", K.trim); } sdlStack(K, b - 1.2, n1 - 1.6, E + 1.6, E + 3.9); sdlRest(K, a, b, D, P, K.fl - 1);
  },
  (K) => {   // a deep curved mansard down to a wide porch, and a tower with a flat railed top behind it
    const { a, b, m, n1 } = K, f = 0.35, D = 2.2, Y = sdlCellar(K, [a, b, f - 0.1, n1]), E = Y + 2.75, h = 3, t: SdlR = [m - 1.4, m + 1.4, 3.3, 6.1], T = E + h + 2.6; sdlFeet(K, ["arches", "posts", "lights"]);
    sdlBox(K, [a, b, D, n1], Y, E, K.wall, "fblr", "laps"); sdlFloor(K, [a, b, f - 0.1, D], Y - 0.01, Y + 0.12); sdlPosts(K, a, b, f, Y + 0.12, E, 5, { half: 0.12, round: K.round }); sdlCeil(K, a + 0.1, b - 0.1, f + 0.3, D, E - 0.02);
    sdlMansard(K, [a, b, f + 0.1, n1], E, h, "bulge"); sdlBox(K, t, E + h, T + 0.33, K.wall, "fblr", "laps"); sdlSlim(K, sdlGrow(t, 0.35), T, T + 0.35, K.trim, "ft", "lrbu", shade(K.roof, 0.9)); sdlWalk(K, sdlGrow(t, 0.15), T + 0.35); sdlRow(K, t[0], t[1], t[2], 3, T - 1.9, T - 0.35, 0.3, { arch: true }); sdlFine(K, () => sdlWin(K, 3, K.d - t[3], m - 0.5, m + 0.5, T - 1.9, T - 0.4));
    for (const u of [0.2, 0.5, 0.8]) sdlDormer(K, a + (b - a) * u, 0.7, f - 0.05, f + 1.1, E + 0.75, E + 2.05, u === 0.5 ? "gable" : "arch", K.trim); sdlPorchDoor(K, D, m, Y + 0.1); sdlRow(K, a, m - 0.8, D, 2, Y + 0.7, Y + 2.25, 0.42, {}); sdlRow(K, m + 0.8, b, D, 2, Y + 0.7, Y + 2.25, 0.42, {}); sdlRest(K, a, b, D, Y, 1);
  },
  (K) => {   // two blocks of unlike height with a thin tower between them, which has a gable on each side of its top
    const { a, b, n1, P } = K, q = a + (b - a) * 0.46, D = 0.9, E = P + (K.fl - 1) * SDL_H + 0.2, E2 = E - 0.8, t: SdlR = [q - 0.1, q + 2.2, 0.35, 2.9], x = q + 1.05, T = E + 4.2; sdlFeet(K, ["posts", "squares"]);
    sdlBox(K, [a, q, D, n1], P, E, K.wall, "fblr", "laps"); sdlMansard(K, [a, q, D, n1], E, 2.6, "straight"); sdlBox(K, [q, b, D + 1.4, n1 - 0.05], P, E2, K.wall, "fbr", "laps"); sdlMansard(K, [q - 0.1, b, D + 1.4, n1 - 0.05], E2, 2.1, "flare");
    sdlBox(K, t, P, T, K.wall, "fblr", "laps"); const L = sdlPitch(t[0], t[1], T, 1.5), M = sdlPitch(t[2], t[3], T, 1.5); for (const [s, pos] of [[0, t[2]], [3, K.d - t[3]]]) sdlEnd(K, s, pos, T, L, K.trim); for (const [s, pos] of [[1, t[0]], [2, K.w - t[1]]]) sdlEnd(K, s, pos, T, M, K.trim);
    const F = K.F, n = (t[2] + t[3]) / 2, top: SbP3 = [x, -n, T + 3.6], C = K.roof; for (const [A, B, G, H] of [[t[0], t[2], [x, -t[2], T + 1.5], [0, 1, 0]], [t[1], t[2], [x, -t[2], T + 1.5], [0, 1, 0]], [t[0], t[3], [x, -t[3], T + 1.5], [0, -1, 0]], [t[1], t[3], [x, -t[3], T + 1.5], [0, -1, 0]], [t[0], t[2], [t[0], -n, T + 1.5], [-1, 0, 0]], [t[0], t[3], [t[0], -n, T + 1.5], [-1, 0, 0]], [t[1], t[2], [t[1], -n, T + 1.5], [1, 0, 0]], [t[1], t[3], [t[1], -n, T + 1.5], [1, 0, 0]]] as const) sbTri(F, [A, -B, T], G as unknown as SbP3, top, H as unknown as SbP3, C);
    sdlVane(K, x, n, T + 3.5); for (let i = 0; i < K.fl - 1; i++) sdlRow(K, a, q, D, 2, P + i * SDL_H + 0.75, P + i * SDL_H + 2.35, 0.45, { shut: true }); for (let i = 1; i < K.fl; i++) if (P + i * SDL_H + 2.2 < T - 1.9) sdlRow(K, t[0], t[1], t[2], 1, P + i * SDL_H + 0.7, P + i * SDL_H + 2.2, 0.42, { arch: true }); sdlRow(K, t[0], t[1], t[2], 2, T - 1.7, T - 0.3, 0.3, { arch: true });
    if (K.out) sdlDeck(K, q + 0.1, b, D + 1.38); else sdlFloor(K, [q, b, 0.3, D + 1.38], P - 0.01, P + 0.1); if (b - t[1] > 1.6) { sdlPorchDoor(K, D + 1.4, t[1] + 0.8, P); if (b - t[1] > 2.6) sdlWin(K, 0, D + 1.4, b - 1.2, b - 0.4, P + 0.75, P + 1.6); } if (K.fl > 2) sdlRow(K, t[1], b, D + 1.4, 2, P + 2.85, P + 4.1, 0.4, {});
    for (const [p, n, e] of [[(a + q) / 2, D - 0.02, E], [(t[1] + b) / 2, D + 1.3, E2]]) sdlDormer(K, p, 0.7, n, n + 1.1, e + 0.5, e + 1.7, "gable", K.trim); sdlStack(K, a + 1, n1 - 2, E + 2, E + 4.6); sdlRest(K, a, b, D + 1.4, P, K.fl - 1);
  },
];

// 3: a decker: three flats, each with its porch to the valley.
const sdlDeckH = (K: SdlKit) => K.h = K.fl > 2 ? 2.95 : 2.7;
// One storey's porch over p0..p1 and f..D: its floor at y, posts up to the next floor and a rail.
function sdlStorey(K: SdlKit, p0: number, p1: number, f: number, D: number, y: number, h: number, posts: number, o: { rail?: SdlRail; round?: boolean; ends?: string; door?: number } = {}) {
  sdlFloor(K, [p0, p1, f, D], y - 0.2, y + 0.04); const rail = K.rail; K.rail = o.rail ?? rail; sdlPosts(K, p0, p1, f + 0.04, y + 0.04, y + h - 0.2, posts, { half: 0.1, round: o.round });
  for (const [q, p, e] of [["l", p0 + 0.02, -1], ["r", p1 - 0.02, 1]] as const) if ((o.ends ?? "lr").includes(q)) sdlReturn(K, p, e, f + 0.2, D, y + 0.04); K.rail = rail; sdlCeil(K, p0 + 0.1, p1 - 0.1, f + 0.25, D - 0.02, y + h - 0.22); sdlPorchDoor(K, D, o.door ?? (p0 + p1) / 2, y + 0.04);
}
const SDL_DECKER: readonly SdlShape[] = [
  (K) => {   // three porches from end to end under a flat roof with a heavy cornice
    const { a, b, m, n1, P } = K, D = 2.1, f = 0.3, h = sdlDeckH(K), T = P + 3 * h; sdlFeet(K, ["squares", "arches", "posts"]); sdlBox(K, [a, b, D, n1], P, T, K.wall, "fblr", "laps");
    for (let i = 0; i < 3; i++) { sdlStorey(K, a, b, f, D, P + i * h, h, 4, { rail: i ? K.rail : "boards" }); for (const k of [-1, 1]) sdlWin(K, 0, D, m + k * (b - a) * 0.3 - 0.55, m + k * (b - a) * 0.3 + 0.55, P + i * h + 0.75, P + i * h + 2.2, {}); }
    sdlSlim(K, [a - 0.3, b + 0.3, f - 0.35, n1 + 0.25], T, T + 0.4, K.trim, "ft", "lrbu", shade(K.roof, 0.9)); sdlSlim(K, [a - 0.1, b + 0.1, f - 0.1, D], T - 0.5, T - 0.01, SDL_WHITE, "f", "lr"); sdlFine(K, () => { sdlBox(K, [a - 0.1, b + 0.1, f - 0.1, f + 0.02], T - 0.5, T - 0.2, SDL_WHITE, "bu"); for (let i = 0; i < 4; i++) { const p = a + 0.1 + (b - a - 0.4) * i / 3; sdlBox(K, [p, p + 0.2, f - 0.3, f - 0.1], T - 0.42, T - 0.01, K.trim, "flr"); } });
    sdlBox(K, [m - 1.3, m + 1.3, f - 0.3, f - 0.05], T + 0.4, T + 1, K.trim, "fb"); sdlFine(K, () => sdlBox(K, [m - 1.3, m + 1.3, f - 0.3, f - 0.05], T + 0.4, T + 1, K.trim, "lrt")); sdlStack(K, a + 1.4, 5, T + 0.4, T + 1.9); sdlStack(K, b - 1.4, 5, T + 0.4, T + 1.9); sdlRest(K, a, b, D, P, 3);
  },
  (K) => {   // the porches in the middle between two bays that climb the whole front
    const { a, b, m, n1, P } = K, D = 1.7, h = sdlDeckH(K), T = P + 3 * h + 0.1, c = (b - a) * 0.19, x = [a + 1.42, b - 1.42], k = 1.32, f = 0.45, F = K.F; sdlFeet(K, ["squares", "lights"]); sdlBox(K, [a, b, D, n1], P, T, K.wall, "fblr", "laps");
    for (const q of x) {
      sdlBox(K, [q - k * 0.55, q + k * 0.55, f, D], P, T, K.wall, "f", "laps"); for (const e of [-1, 1]) sbWall(F, q + e * k * 0.55, -f, q + e * k, -D, e * 1, 0.6, P, T, shade(K.wall, e < 0 ? 1.03 : 0.9));
      for (let i = 0; i < 3; i++) { const y = P + i * h; sdlWin(K, 0, f, q - 0.5, q + 0.5, y + 0.75, y + 2.25); sdlFine(K, () => { for (const e of [-1, 1]) { const at = (u: number, z: number): SdlP => [q + e * (k * (0.55 + 0.45 * u) + 0.04), f + (D - f) * u - 0.03, z]; sdlGlass(K, at(0.25, y + 0.75), at(0.78, y + 0.75), at(0.78, y + 2.25), at(0.25, y + 2.25), 1, [e, 0.5, 0]); } sbQ(sdlSide(K, 0, f), q - k * 0.55, q + k * 0.55, 0.03, y + 2.4, y + 2.65, K.trim); }); }
    }
    for (let i = 0; i < 3; i++) sdlStorey(K, m - c, m + c, 0.65, D, P + i * h, h, 2, { ends: "" });
    sdlSlim(K, [a - 0.25, b + 0.25, f - 0.35, n1 + 0.2], T, T + 0.32, K.trim, "ft", "lrbu", shade(K.roof, 0.9)); sdlRoom(K, [m - c, m + c, f - 0.2, f + 0.4], T + 0.32, "n", sdlPitch(m - c, m + c, T + 0.75, 0.75), K.wall, { over: [0.1, 0.1], e: 0.15, rows: 0, skin: "plain", boards: false }); sdlStack(K, b - 1.6, 5.4, T + 0.3, T + 1.8); sdlRest(K, a, b, D, P, 3);
  },
  (K) => {   // a gable over the porches, and the top porch in the gable
    const { a, b, m, n1, P } = K, D = 2.1, f = 0.35, h = sdlDeckH(K), E = P + 2 * h + 0.25, r = (b - a) * 0.43, c = (b - a) * 0.2, F = sdlSide(K, 0, f), top = E + 2.3; sdlFeet(K, ["arches", "posts"]);
    sdlRoom(K, [a, b, D, n1], P, "n", sdlPitch(a, b, E, r), K.wall, { fore: 0, over: [D - f + 0.4, 0.3] }); for (let i = 0; i < 2; i++) { sdlStorey(K, a, b, f, D, P + i * h, h + (i ? 0.2 : 0), i ? 5 : 4, { rail: i ? K.rail : "boards" }); for (const k of [-1, 1]) sdlWin(K, 0, D, m + k * (b - a) * 0.3 - 0.55, m + k * (b - a) * 0.3 + 0.55, P + i * h + 0.75, P + i * h + 2.2); }
    // (The wall under the gable, with a square opening for the top porch between its two sides.)
    const at = (p: number) => E + r - Math.abs(p - m) * r / ((b - a) / 2), g = shade(K.wall, 1.02), G = K.F; for (const k of [-1, 1]) { sbTri(G, [m + k * (b - a) / 2, -f - 0.06, E], [m + k * c, -f - 0.06, E], [m + k * c, -f - 0.06, at(m + c)], [0, 1, 0], g); sbTri(G, [m + k * c, -f - 0.06, top], [m, -f - 0.06, top], [m, -f - 0.06, at(m)], [0, 1, 0], g); if (at(m + c) > top) sbTri(G, [m + k * c, -f - 0.06, top], [m + k * c, -f - 0.06, at(m + c)], [m, -f - 0.06, at(m)], [0, 1, 0], g); sdlFine(K, () => sbWall(G, m + k * c, -f - 0.06, m + k * c, -D, -k, 0, E, Math.min(top, at(m + c)), shade(g, 0.8))); }
    sbQ(F, a, b, 0.02, E - 0.22, E + 0.04, SDL_WHITE); sbFlat(G, a, b, -D, -f, E + 0.02, 0x8f8b80); sdlRailing(K, m - c, m + c, f - 0.05, E + 0.04); sdlPorchDoor(K, D, m, E + 0.03); sdlCeil(K, m - c, m + c, f + 0.1, D - 0.02, top - 0.02); sdlWin(K, 0, f + 0.06, m - 0.36, m + 0.36, top + 0.3, Math.min(top + 1.2, at(m) - 0.7));
    sdlStack(K, a + 2.2, 5.5, E + 1, E + r + 0.8); sdlRest(K, a, b, D, P, 2); sdlBack(K, m - 1.8, m + 1.8, 2, E + 0.6);
  },
  (K) => {   // the porches at one corner, a square bay at the other, and a hipped roof with a dormer over both
    const { a, b, n1, P } = K, D = 2.2, G = 0.75, f = 0.3, q = a + (b - a) * 0.5, h = sdlDeckH(K), T = P + 3 * h; sdlFeet(K, ["posts", "squares", "arches"]);
    sdlBox(K, [a, q, G, n1], P, T, K.wall, "fblr", "laps"); sdlBox(K, [q, b, D, n1 - 0.03], P, T, K.wall, "fbr", "laps"); for (let i = 0; i < 3; i++) sdlStorey(K, q, b, f, D, P + i * h, h, 3, { ends: "r", rail: i === 1 ? "boards" : K.rail, door: q + 1.1 });
    const B: SdlR = [a + 0.65, q - 0.75, f, G]; sdlBox(K, B, P + 0.3, T - 0.35, SDL_WHITE, "f"); sdlFine(K, () => { sdlBox(K, B, P + 0.3, T - 0.35, SDL_WHITE, "lrtu"); }); for (let i = 0; i < 3; i++) { sdlPanes(K, B[0] + 0.14, B[1] - 0.14, B[2] - 0.05, P + i * h + 0.85, P + i * h + 2.3, 3); sdlFine(K, () => sbQ(sdlSide(K, 0, B[2]), B[0] + 0.1, B[1] - 0.1, 0.02, P + i * h + 0.4, P + i * h + 0.7, K.wall)); sdlWin(K, 0, D, b - 1.7, b - 0.7, P + i * h + 0.8, P + i * h + 2.2); }
    sdlHip(K, [a, b, f + 0.1, n1], T, 2.3, 0.5, (b - a) * 0.3); const z = (f + 0.1 + n1) / 2, k = 2.3 / (z - f + 0.4); sdlDormer(K, (a + b) / 2, 0.95, 0.75, Math.min(z, 0.05 + 1.2 / (k - 0.22)), T + 0.45, T + 1.4, "shed", K.wall, 2); sdlStack(K, b - 2.2, 6, T + 0.9, T + 3.2); sdlRest(K, a, b, D, P, 3);
  },
  (K) => {   // porches like a flight of steps, each shorter than the one below, under a roof with one slope
    const { a, b, n1, P } = K, D = 1.9, f = 0.3, h = sdlDeckH(K), q = (b - a) / 3, x = a + q * 0.9, y = P + 3 * h; sdlFeet(K, ["lights", "posts"]);
    sdlRoom(K, [a, b, D, n1], P, "n", [[a, y - 2.2], [b - 1.8, y + 1.5], [b, y + 0.2]], K.wall, { over: [0.55, 0.3] });
    for (let i = 0; i < 3; i++) { const p = a + q * i * 0.95; sdlStorey(K, p, b, f, D, P + i * h, h, 4 - i, { door: b - 1.2 }); if (i < 2) sdlSlim(K, [p, p + q * 0.95, f, D], P + (i + 1) * h - 0.2, P + (i + 1) * h + 0.04, SDL_WHITE, "ft", "l", 0x8f8b80); if (i < 2) sdlRow(K, p + 0.3, b - 2.1, D, 2 - i, P + i * h + 0.8, P + i * h + 2.2, 0.55, {}); }
    sdlSlab(K, [[a + q * 1.9 - 0.25, f - 0.15, P + 3 * h - 0.05], [b + 0.25, f - 0.15, P + 3 * h - 0.05], [b + 0.25, D, P + 3 * h + 0.35], [a + q * 1.9 - 0.25, D, P + 3 * h + 0.35]], 0.16, K.roof, "0", "13"); sdlWin(K, 0, D, x + q * 0.5, x + q * 0.5 + 0.9, y - 1.9, y - 0.8); sdlWin(K, 0, D, a + 0.7, a + 1.6, y - h * 2 + 0.75, y - h * 2 + 1.9);
    sdlStack(K, b - 2.8, 5.5, y, y + 2.8); sdlRest(K, a, b, D, P, 1, 2); sdlBack(K, b - 3, b - 0.6, 1, y - h + 0.8);
  },
];

// 4: big house, little house and barn, joined in a row.
// A barn's great door over p0..p1 on the front at n0: two boarded leaves with crossed bars, or a glazed one.
function sdlBarnDoor(K: SdlKit, p0: number, p1: number, n0: number, y0: number, y1: number, glazed: boolean, c = shade(K.barn, 0.72)) {
  const F = sdlSide(K, 0, n0), m = (p0 + p1) / 2; if (glazed) { sdlPanes(K, p0, p1, n0 - 0.045, y0, y1, 4, [0.55]); sdlFine(K, () => sbQ(F, p0 - 0.14, p1 + 0.14, 0.03, y0, y1 + 0.16, SDL_WHITE)); return; }
  sbQ(F, p0, p1, 0.04, y0, y1, c);
  sdlFine(K, () => { sbQ(F, p0 - 0.14, p1 + 0.14, 0.02, y0, y1 + 0.16, SDL_WHITE); for (const [a, b] of [[p0, m], [m, p1]]) { sbSlope(F, [a + 0.05, 0.055, y0 + 0.1], [a + 0.2, 0.055, y0 + 0.1], [b - 0.05, 0.055, y1 - 0.1], [b - 0.2, 0.055, y1 - 0.1], [0, 1, 0], SDL_WHITE); sbSlope(F, [b - 0.2, 0.07, y0 + 0.1], [b - 0.05, 0.07, y0 + 0.1], [a + 0.2, 0.07, y1 - 0.1], [a + 0.05, 0.07, y1 - 0.1], [0, 1, 0], SDL_WHITE); } sbQ(F, m - 0.06, m + 0.06, 0.085, y0, y1, SDL_WHITE); });
}
const SDL_JOINED: readonly SdlShape[] = [
  (K) => {   // the house's gable and the barn's both to the valley, with a low wing of wagon arches between them
    const { a, b, n1 } = K, q = a + (b - a) * 0.36, x = b - (b - a) * 0.38, G = 0.5, D = 2, B = 1, Y = sdlCellar(K, [a, b, 0.4, n1]), E = Y + 4.3, r = (q - a) * 0.52, T = Y + 3.7, t = (b - x) * 0.68, m = (x + b) / 2; sdlFeet(K, ["squares", "arches", "posts"]);
    sdlRoom(K, [a, q, G, n1], Y, "n", sdlPitch(a, q, E, r), K.wall, { e: [0.35, 0.25] }); sdlRoom(K, [q, x, D, n1 - 0.03], Y, "p", sdlPitch(D, n1 - 0.03, Y + 2.6, 2), SDL_WHITE, { parts: "fblr", over: [-0.01, -0.01], boards: false }); sdlRoom(K, [x, b, B, n1], Y, "n", sdlPitch(x, b, T, t), K.barn, { e: [0.25, 0.35] });
    for (const y of [0.75, 3]) sdlRow(K, a + 0.1, q - 0.1, G, 2, Y + y, Y + y + 1.4, 0.36, { shut: true }); sdlWin(K, 0, G, (a + q) / 2 - 0.34, (a + q) / 2 + 0.34, E + 0.35, E + 1.35, { arch: true });
    const n = x - q > 2.6 ? 2 : 1, k = (x - q) / n; for (let i = 0; i < n; i++) sdlPanel(K, sdlSide(K, 0, D), Y + 0.04, sdlBow(q + k * i + 0.22, q + k * (i + 1) - 0.22, Y + 1.35, 0.7), 0.04, i ? null : SDL_DARK);
    sdlBarnDoor(K, m - 1.05, m + 1.05, B, Y + 0.05, Y + 2.5, K.M(13) < 0.5); sdlWin(K, 0, B, m - 0.5, m + 0.5, T + 0.2, T + 1.5, {}); sdlFine(K, () => sdlBox(K, [m - 0.1, m + 0.1, B - 0.9, B - 0.02], T + t - 0.55, T + t - 0.38, SDL_WHITE, "flru")); sdlCupola(K, m, 4.8, T + t + 0.1, 0.62, 1.1, "bell", { wall: SDL_WHITE });
    sdlStack(K, (a + q) / 2, 4.6, E + r - 0.7, E + r + 1.4); sdlRest(K, a, b, B, Y, 1, 1, [a, b], 0, [q, x]); sdlBack(K, a, q, 1, Y + 3.2); sdlBack(K, x, b, 1, Y + 3.2);
  },
  (K) => {   // the house along the slope with two chimneys, and a barn under a gambrel at the end of its wing. Where two parts meet (`by`) keeps clear of the back door.
    const { a, b, n1 } = K, by = (p: number) => (Math.abs(p - K.up) < 0.88 ? K.up + (p < K.up ? -0.88 : 0.88) : p), q = by(a + (b - a) * 0.47), x = by(b - (b - a) * 0.33), G = 0.6, D = 2.3, B = 0.8, Y = sdlCellar(K, [a, b, 0.45, n1]), E = Y + 5.2, r = 2.1, g = (G + n1) / 2, T = Y + 2.7, m = (x + b) / 2; sdlFeet(K, ["arches", "lights"]);
    sdlRoom(K, [a, q, G, n1], Y, "p", sdlPitch(G, n1, E, r), K.wall); sdlRoom(K, [q, x, D, n1 - 0.03], Y, "p", sdlPitch(D, n1 - 0.03, Y + 2.85, 1.6), K.wall, { parts: "fbr", over: [-0.01, -0.01], boards: false }); sdlRoom(K, [x, b, B, n1], Y, "n", sdlGambrel(x, b, T, 3.3), K.barn, { e: [0.12, 0.1] });
    for (const y of [0.75, 3.4]) sdlRow(K, a, q, G, 3, Y + y, Y + y + 1.5, 0.38, { shut: K.w > 10.6 }); for (const p of [a + 0.7, q - 0.7]) sdlStack(K, p, g, E + r - 0.7, E + r + 1.3, SDL_BRICK, 0.36, 0.5); sdlRow(K, q, x, D, 1, Y + 0.8, Y + 2.1, 0.55, { panes: 3 });
    sdlBarnDoor(K, m - 1, m + 1, B, Y + 0.05, Y + 2.3, K.M(13) < 0.5); sdlRow(K, x + 0.4, b - 0.4, B, 2, T + 0.5, T + 1.7, 0.36, {}); sdlVane(K, m, 4, T + 3.45); sdlRest(K, a, b, B, Y, 1, 1, [a, b], 0, [q, x]); sdlBack(K, a, q, 2, Y + 3.5);
  },
  (K) => {   // the barn long and tall across the back, the house's gable before one end of it and a porch before the other
    const { a, b, n1 } = K, q = b - (b - a) * 0.42, G = 0.45, D = 4.1, Y = sdlCellar(K, [a, b, 0.35, n1]), T = Y + 4.5, E = Y + 3.2, c = (q + b) / 2, r = (b - q) * 0.62, f = 1.7; sdlFeet(K, ["posts", "squares"]);
    sdlRoom(K, [a, b, D, n1], Y, "p", sdlPitch(D, n1, T, 2.5), K.barn); sdlRoom(K, [q, b - 0.2, G, D + 1.4], Y, "n", sdlPitch(q, b - 0.2, E, r), K.wall, { parts: "flr", over: [0.35, 0] }); const y = Y + 2.5, F = K.F;
    sdlSlab(K, [[a - 0.1, f - 0.2, y], [q, f - 0.2, y], [q, D, y + 0.9], [a - 0.1, D, y + 0.9]], 0.16, K.roof, "0", "3"); sdlFloor(K, [a, q, f - 0.1, D], Y - 0.01, Y + 0.12); sdlPosts(K, a, q, f, Y + 0.12, y + 0.05, 4); sdlCeil(K, a + 0.1, q - 0.05, f + 0.25, D, y, true); sdlPorchDoor(K, D, q - 1, Y + 0.1); sdlRow(K, a + 0.2, q - 1.8, D, 2, Y + 0.8, Y + 2.1, 0.5, {});
    sdlRow(K, a, q, D, 3, T - 1, T - 0.25, 0.42, {}); sdlRow(K, q + 0.05, b - 0.25, G, 2, Y + 0.75, Y + 2.2, 0.42); sdlWin(K, 0, G, c - 0.52, c + 0.32, E + 0.2, E + 1.5); 
    sdlCupola(K, a + (b - a) * 0.3, (D + n1) / 2, T + 2.55, 0.6, 1.05, "hip", { wall: SDL_WHITE }); sdlStack(K, q + 0.75, 3.4, E + 0.4, E + r + 1.5); sdlRest(K, a, b, D, Y, 1); sdlBack(K, a, b, 3, T - 1.05, 0.8);
  },
  (K) => {   // four roofs in a line, each lower than the last, and a barn to finish
    const { a, b, n1 } = K, W = b - a, Y = sdlCellar(K, [a, b, 0.4, n1]); sdlFeet(K, ["lights", "arches", "squares"]);
    const U = [[a, a + W * 0.36, 0.5, 5.1, 2.3], [a + W * 0.36, a + W * 0.56, 1.1, 3.5, 2], [a + W * 0.56, a + W * 0.7, 2.1, 2.5, 1.5], [a + W * 0.7, b, 0.8, 3.6, 3]] as const, C = [K.wall, K.wall, SDL_WHITE, K.barn];
    U.forEach(([p0, p1, n, e, r], i) => { const k = n1 - 0.03 * (i % 3), E = Y + e; sdlRoom(K, [p0, p1, n, k], Y, "p", sdlPitch(n, k, E, r), C[i], { parts: ["fblr", "fbr", "fbr", "fblr"][i], over: [i === 0 || i === 3 ? 0.3 : -0.01, i === 2 ? -0.01 : 0.25], boards: i === 0 || i === 3 }); });
    const [h, l, s, t] = U; for (const y of [0.75, 3.35]) sdlRow(K, h[0], h[1], h[2], 2, Y + y, Y + y + 1.5, 0.44, { shut: true }); sdlRow(K, l[0], l[1], l[2], 1, Y + 0.8, Y + 2.3, 0.5, {}); sdlDormer(K, (l[0] + l[1]) / 2, 0.5, l[2] + 0.35, l[2] + 3, Y + 3.65, Y + 4.65); sdlPanel(K, sdlSide(K, 0, s[2]), Y + 0.04, sdlBow(s[0] + 0.2, s[1] - 0.2, Y + 1.5, 0.6), 0.04, null);
    const m = (t[0] + t[1]) / 2, o = Math.min(1.05, (t[1] - t[0]) / 2 - 0.4); sdlBarnDoor(K, m - o, m + o, t[2], Y + 0.05, Y + 2.6, K.M(13) < 0.5); sdlCupola(K, m, (t[2] + n1) / 2, Y + 6.65, 0.6, 1.1, "hip", { wall: SDL_WHITE }); sdlStack(K, (h[0] + h[1]) / 2, (h[2] + n1) / 2, Y + 6.8, Y + 8.8, SDL_BRICK, 0.6, 0.45); sdlStack(K, l[1] - 0.6, (l[2] + n1) / 2, Y + 5, Y + 6.5); sdlRest(K, a, b, 0.8, Y, 1, 1, [a, b], 0, [h[1], l[1], s[1]]);
  },
  (K) => {   // a barn with its silo, and a small house with dormers on the other side of them
    const { a, b, n1 } = K, x = a + (b - a) * 0.46, R = 1.25, c = x + R + 0.02, q = x + 2 * R - 0.05, B = 0.7, D = 1.5, Y = sdlCellar(K, [a, b, 0.4, n1]), T = Y + 3.9, m = (a + x) / 2, r = (x - a) * 0.62, y = Y + 2.7, S = T + r - 0.3; sdlFeet(K, ["piers", "squares"]);
    sdlRoom(K, [a, x, B, n1], Y, "n", sdlPitch(a, x, T, r), K.barn, { e: [0.35, 0.2] }); sdlRoom(K, [x, b, D + 1, n1 - 0.03], Y, "p", sdlPitch(D + 1, n1 - 0.03, y, 2.5), K.wall, { parts: "fbr", over: [-0.01, 0.35] });
    const pale = lerpColor(K.barn, 0xb8b4aa, 0.75); sdlTurn(K, c, 0.35 + R, [[R, Y], [R, S]], 10, pale); sdlTurn(K, c, 0.35 + R, [[R + 0.08, S], [R * 0.75, S + 0.75], [0, S + 1.15]], 10, shade(K.roof, 1.15)); sdlFine(K, () => { for (let z = Y + 0.8; z < S - 0.2; z += 1.1) sdlTurn(K, c, 0.35 + R, [[R + 0.03, z], [R + 0.03, z + 0.12]], 10, shade(pale, 0.78), (_, o) => o > -0.4); });
    sdlBarnDoor(K, m - 1.1, m + 1.1, B, Y + 0.05, Y + 2.6, K.M(13) < 0.6); sdlWin(K, 0, B, m - 0.55, m + 0.55, T + 0.1, T + 1.5, {}); if (b - q > 1.6) { sdlRow(K, q, b, D + 1, 2, Y + 0.8, Y + 2.2, 0.36, {}); sdlDormer(K, (q + b) / 2, 0.65, D + 1.55, D + 4, y + 0.55, y + 1.65); } sdlStack(K, b - 0.7, (D + 1 + n1) / 2, y + 1.9, y + 3.8); sdlRest(K, a, b, D + 1, Y, 1, 1, [a, b], 0, [x]);
  },
];

// 5: a gambrel roof over a porch on piers of fieldstone.
const sdlShingle = (K: SdlKit) => lerpColor(K.wall, 0x8a7a66, 0.55);
const SDL_GAMBREL: readonly SdlShape[] = [
  (K) => {   // the gambrel's own front to the valley, its rooms over a deep porch
    const { a, b, m, n1 } = K, f = 0.45, D = 2.3, Y = sdlCellar(K, [a, b, f - 0.1, n1]), E = Y + 2.75, r = 5, w = b - a; sdlFeet(K, ["piers"]);
    sdlRoom(K, [a, b, D, n1], Y, "n", sdlGambrel(a, b, E, r, 0.3), K.wall, { e: 0.2, fore: D - f - 0.1, over: [0.45, 0.3], gable: sdlShingle(K) }); sdlFloor(K, [a, b, f - 0.12, D], Y - 0.01, Y + 0.14); sdlSlim(K, [a, b, f, f + 0.35], E - 0.36, E, SDL_WHITE, "flr", "ub"); sdlCeil(K, a + 0.1, b - 0.1, f + 0.36, D, E - 0.05);
    for (const p of [a + 0.4, m - w * 0.17, m + w * 0.17, b - 0.4]) { sdlBox(K, [p - 0.34, p + 0.34, f - 0.08, f + 0.6], Y + 0.14, Y + 1.15, K.field, "f", "stone"); sdlFine(K, () => sdlBox(K, [p - 0.34, p + 0.34, f - 0.08, f + 0.6], Y + 0.14, Y + 1.15, K.field, "lrtb")); sdlPost(K, p, f + 0.24, Y + 1.15, E - 0.36, 0.17); }
    sdlRow(K, m - w * 0.33, m + w * 0.33, f + 0.1, 3, E + 0.75, E + 2.3, 0.45, { shut: true }); sdlFine(K, () => sbQ(sdlSide(K, 0, f + 0.1), a + w * 0.16, b - w * 0.16, 0.03, E + r * 0.68 - 0.3, E + r * 0.68 - 0.06, SDL_WHITE)); sdlWin(K, 0, f + 0.1, m - 0.6, m + 0.6, E + 3.65, E + 4.45, { arch: true, panes: 3 });
    sdlPorchDoor(K, D, m, Y + 0.12); sdlRow(K, a, m - 0.8, D, 1, Y + 0.7, Y + 2.2, 0.8, { panes: 4 }); sdlRow(K, m + 0.8, b, D, 1, Y + 0.7, Y + 2.2, 0.8, { panes: 4 }); sdlStack(K, b - 2, 5.6, E + 3.2, E + r + 1.2, K.field, 0.5); sdlRest(K, a, b, D, Y, 1, 1); sdlBack(K, m - 2.2, m + 2.2, 2, E + 0.8);
  },
  (K) => {   // the roof along the slope, its lower side sweeping out over the porch, and a long dormer
    const { a, b, m, n1 } = K, f = 0.45, D = 2.2, Y = sdlCellar(K, [a, b, f - 0.1, n1]), E = Y + 2.7, n = (D + n1) / 2 + 0.2, k = D + 0.9, z = E + 2.7; sdlFeet(K, ["piers"]); sdlRoom(K, [a, b, D, n1], Y, "p", [[D, E + 1.05], [k, z], [n, E + 4.4], [n1 - 1.1, z], [n1, E]], K.wall, { e: [0, 0.15], gable: sdlShingle(K) });
    sdlSlab(K, [[a - 0.35, f - 0.35, E - 0.02], [b + 0.35, f - 0.35, E - 0.02], [b + 0.35, D, E + 1.05], [a - 0.35, D, E + 1.05]], 0.2, K.roof, "0", "13"); sdlFloor(K, [a, b, f - 0.12, D], Y - 0.01, Y + 0.14); const w = (b - a - 0.8) / 3;
    for (let i = 0; i < 4; i++) { const p = a + 0.4 + w * i; sdlBox(K, [p - 0.3, p + 0.3, f - 0.05, f + 0.5], Y + 0.14, E + 0.2, K.field, "f", "stone"); sdlFine(K, () => sdlBox(K, [p - 0.3, p + 0.3, f - 0.05, f + 0.5], Y + 0.14, E + 0.2, K.field, "lrb")); if (i < 3) sdlRailing(K, p + 0.3, p + w - 0.3, f + 0.1, Y + 0.14); } sdlCeil(K, a + 0.1, b - 0.1, f + 0.5, D - 0.02, E + 0.3);
    sdlDormer(K, m, (b - a) * 0.36, D + 0.12, n - 0.4, E + 1.2, E + 2.95, "shed", sdlShingle(K), 5); sdlPorchDoor(K, D, m, Y + 0.12); sdlRow(K, a, m - 0.8, D, 1, Y + 0.7, Y + 2.2, 0.8, { panes: 4 }); sdlRow(K, m + 0.8, b, D, 1, Y + 0.7, Y + 2.2, 0.8, { panes: 4 }); sdlBox(K, [0.02, a + 0.02, n - 0.75, n + 0.75], K.P, E + 5.6, K.field, "fblt", "stone", SDL_DARK); sdlFine(K, () => sdlBox(K, [a + 0.01, a + 0.02, n - 0.75, n + 0.75], E + 3, E + 5.6, K.field, "r")); sdlRest(K, null, b, D, Y, 2, 1);
  },
  (K) => {   // two gambrels that cross: a wing to the valley, and a porch in the corner beside it
    const { a, b, m, n1 } = K, q = a + (b - a) * 0.47, G = 0.5, D = 2.6, Y = sdlCellar(K, [a, b, 0.4, n1]), E = Y + 2.75, h = (q - a) / 2, r = 4.1; sdlFeet(K, ["piers"]);
    sdlRoom(K, [a + 0.02, b, D, n1], Y, "p", sdlGambrel(D, n1, E, r, 0.32), K.wall, { e: [0.3, 0.15], over: [0, 0.3], gable: sdlShingle(K) }); sdlRoom(K, [a, q, G, D + 2.6], Y, "n", sdlGambrel(a, q, E + 0.1, r - 0.3, 0.32), K.wall, { parts: "flr", over: [0.4, 0], e: 0.18, gable: sdlShingle(K) });
    const y = E - 0.1, f = 0.95; sdlSlab(K, [[q, f - 0.25, y], [b + 0.2, f - 0.25, y], [b + 0.2, D, y + 0.55], [q, D, y + 0.55]], 0.16, K.roof, "0", "1"); sdlFloor(K, [q, b, f - 0.12, D], Y - 0.01, Y + 0.14); sdlCeil(K, q + 0.05, b - 0.1, f + 0.4, D, y - 0.01);
    for (const p of [q + 0.4, b - 0.35]) { sdlBox(K, [p - 0.32, p + 0.32, f - 0.05, f + 0.5], Y + 0.14, y + 0.1, K.field, "f", "stone"); sdlFine(K, () => sdlBox(K, [p - 0.32, p + 0.32, f - 0.05, f + 0.5], Y + 0.14, y + 0.1, K.field, "lrb")); } sdlRailing(K, q + 0.72, b - 0.67, f + 0.1, Y + 0.14); sdlPorchDoor(K, D, q + 1.1, Y + 0.12); sdlRow(K, q + 1.9, b, D, 1, Y + 0.7, Y + 2.2, 0.75, { panes: 3 });
    sdlRow(K, a, q, G, 1, Y + 0.65, Y + 2.25, h * 0.6, { panes: 5 }); sdlRow(K, a + h * 0.35, q - h * 0.35, G, 2, E + 0.75, E + 2.2, 0.4, { shut: true }); sdlWin(K, 0, G, a + h - 0.35, a + h + 0.35, E + 2.75, E + 3.5, { arch: true }); sdlDormer(K, (q + b) / 2 + 0.1, 0.85, D + 0.15, D + 2, E + 0.75, E + 2.2, "gable", sdlShingle(K), 2);
    sdlStack(K, b - 1.3, (D + n1) / 2, E + r - 0.8, E + r + 1.4, K.field, 0.5); sdlRest(K, a, b, D, Y, 1, 1);
  },
  (K) => {   // a round tower of shingles at the corner of a gambrel front, under a bell of a roof
    const { a, b, m, n1 } = K, R = 1.75, c = b - R - 0.05, n = 0.25 + R, D = 1.5, Y = sdlCellar(K, [a, b, 0.2, n1]), E = Y + 2.9, r = 4.6, z = b - 1, T = Y + 6.4, S = sdlShingle(K), N = 8; sdlFeet(K, ["piers"]); if (K.fl < 3) sdlFloor(K, [a, c, 0.2, D], Y - 0.01, Y + 0.12);
    sdlRoom(K, [a, z, D, n1], Y, "n", sdlGambrel(a, z, E, r, 0.3), K.wall, { e: 0.2, gable: S, over: [0.4, 0.3] }); sdlTurn(K, c, n, [[R, Y - 0.02], [R, T]], N, S); sdlFine(K, () => sdlTurn(K, c, n, [[R + 0.16, Y - 0.01], [R + 0.04, Y + 1.1]], N, K.field)); sdlTurnRoof(K, c, n, R, [[R + 0.38, T], [R * 0.62, T + 1.3], [0, T + 3.6]], 0.14, N); sdlVane(K, c, n, T + 3.5);
    sdlFine(K, () => sdlTurn(K, c, n, [[R + 0.04, Y + 3], [R + 0.04, Y + 3.25]], N, SDL_WHITE, (_, o) => o > -0.5)); for (const i of [-1, 0, 1]) for (const y of [1.25, 3.95]) { const g = () => sdlTurnWin(K, c, n, R, N, i, Y + y, Y + y + 1.35, 0.62, 1); if (i || y > 3) sdlFine(K, g); else g(); } sdlTurnWin(K, c, n, R, N, 0, Y + 3.95, Y + 5.3, 0.66, 1);
    const u = c - R - 0.1; sdlRow(K, a + 0.1, u - 1.2, D, 1, Y + 0.7, Y + 2.3, Math.min(1.1, (u - a) * 0.2), { panes: 4 }); sdlPorchDoor(K, D, u - 0.65, Y + 0.1); if (K.fl < 3) sdlRailing(K, a, u - 0.05, 0.3, Y + 0.12); sdlRow(K, a + (z - a) * 0.2, u, D, 2, E + 0.7, E + 2.2, 0.42, { shut: false }); sdlWin(K, 0, D, (a + z) / 2 - 0.4, (a + z) / 2 + 0.4, E + 3, E + 3.9, { arch: true }); sdlStack(K, a + 1.7, 5.4, E + 2.5, E + r + 1, K.field, 0.5); sdlRest(K, a, z, D, Y, 1, 1, [a, z], n + R + 0.25); sdlBack(K, m - 2.4, m + 1.6, 2, E + 0.8);
  },
  (K) => {   // two gambrels side by side with a great chimney of fieldstone between them
    const { a, b, m, n1 } = K, G = 0.6, D = 1.3, Y = sdlCellar(K, [a, b, 0.45, n1]), E = Y + 2.8, c = 0.62, S = sdlShingle(K); sdlFeet(K, ["piers"]);
    for (const [p0, p1, n, r, i] of [[a, m - 0.02, G, 4.3, 0], [m + 0.02, b, D, 3.7, 1]] as const) { const k = E - i * 0.2, x = (p0 + p1) / 2 + (i ? 0.2 : -0.2); sdlRoom(K, [p0, p1, n, n1 - 0.03 * i], Y, "n", sdlGambrel(p0, p1, k, r, 0.3), i ? S : K.wall, { e: i ? [0, 0.08] : [0.08, 0], gable: i ? undefined : S, over: [0.4, 0.3], boards: !i }); sdlRow(K, x - 1.5, x + 1.5, n, 2, k + 0.6, k + 2, 0.42, { shut: !i }); sdlWin(K, 0, n, x - 0.4, x + 0.4, k + r * 0.68 + 0.1, k + r * 0.68 + 0.85, { arch: true }); sdlWin(K, 0, n, x - 1.15, x + 1.15, Y + 0.6, Y + 2.25, { panes: 5 }); }
    sdlBox(K, [m - c, m + c, 0.32, D + 0.6], K.P, E + 1.2, K.field, "flr", "stone"); sdlFine(K, () => sdlBox(K, [m - c, m + c, 0.32, D + 0.6], E, E + 1.2, K.field, "b", "stone")); sdlFrust(K, [m - c, m + c, 0.32, D + 0.6], E + 1.2, [m - 0.42, m + 0.42, 0.5, D + 0.4], E + 2, K.field); sdlBox(K, [m - 0.42, m + 0.42, 0.5, D + 0.4], E + 2, E + 5.6, K.field, "fblrt", "stone", SDL_DARK); sdlRest(K, a, b, D, Y, 1, 1); sdlBack(K, a, b, 2, E + 0.7);
  },
];

// 6: an eight-sided or round-ended house with a cupola.
// The passage from a round house's back at n to the house's own door.
function sdlPassage(K: SdlKit, n: number, c = K.wall) { const p = K.up, y = K.P + 2.55; sdlRoom(K, [p - 1.2, p + 1.2, n, K.n1], K.P, "n", sdlPitch(p - 1.2, p + 1.2, y, 0.95), c, { parts: "blr", rows: 0, boards: false, e: 0.2, over: [0, 0.3] }); sdlFine(K, () => sdlDoor(K, 3, K.d - K.n1, p, K.P)); }
const SDL_ROUND: readonly SdlShape[] = [
  (K) => {   // an octagon with a porch round it
    const { d, m, P } = K, N = 8, n = d / 2, R = Math.min(d / 2 - 0.15, 4.4), r = R - 1.05, h = SDL_H, Y = sdlCellar(K, [m - R, m + R, 0.2, n + r + 0.05]), E = Y + 2 * h, y = Y + 2.65, k = Math.tan(Math.PI / N); sdlFeet(K, ["arches", "squares", "lights"]);
    sdlTurn(K, m, n, [[r, Y - 0.02], [r, E]], N, K.wall); sdlTurnRoof(K, m, n, r, [[r + 0.5, E], [0.9, E + 1.9]], 0.28, N);
    const near = (_: number, o: number) => o > -0.5; sdlTurnRoof(K, m, n, r, [[R + 0.12, y], [r + 0.02, y + 0.75]], 0.2, N, near, shade(K.roof, 1.1));
    const at = (i: number, q: number): [number, number] => { const t = Math.PI / 2 + (i - 0.5) / N * Math.PI * 2, u = q / Math.cos(Math.PI / N); return [m + Math.cos(t) * u, n - Math.sin(t) * u]; }; sdlTurn(K, m, n, [[R, Y - 0.01], [R, Y + 0.14]], N, 0xc9c4b6, near); sdlFine(K, () => sdlTurn(K, m, n, [[R, Y + 0.14], [r, Y + 0.15]], N, 0x8f8b80, near)); for (let i = -2; i < 4; i++) sdlPost(K, ...at(i, R - 0.15), Y + 0.14, y, 0.12, false);
    sdlFine(K, () => { for (const [i, k] of [[-2, 1], [3, -1]]) { const [p, q] = at(i, r - 0.03), [u, v] = at(i, R + 0.12), t = Math.PI / 2 + (i - 0.5) / N * Math.PI * 2; sbSlope(K.F, [p, -q, y - 0.02], [u, -v, y], [u, -v, y + 0.2], [p, -q, y + 0.97], [Math.sin(t) * k, -Math.cos(t) * k, 0], shade(K.trim, 0.85)); } });   // (the two ends of its roof)
    sdlRailing(K, m - R * k + 0.2, m + R * k - 0.2, n - R + 0.1, Y + 0.14); for (let i = -2; i <= 2; i++) for (let j = 0; j < 2; j++) { if (!i && !j) continue; const f = () => sdlTurnWin(K, m, n, r, N, i, Y + j * h + 0.75, Y + j * h + 2.2, 0.44); if (Math.abs(i) > 1) sdlFine(K, f); else f(); } sdlPorchDoor(K, n - r, m, Y + 0.14);
    sdlCupola(K, m, n, E + 1.85, 0.95, 1.35, "hip", { N: 6, foot: 0.1 }); sdlStack(K, m + r * 0.62, n + 0.5, E + 0.5, E + 2.6); sdlPassage(K, n + r * 0.6); sdlFine(K, () => { for (const i of [3, 4, 5]) sdlTurnWin(K, m, n, r, N, i, Y + h + 0.75, Y + h + 2.2, 0.44, 1); });
  },
  (K) => {   // an octagon with a pointed roof at one end of a gabled house
    const { a, b, n1, P } = K, N = 8, R = Math.min(2.75, K.w * 0.26), c = a + R - 0.05, n = 0.3 + R, h = SDL_H, E = P + K.fl * h - 0.1, q = c + R * 0.5, D = 1.7, T = P + (K.fl - 1) * h + 0.2, r = 2.5, g = (c + R + b) / 2; sdlFeet(K, ["squares", "arches"]);
    sdlRoom(K, [q, b, D, n1], P, "p", sdlPitch(D, n1, T, r), K.wall); sdlTurn(K, c, n, [[R, P - 0.01], [R, E]], N, K.wall); sdlTurnRoof(K, c, n, R, [[R + 0.45, E], [0.75, E + 2.3]], 0.24, N); sdlCupola(K, c, n, E + 2.25, 0.8, 1.2, "bell", { N: 6, foot: 0.12 });
    for (let j = 0; j < K.fl; j++) for (const i of [-1, 0, 1]) { const f = () => sdlTurnWin(K, c, n, R, N, i, P + j * h + 0.75, P + j * h + 2.25, 0.46); if (i < 0) sdlFine(K, f); else f(); }
    const x = c + R + 0.05, y = P + 2.6; sdlFloor(K, [x - 0.4, b, 0.3, D], P - 0.01, P + 0.12); sdlSlab(K, [[x - 0.3, 0.2, y], [b + 0.15, 0.2, y], [b + 0.15, D, y + 0.4], [x - 0.3, D, y + 0.4]], 0.15, shade(K.roof, 1.1), "0", "13"); sdlPosts(K, x + 0.1, b, 0.35, P + 0.12, y, 3); sdlCeil(K, x, b - 0.1, 0.6, D, y - 0.01); sdlPorchDoor(K, D, x + 0.8, P + 0.1); sdlRow(K, x + 1.5, b, D, 1, P + 0.75, P + 2.2, 0.55, { panes: 3 });
    if (K.fl > 2) sdlRow(K, x, b, D, 2, P + h + 0.7, P + h + 2.1); sdlDormer(K, g + 0.1, 0.7, D + 0.3, D + 3, T + 0.35, T + 1.5, "gable", K.wall, 2); sdlStack(K, b - 1.4, (D + n1) / 2, T + r - 0.7, T + r + 1.5); sdlRest(K, null, b, D, P, K.fl - 1, K.fl - 1, [q, b]); sdlFine(K, () => { for (const i of [-3, 3, 4]) for (let j = 0; j < K.fl; j++) if (i === 4 || j === K.fl - 1) sdlTurnWin(K, c, n, R, N, i, P + j * h + 0.75, P + j * h + 2.25, 0.4, 1); });
  },
  (K) => {   // a long house with two round ends
    const { a, b, m, n1, P } = K, R = Math.min((n1 - 1.2) / 2, (b - a) / 2 - 0.8), D = n1 - 2 * R, n = n1 - R, N = 10, x = [a + R, b - R], E = P + K.fl * SDL_H - 0.1, r = 1.7, F = K.F, L = Math.max(0.06, x[1] - x[0]); sdlFeet(K, ["lights", "arches", "posts"]);
    const ends = (prof: SdlLine, c: number) => { sdlTurn(K, x[0], n, prof, N, c, (t) => t < -0.05); sdlTurn(K, x[1], n, prof, N, c, (t) => t > 0.05); }, k = R * Math.tan(Math.PI / N);
    // (Each end's square-on sides reach k past its middle, so that they and the long walls are one plane without a gap.)
    sdlBox(K, [x[0] - k, x[1] + k, D, n1], P, E, K.wall, "fb"); ends([[R, P], [R, E]], K.wall); const e = 0.45, q = R + e, g = q * Math.tan(Math.PI / N), z = E + 0.24; ends([[q, E], [q, z]], K.trim); sdlSlim(K, [x[0] - g, x[1] + g, n - q, n + q], E, z, K.trim, "f", "bu"); ends([[q, z], [0, z + r]], K.roof);
    for (const s of [1, -1]) { const o = -n + s * q, H: SbP3 = [0, s, 1.5], C = shade(K.roof, s > 0 ? 1.03 : 0.93); sbSlope(F, [x[0], o, z], [x[1], o, z], [x[1], -n, z + r], [x[0], -n, z + r], H, C); sbTri(F, [x[0] - g, o, z], [x[0], o, z], [x[0], -n, z + r], H, C); sbTri(F, [x[1] + g, o, z], [x[1], o, z], [x[1], -n, z + r], H, C); } sdlFine(K, () => ends([[R, E - 0.02], [q, E - 0.01]], shade(SDL_WHITE, 0.7)));
    for (let j = 0; j < K.fl; j++) { const y = P + j * SDL_H; for (const i of [-2, 2]) { const f = () => { sdlTurnWin(K, i < 0 ? x[1] : x[0], n, R, N, i, y + 0.75, y + 2.25, 0.5); }; if (j) sdlFine(K, f); else f(); } sdlFine(K, () => { sdlTurnWin(K, x[1], n, R, N, -1, y + 0.75, y + 2.25, 0.5); sdlTurnWin(K, x[0], n, R, N, 1, y + 0.75, y + 2.25, 0.5); }); if (j) sdlRow(K, x[0] - 0.4, x[1] + 0.4, D, L > 2.4 ? 3 : 2, y + 0.7, y + 2.2, 0.4, { shut: L > 4.4 }); else for (const p of [m - Math.max(1.27, L / 2), m + Math.max(1.27, L / 2)]) sdlWin(K, 0, D, p - 0.4, p + 0.4, y + 0.7, y + 2.3); }
    sdlPorchDoor(K, D, m, P); sdlDeck(K, 0.1, K.w - 0.1, D - 0.02); sdlCupola(K, m, n, z + r - 0.3, 1.1, 1.5, "dome", { wall: SDL_WHITE, foot: 0.6 }); for (const p of [x[0] - R * 0.4, x[1] + R * 0.4]) sdlStack(K, p, n, z + r * 0.4, z + r + 1); sdlRest(K, null, null, D, P, 0, K.fl);
  },
  (K) => {   // a great bow to the valley under a cone with a lantern on it, and the house's gable behind
    const { a, b, m, n1, P } = K, R = Math.min(3.3, K.w * 0.3), n = 0.3 + R, N = 10, E = P + K.fl * SDL_H - 0.2, T = E - 1.6, r = 3.4, z = E + 0.24, u = 1.05; sdlFeet(K, ["arches", "posts"]);
    sdlRoom(K, [a, b, n - 0.4, n1], P, "n", sdlPitch(a, b, T, r), K.wall, { over: [0.3, 0.3] }); const front = (_: number, o: number) => o > -0.6; sdlTurn(K, m, n, [[R, P - 0.01], [R, E]], N, K.wall, front); sdlTurnRoof(K, m, n, R, [[R + 0.45, E], [u, z + 2.1]], 0.24, N);
    for (let j = 0; j < K.fl; j++) { const y = P + j * SDL_H; for (const i of [-2, -1, 0, 1, 2]) { const f = () => sdlTurnWin(K, m, n, R, N, i, y + (i || j ? 0.7 : 0.1), y + 2.3, 0.7, Math.abs(i) > 1 ? 1 : 2); if (Math.abs(i) > 1) sdlFine(K, f); else f(); } }
    sdlFine(K, () => sdlTurn(K, m, n, [[u + 0.45, z + 1.85], [u + 0.45, z + 2.05], [0, z + 2.06]], N, SDL_WHITE)); sdlTurn(K, m, n, [[u - 0.15, z + 2], [u - 0.15, z + 3.7]], 6, K.frame); for (const i of [0, 1, 3, 5]) { const f = () => sdlTurnWin(K, m, n, u - 0.15, 6, i, z + 2.4, z + 3.6, 0.82, 1); if (i) sdlFine(K, f); else f(); } sdlTurn(K, m, n, [[u + 0.15, z + 3.7], [0, z + 4.7]], 6, K.door); sdlFine(K, () => sdlTurn(K, m, n, [[0, z + 3.69], [u + 0.15, z + 3.7]], 6, shade(SDL_WHITE, 0.7))); sdlVane(K, m, n, z + 4.6);
    if (K.out) sdlDeck(K, 0.1, K.w - 0.1, 1.2); for (const p of [a + 0.6, b - 0.6]) { sdlWin(K, 0, n - 0.4, p - 0.36, p + 0.36, P + 0.8, P + 2.2); if (K.fl > 2) sdlWin(K, 0, n - 0.4, p - 0.36, p + 0.36, P + 3.7, P + 5.1); } sdlStack(K, b - 1.7, n1 - 1.8, T + 1, T + r + 0.9); sdlRest(K, a, b, n - 0.4, P, K.fl - 1);
  },
  (K) => {   // a round barn with a domed roof in two slopes, lived in
    const { d, m, P } = K, N = 10, R = Math.min(d / 2 - 0.45, 4.3), n = R + 0.25, E = P + (K.fl - 1) * SDL_H + 0.7, S = K.M(13) < 0.5 ? K.barn : K.wall, z = E + 0.2, front = (_: number, o: number) => o > 0; sdlFeet(K, ["piers", "squares"]);
    sdlTurn(K, m, n, [[R, P], [R, E]], N, S); sdlTurnRoof(K, m, n, R, [[R + 0.35, E], [R * 0.66, z + 2.3], [0.75, z + 3.7]], 0.2, N); sdlFine(K, () => { sdlTurn(K, m, n, [[R * 0.66 + 0.04, z + 2.22], [R * 0.66 + 0.02, z + 2.36]], N, shade(K.roof, 0.75)); for (let j = 0; j < K.fl - 1; j++) sdlTurn(K, m, n, [[R + 0.03, P + j * SDL_H + 2.6], [R + 0.03, P + j * SDL_H + 2.8]], N, SDL_WHITE, front); });
    const c = 1.5; sdlRoom(K, [m - c, m + c, 0.16, n], P, "n", sdlPitch(m - c, m + c, E + 0.4, 1.5), S, { parts: "flr", over: [0.3, -1], e: 0.25, rows: 0 }); sdlBarnDoor(K, m - 1.05, m + 1.05, 0.16, P + 0.04, P + 2.4, true); if (K.fl > 2) sdlRow(K, m - c, m + c, 0.16, 2, P + 3.5, P + 5, 0.42, {}); sdlWin(K, 0, 0.16, m - 0.4, m + 0.4, E, E + 1.15, { arch: true });
    for (let j = 0; j < K.fl - 1; j++) for (const i of [-4, -3, -2, -1, 1, 2, 3, 4]) sdlFine(K, () => sdlTurnWin(K, m, n, R, N, i, P + j * SDL_H + 0.8, P + j * SDL_H + 2.15, 0.42)); sdlCupola(K, m, n, z + 3.6, 0.85, 1.3, "dome", { N: 6, wall: SDL_WHITE, foot: 0.12 }); sdlPassage(K, n + R - 0.6, S);
  },
];

// 7: a barn of our own day, in boards and glass.
// A gable wall of glass under a line, from p0 to p1 at n, in bays between dark bars. It is glazed on either side of the ridge at m.
function sdlGlazed(K: SdlKit, side: number, pos: number, line: SdlLine, t0: number, t1: number, y0: number, m: number, inset: number, cross: readonly number[], bar = SDL_DARK) {
  const at = (t: number, y: number): SdlP => side === 0 ? [t, pos, y] : side === 1 ? [pos, t, y] : side === 2 ? [K.w - pos, t, y] : [t, K.d - pos, y], h: SbP3 = side === 0 ? [0, 1, 0] : side === 1 ? [-1, 0, 0] : side === 2 ? [1, 0, 0] : [0, -1, 0];
  for (const [u, v] of [[t0, m], [m, t1]]) if (v - u > 0.2) sdlGlass(K, at(u, y0), at(v, y0), at(v, sdlAt(line, v) - inset), at(u, sdlAt(line, u) - inset), Math.max(2, Math.round((v - u) / 1.25)), h, cross, bar);
}
const SDL_BARN: readonly SdlShape[] = [
  (K) => {   // one tall gable, all of it glass, between two plain walls of boards
    const { a, b, m, n1 } = K, D = 1.7, f = 0.5, Y = sdlCellar(K, [a, b, 0.4, n1]), E = Y + 3.6, r = (b - a) * 0.42, L = sdlPitch(a, b, E, r); sdlFeet(K, ["squares", "lights"]);
    sdlRoom(K, [a, b, D, n1], Y, "n", L, K.wall, { over: [D - f, 0.1], e: 0.06, boards: false }); for (const e of [a, b - 0.24]) sdlSlim(K, [e, e + 0.24, f + 0.1, D], Y, E, K.wall, "flr", "b"); sdlGlazed(K, 0, D - 0.05, L, a + 0.45, b - 0.45, Y + 0.08, m, 0.35, [0.45]); sdlFloor(K, [a - 0.04, b + 0.04, f, D], Y - 0.01, Y + 0.08, K.stone);
    sdlFine(K, () => { for (const s of [1, 2]) sdlPanesEnd(K, s, a, 4, 6.6, Y + 1, Y + 2.4); }); sdlBox(K, [b - 2.6, b - 1.9, 4.6, 5.3], E + 0.6, E + r + 0.9, SDL_DARK, "fblrt"); if (K.fl < 3) sdlDeck(K, 0.1, K.w - 0.1, f - 0.02, "wire"); sdlRest(K, a, b, D, Y, 0, 1); sdlBack(K, m - 1.6, m + 1.6, 1, Y + 3.4, 1.8);
  },
  (K) => {   // two gables side by side, one boarded and forward, one of glass and set back
    const { a, b, n1 } = K, q = a + (b - a) * 0.5, G = 0.5, D = 2.3, Y = sdlCellar(K, [a, b, 0.4, n1]), E = Y + 4.1, r = (q - a) * 0.62, E2 = E - 1.2, L = sdlPitch(q + 0.02, b, E2, (b - q) * 0.62), x = (a + q) / 2, y = (q + b) / 2, dark = lerpColor(K.wall, SDL_DARK, 0.62); sdlFeet(K, ["lights", "posts"]);
    sdlRoom(K, [a, q, G, n1], Y, "n", sdlPitch(a, q, E, r), K.wall, { over: [0.05, 0.05], e: 0.05, boards: false }); sdlRoom(K, [q + 0.02, b, D, n1 - 0.05], Y, "n", L, dark, { parts: "fbr", over: [1.1, 0.05], e: [0, 0.06], boards: false }); sdlGlazed(K, 0, D - 0.05, L, q + 0.25, b - 0.25, Y + 0.08, y, 0.3, [0.5]);
    sdlPanes(K, x - 1.6, x + 1.6, G - 0.05, Y + 0.5, Y + 2.3, 3, [], SDL_DARK); sdlPanes(K, x - 0.5, x + 0.5, G - 0.05, Y + 3.2, E + r - 1.4, 1, [0.5], SDL_DARK); sdlFine(K, () => { const F = sdlSide(K, 0, G); for (let i = 0; i < 9; i++) { const p = a + (q - a) * (i + 0.5) / 9, z = E + r * (1 - Math.abs(p - x) / ((q - a) / 2)); sbQ(F, p - 0.035, p + 0.035, 0.016, Y, z - 0.05, shade(K.wall, 0.82)); } });
    sdlFloor(K, [q + 0.02, b, 0.4, D], Y - 0.01, Y + 0.08, K.stone); sdlRailing(K, q + 0.05, b, 0.45, Y + 0.08, "wire"); sdlBox(K, [b - 1.2, b - 0.6, 4.4, 5.6], E2 + 0.2, E + r - 0.3, K.field, "fblrt", "plain", SDL_DARK); sdlRest(K, a, b, D, Y, 1); sdlBack(K, a, q, 1, Y + 3.6);
  },
  (K) => {   // the roof along the slope, a great glass gable breaking out of its middle, and stone at its two ends
    const { a, b, m, n1 } = K, D = 2, G = 0.55, c = (b - a) * 0.25, Y = sdlCellar(K, [a, b, 0.4, n1]), E = Y + 2.9, r = 2.7, n = (D + n1) / 2, T = E + 0.6, t = Math.min(c * 1.05, 2.05), L = sdlPitch(m - c, m + c, T, t); sdlFeet(K, ["squares", "posts"]);
    sdlRoom(K, [a, b, D, n1], Y, "p", sdlPitch(D, n1, E, r), K.wall, { over: [0.05, 0.05], e: 0.3, boards: false }); sdlRoom(K, [m - c, m + c, G + 0.7, n], Y, "n", L, K.wall, { parts: "flr", over: [0.7, 0], e: 0.1, boards: false, rows: 0 }); sdlGlazed(K, 0, G + 0.65, L, m - c + 0.2, m + c - 0.2, Y + 0.08, m, 0.3, [0.42]); sdlFloor(K, [a, b, 0.35, D], Y - 0.01, Y + 0.08, K.stone);
    for (const e of [a, b]) { const p = e === a ? [0.06, a + 0.5] : [b - 0.5, K.w - 0.06]; sdlBox(K, [p[0], p[1], n - 0.7, n + 0.7], K.P, E + r + 1.1, K.field, "fblrt", "stone", SDL_DARK); }
    for (const [p, q] of [[a + 0.4, m - c - 0.3], [m + c + 0.3, b - 0.4]]) sdlPanes(K, p, q, D - 0.05, Y + 0.6, Y + 2.35, 2, [], SDL_DARK); for (const [p, q] of [[a, m - c], [m + c, b]]) sdlRailing(K, p, q, 0.4, Y + 0.08, "wire"); sdlRest(K, null, null, D, Y, 0, 1);
  },
  (K) => {   // a saltbox of our own day: one long slope of roof, a loft of glass under its high side, and a chimney wall of fieldstone
    const { a, b, n1 } = K, D = 1.5, Y = sdlCellar(K, [a, b, 0.4, n1]), q = b - 2.4, T = Y + 7.2, L: SdlLine = [[a, Y + 2.6], [q, T], [b, Y + 5.4]], c = shade(K.wall, 0.95); sdlFeet(K, ["posts", "arches"]);
    sdlRoom(K, [a, b, D, n1], Y, "n", L, c, { over: [0.6, 0.1], e: 0.12, boards: false }); sdlBox(K, [q - 0.45, q + 0.45, 0.45, D + 0.5], K.P, T + 1.3, K.field, "fblrt", "stone", SDL_DARK); sdlGlazed(K, 0, D - 0.05, L, a + 2.1, q - 0.6, Y + 0.08, q - 0.6, 0.35, [0.44]); sdlPanes(K, q + 0.65, b - 0.3, D - 0.05, Y + 0.08, Y + 2.3, 2, [], SDL_DARK); sdlPanes(K, q + 0.65, b - 0.3, D - 0.05, Y + 3.2, Y + 4.9, 2, [], SDL_DARK); sdlRow(K, a + 0.2, a + 1.9, D, 1, Y + 0.7, Y + 1.9, 0.5, {});
    if (K.out) sdlDeck(K, 0.1, K.w - 0.1, K.fl < 3 ? D - 0.02 : 0.38, "wire"); sdlRest(K, a, b, D, Y, 1, 1); sdlBack(K, q - 1.6, q + 1, 1, Y + 3.8);
  },
  (K) => {   // a passage right through the middle of the barn under a raised roof with a band of glass
    const { a, b, m, n1 } = K, D = 1.4, c = (b - a) * 0.17, Y = sdlCellar(K, [a, b, 0.4, n1]), E = Y + 2.9, x = 1.35, k = (b - a) * 0.21, h = E + (b - a) / 2 * 0.62 - k * 0.62, T = h + 1.35, F = K.F; sdlFeet(K, ["arches", "lights"]);
    for (const [p0, p1, s] of [[a, m - c, "l"], [m + c, b, "r"]] as const) { sdlBox(K, [p0, p1, D, n1], Y, E, K.wall, "fb" + s, "laps"); sbWall(F, s === "l" ? p1 : p0, -D, s === "l" ? p1 : p0, -D - 1.6, s === "l" ? 1 : -1, 0, Y, E, shade(K.wall, 0.75)); }
    const l: SdlLine = [[a, E], [m - k, h], [m + k, h], [b, E]]; for (const [s, pos] of [[0, D], [3, K.d - n1]]) { const G = sdlSide(K, s, pos); for (const [p, q, y, z] of [[a, m - k, E, h], [m + k, b, h, E]]) if (y < z) sbTri(G, [p, 0, y], [q, 0, y], [q, 0, z], [0, 1, 0], K.wall); else sbTri(G, [p, 0, z], [q, 0, z], [p, 0, y], [0, 1, 0], K.wall); sbQ(G, m - k, m + k, 0, E, h, K.wall); }
    sbQ(sdlSide(K, 3, K.d - n1), m - c, m + c, 0, Y, E, K.wall); sdlRoofSide(K, l, D - 0.4, n1 + 0.1);
    sdlRoom(K, [m - k + 0.15, m + k - 0.15, D + 0.1, n1 - 0.1], h - 0.4, "n", sdlPitch(m - k + 0.15, m + k - 0.15, T, x), K.wall, { over: [0.6, 0.3], e: 0.3, boards: false }); const L = sdlPitch(m - k + 0.15, m + k - 0.15, T, x); sdlGlazed(K, 0, D + 0.05, L, m - k + 0.35, m + k - 0.35, h + 0.25, m, 0.25, []); sdlFine(K, () => { for (const s of [1, 2]) sdlPanesEnd(K, s, m - k + 0.15, D + 0.5, n1 - 0.6, h + 0.42, T - 0.12, 5); });
    sdlPanes(K, m - c + 0.03, m + c - 0.03, D + 1.6, Y + 0.06, E - 0.03, 3, [0.76], SDL_DARK); sdlFine(K, () => sbFlat(F, m - c, m + c, -D - 1.6, -D, E - 0.02, shade(K.wall, 0.6), -1)); sdlCeil(K, m - c + 0.1, m + c - 0.1, D + 0.1, D + 1.5, E - 0.06);
    for (const [p, q, g] of [[a, m - c, 1], [m + c, b, 0]] as const) if (g) sdlBarnDoor(K, p + 0.5, q - 0.5, D, Y + 0.05, Y + 2.4, false, shade(K.wall, 0.7)); else sdlPanes(K, p + 0.45, q - 0.45, D - 0.05, Y + 0.7, Y + 2.4, 3, [], SDL_DARK); if (K.fl < 3) sdlDeck(K, 0.1, K.w - 0.1, D - 0.02, "wire"); else sdlFloor(K, [a, b, 0.38, D], Y - 0.01, Y + 0.04, K.stone); sdlRest(K, a, b, D, Y, 1, 1);
  },
];
// Glass in an end's wall, at `pos` in from the house's side, over n0..n1.
function sdlPanesEnd(K: SdlKit, side: number, pos: number, n0: number, n1: number, y0: number, y1: number, n = 3) { const p = side === 1 ? pos - 0.05 : K.w - pos + 0.05; sdlGlass(K, [p, n0, y0], [p, n1, y0], [p, n1, y1], [p, n0, y1], n, [side === 1 ? -1 : 1, 0, 0], [], SDL_DARK); }
// The two lower slopes of a roof whose middle is raised, under a line of four points.
function sdlRoofSide(K: SdlKit, l: SdlLine, n0: number, n1: number) { for (const [i, k] of [[0, 1], [3, 2]]) { const [t, y] = l[i], [u, z] = l[k], e = i ? 0.3 : -0.3, v = y - 0.3 * (z - y) / Math.abs(u - t); sdlSlab(K, [[t + e, n0, v], [u, n0, z], [u, n1, z], [t + e, n1, v]], 0.2, shade(K.roof, i ? 0.92 : 1.08), "0", "23"); } }

const SDL_SHAPES: readonly (readonly SdlShape[])[] = [SDL_SALTBOX, SDL_TEMPLE, SDL_TOWERED, SDL_DECKER, SDL_JOINED, SDL_GAMBREL, SDL_ROUND, SDL_BARN];
export function sdlHouse(s: Batch, R: Recipe, b: Rect, rnd: Rand) {
  const l = SDL_SHAPES[(R.design as number) % SDL_KINDS], K = sdlStart(s, R, b, rnd); l[K.seed % l.length](K);
}
