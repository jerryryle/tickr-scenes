// The houses that stand on Red Rock's slopes (contents.ts kind `hillHouse` with a `design`), each on a foundation of its own. DRAW.hillHouse in city.ts lifts one to its ground.
//
// A house is drawn in lengths p along its downhill front, n metres in from that front and y metres over the foot of its foundation, and may be mirrored along p.
// Its floor is at y = P. The front is the view side, with the big glass and a deck; the house's own door is at the back, on the floor, and a foundation as tall as a
// storey has a second door at its foot in front. Paths lead to both doors (tools/housepaths.ts hpDoor), so where they stand is fixed.
//
// `design % RKH_KINDS` is the kind and the rest of the number is the model: its remainder by the kind's count of shapes picks the shape, and hashes of it pick the materials.
// What stays past Batch.fineFrom's distance is the walls, the roofs, the glass and the front's beds of stone.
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
import { sbFlat, sbPic, sbPt, sbQ, sbSlope, sbTri, sbWall, sbWoodDoor } from "./streetblocks.ts";

export const RKH_KINDS = 8;
type RkhP = readonly [p: number, n: number, y: number];
interface RkhKit {
  s: Batch; F: SbFace; w: number; d: number; P: number; fl: number; H: number; top: number;   // (H: a storey. top: the walls' top)
  M: (k: number) => number; v: number; seed: number; cell: number;
  dn: number; up: number; walk: boolean;   // the middles of the front's door and the back's, and whether the front has one
  out: number;                             // how far a deck may stand out over the slope
  wall: number; roof: number; stone: number; wood: number; pale: number; frame: number;
  head?: number;                           // how far under a storey's top the windows of the ends and the back end (0.55), more under a ledge
  proud?: readonly [number, number];       // how far the windows of the ends stand out, clear of baskets of stone
  under?: (side: number) => number;        // the highest a window of an end or the back may reach
}
const RKH_STONES = [0xcfae82, 0xb98a70, 0xa6937e, 0xdcc6a0, 0xc09a6c, 0xb0765a], RKH_WOODS = [0x7a5236, 0xb07a48, 0x4c4540, 0x94643e], RKH_SOFFIT = 0x94602f, RKH_GREEN = [0x7d8f4e, 0x92a05c, 0x5f7a48];
const RKH_SHADE = 0x2a2422, RKH_CREAM = 0xeee0c4;
// Two texels of glass in the atlas, as the tile's u and v and the tile, whose lamps after dark are all warm (facade.ts): a pale pane and a deep one.
const RKH_PANES = [[0.47, 0.61, FACADE.VICT_SHOPWIN], [0.33, 0.65, FACADE.VICT_GOTHIC]] as const;
const RKH_DOORS = [0x3f7f7a, 0xa8482e, 0xd09a3c, 0x34566a, 0x6f7f4a];

function rkhStart(s: Batch, R: Recipe, b: Rect, rnd: Rand, shapes: number, H: number): RkhKit {
  const m = Math.floor((R.design as number) / RKH_KINDS), M = (k: number) => hash2(m, k, 0x71, 0xb10c), w = b.x1 - b.x0, d = b.z1 - b.z0, P = R.plinth as number, fl = R.floors as number, bays = Math.max(1, Math.round(w / BAY));
  const back = w * (Math.floor(bays / 2) + 0.5) / bays, walk = P >= 2.7, flip = (!walk || bays % 2 === 1) && M(1) < 0.5;   // (Mirrored only where the front's door stays in the nearer half, away from the big rooms.)
  const F: SbFace = { s, side: 0, which: 0, a: (flip ? b.x1 : b.x0) - 9, n: b.z0 - 18, da: flip ? -1 : 1, dn: 0, oa: 0, on: -1, L: w, low: 9, high: 9, c0: false, c1: false };
  for (const [x, z] of [[b.x0, b.z1], [b.x1, b.z1], [b.x1, b.z0], [b.x0, b.z0]]) PLACED.foot.push(...toTile(x, z)); WALLS.at = { ...b, top: P + fl * H };   // (what stands near asks where the walls are, as facadeBox would tell it)
  return { s, F, w, d, P, fl, H, top: P + fl * H, M, v: m % shapes, seed: m, cell: Math.floor(rnd() * 40), dn: walk ? (flip ? back : w - back) : w * 0.34, up: flip ? w - back : back, walk, out: P >= 1.8 ? 0.85 : 0,
    wall: R.wall as number, roof: (R.gable as number | undefined) ?? 0x5f8f82, stone: RKH_STONES[Math.floor(M(2) * 5.4)], wood: RKH_WOODS[Math.floor(M(3) * 4)], pale: RKH_CREAM, frame: M(4) < 0.5 ? 0x2f2b2a : 0x5a4030 };
}

// ---- pieces ------------------------------------------------------------------------------------------
const rkhFine = (K: RkhKit, f: () => void) => { const m = K.s.mark(); f(); K.s.fineFrom(m); };
const rkhPt = (q: RkhP): SbP3 => [q[0], -q[1], q[2]];
// One side of the house, 0 the front, 1 the end at p = 0, 2 the end at p = w and 3 the back, moved in by `pos` m. Its t is p on the front and back and n on the ends.
function rkhSide(K: RkhKit, side: number, pos: number): SbFace {
  const F = K.F, da = F.da; if (side === 0) return { ...F, n: F.n + pos }; if (side === 3) return { ...F, n: F.n + K.d - pos, on: 1 };
  return { ...F, a: side === 1 ? F.a + da * pos : F.a + da * (K.w - pos), da: 0, dn: 1, oa: side === 1 ? -da : da, on: 0, L: K.d };
}
// A box. `parts`: "f" front, "b" back, "l" and "r" its ends at p0 and p1, "t" top, "u" underside.
function rkhBox(K: RkhKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c: number, parts = "fblr", top = c) {
  const F = K.F; if (p1 - p0 < 0.01 || n1 - n0 < 0.01 || y1 - y0 < 0.01) return;
  for (const q of parts) {
    if (q === "f") sbQ(F, p0, p1, -n0, y0, y1, c); else if (q === "b") sbWall(F, p0, -n1, p1, -n1, 0, -1, y0, y1, shade(c, 0.95));
    else if (q === "l") sbWall(F, p0, -n0, p0, -n1, -1, 0, y0, y1, c); else if (q === "r") sbWall(F, p1, -n0, p1, -n1, 1, 0, y0, y1, c);
    else sbFlat(F, p0, p1, -n1, -n0, q === "t" ? y1 : y0, q === "t" ? top : shade(c, 0.6), q === "t" ? 1 : -1);
  }
}
// The same with only `far` of its parts seen from afar.
const rkhSlim = (K: RkhKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c: number, far: string, near: string, top = c) => { rkhBox(K, p0, p1, n0, n1, y0, y1, c, far, top); rkhFine(K, () => rkhBox(K, p0, p1, n0, n1, y0, y1, c, near, top)); };
// A triangle that carries the batch's aux, so that it glows after dark, and a level board of it seen from below: a porch's warm ceiling.
function rkhLit(K: RkhKit, p: RkhP, q: RkhP, r: RkhP, h: SbP3, c: number) {
  const F = K.F, P = sbPt(F, p[0], -p[1]), Q = sbPt(F, q[0], -q[1]), R = sbPt(F, r[0], -r[1]), O = sbPt(F, 0, 0), H = sbPt(F, h[0], h[1]);
  K.s.tri(P[0], p[2], P[1], Q[0], q[2], Q[1], R[0], r[2], R[1], c, [H[0] - O[0], h[2], H[1] - O[1]], true);
}
function rkhCeil(K: RkhKit, p0: number, p1: number, n0: number, n1: number, y: number, c = RKH_SOFFIT) {
  if (p1 - p0 < 0.05 || n1 - n0 < 0.05) return;
  rkhFine(K, () => { K.s.aux.set(0, 0, -6); rkhLit(K, [p0, n0, y], [p1, n0, y], [p1, n1, y], [0, 0, -1], c); rkhLit(K, [p0, n0, y], [p1, n1, y], [p0, n1, y], [0, 0, -1], c); K.s.aux.set(0, 0, -1); });
}
// A wall of glass from plan point A to B, from y0 up to ya at A and yb at B (or up to `tops` of the share of the way along), with n panes between its
// mullions. Each sheet of glass, two panes wide, is one texel of a window's glass, which is lit after dark or not by itself. It faces the way h points.
function rkhGlass(K: RkhKit, A: readonly [number, number], B: readonly [number, number], y0: number, ya: number, yb: number, n: number, h: readonly [number, number], transom = 0, bar = K.frame, tops?: (u: number) => number) {
  const l = Math.hypot(...h), at = (u: number, y: number, o = 0): RkhP => [A[0] + (B[0] - A[0]) * u + h[0] / l * o, A[1] + (B[1] - A[1]) * u + h[1] / l * o, y], up = tops ?? ((u: number) => ya + (yb - ya) * u), m = tops ? n : Math.ceil(n / 2), H: SbP3 = [h[0], -h[1], 0], L = Math.hypot(B[0] - A[0], B[1] - A[1]);
  for (let i = 0; i < m; i++) {
    const u = i / m, v = (i + 1) / m; const [gu, gv, gt] = RKH_PANES[hash2(K.cell, K.seed, 3, 8) < 0.6 ? 0 : 1]; K.s.aux.set(K.cell++ + gu, gv, gt);
    if (up(v) - y0 > 0.05) rkhLit(K, at(u, y0), at(v, y0), at(v, up(v)), H, 0xffffff); if (up(u) - y0 > 0.05) rkhLit(K, at(u, y0), at(v, up(v)), at(u, up(u)), H, 0xffffff);
  }
  K.s.aux.set(0, 0, -1);
  const q = (u: number, v: number, a: number, b: number, c: number, d: number) => sbSlope(K.F, rkhPt(at(u, a, 0.05)), rkhPt(at(v, b, 0.05)), rkhPt(at(v, d, 0.05)), rkhPt(at(u, c, 0.05)), H, bar), k = 0.055 / L;
  rkhFine(K, () => {
    for (let i = 0; i <= n; i++) { const u = Math.max(0, i / n - k), v = Math.min(1, i / n + k); if (up((u + v) / 2) - y0 > 0.3) q(u, v, y0, y0, up(u), up(v)); }
    if (transom) q(0, 1, y0 + transom, y0 + transom, y0 + transom + 0.1, y0 + transom + 0.1);
  });
}
// A window on a side: a frame round `n` panes in one sheet of glass, and under it a sill of `sill`'s colour. 2 triangles from afar.
function rkhWin(K: RkhKit, side: number, pos: number, t0: number, t1: number, y0: number, y1: number, n = 2, frame = K.frame, sill = 0) {
  const F = rkhSide(K, side, pos), [gu, gv, gt] = RKH_PANES[1], u = K.cell++ + gu; if (t1 - t0 < 0.3 || y1 - y0 < 0.3) return;
  sbQ(F, t0, t1, 0.04, y0, y1, 0xffffff, gt, u, 0, gv, 0);
  rkhFine(K, () => {
    sbQ(F, t0 - 0.1, t1 + 0.1, 0.025, y0 - 0.1, y1 + 0.1, frame); for (let i = 1; i < n; i++) { const t = t0 + (t1 - t0) * i / n; sbQ(F, t - 0.045, t + 0.045, 0.055, y0, y1, frame); }
    if (sill) { sbQ(F, t0 - 0.2, t1 + 0.2, 0.14, y0 - 0.26, y0 - 0.1, sill); }
  });
}
// The windows of the two ends and the back, `rows` storeys of them from y, and the house's own door. The ends' walls are `e0` and `e1` in, from n0 to n1.
function rkhRest(K: RkhKit, e0: number, e1: number, n0: number, n1: number, y = K.P, rows = K.fl, back = K.d - n1) {
  const L = n1 - n0;
  for (let i = 0; i < rows; i++) {
    const a = y + i * K.H + 0.95, B = y + (i + 1) * K.H - (K.head ?? 0.55), k = K.M(20 + i), b = (side: number) => Math.min(B, K.under?.(side) ?? B), [o0, o1] = K.proud ?? [0, 0];
    const ends = () => { if (e0 >= 0) rkhWin(K, 1, e0 - o0, n0 + L * (0.18 + 0.1 * k), n0 + L * (0.42 + 0.1 * k), a, b(1)); if (e1 >= 0) rkhWin(K, 2, e1 - o1, n0 + L * (0.42 - 0.1 * k), n0 + L * (0.7 - 0.1 * k), a, b(2)); }; if (i) rkhFine(K, ends); else ends();
    const m = K.up < K.w / 2 ? K.up + 2.1 : K.up - 2.1; rkhFine(K, () => rkhWin(K, 3, back, m - 0.7, m + 0.7, a, b(3)));
  }
  rkhDoor(K, 3, back, K.up, K.P, RKH_DOORS[Math.floor(K.M(5) * 5)]);
}
function rkhDoor(K: RkhKit, side: number, pos: number, t: number, y: number, c: number) {
  const F = rkhSide(K, side, pos); rkhFine(K, () => { sbQ(F, t - 0.68, t + 0.68, 0.03, y, y + 2.3, shade(K.wood, 0.7)); sbPic(F, t - 0.52, t + 0.52, 0.05, y, y + 2.14, sbWoodDoor(Math.floor(K.M(6) * 4)), c); });
}
// Beds of stone of uneven height on a side, over t0..t1 and y0..y1 of a wall `pos` in, some standing proud. A bed lower than skip[2] leaves skip[0]..skip[1] clear. `far` keeps them from afar.
function rkhBeds(K: RkhKit, side: number, pos: number, t0: number, t1: number, y0: number, y1: number, c: number, key: number, bed = 0.75, far = false, skip?: readonly [number, number, number]) {
  const F = rkhSide(K, side, pos), n = Math.max(1, Math.round((y1 - y0) / bed)), R = (i: number, k: number) => hash2(i, K.seed, key, k), at = (i: number) => i === 0 ? y0 : i === n ? y1 : y0 + (y1 - y0) * (i + 0.5 * (R(i, 1) - 0.5)) / n;
  const draw = () => { for (let i = 0; i < n; i++) {
    const [u, v] = [at(i), at(i + 1)], proud = side === 0 && i % 2 ? 0.09 : 0.02, col = shade(lerpColor(c, R(i, 2) < 0.4 ? 0xa4583c : 0xeedcb8, 0.12 + 0.38 * R(i, 3)), (i % 2 ? 0.98 : 0.84) + 0.16 * R(i, 4));
    for (const [a, e] of skip && u < skip[2] ? [[t0, skip[0]], [skip[1], t1]] : [[t0, t1]]) if (e - a > 0.05) { sbQ(F, a, e, proud, u, v, col); if (proud > 0.05) rkhFine(K, () => { sbFlat(F, a, e, 0, proud, u, shade(col, 0.55), -1); }); }
  } };
  if (far) draw(); else rkhFine(K, draw);
}
// A sloping slab over four points in order round it, which its underside lies on, `th` thick. `far` and `near` name its edges, each by the point it starts from.
function rkhSlab(K: RkhKit, q: readonly RkhP[], th: number, c: number, far = "02", near = "13", under = shade(c, 0.5)) {
  const F = K.F, lo = q.map(rkhPt), hi = q.map((v): SbP3 => [v[0], -v[1], v[2] + th]), mt = (lo[0][0] + lo[2][0]) / 2, mo = (lo[0][1] + lo[2][1]) / 2, edge = (e: string) => { for (const k of e) { const i = Number(k), j = (i + 1) % 4; sbSlope(F, lo[i], lo[j], hi[j], hi[i], [(lo[i][0] + lo[j][0]) / 2 - mt, (lo[i][1] + lo[j][1]) / 2 - mo, 0], shade(c, 0.78)); } };
  sbSlope(F, hi[0], hi[1], hi[2], hi[3], [0, 0, 1], c); edge(far); rkhFine(K, () => { sbSlope(F, lo[0], lo[1], lo[2], lo[3], [0, 0, -1], under); edge(near); });
}
// A gable whose ridge runs from the front to the back over p0..p1 and n0..n1, its eaves' line at y: `at` is where the ridge is, `e` the eaves, `f` and `b` how far it passes the front and the back, and
// `lead` how much farther its ridge does. `lift` raises the ridge's front end. It returns the height of its underside at a point.
interface RkhGableOpts { at?: number; e?: number; f?: number; b?: number; lead?: number; lift?: number; th?: number; c?: number; under?: number; ends?: number | null; sides?: string; valley?: string }   // (`valley`: the side whose eaves end at the wall's line, where another gable's meet them)
function rkhGable(K: RkhKit, p0: number, p1: number, n0: number, n1: number, y: number, rise: number, o: RkhGableOpts = {}): (p: number, n: number) => number {
  const m = p0 + (p1 - p0) * (o.at ?? 0.5), eaves = o.e ?? 0.4, f = o.f ?? 0.8, b = o.b ?? 0.35, c = o.c ?? K.roof;
  for (const [a, k] of [[p0, -1], [p1, 1]] as const) {
    if (!(o.sides ?? "lr").includes(k < 0 ? "l" : "r")) continue;
    const e = o.valley === (k < 0 ? "l" : "r") ? 0 : eaves, drop = e * rise / Math.abs(m - a); rkhSlab(K, [[a + k * e, n0 - f, y - drop], [m, n0 - f - (o.lead ?? 0), y + rise + (o.lift ?? 0)], [m, n1 + b, y + rise], [a + k * e, n1 + b, y - drop]], o.th ?? 0.22, shade(c, k < 0 ? 1.05 : 0.95), "02", "3", o.under);
  }
  // (The slab is two flat triangles, parted by the line from its eave's front to its ridge's back.)
  const flat = (a: RkhP, q: RkhP, r: RkhP, p: number, n: number) => { const [u, v, x, z] = [q[0] - a[0], q[1] - a[1], r[0] - a[0], r[1] - a[1]], D = u * z - v * x, s = ((p - a[0]) * z - (n - a[1]) * x) / D, t = (u * (n - a[1]) - v * (p - a[0])) / D; return a[2] + s * (q[2] - a[2]) + t * (r[2] - a[2]); };
  const under = (p: number, n: number) => { const a = p < m ? p0 : p1, k = p < m ? -1 : 1, e = eaves, drop = e * rise / Math.abs(m - a), E: RkhP = [a + k * e, n0 - f, y - drop], B: RkhP = [m, n1 + b, y + rise], back = n - E[1] > (B[1] - E[1]) * Math.abs((p - E[0]) / (B[0] - E[0])); return back ? flat(E, B, [E[0], B[1], E[2]], p, n) : flat(E, [m, n0 - f - (o.lead ?? 0), y + rise + (o.lift ?? 0)], B, p, n); };
  if (o.ends !== null) for (const [n, k] of [[n0, 1], [n1, -1]] as const) { if (k > 0 || o.ends !== undefined) sbTri(K.F, [p0, -n, y], [p1, -n, y], [m, -n, y + rise], [0, k, 0], o.ends ?? K.wall); }
  return under;
}
// A gable whose ridge runs along the front at n = m: `f` and `b` are how far its front and back slopes run past the walls, and `e` how far it passes the ends.
function rkhRidge(K: RkhKit, p0: number, p1: number, n0: number, n1: number, y: number, rise: number, m: number, f = 0.7, b = 0.4, e = 0.35, c = K.roof, end = K.wall) {
  for (const [n, k, x] of [[n0, -1, f], [n1, 1, b]] as const) { const drop = x * rise / Math.abs(m - n); rkhSlab(K, [[p0 - e, n + k * x, y - drop], [p1 + e, n + k * x, y - drop], [p1 + e, m, y + rise], [p0 - e, m, y + rise]], 0.22, shade(c, k < 0 ? 1.05 : 0.92), "0", "13"); }
  for (const [p, k] of [[p0, -1], [p1, 1]] as const) sbTri(K.F, [p, -n0, y], [p, -n1, y], [p, -m, y + rise], [k, 0, 0], end);
}
// A hipped roof over p0..p1 and n0..n1 with its eaves, `e` out, at y; its ridge is `r` long (0: a point).
function rkhHip(K: RkhKit, p0: number, p1: number, n0: number, n1: number, y: number, rise: number, e: number, r: number, c = K.roof) {
  const [a, b, f, g] = [p0 - e, p1 + e, n0 - e, n1 + e], th = 0.2, m = (a + b) / 2, k = (f + g) / 2, F = K.F, A = (p: number, n: number): SbP3 => [p, -n, y + th], L: SbP3 = [m - r / 2, -k, y + th + rise], R: SbP3 = [m + r / 2, -k, y + th + rise];
  rkhSlim(K, a, b, f, g, y, y + th, shade(c, 0.75), "f", "blru");
  if (r > 0.05) { sbSlope(F, A(a, f), A(b, f), R, L, [0, 1, 1], shade(c, 1.05)); sbSlope(F, A(a, g), A(b, g), R, L, [0, -1, 1], shade(c, 0.92)); } else { sbTri(F, A(a, f), A(b, f), L, [0, 1, 1], shade(c, 1.05)); sbTri(F, A(a, g), A(b, g), L, [0, -1, 1], shade(c, 0.92)); }
  sbTri(F, A(a, f), A(a, g), L, [-1, 0, 1], c); sbTri(F, A(b, f), A(b, g), R, [1, 0, 1], shade(c, 0.97));
}
// A thick ledge with its top at y, on a thinner course set back under it. `warm` is how far in from its front its underside is a lit ceiling.
function rkhLedge(K: RkhKit, p0: number, p1: number, n0: number, n1: number, y: number, th: number, c: number, top = shade(c, 1.08), warm = 0) {
  rkhSlim(K, p0, p1, n0, n1, y - th, y, c, "flrbt", "u", top);
  rkhFine(K, () => rkhBox(K, p0 + 0.22, p1 - 0.22, n0 + 0.22, n1 - 0.05, y - th - 0.2, y - th, shade(c, 0.78), "flr")); if (warm) rkhCeil(K, p0 + 0.3, p1 - 0.3, n0 + 0.3, n0 + warm, y - th - 0.21);
}
// A chimney or a pier of stone, narrower by `step` over the height ym, with proud courses and a capstone.
function rkhStack(K: RkhKit, p0: number, p1: number, n0: number, n1: number, y0: number, ym: number, y1: number, step: number, c = K.stone, key = 40) {
  const k = step; if (k) { rkhBox(K, p0, p1, n0, n1, y0, ym, shade(c, 0.95), "flr"); rkhFine(K, () => { rkhBox(K, p0, p1, n0, n1, y0, ym, shade(c, 0.95), "b"); rkhBox(K, p0 - 0.05, p1 + 0.05, n0 - 0.05, n1 + 0.05, ym - 0.15, ym + 0.03, shade(c, 1.12), "flrt"); }); }
  const [a, b, f, g] = [p0 + k, p1 - k, n0 + k * 0.6, n1 - k * 0.6], lo = k ? ym : y0; rkhBox(K, a, b, f, g, lo, y1, c, "fblr");
  rkhSlim(K, a - 0.12, b + 0.12, f - 0.12, g + 0.12, y1, y1 + 0.2, shade(c, 1.1), "t", "fblru");
  rkhFine(K, () => { for (let y = y0 + 0.6, i = 0; y < y1 - 0.7; y += 1.9, i++) { if (Math.abs(y + 0.2 - ym) < 0.5 && k) continue; const x = k && y < ym ? [p0, p1, n0, n1] : [a, b, f, g], col = shade(lerpColor(c, 0xa86a4c, 0.35 * hash2(i, K.seed, key, 9)), 0.82 + 0.34 * hash2(i, K.seed, key, 8)); rkhBox(K, x[0] - 0.04, x[1] + 0.04, x[2] - 0.04, x[3] + 0.04, y, y + 0.45 + 0.35 * hash2(i, K.seed, key, 7), col, "flr"); } });
}
// A pier of stone under something, with two proud courses.
function rkhPier(K: RkhKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c: number) {
  rkhBox(K, p0, p1, n0, n1, y0, y1, c, "flr"); rkhFine(K, () => { rkhBox(K, p0, p1, n0, n1, y0, y1, c, "bt", shade(c, 1.12)); for (const [u, q] of [[0.16, 0.86], [0.58, 1.12]]) rkhBox(K, p0 - 0.05, p1 + 0.05, n0 - 0.05, n1 + 0.05, y0 + (y1 - y0) * u, y0 + (y1 - y0) * (u + 0.17), shade(c, q), "flr"); });
}
// A boulder at (p, n), rp by rn m and h tall from y, kept within the house's ground. One much taller than it is wide is two rocks, one balanced on the other, as wind and rain leave them.
function rkhRock(K: RkhKit, p: number, n: number, y: number, rp: number, rn: number, h: number, c: number, key: number) {
  const N = 5, count = Math.max(1, Math.min(2, Math.round(h / (rp + rn) / 1.05)));
  for (let q = 0, y0 = y; q < count; q++) {
    const t = h * [[1], [0.56, 0.44]][count - 1][q], k = 1 - 0.14 * q, x = p + (q ? rp * 0.12 * (q % 2 ? 1 : -1) : 0), R = (i: number, j: number) => hash2(i % N, K.seed + 31 * q, key, j), tone = shade(lerpColor(c, 0xd8b088, 0.22 * q), 0.95 + 0.1 * R(0, 9));
    const at = (i: number, r: number, f: number): SbP3 => { const a = (i % N + 0.6 * R(i, 3)) / N * Math.PI * 2 + q; r *= 0.78 + 0.26 * R(i, 6); return [Math.max(0.04, Math.min(K.w - 0.04, x + Math.cos(a) * rp * r * k)), -Math.max(0.04, Math.min(K.d - 0.04, n + Math.sin(a) * rn * r * k)), y0 + t * f * (f > 0.7 ? 0.9 + 0.12 * R(i, 4) : 1)]; };
    const rings = q || count === 1 ? [[q ? 0.84 : 1, 0], [1, 0.42], [0.74, 0.92]] : [[1, 0], [0.86, 0.9]], [r1, f1] = rings[rings.length - 1], tip: SbP3 = [Math.min(K.w - 0.1, x + rp * 0.1), -n, y0 + t];
    for (let i = 0; i < N; i++) {
      const a = (i + 0.75) / N * Math.PI * 2 + q, col = shade(tone, 0.88 + 0.2 * R(i, 5)); for (let j = 0; j < rings.length - 1; j++) { const [u, v] = [rings[j], rings[j + 1]]; sbSlope(K.F, at(i, u[0], u[1]), at(i + 1, u[0], u[1]), at(i + 1, v[0], v[1]), at(i, v[0], v[1]), [Math.cos(a), -Math.sin(a), j ? 0.5 : q ? -0.3 : 0], shade(col, j ? 1.1 : 0.94)); }
      sbTri(K.F, at(i, r1, f1), at(i + 1, r1, f1), tip, [0, 0, 1], shade(tone, 1.2));
    }
    if (q) for (let i = 1; i < N - 1; i++) sbTri(K.F, at(0, 0.84, 0), at(i, 0.84, 0), at(i + 1, 0.84, 0), [0, 0, -1], shade(tone, 0.6));
    y0 += t * 0.94;
  }
}
// Tufts of grass and low bushes on a planted roof.
function rkhTufts(K: RkhKit, p0: number, p1: number, n0: number, n1: number, y: number, count: number, key = 60) {
  rkhFine(K, () => { for (let i = 0; i < count; i++) { const h = (k: number) => hash2(i, K.seed, key, k), p = p0 + (p1 - p0) * (i + 0.2 + 0.6 * h(1)) / count, n = n0 + (n1 - n0) * h(2), r = 0.3 + 0.35 * h(3), c = RKH_GREEN[Math.floor(h(4) * 3)]; for (const [a, b] of [[-1, -0.6], [1, -0.6], [0, 1]]) { const q: RkhP = [p + a * r, n + b * r, y]; const z = a === -1 ? [1, -0.6] : a === 1 ? [0, 1] : [-1, -0.6]; sbTri(K.F, rkhPt(q), rkhPt([p + z[0] * r, n + z[1] * r, y]), [p, -n, y + r * 1.15], [a + z[0], -(b + z[1]), 0.6], c); } } });
}

// ---- what a house stands on ----------------------------------------------------------------------------
// Its foundation from the ground to the floor. "beds" is a wall of layered stone, "cave" the same with a deep arched opening in it, "posts" a wall set back in the shade under a deck on posts, "batter" a wall
// that leans back as it rises, and "crates" stone in wire baskets. The front's door stands in the front line whichever it is. `n1` is how far back a wall under posts stands.
type RkhFoot = "beds" | "cave" | "posts" | "batter" | "crates";
function rkhBase(K: RkhKit, kind: RkhFoot, n1 = 1.7, c = K.stone) {
  const { P, w, d, dn } = K, y = P - 0.02, open = kind === "posts" && P > 1.7, front = open ? n1 : 0.14, dark = shade(c, 0.9), skip = K.walk ? [dn - 0.72, dn + 0.72, 2.3] as const : undefined;
  rkhBox(K, 0.08, w - 0.08, front, d - 0.08, 0, y, dark, "lrb"); sbFlat(K.F, 0.08, w - 0.08, 0.08 - d, kind === "batter" ? -0.6 : -front, y, shade(c, 1.1)); rkhFine(K, () => { for (const e of [1, 2]) rkhBeds(K, e, 0.08, front, d - 0.08, 0, y, c, 30 + e, 1.2); });
  if (kind === "batter") {   // (its foot is on the front line and its head 0.5 m back, with a buttress at each end)
    sbSlope(K.F, [0.08, -0.6, y], [w - 0.08, -0.6, y], [w - 0.08, -0.14, 0], [0.08, -0.14, 0], [0, 1, 0], dark); sbFlat(K.F, 0.08, w - 0.08, -0.6, -0.14, y, shade(c, 1.1));
    const n = Math.max(2, Math.round(P / 0.8)); for (let i = 0; i < n; i++) if (i % 2 === 0 || P > 2.4) { const u = i / n, v = (i + 0.62) / n, f = (k: number) => 0.14 + 0.46 * k - 0.05, col = shade(lerpColor(c, 0xa86a4c, 0.3 * hash2(i, K.seed, 5, 5)), 0.86 + 0.26 * hash2(i, K.seed, 6, 5)); const band = () => sbSlope(K.F, [0.08, -f(u), y * u], [w - 0.08, -f(u), y * u], [w - 0.08, -f(v), y * v], [0.08, -f(v), y * v], [0, 1, 0], col); if (i % 2) rkhFine(K, band); else band(); }
    for (const p of [0.05, w - 0.95]) { rkhPier(K, p, p + 0.9, 0.12, 0.72, 0, P - 0.03, shade(c, 1.04)); }
    if (K.walk) { rkhSlim(K, dn - 0.95, dn + 0.95, 0.15, 0.62, 0, 2.62, shade(c, 1.08), "f", "lrt"); }
  } else if (open) {
    rkhBox(K, 0.08, w - 0.08, n1, n1 + 0.1, 0, y, shade(c, 0.62), "f"); rkhBeds(K, 0, n1, 0.08, w - 0.08, 0.6, y - 0.3, shade(c, 0.66), 33, 0.9, false);
    if (K.walk) { rkhBox(K, dn - 1.05, dn + 1.05, 0.14, n1, 0, y - 0.26, c, "flrt"); rkhBeds(K, 0, 0.14, dn - 1.05, dn + 1.05, 0, y - 0.26, c, 34, 0.7, false, skip); }
  } else {
    rkhBox(K, 0.08, w - 0.08, 0.14, 0.2, 0, y, dark, "f");
    if (kind === "crates") {   // (baskets: staggered blocks of stone behind a grid of wire)
      const rows = Math.max(1, Math.round(P / 1)), h = y / rows, cols = Math.round(w / 2.2);
      for (let i = 0; i < rows; i++) { for (const [a, e] of skip && h * i < 2.3 ? [[0.08, skip[0]], [skip[1], w - 0.08]] : [[0.08, w - 0.08]]) sbQ(K.F, a, e, -0.1 + (i % 2) * 0.05, h * i + 0.03, h * (i + 1) - 0.03, shade(c, i % 2 ? 1.06 : 0.92)); }
      rkhFine(K, () => { for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const p = 0.08 + (w - 0.16) * j / cols, q = 0.08 + (w - 0.16) * (j + 1) / cols, k = hash2(i, j, K.seed, 12); if (skip && q > skip[0] && p < skip[1]) continue; if (k < 0.62) sbQ(K.F, p + 0.12, q - 0.12 - 0.5 * k, -0.045, h * (i + 0.18), h * (i + 0.45 + 0.35 * k), shade(lerpColor(c, 0xa86a4c, 0.5 * k), 0.78 + 0.5 * k)); if (j) sbQ(K.F, p - 0.03, p + 0.03, -0.035, h * i, h * (i + 1), 0x54504c); } });
    } else rkhBeds(K, 0, 0.14, 0.08, w - 0.08, 0, y, c, 35, 0.95, true, skip);
    if (kind === "cave" && P > 1.7) {
      const r = Math.min(1.45, (w - dn) / 2 - 1), m = Math.min(w - r - 0.9, dn + 0.95 + r + 0.45), head = Math.min(P - 0.55, 2.75), ys = Math.max(0.3, head - r * 0.8), N = 6, at = (i: number, k: number): SbP3 => { const a = Math.PI * i / N; return [m - Math.cos(a) * (r + k), -0.03, ys + Math.sin(a) * (r * 0.8 + k)]; };
      sbQ(K.F, m - r, m + r, -0.03, 0, ys, RKH_SHADE); for (let i = 0; i < N; i++) sbTri(K.F, at(i, 0), at(i + 1, 0), [m, -0.03, ys], [0, 1, 0], RKH_SHADE);
      rkhFine(K, () => { for (let i = 0; i < N; i++) { const [a, b, u, v] = [at(i, 0), at(i + 1, 0), at(i + 1, 0.38), at(i, 0.38)].map((q): SbP3 => [q[0], -0.01, q[2]]); sbSlope(K.F, a, b, u, v, [0, 1, 0], shade(c, i % 2 ? 1.14 : 0.94)); }
        for (const k of [-1, 1]) { const t = m + k * r * 0.52; sbQ(K.F, t - r * 0.44, t + r * 0.44, -0.015, 0.12, ys + 0.1, shade(K.wood, 0.85)); sbQ(K.F, t - r * 0.44, t + r * 0.44, 0, ys * 0.55, ys * 0.55 + 0.14, shade(K.wood, 0.55)); } });
    } else if (K.walk) { const a = dn + 1.6; rkhWin(K, 0, 0.12, a, Math.min(w - 0.8, a + 2.4), 1.15, 2.2, 3, K.frame); if (dn > 2.9) rkhWin(K, 0, 0.12, dn - 2.5, dn - 1.4, 1.15, 2.2, 1, K.frame); }
  }
  if (K.walk) { const F = rkhSide(K, 0, 0.08); rkhDoor(K, 0, 0.1, dn, 0, RKH_DOORS[Math.floor(K.M(7) * 5)]); rkhFine(K, () => sbQ(F, dn - 0.95, dn + 0.95, 0.075, 2.3, 2.58, shade(K.wood, 0.8))); }
}
// A deck over p0..p1 from the wall at n1 out over the slope, with a rail: "bars" of timber, "boards", "stone" or "slats". `posts` stand under it at the front line, where the foundation is open.
type RkhRail = "bars" | "boards" | "stone" | "slats" | "none";
function rkhDeck(K: RkhKit, p0: number, p1: number, n1: number, rail: RkhRail, c = K.wood, posts = 0, y = K.P, out = K.out) {
  const f = -out, th = 0.24, r = 0.98, stone = rail === "stone"; if (stone) c = K.stone;
  rkhSlim(K, p0, p1, f, n1, y - th, y + 0.02, shade(c, 0.85), "ft", "lru", stone ? shade(c, 1.05) : lerpColor(c, 0xc8a070, 0.35));
  if (rail === "boards" || stone) { const k = stone ? 0.3 : 0.1; const v = y + 0.02, z = y + r - 0.12; rkhBox(K, p0, p1, f, f + k, v, z, c, "f"); rkhFine(K, () => { rkhBox(K, p0, p1, f, f + k, v, z, c, "bt", shade(c, 1.15)); for (const p of [p0, p1 - k]) rkhBox(K, p, p + k, f, n1, v, z, c, "lrt", shade(c, 1.15)); if (!stone) sbQ(K.F, p0, p1, -f + 0.02, y + 0.36, y + 0.44, shade(c, 0.7)); }); }
  else if (rail !== "none") {
    const n = Math.max(2, Math.round((p1 - p0) / (rail === "slats" ? 0.75 : 2.2))); rkhBox(K, p0, p1, f, f + 0.1, y + r - 0.1, y + r, c, "f");
    rkhFine(K, () => { rkhBox(K, p0, p1, f, f + 0.1, y + r - 0.1, y + r, c, "bt"); for (const p of [p0, p1 - 0.1]) rkhBox(K, p, p + 0.1, f, n1, y + r - 0.1, y + r, c, "lrt"); if (rail === "bars") for (const h of [0.35, 0.62]) sbQ(K.F, p0, p1, -f - 0.03, y + h, y + h + 0.06, c); for (let i = 0; i <= n; i++) { const p = p0 + (p1 - p0 - 0.1) * i / n; sbQ(K.F, p, Math.min(p1, p + (rail === "slats" ? 0.2 : 0.1)), -f - 0.02, y, y + r - 0.1, shade(c, 0.9)); if (i % n === 0) rkhBox(K, p, Math.min(p1, p + (rail === "slats" ? 0.2 : 0.1)), f + 0.02, f + 0.04, y + 0.02, y + r - 0.1, c, "b"); } });
  }
  if (posts && y > 1.4) for (let i = 0; i < posts; i++) { const p = p0 + 0.2 + (p1 - p0 - 0.65) * i / (posts - 1), t = p + 0.13; if (K.walk && Math.abs(t - K.dn) < 1.25) continue; rkhBox(K, p, p + 0.26, 0.09, 0.35, 0, y - th, c, "flr");
    if (out > 0.3) rkhFine(K, () => { sbSlope(K.F, [p + 0.03, -0.14, y - th - 0.62], [p + 0.23, -0.14, y - th - 0.62], [p + 0.23, -f - 0.15, y - th], [p + 0.03, -f - 0.15, y - th], [0, 0.5, -1], shade(c, 0.8)); }); }
  else if (out > 0.3) rkhFine(K, () => { const n = Math.max(2, Math.round((p1 - p0) / 2.6)); for (let i = 0; i < n; i++) { const p = p0 + 0.25 + (p1 - p0 - 0.7) * i / (n - 1); if (K.walk && Math.abs(p + 0.1 - K.dn) < 0.9) continue; rkhBox(K, p, p + 0.2, f + 0.12, 0.2, y - th - 0.24, y - th, shade(c, 0.7), "flru"); } });
}

// ---- the kinds -----------------------------------------------------------------------------------------
const rkhPaint = (K: RkhKit) => RKH_DOORS[Math.floor(K.M(8) * 5)];
const rkhLum = (c: number) => ((c >> 16 & 255) * 0.3 + (c >> 8 & 255) * 0.59 + (c & 255) * 0.11) / 255;
// 0: a cottage of rough stone, painted boards in its gables, on a base with a cave or a leaning wall.
function rkhCottage(K: RkhKit) {
  const { w, d, P, top, H, fl, v } = K, D = 1.15, n1 = d - 0.1, c = K.stone, up = fl > 1 ? top - H : top, paint = rkhPaint(K), trim = K.pale, cap = Math.min(4.6, w * 0.46);
  rkhBase(K, v % 2 ? "batter" : "cave", 1.7, shade(c, 0.93));
  // A body: stone below, and its top storey in painted boards where there are two or more.
  const body = (p0: number, p1: number, a: number, b: number, y1 = top) => { const yb = Math.min(y1, up); rkhBox(K, p0, p1, a, b, P, yb, c, "fblr"); if (y1 > yb) rkhBox(K, p0, p1, a, b, yb, y1, K.wall, "fblr"); rkhBeds(K, 0, a, p0, p1, P, yb, c, 41, 0.95); if (y1 > yb) rkhFine(K, () => sbQ(K.F, p0, p1, -a + 0.05, yb - 0.1, yb + 0.12, trim)); };
  const wins = (p0: number, p1: number, a: number, n: number, y1 = top) => { for (let f = 0; P + f * H < y1 - 0.5; f++) for (let i = 0; i < n; i++) { const m = p0 + (p1 - p0) * (i + 0.5) / n, big = f === 0 && i === n - 1, h = Math.min((p1 - p0) / n * 0.36, big ? 1.35 : 0.62); rkhWin(K, 0, a - 0.09, m - h, m + h, P + f * H + (big ? 0.35 : 0.9), P + (f + 1) * H - 0.6, big ? 4 : 2, trim, big ? 0 : trim); if (!big && f < 1) rkhFine(K, () => { for (const k of [-1, 1]) sbQ(K.F, m + k * (h + 0.32) - 0.2, m + k * (h + 0.32) + 0.2, 0.13 - a, P + f * H + 0.85, P + (f + 1) * H - 0.55, paint); }); } };
  if (v === 0) {   // one steep gable to the valley, a great chimney on its side
    const p1 = w - 1; body(0.15, p1, D, n1); rkhGable(K, 0.15, p1, D, n1, top, cap, { ends: K.wall }); wins(0.15, p1, D, 2); rkhWin(K, 0, D, p1 / 2 - 0.45, p1 / 2 + 0.6, top + 0.5, top + 1.75, 2, trim, trim);
    rkhStack(K, w - 1.05, w - 0.05, 2.7, 5.2, P, P + H * fl * 0.72, top + cap + 0.5, 0.24); rkhDeck(K, 0.1, w - 0.1, D, "bars"); rkhRest(K, 0.15, -1, D, n1);
  } else if (v === 1) {   // a long ridge between two chimneys, and a gable over the middle
    const g = Math.min(1.7, w * 0.17), m = w / 2; body(0.45, w - 0.45, D, n1); rkhRidge(K, 0.45, w - 0.45, D, n1, top, 3.1, (D + n1) / 2, 0.5, 0.4, 0.1); wins(0.45, w - 0.45, D, 3);
    rkhBox(K, m - g, m + g, D - 0.35, D + 2, top - 0.2, top + 0.9, K.wall, "flr"); rkhGable(K, m - g, m + g, D - 0.35, (D + n1) / 2, top + 0.9, Math.min(2.1, g * 1.25), { e: 0.25, f: 0.35, b: 0 }); rkhWin(K, 0, D - 0.35, m - 0.6, m + 0.6, top + 0.4, top + 1.6, 2, trim, trim);
    for (const p of [0.05, w - 0.95]) rkhStack(K, p, p + 0.9, 3.4, 5, P, top, top + 4, 0, shade(c, 0.94)); rkhDeck(K, 0.9, w - 0.9, D, "boards", shade(trim, 0.95)); rkhRest(K, 0.45, 0.45, D, n1);
  } else if (v === 2) {   // a pointed hip round a chimney, and a bay of glass under its own roof
    body(0.2, w - 0.2, D + 0.3, n1); rkhHip(K, 0.2, w - 0.2, D + 0.3, n1, top, 3.3, 0.55, w * 0.12); rkhStack(K, w / 2 - 0.75, w / 2 + 0.75, d / 2 - 0.1, d / 2 + 1.2, top + 1.6, top + 3, top + 4.7, 0); wins(0.2, w * 0.45, D + 0.3, 1);
    const a = w * 0.52, b = w - 0.8; for (const [A, B, h] of [[[a, 1.4], [a + 0.9, 0.35], [-1, -0.8]], [[a + 0.9, 0.35], [b - 0.9, 0.35], [0, -1]], [[b - 0.9, 0.35], [b, 1.4], [1, -0.8]]] as const) { rkhGlass(K, A, B, P + 0.6, P + H - 0.45, P + H - 0.45, h[0] ? 1 : 2, h, 0, trim); sbSlope(K.F, [A[0], -A[1], P], [B[0], -B[1], P], [B[0], -B[1], P + 0.6], [A[0], -A[1], P + 0.6], [h[0], -h[1], 0], K.wall); }
    rkhSlab(K, [[a - 0.25, 0.05, P + H - 0.45], [b + 0.25, 0.05, P + H - 0.45], [b, 1.5, P + H + 0.35], [a, 1.5, P + H + 0.35]], 0.14, K.roof, "0", "13"); if (fl > 1) wins(w * 0.45, w - 0.2, D + 0.3, 1); rkhDeck(K, 0.1, w - 0.1, D + 0.3, "stone", c, 0, P, 0); rkhRest(K, 0.2, 0.2, D + 0.3, n1);
  } else if (v === 3) {   // a wing with a tall gable beside a lower one behind a porch, the chimney between
    const q = w * 0.5, low = Math.max(P + H, top - H * 0.75); body(q, w - 0.15, 0.7, n1); rkhGable(K, q, w - 0.15, 0.7, n1, top, (w - q) * 0.62, { ends: K.wall }); wins(q, w - 0.15, 0.7, 1); rkhBeds(K, 1, q, 0.7, 2.6, P, up, c, 44);
    body(0.15, q, 2.5, n1, low); rkhRidge(K, 0.15, q + 0.4, 2.5, n1, low, 2, 5.2, 0.3, 0.4, 0.3); wins(0.15, q, 2.5, 1, low); if (P + H < low - 0.5) { const m = 0.075 + q / 2, h = Math.min((q - 0.15) * 0.36 + 0.08, Math.max(0.9, q - 1.22 - m)); rkhBox(K, m - h, m + h, 2.43, 4.6, low, P + 2 * H - 0.5, K.wall, "flrt", K.roof); } rkhStack(K, q - 1.15, q + 0.1, 2.35, 3.6, P, P + H, top + (w - q) * 0.62 + 0.5, 0.16, shade(c, 1.05));
    rkhSlab(K, [[0.05, 0.3, P + 2.35], [q, 0.3, P + 2.35], [q, 2.5, P + 2.75], [0.05, 2.5, P + 2.75]], 0.14, K.roof, "0", "3"); rkhCeil(K, 0.3, q, 0.5, 2.4, P + 2.33); rkhFine(K, () => { for (const p of [0.12, q * 0.5]) rkhBox(K, p, p + 0.2, 0.42, 0.62, P, P + 2.35, trim, "flr"); }); rkhDeck(K, 0.1, q, 2.5, "bars", trim); rkhRest(K, 0.15, 0.15, 2.5, n1, P, 1);
  } else {   // a gable whose roof sweeps down over a low side room
    const q = w * 0.34, r = cap * 0.95, top = Math.max(K.top, P + 3.9), y0 = Math.max(P + 2.55, top - 2), m = 0.36; body(q, w - 0.15, D, n1, top); body(0.2, q, D + 0.6, n1, y0); rkhGable(K, q, w - 0.15, D, n1, top, r, { at: m, sides: "r", ends: K.wall });
    const x = q + (w - 0.15 - q) * m; rkhSlab(K, [[-0.25, D - 0.8, y0 - 0.25], [x, D - 0.8, top + r], [x, n1 + 0.35, top + r], [-0.25, n1 + 0.35, y0 - 0.25]], 0.22, shade(K.roof, 1.05), "02", "3");
    const at = (p: number) => y0 - 0.25 + (top + r - y0 + 0.25) * (p + 0.25) / (x + 0.25); for (const [n, k] of [[D + 0.6, 1], [n1, -1]] as const) sbSlope(K.F, [0.2, -n, y0], [q, -n, y0], [q, -n, at(q)], [0.2, -n, at(0.2)], [0, k, 0], K.wall); for (const [n, k] of [[D, 1], [n1, -1]] as const) sbTri(K.F, [q, -n, top - 0.01], [x, -n, top + r], [q, -n, at(q)], [0, k, 0], K.wall); sbWall(K.F, q, -D, q, -D - 0.62, -1, 0, top - 0.01, at(q), K.wall);
    wins(q, w - 0.15, D, 2); wins(0.2, q, D + 0.6, 1, y0); rkhWin(K, 0, D, x - 0.5, x + 0.5, top + 0.3, top + 1.5, 2, trim, trim); rkhStack(K, x + 0.5, x + 1.7, 4, 5.2, top + r * 0.35, top + 1, top + r + 1, 0); rkhDeck(K, q, w - 0.1, D, "bars", trim); rkhRest(K, 0.2, 0.15, D, n1, P, 1);
  }
}
// 1: a lodge's gable of glass over a timber deck on posts.
function rkhLodge(K: RkhKit) {
  const { w, d, P, top, H, fl, v } = K, D = 1.7, n1 = d - 0.1, c = rkhLum(K.wall) > 0.7 ? lerpColor(K.wall, K.wood, 0.55) : K.wall, log = K.wood, rise = Math.min(4.2, w * 0.4);
  rkhBase(K, "posts", D);
  // The timbers of a gable's edge: a tie, a king post and struts.
  const truss = (p0: number, p1: number, n: number, y: number, r: number) => rkhFine(K, () => { const m = (p0 + p1) / 2, bar = (a: number, b: number, u: number, t: number, k = 0.13) => { const l = Math.hypot(u - a, t - b), x = -(t - b) / l * k, z = (u - a) / l * k; for (const e of [1, -1]) sbSlope(K.F, [a + x, -n + e * 0.09, b + z], [u + x, -n + e * 0.09, t + z], [u - x, -n + e * 0.09, t - z], [a - x, -n + e * 0.09, b - z], [0, e, 0], log); }; bar(p0 + 0.1, y + 0.12, p1 - 0.1, y + 0.12); bar(m, y + 0.1, m, y + r); for (const k of [-1, 1]) bar(m + k * (p1 - p0) * 0.27, y + 0.1, m, y + r * 0.6, 0.1); });
  // A gable end of glass between log posts, from the floor to the ridge.
  const end = (p0: number, p1: number, n: number, y: number, r: number, solid = 0) => { const m = (p0 + p1) / 2; rkhGlass(K, [p0 + 0.5, n - 0.03], [m, n - 0.03], P + 0.12, y - 0.1, y - 0.1, 2, [0, -1], 2.2); rkhGlass(K, [m, n - 0.03], [p1 - 0.5, n - 0.03], P + 0.12, y - 0.1, y - 0.1, 2, [0, -1], 2.2);
    const g = 0.5 / (m - p0) * r; if (!solid) { rkhGlass(K, [p0 + 0.7, n - 0.03], [m, n - 0.03], y + 0.3, y + g + 0.05, y + r - 0.35, 1, [0, -1]); rkhGlass(K, [m, n - 0.03], [p1 - 0.7, n - 0.03], y + 0.3, y + r - 0.35, y + g + 0.05, 1, [0, -1]); } for (let f = 1; f < fl && P + f * H < y - 0.5; f++) rkhBox(K, p0 + 0.4, p1 - 0.4, n - 0.12, n, P + f * H - 0.18, P + f * H + 0.18, log, "f"); for (const p of [p0, p1 - 0.4]) rkhSlim(K, p, p + 0.4, n - 0.14, n, P, y, log, "f", "lr"); };
  if (v === 0) {   // one broad gable, with a chimney up its side
    const p1 = w - 0.85; rkhBox(K, 0.15, p1, D, n1, P, top, c); rkhGable(K, 0.15, p1, D, n1, top, rise, { f: 1.9, ends: c, under: RKH_SOFFIT }); end(0.15, p1, D, top, rise); truss(0.15, p1, D - 1.75, top, rise); for (const p of [0.12, p1 - 0.35]) rkhBox(K, p, p + 0.3, 0.1, 0.4, P, top, log);
    rkhStack(K, w - 0.95, w - 0.05, 3, 5.4, 0.3, P + H * 0.8, top + rise + 0.6, 0.12); rkhDeck(K, 0.05, w - 0.05, D, "bars", log, 4); rkhRest(K, 0.15, -1, D, n1);
  } else if (v === 1) {   // two gables side by side, one a step ahead
    const q = w * 0.52, r = w * 0.27; rkhBox(K, 0.15, q, D + 0.9, n1, P, top, c); rkhBox(K, q, w - 0.15, D - 0.3, n1, P, top, c); rkhGable(K, 0.15, q, D + 0.9, n1, top, r, { f: 1.23, e: 0.3, ends: c, under: RKH_SOFFIT, valley: "r" }); rkhGable(K, q, w - 0.15, D - 0.3, n1, top, r * 1.1, { f: 1.2, b: 0.38, e: 0.3, ends: c, under: RKH_SOFFIT, valley: "l" });
    end(0.15, q, D + 0.9, top, r, 1); end(q, w - 0.15, D - 0.3, top, r * 1.1); truss(q, w - 0.15, D - 1.35, top, r * 1.1); truss(0.15, q, D - 0.15, top, r); rkhStack(K, q - 0.65, q + 0.65, 4.4, 5.6, top - 0.6, top, top + r + 1.1, 0); rkhDeck(K, 0.05, w - 0.05, D + 0.9, "slats", log, 4); rkhRest(K, 0.15, 0.15, D + 0.9, n1);
  } else if (v === 2) {   // a tall gable beside a low wing under a planted flat roof, and a chimney where they meet
    const q = w * 0.42, low = P + H; rkhBox(K, 0.15, q, D + 0.3, n1, P, low, K.stone); rkhBeds(K, 0, D + 0.3, 0.15, q, P, low, K.stone, 42, 0.8); rkhWin(K, 0, D + 0.2, 0.9, q - 0.9, P + 0.7, low - 0.6, 3); rkhLedge(K, -0.15, q + 0.1, D - 1.1, n1 + 0.2, low + 0.35, 0.4, log, RKH_GREEN[1], 1.3); rkhTufts(K, 0.2, q - 0.4, D - 0.4, n1 - 0.4, low + 0.34, 4);
    const y = fl > 1 ? top : top + 0.7, r = (w - q) * 0.5; rkhBox(K, q, w - 0.15, D, n1, P, y, c); rkhGable(K, q, w - 0.15, D, n1, y, r, { f: 1.7, ends: c, under: RKH_SOFFIT }); end(q, w - 0.15, D, y, r); truss(q, w - 0.15, D - 1.55, y, r); rkhStack(K, q - 1.3, q + 0.08, 3, 4.6, P, low, y + r + 0.6, 0.12); rkhDeck(K, 0.05, w - 0.05, D + 0.3, "boards", log, 4); rkhRest(K, 0.15, 0.15, D + 0.3, n1, P, 1);
  } else if (v === 3) {   // a roof that comes down to the deck on both sides
    const r = Math.min(top - P + 3.4, 9.5), m = w / 2, y = P + 0.3; rkhSlab(K, [[0.1, 0.5, y], [m, -0.7, y + r], [m, n1 + 0.1, y + r], [0.1, n1 + 0.1, y]], 0.34, shade(K.roof, 1.05), "02", "3", RKH_SOFFIT); rkhSlab(K, [[w - 0.1, 0.5, y], [m, -0.7, y + r], [m, n1 + 0.1, y + r], [w - 0.1, n1 + 0.1, y]], 0.34, shade(K.roof, 0.95), "02", "3", RKH_SOFFIT);
    rkhBox(K, 0.1, w - 0.1, D, n1, P, y, K.stone); const g = (p: number) => y + r * (1 - Math.abs(p - m) / (m - 0.1)); for (const [a, b] of [[0.45, m], [w - 0.45, m]]) { const q = a + (b - a) * 0.42; rkhGlass(K, [a, D], [q, D], y, g(a) - 0.05, g(q) - 0.05, 1, [0, -1]); rkhGlass(K, [q, D], [b, D], y, g(q) - 0.05, g(b) - 0.05, 2, [0, -1]); }
    for (let f = 1; f <= fl; f++) { const h = P + f * H, x = (m - 0.1) * (1 - (h - y) / r); if (x > 0.5) rkhSlim(K, m - x, m + x, D - 0.75, D, h - 0.12, h + 0.16, log, "f", "tu"); } sbTri(K.F, [0.1, -n1, y], [w - 0.1, -n1, y], [m, -n1, y + r], [0, -1, 0], c);
    rkhStack(K, m + 0.7, m + 1.8, 4.6, 5.8, y + r * 0.45, y + r * 0.8, y + r + 0.9, 0); rkhDeck(K, 0.05, w - 0.05, D, "bars", log, 4); rkhRest(K, -1, -1, D, n1, P, 1);
    rkhFine(K, () => { for (const [p, q, k] of [[w * 0.16, w * 0.22, -1], [w * 0.84, w * 0.78, 1]]) rkhWin(K, k < 0 ? 1 : 2, Math.min(p, w - p), 3.4, 5, g(p) - 0.35, g(q) + 0.35, 2); });
  } else {   // a clipped gable over two galleries, one above the other
    const cut = rise * 0.62, q = 0.38 * w, m = w / 2, y = top; rkhBox(K, 0.15, w - 0.15, D, n1, P, top, c); const e = 0.4, drop = e * rise / (m - 0.15), f = D - 1.8, x = m - (m - 0.15) * (1 - cut / rise);
    for (const [a, k] of [[0.15, -1], [w - 0.15, 1]] as const) { const h = k < 0 ? x : w - x; rkhSlab(K, [[a + k * e, f, y - drop], [h, f, y + cut], [m, f + 1.5, y + rise], [m, n1 + 0.3, y + rise]], 0.22, shade(K.roof, k < 0 ? 1.05 : 0.95), "0", "", RKH_SOFFIT); rkhSlab(K, [[a + k * e, f, y - drop], [m, n1 + 0.3, y + rise], [a + k * e, n1 + 0.3, y - drop], [a + k * e, n1 + 0.29, y - drop]], 0.22, shade(K.roof, k < 0 ? 1.05 : 0.95), "", "13", RKH_SOFFIT); }
    sbTri(K.F, [x, -f, y + cut + 0.22], [w - x, -f, y + cut + 0.22], [m, -f - 1.5, y + rise + 0.22], [0, 1, 1], shade(K.roof, 1.12)); sbQ(K.F, x, w - x, -f, y + cut, y + cut + 0.22, shade(K.roof, 0.78)); rkhFine(K, () => sbTri(K.F, [x, -f, y + cut], [w - x, -f, y + cut], [m, -f - 1.5, y + rise], [0, -1, -1], RKH_SOFFIT)); for (const [n, k] of [[D, 1], [n1, -1]] as const) sbTri(K.F, [0.15, -n, y], [w - 0.15, -n, y], [m, -n, y + rise], [0, k, 0], c);
    for (let i = 0; i < fl; i++) { const h = P + i * H; rkhGlass(K, [0.9, D - 0.03], [w - 0.9, D - 0.03], h + 0.15, h + H - 0.6, h + H - 0.6, 4, [0, -1]); if (i) rkhDeck(K, 0.2, w - 0.2, D, "slats", log, 0, h, -0.15); } rkhGlass(K, [q, D - 0.03], [w - q, D - 0.03], top + 0.3, top + cut * 0.8, top + cut * 0.8, 2, [0, -1]);
    for (const p of [0.17, w - 0.47]) rkhBox(K, p, p + 0.3, 0.1, 0.4, P, top + 0.1, log); rkhStack(K, w * 0.7, w * 0.7 + 1.2, 5, 6.2, top + 0.6, top + 1, top + rise + 0.9, 0); rkhDeck(K, 0.05, w - 0.05, D, "slats", log, 4); rkhRest(K, 0.15, 0.15, D, n1);
  }
}
// A deck that runs to a point at p = m over the slope, with a rail.
function rkhBow(K: RkhKit, m: number) {
  const { w, P } = K, tip = K.out ? -0.1 : 0.25, D = 2.1, f = -K.out, z = Math.max(f, tip - 0.9); for (const [a, k] of [[0.05, -1], [w - 0.05, 1]] as const) { const e = K.out ? 0.35 : 0.1; rkhSlab(K, [[a, e, P - 0.25], [m, z, P - 0.25], [m, D, P - 0.25], [a, D, P - 0.25]], 0.27, lerpColor(K.wood, 0xc8a070, 0.35), "0", "3"); const r = (h: number, t: number, col: number) => { for (const q of [1, -1]) sbSlope(K.F, [a, -e, P + h], [m, -z, P + h], [m, -z, P + h + t], [a, -e, P + h + t], [k * 0.2 * q, q, 0], col); }; r(0.82, 0.1, K.frame); rkhFine(K, () => { r(0.4, 0.06, K.frame); for (let i = 1; i < 4; i++) { const u = i / 4, p = a + (m - a) * u, o = -(e + (z - e) * u); sbSlope(K.F, [p - 0.05, o + 0.01, P], [p + 0.05, o + 0.01, P], [p + 0.05, o + 0.01, P + 0.85], [p - 0.05, o + 0.01, P + 0.85], [0, 1, 0], K.frame); } }); }
}
// 2: a prow of glass that points downhill under a pointed roof, between walls of stone.
function rkhProwHouse(K: RkhKit) {
  const { w, d, P, top, H, fl, v } = K, n1 = d - 0.1, c = K.wall, D = 2.1, tip = K.out ? -0.1 : 0.25;
  rkhBase(K, v % 2 ? "beds" : "posts", 1.8);
  // A prow over p0..p1 with its point at m: glass from the floor up to the roof's underside, bands at the floors under y1, and a deck that runs to a point.
  const prow = (p0: number, p1: number, m: number, y1: number, under: (p: number, n: number) => number, front = D, point = tip) => {
    for (const [a, k] of [[p0, -1], [p1, 1]] as const) { rkhGlass(K, [a, front], [m, point], P + 0.1, 0, 0, Math.max(2, Math.round(Math.abs(m - a) / 1.7)), [k * (front - point), -Math.abs(m - a)], 2.25, K.frame, (u) => under(a + (m - a) * u, front + (point - front) * u) + 0.03); for (let f = 1; f < fl; f++) { const y = P + f * H; if (y < y1 - 0.8) sbSlope(K.F, [a, -front + 0.1, y - 0.16], [m, -point + 0.1, y - 0.16], [m, -point + 0.1, y + 0.16], [a, -front + 0.1, y + 0.16], [k * 0.3, 1, 0], K.wood); } }
    if (point === tip) rkhBow(K, m);
  };
  if (v === 0) {   // the whole front is the prow
    const r = w * 0.27; rkhBox(K, 0.15, w - 0.15, D, n1, P, top, c, "blr"); rkhBox(K, 0.15, 0.75, D - 0.3, D, P, top, K.stone, "flr"); rkhBox(K, w - 0.75, w - 0.15, D - 0.3, D, P, top, K.stone, "flr"); prow(0.75, w - 0.75, w / 2, top, rkhGable(K, 0.15, w - 0.15, D, n1, top, r, { f: 0.7, lead: D - tip + 0.3, e: 0.5, ends: null, under: RKH_SOFFIT })); sbTri(K.F, [0.15, -n1, top], [w - 0.15, -n1, top], [w / 2, -n1, top + r], [0, -1, 0], c);
    rkhStack(K, w * 0.68, w * 0.68 + 1.3, 5, 6.3, top + 0.4, top + 1, top + r + 1.2, 0); rkhRest(K, 0.15, 0.15, D, n1);
  } else if (v === 1) {   // a prow off to one side, a great stone chimney beside it and a low stone wing
    const q = w * 0.4, r = (w - q) * 0.34, m = q + (w - 0.15 - q) * 0.55; rkhBox(K, q, w - 0.15, D, n1, P, top, c, "blr"); prow(q + 0.3, w - 0.3, q + (w - 0.15 - q) * 0.55, top, rkhGable(K, q, w - 0.15, D, n1, top, r, { at: 0.55, f: 0.6, lead: D - tip + 0.35, e: 0.45, ends: null, under: RKH_SOFFIT })); sbTri(K.F, [q, -n1, top], [w - 0.15, -n1, top], [m, -n1, top + r], [0, -1, 0], c);
    const low = P + H - 0.2; rkhBox(K, 0.1, q, D - 0.4, n1, P, low, K.stone); rkhBeds(K, 0, D - 0.4, 0.1, q, P, low, K.stone, 42, 0.7); rkhWin(K, 0, D - 0.5, 0.7, q - 1.5, P + 1.1, low - 0.7, 3); rkhLedge(K, -0.35, q, D - 1.2, n1 + 0.3, low + 0.4, 0.4, K.stone, shade(K.roof, 1.1), 0.9); rkhStack(K, q - 0.85, q + 0.35, D - 0.7, D + 1.5, P, low + 0.4, top + r + 1, 0.1, shade(K.stone, 1.05)); rkhRest(K, 0.1, 0.15, D, n1, P, 1);
  } else if (v === 2) {   // flat pointed slabs, one a storey, like the bow of a ship
    const m = w * 0.5; rkhBox(K, 0.15, w - 0.15, D + 0.1, n1, P, top, K.stone, "blr"); for (const e of [1, 2]) rkhBeds(K, e, 0.15, D + 0.1, n1, P, top, K.stone, 45 + e, 1);
    for (const [a, k] of [[0.35, -1], [w - 0.35, 1]] as const) for (let f = 0; f < fl; f++) rkhGlass(K, [a, D], [m, tip + 0.3], P + f * H + (f ? 0.02 : 0.1), P + (f + 1) * H - 0.1, P + (f + 1) * H - 0.1, 3, [k * D, -m]);
    for (let f = 1; f <= fl; f++) { const y = P + f * H, L = f === fl, e = L ? 0.75 : 0.35, th = L ? 0.42 : 0.26, o = tip + 0.3 - (L ? 1.15 : 0.6); for (const [a, k] of [[0.15 - e, -1], [w - 0.15 + e, 1]] as const) rkhSlab(K, L ? [[a, D - 0.6, y - 0.1], [m, o, y - 0.1], [m, n1 + 0.3, y - 0.1], [a, n1 + 0.3, y - 0.1]] : [[a, D - 0.4, y - 0.13], [m, o, y - 0.13], [m, D + 0.3, y - 0.13], [a, D + 0.3, y - 0.13]], th, L ? shade(K.roof, k < 0 ? 1.04 : 0.98) : K.stone, "0", L ? "23" : "3", RKH_SOFFIT); }
    rkhBow(K, m); rkhStack(K, w * 0.2, w * 0.2 + 1.7, 4.2, 5.4, top, top + 1, top + 2.3, 0, shade(K.stone, 1.05)); rkhRest(K, 0.15, 0.15, D, n1);
  } else if (v === 3) {   // the ridge soars out over the valley, between two stone wing walls
    const r = w * 0.16, lift = 1.7; rkhBox(K, 0.6, w - 0.6, D, n1, P, top, c, "blr"); for (const p of [0.08, w - 0.68]) { rkhBox(K, p, p + 0.6, 0.6, d - 1.4, P, top - 0.35, K.stone, "fblrt"); rkhBeds(K, 0, 0.6, p, p + 0.6, P, top - 0.35, K.stone, 46, 0.7); }
    prow(0.68, w - 0.68, w / 2, top, rkhGable(K, 0.15, w - 0.15, D, n1, top, r, { f: 0.7, lead: D - tip + 0.4, lift, e: 0.45, th: 0.26, ends: null, under: RKH_SOFFIT })); sbTri(K.F, [0.15, -n1, top], [w - 0.15, -n1, top], [w / 2, -n1, top + r], [0, -1, 0], c); rkhStack(K, w * 0.2, w * 0.2 + 1.2, 5.4, 6.6, top, top + 1, top + r + 1.6, 0); rkhRest(K, 0.6, 0.6, D, n1);
  } else {   // two prows side by side, the nearer lower than the farther
    const q = w * 0.5, r = w * 0.15, hi = top + 0.9, D1 = D + 0.9; rkhBox(K, 0.15, q, D, n1, P, top - 0.3, c, "blr"); rkhBox(K, q, w - 0.15, D1, n1, P, hi, c, "blr"); prow(0.3, q - 0.15, (q + 0.15) / 2, top - 0.3, rkhGable(K, 0.15, q, D, n1, top - 0.3, r, { f: 0.5, lead: D - tip + 0.2, e: 0.35, ends: null, under: RKH_SOFFIT }));
    const m = (q + w - 0.15) / 2; prow(q + 0.15, w - 0.3, m, hi, rkhGable(K, q, w - 0.15, D1, n1, hi, r, { f: 0.5, lead: 2, e: 0.35, ends: null, under: RKH_SOFFIT }), D1, 1.15);
    sbTri(K.F, [0.15, -n1, top - 0.3], [q, -n1, top - 0.3], [q / 2 + 0.07, -n1, top - 0.3 + r], [0, -1, 0], c); sbTri(K.F, [q, -n1, hi], [w - 0.15, -n1, hi], [m, -n1, hi + r], [0, -1, 0], c); rkhStack(K, q - 0.6, q + 0.6, 3.6, 4.9, P, top, hi + r + 1.1, 0); rkhRest(K, 0.15, 0.15, D1, n1);
  }
}
// A block of layered stone, its beds on the front and on the ends named in `ends`.
function rkhStone(K: RkhKit, p0: number, p1: number, n0: number, n1: number, y0: number, y1: number, c: number, key: number, parts = "fblr", top = c) {
  rkhBox(K, p0, p1, n0, n1, y0, y1, c, parts, top); rkhBeds(K, 0, n0, p0, p1, y0, y1, c, key, 0.95);
  if (parts.includes("l")) rkhBeds(K, 1, p0, n0, n1, y0, y1, c, key + 1, 1.35); if (parts.includes("r")) rkhBeds(K, 2, K.w - p1, n0, n1, y0, y1, c, key + 1, 1.35);
}
// 3: great shelves of stone that slide over each other and step down with the slope.
function rkhLedges(K: RkhKit) {
  const { w, d, P, top, H, fl, v } = K, D = 1.5, n1 = d - 0.1, c = K.stone, L = lerpColor(K.wall, c, 0.35), over = 1.3 + Math.min(0, K.out - 0.85), gl = (p0: number, p1: number, n: number, y0: number, y1: number, k = 1.35) => rkhGlass(K, [p0, n - 0.12], [p1, n - 0.12], y0, y1, y1, Math.max(2, Math.round((p1 - p0) / k)), [0, -1]);   // (clear of the proud beds)
  K.head = 0.8; rkhBase(K, v === 2 || v === 5 ? "posts" : v === 4 ? "cave" : "beds", 1.7, shade(c, 0.94));
  if (v === 0) {   // two shelves pushed past each other to either side, and a tall pier where they cross
    const q = w * 0.4, y = fl > 1 ? P + (fl - 1) * H : P + H, y2 = fl > 1 ? top : P + H + 1.5; rkhStone(K, 0.5, w - 0.4, D, n1, P, y - 0.4, c, 50); for (let f = 0; f < Math.max(1, fl - 1); f++) { gl(0.9, w * 0.62, D, P + f * H + 0.2, P + f * H + H - 0.75); rkhWin(K, 0, D - 0.09, w * 0.72, w - 0.9, P + f * H + 1, P + f * H + H - 0.8, 2); }
    rkhLedge(K, -0.8, w * 0.8, D - over - 0.5, n1 + 0.2, y, 0.42, L, shade(L, 1.06), 1.6); rkhBox(K, w * 0.8, w - 0.4, D, n1, y - 0.4, y, c, "frbt"); rkhStone(K, q, w - 0.3, D + 1.1, n1, y, y2 - 0.4, c, 52); gl(q + 0.5, w - 0.9, D + 1.1, y + 0.3, y2 - 0.5);
    rkhLedge(K, q - 0.7, w + 0.75, D - 0.5, n1 + 0.3, y2, 0.42, L, shade(L, 1.06), 1.4); rkhStack(K, q - 0.75, q + 0.35, D + 0.7, D + 2.7, P, y, y2 + 1.5, 0.1, shade(c, 1.04)); rkhDeck(K, 0.1, w * 0.72, D, "stone"); rkhRest(K, 0.5, 0.4, D, n1, P, Math.max(1, fl - 1));
  } else if (v === 1) {   // storeys that step back up the hill, a planted terrace on each
    const step = fl > 2 ? 1.15 : 1.7, rows = Math.max(2, fl), h = fl > 1 ? H : H * 0.86; for (let i = 0; i < rows; i++) {
      const n = 1 + step * i, y = P + i * h, x = 0.25 + 0.55 * i, z = w - 0.25 - (i % 2 ? 0.3 : 0.75) * i, y1 = y + h; rkhStone(K, x, z, n, n1, y, y1 - 0.36, c, 50 + 3 * i, i === rows - 1 ? "fblr" : "fblr"); gl(x + 0.6 + 0.3 * i, z - (i % 2 ? 1.7 : 0.6), n, y + (i ? 0.95 : 0.2), y1 - 0.45, 1.6);
      const last = i === rows - 1; rkhLedge(K, x - 0.75, z + (last ? 0.9 : 0.5), n - (i ? 0.95 : 1.2 + 0.1 * K.out), n1 + 0.25, y1, 0.36, L, last ? shade(L, 1.08) : lerpColor(L, RKH_GREEN[1], 0.6), 1); if (!last) rkhTufts(K, x, z, n - 0.6, n + step - 0.5, y1, 4, 60 + i); }
    const y = P + rows * h; rkhStack(K, w - 2.6, w - 1.3, 4.6, 6, y - 0.3, y, y + 1.5, 0); rkhDeck(K, 0.1, w - 0.1, 1, "none", c); rkhRest(K, 0.25, 0.25, 1, n1, P, 1);
  } else if (v === 2) {   // a heavy upper room that stands out over glass, on two piers
    const y = fl > 1 ? top - H : P + 2.35, y1 = fl > 1 ? top : P + 4.4; rkhStone(K, 0.9, w - 0.7, D + 1.1, n1, P, y, shade(c, 0.86), 50); for (let i = 0; i < Math.max(1, fl - 1); i++) gl(1.4, w - 1.2, D + 1.1, P + i * H + 0.15, Math.min(y - 0.35, P + (i + 1) * H - 0.3));
    rkhLedge(K, -0.15, w + 0.15, 0.5 - over * 0.6, n1 + 0.15, y + 0.3, 0.42, L, L, D + 1); rkhStone(K, 0.1, w - 0.1, 0.75, n1, y + 0.3, y1 - 0.3, c, 53); gl(w * 0.3, w - 0.8, 0.75, y + 0.75, y1 - 0.4, 1.7); rkhWin(K, 0, 0.66, 0.9, w * 0.3 - 0.7, y + 1, y1 - 0.6, 1);
    rkhLedge(K, -0.6, w + 0.6, 0.2 - over * 0.6, n1 + 0.3, y1 + 0.1, 0.4, L); for (const p of [0.15, w - 1.05]) rkhPier(K, p, p + 0.9, 0.3, 1.3, 0, y - 0.12, c); rkhStack(K, w * 0.22, w * 0.22 + 1.6, 4, 5.2, y1, y1, y1 + 1.4, 0); rkhDeck(K, 0.05, w - 0.05, D + 1.1, "bars", K.frame, 0, P, 0); rkhRest(K, 0.8, 0.7, D + 1.1, n1, P, 1);
  } else if (v === 3) {   // a low half and a tall half, their shelves at two heights and a broad chimney between
    const q = w * 0.46, lo = P + Math.max(1, fl - 1) * H, hi = lo + (fl > 1 ? H : 1.3); rkhStone(K, 0.2, q, D + 0.7, n1, P, lo - 0.35, c, 50); for (let y = P; y < lo - 1; y += H) gl(0.7, q - 0.9, D + 0.7, y + 0.2, y + H - 0.5); rkhLedge(K, -0.85, q + 0.3, D - 0.7 - over * 0.5, n1 + 0.2, lo, 0.4, L, lerpColor(L, RKH_GREEN[1], 0.5), 1.7); rkhTufts(K, 0.2, q - 0.7, D, n1 - 1, lo, 4);
    rkhStone(K, q, w - 0.2, 0.9, n1, P, hi - 0.35, shade(c, 1.05), 53); gl(q + 0.9, w - 0.6, 0.9, P + 0.2, P + (fl > 1 ? H - 0.4 : hi - P - 0.5)); for (let y = P + H; y < hi - 1.2 && fl > 1; y += H) gl(q + 0.9, w - 0.6, 0.9, y + 0.7, y + H - 0.5); rkhLedge(K, q - 0.5, w + 0.8, 0.9 - over, n1 + 0.3, hi, 0.44, L, shade(L, 1.06), 1.2);
    rkhStack(K, q - 0.75, q + 0.6, 0.57, 2.7, P, lo, hi + 1.4, 0.12, shade(c, 0.95)); rkhDeck(K, 0.1, w - 0.1, D + 0.6, "boards", K.wood); rkhRest(K, 0.2, 0.2, D + 0.7, n1, P, Math.max(1, fl - 1));
  } else if (v === 4) {   // shelves that are balconies, each longer than the one under it, held by a wall of stone at one end
    const x = w - 1.3; rkhStone(K, 0.7, x, D + 0.4, n1, P, top - 0.35, shade(c, 0.95), 50, "fblt"); for (let i = 0; i < fl; i++) { gl(0.8, x - 0.1, D + 0.4, P + i * H + 0.1, P + (i + 1) * H - 0.35); if (i) { rkhLedge(K, 0.5 - 0.6 * i, x, D - 0.9 - 0.45 * i, D + 0.5, P + i * H + 0.06, 0.34, L, L, 1.5); rkhSlim(K, 0.6 - 0.6 * i, x, D - 0.82 - 0.45 * i, D - 0.7 - 0.45 * i, P + i * H + 0.1, P + i * H + 0.9, K.wood, "f", "blt"); } }
    rkhLedge(K, -0.85, w * 0.78, D - 0.9 - over * 0.8, n1 + 0.3, top, 0.4, L, shade(L, 1.06), 1.8); rkhStone(K, x, w - 0.12, 0.2, n1 - 1.6, 0.1, top + 1.3, c, 54, "fblrt", shade(c, 1.1)); rkhBox(K, x, w - 0.12, n1 - 1.6, n1, P, top - 0.35, shade(c, 0.95), "brt"); rkhDeck(K, 0.05, x, D + 0.4, "stone"); rkhRest(K, 0.7, -1, D + 0.4, n1);
  } else {   // one vast shelf on a stone core, with a lantern of glass on top
    rkhStone(K, 0.4, w - 0.4, D + 0.5, n1, P, top - 0.4, c, 50); for (let i = 0; i < fl; i++) gl(0.45, w - 0.45, D + 0.5, P + i * H + (i ? 0.9 : 0.15), P + (i + 1) * H - 0.45, 1.6); rkhLedge(K, -0.9, w + 0.9, D + 0.4 - over * 1.4, n1 + 0.4, top, 0.5, L, lerpColor(L, RKH_GREEN[1], 0.45), 1.9); const a = w * 0.3, b = w * 0.74, y = top + 1.15;
    rkhBox(K, a, b, 2.9, 6.3, top, y, shade(c, 0.9), "blr"); gl(a, b, 2.9, top + 0.05, y); rkhLedge(K, a - 0.7, b + 0.8, 1.9, 6.7, y + 0.32, 0.32, L, shade(L, 1.08), 0.9); for (const p of [0.25, w - 0.95]) rkhPier(K, p, p + 0.7, 0.35, 1.5, 0, top - 0.5, shade(c, 1.06)); rkhStack(K, b + 0.1, b + 1.1, 3.6, 5, top, top, y + 1.3, 0); rkhDeck(K, 0.05, w - 0.05, D + 0.5, "slats", K.wood, 0, P, K.out); rkhRest(K, 0.4, 0.4, D + 0.5, n1);
  }
}
// Raised seams over a slab's top (rkhSlab), from its first edge to its third.
function rkhSeams(K: RkhKit, q: readonly RkhP[], th: number, c: number, every = 0.95) {
  rkhFine(K, () => { const L = Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]), n = Math.max(2, Math.round(L / every)), k = 0.04 / L, mix = (a: RkhP, b: RkhP, u: number): SbP3 => [a[0] + (b[0] - a[0]) * u, -(a[1] + (b[1] - a[1]) * u), a[2] + (b[2] - a[2]) * u + th + 0.03]; for (let i = 1; i < n; i++) sbSlope(K.F, mix(q[0], q[1], i / n - k), mix(q[0], q[1], i / n + k), mix(q[3], q[2], i / n + k), mix(q[3], q[2], i / n - k), [0, 0, 1], shade(c, 0.78)); });
}
// 4: a sheet of copper folded over a timber house, sloping one way.
function rkhCopper(K: RkhKit) {
  const { w, d, P, top, H, fl, v } = K, D = 1.5, n1 = d - 0.1, cu = [K.roof, 0x6a9c8a, 0x96603c, 0x7f9a80][Math.floor(K.M(9) * 4)], c = rkhLum(K.wall) > 0.72 ? lerpColor(K.wall, 0xb07a48, 0.4) : K.wall, un = RKH_SOFFIT;
  const roof = (q: readonly RkhP[], far = "02", near = "13") => { rkhSlab(K, q, 0.2, cu, far, near, un); rkhSeams(K, q, 0.2, cu); };
  // Upright boards on the front, and floors marked by a dark band.
  const wall = (p0: number, p1: number, n: number, y0: number, a: number, b: number) => { sbSlope(K.F, [p0, -n, y0], [p1, -n, y0], [p1, -n, b], [p0, -n, a], [0, 1, 0], c); };
  const glass = (p0: number, p1: number, n: number, a: number, b: number, k: number) => { const at = (y: number) => rkhGlass(K, [p0, n - 0.05], [p1, n - 0.05], y, a, b, k, [0, -1], 2.2); at(P + 0.15); for (let i = 1; i < fl; i++) rkhBox(K, p0 - 0.1, p1 + 0.1, n - 0.14, n, P + i * H - 0.2, P + i * H + 0.16, K.wood, "f"); };
  rkhBase(K, v === 0 || v === 3 ? "beds" : v === 2 ? "crates" : "posts", 1.7);
  if (v === 0) {   // it rises to the valley over a tall wall of glass
    const yf = top + 1.5, yb = Math.max(P + 2.6, top - 0.35); wall(0.2, w - 0.2, D, P, yf, yf); rkhBox(K, 0.2, w - 0.2, D, n1, P, yb, c, "blr"); for (const [p, k] of [[0.2, -1], [w - 0.2, 1]]) sbTri(K.F, [p, -D, yb], [p, -n1, yb], [p, -D, yf], [k, 0, 0], c);
    glass(0.6, w * 0.68, D, yf - 0.2, yf - 0.2, 4); rkhFine(K, () => rkhWin(K, 0, D, w * 0.76, w - 0.7, P + 1, yf - 0.6, 1)); const s = (yf - yb) / (n1 - D); roof([[-0.35, D - 1.5, yf + 1.5 * s], [w + 0.35, D - 1.5, yf + 1.5 * s], [w + 0.35, n1 + 0.4, yb - 0.4 * s], [-0.35, n1 + 0.4, yb - 0.4 * s]]);
    rkhStack(K, w * 0.7, w * 0.7 + 1.1, 4, 5.1, yb, yf, yf + 1.1, 0); rkhDeck(K, 0.1, w - 0.1, D, "bars", K.frame); rkhRest(K, 0.2, 0.2, D, n1);
  } else if (v === 1) {   // it falls to the valley, and a room of glass comes up through it
    const yf = Math.max(P + 2.5, top - 0.5), yb = top + 2.3, s = (yb - yf) / (n1 - D), a = w * 0.42, b = w * 0.86; rkhBox(K, 0.2, w - 0.2, D, n1, P, yf, c); sbWall(K.F, 0.2, -n1, w - 0.2, -n1, 0, -1, yf, yb, shade(c, 0.95)); for (const [p, k] of [[0.2, -1], [w - 0.2, 1]]) sbTri(K.F, [p, -D, yf], [p, -n1, yf], [p, -n1, yb], [k, 0, 0], c);
    roof([[-0.3, D - 1, yf - s], [w + 0.3, D - 1, yf - s], [w + 0.3, n1 + 0.35, yb + 0.35 * s], [-0.3, n1 + 0.35, yb + 0.35 * s]]); rkhBox(K, a, b, D - 0.5, D + 5, P, yb - 0.4, c, "flr"); rkhGlass(K, [a + 0.2, D - 0.55], [b - 0.2, D - 0.55], P + 0.15, yb - 0.55, yb - 0.55, 3, [0, -1], 2.2); rkhLedge(K, a - 0.35, b + 0.35, D - 1.5, D + 5, yb - 0.1, 0.3, shade(cu, 0.9), shade(cu, 1.05), 0.9);
    rkhWin(K, 0, D - 0.05, 0.8, a - 0.7, P + 0.8, yf - 0.6, 2); rkhStack(K, 0.7, 1.7, 4.4, 5.6, yf + 0.6, yb, yb + 1.2, 0); rkhDeck(K, 0.1, w - 0.1, D, "slats", K.wood, 4); rkhRest(K, 0.2, 0.2, D, n1);
  } else if (v === 2) {   // it slopes across the front, and folds down over the low side to the floor
    const lo = Math.max(P + 2.3, top - 0.9), hi = top + 2, at = (p: number) => lo + (hi - lo) * p / w; for (const [n, k] of [[D, 1], [n1, -1]]) sbSlope(K.F, [0.2, -n, P], [w - 0.2, -n, P], [w - 0.2, -n, at(w)], [0.2, -n, at(0)], [0, k, 0], c); rkhBox(K, 0.2, w - 0.2, D, n1, P, hi, c, "r");
    roof([[w + 0.35, D - 1.3, hi + 0.05], [0.02, D - 1.3, lo - 0.02], [0.02, n1 + 0.1, lo - 0.02], [w + 0.35, n1 + 0.1, hi + 0.05]], "03", "2"); rkhSlim(K, 0.02, 0.3, D - 1.27, n1 + 0.07, P - 0.02, lo + 0.186, cu, "fl", "br"); rkhFine(K, () => { for (let n = D - 0.4; n < n1; n += 1) sbWall(K.F, 0, -n, 0, -n - 0.09, -1, 0, P, lo, shade(cu, 0.78)); });
    const g = w * 0.42; glass(g, w - 0.6, D, at(g) - 0.3, at(w) - 0.35, 3); for (let i = 0; i < fl; i++) rkhWin(K, 0, D - 0.05, 0.9, g - 0.8, P + i * H + 0.9, Math.min(P + (i + 1) * H - 0.6, at(0.9) - 0.3), 2); rkhStack(K, w * 0.55, w * 0.55 + 1.2, 4.6, 5.8, at(w * 0.5), hi, hi + 1, 0); rkhDeck(K, 0.3, w - 0.1, D, "boards", K.wood); rkhRest(K, -1, 0.2, D, n1);
  } else if (v === 3) {   // two slopes, one tucked under the other, with a strip of glass between
    const m = w * 0.56, a = top - 0.3, b = top + 2.3, e = Math.max(P + 2.4, top - 0.5), f = top + 1; for (const [n, k] of [[D, 1], [n1, -1]]) { sbSlope(K.F, [0.2, -n, P], [m, -n, P], [m, -n, b], [0.2, -n, a], [0, k, 0], c); sbSlope(K.F, [m, -n, P], [w - 0.2, -n, P], [w - 0.2, -n, e], [m, -n, f], [0, k, 0], shade(c, 0.9)); }
    rkhBox(K, 0.2, m, D, n1, P, a, c, "l"); rkhBox(K, m, w - 0.2, D, n1, P, e, c, "r"); rkhGlass(K, [m, n1], [m, D], f - 0.4, b, b, 3, [1, 0]);
    roof([[-0.4, D - 1.2, a - 0.35], [m + 0.6, D - 1.2, b + 0.3], [m + 0.6, n1 + 0.3, b + 0.3], [-0.4, n1 + 0.3, a - 0.35]], "01", "2"); roof([[w + 0.4, D - 0.8, e - 0.2], [m, D - 0.8, f], [m, n1 + 0.3, f], [w + 0.4, n1 + 0.3, e - 0.2]], "02", "13");
    glass(m * 0.3, m - 0.35, D, a + (b - a) * 0.3 - 0.2, b - 0.35, 2); rkhWin(K, 0, D - 0.05, m + 0.7, w - 0.9, P + 0.4, P + 2.2, 3); if (fl > 1) rkhWin(K, 0, D - 0.05, m + 0.7, w - 0.9, P + H + 0.8, Math.min(e - 0.3, P + 2 * H - 0.7), 3); rkhStack(K, m + 0.9, m + 2, 3.4, 4.8, e, f, b + 0.8, 0); rkhDeck(K, 0.1, w - 0.1, D, "bars", K.frame); rkhRest(K, 0.2, 0.2, D, n1);
  } else {   // a valley in the roof between two rising wings, over a chimney's shoulder
    const m = w * 0.4, lo = Math.max(P + 2.5, top - 0.3), a = top + 1.1, b = top + 1.9; for (const [n, k] of [[D, 1], [n1, -1]]) { sbSlope(K.F, [0.2, -n, P], [m, -n, P], [m, -n, lo], [0.2, -n, a], [0, k, 0], c); sbSlope(K.F, [m, -n, P], [w - 0.2, -n, P], [w - 0.2, -n, b], [m, -n, lo], [0, k, 0], c); } rkhBox(K, 0.2, w - 0.2, D, n1, P, a, c, "l"); rkhBox(K, 0.2, w - 0.2, D, n1, P, b, c, "r");
    roof([[-0.55, D - 1.4, a + 0.25], [m, D - 1.4, lo], [m, n1 + 0.3, lo], [-0.55, n1 + 0.3, a + 0.25]], "03", "2"); roof([[w + 0.55, D - 1.4, b + 0.25], [m, D - 1.4, lo], [m, n1 + 0.3, lo], [w + 0.55, n1 + 0.3, b + 0.25]], "03", "2"); glass(m + 0.4, w - 0.6, D, lo - 0.05, b - 0.35, 3); rkhWin(K, 0, D - 0.05, 0.8, m - 1.3, P + 0.9, lo - 0.6, 2);
    rkhStack(K, m - 0.75, m + 0.35, D - 0.75, D + 0.9, 0.2, P + 1.6, b + 0.7, 0.12); rkhDeck(K, 0.1, w - 0.1, D, "slats", K.wood, 4); rkhRest(K, 0.2, 0.2, D, n1);
  }
}
// 5: a long house of shingles with dormers, on a high base of stone.
function rkhShingle(K: RkhKit) {
  const { w, d, P, top, H, fl, v } = K, n1 = d - 0.1, c = K.wall, t = rkhLum(c) > 0.7 ? 0x5a6a58 : K.pale, D = 1.5, up = Math.max(1, fl - 1) * H + P;   // (the top storey is in the roof)
  const body = (p0: number, p1: number, a: number, y1: number) => { rkhBox(K, p0, p1, a, n1, P, y1, c); rkhFine(K, () => { for (let y = P + 0.55; y < y1 - 0.15; y += 0.7) sbQ(K.F, p0, p1, 0.02 - a, y, y + 0.1, shade(c, 0.8)); rkhBox(K, p0 - 0.03, p1 + 0.03, a - 0.05, a + 0.1, y1 - 0.24, y1, t, "flr"); }); };
  const wins = (p0: number, p1: number, a: number, n: number, y0: number, y1: number, k = 0.34, big = 3) => { for (let i = 0; i < n; i++) { const m = p0 + (p1 - p0) * (i + 0.5) / n, h = (p1 - p0) / n * k; rkhWin(K, 0, a - 0.03, m - h, m + h, y0, y1, big, t, t); } };
  // A dormer over p0..p1 whose front stands at n, from y0 to y1, under a gable or (`flat`) a roof that slopes back up.
  const dormer = (p0: number, p1: number, n: number, y0: number, y1: number, deep: number, flat = false, ridge = 99) => { rkhBox(K, p0, p1, n, n + deep, y0, y1, c, "flr"); rkhWin(K, 0, n - 0.02, p0 + 0.3, p1 - 0.3, y0 + 0.35, y1 - 0.22, flat ? 4 : 2, t, t); if (flat) rkhSlab(K, [[p0 - 0.25, n - 0.45, y1 - 0.08], [p1 + 0.25, n - 0.45, y1 - 0.08], [p1 + 0.25, n + deep + 0.5, y1 + 0.55], [p0 - 0.25, n + deep + 0.5, y1 + 0.55]], 0.16, shade(K.roof, 1.1), "0", "13"); else rkhGable(K, p0, p1, n, n + deep, y1, Math.min((p1 - p0) * 0.42, ridge - y1), { e: 0.2, f: 0.3, b: 0, th: 0.14 }); };   // (a gable's ridge ends inside the roof behind it, under `ridge`)
  rkhBase(K, (["batter", "cave", "cave", "beds", "batter"] as const)[v], 1.7);
  if (v === 0) {   // the roof sweeps down over a porch the length of the house, and one wide dormer looks out of it
    const y = up, r = 3.5, m = (D + n1) / 2 + 0.4; body(0.25, w - 0.25, D + 0.3, y); rkhRidge(K, 0.25, w - 0.25, D + 0.3, n1, y, r, m, 1.6, 0.35, 0.35, K.roof, c); wins(0.4, w - 0.4, D + 0.3, 2, P + 0.25, P + H - 0.65, 0.36, 4); if (fl > 2) wins(0.4, w - 0.4, D + 0.3, 3, P + H + 0.8, up - 0.6);
    const e = y - 1.35 * r / (m - D - 0.3); for (const p of [0.15, w * 0.36, w * 0.64, w - 0.4]) rkhSlim(K, p, p + 0.25, 0.42, 0.67, P, e + 0.1, t, "", "fblr"); rkhCeil(K, 0.3, w - 0.3, 0.6, D + 0.2, e + 0.1, shade(RKH_SOFFIT, 0.9)); rkhFine(K, () => { for (const [p, k] of [[0.26, -1], [w - 0.26, 1]]) sbTri(K.F, [p, -0.45 - 0.1 * (m - D - 0.3) / r, e + 0.1], [p, -D - 0.3, e + 0.1], [p, -D - 0.3, y], [k, 0, 0], shade(c, 0.9)); }); dormer(w * 0.26, w * 0.74, D + 0.5, y + 0.2, y + 2, 2.6, true); rkhStack(K, w * 0.8, w * 0.8 + 1, 4.6, 5.8, y + 1.5, y + 2, y + r + 1.1, 0); rkhDeck(K, 0.1, w - 0.1, D + 0.3, "boards", t); rkhRest(K, 0.25, 0.25, D + 0.3, n1, P, Math.max(1, fl - 1));
  } else if (v === 1 || v === 2) {   // a roof of two slopes a side: with dormers along the front, or its end to the valley
    const y = up, r1 = 2.3, r2 = 1.25, k = 0.27, side = v === 1; body(0.25, w - 0.25, D, y); wins(0.4, w - 0.4, D, side ? 3 : 2, P + (side ? 0.8 : 0.3), P + H - 0.65, 0.34, side ? 3 : 4); if (fl > 2) wins(0.4, w - 0.4, D, 3, P + H + 0.8, up - 0.6);
    if (side) {
      const L = n1 - D, a = D + L * k, b = n1 - L * k, m = (D + n1) / 2; for (const [n, x, q] of [[D - 0.4, a, 1.05], [n1 + 0.35, b, 0.93]] as const) { rkhSlab(K, [[-0.1, n, y - 0.25], [w + 0.1, n, y - 0.25], [w + 0.1, x, y + r1], [-0.1, x, y + r1]], 0.2, shade(K.roof, q), "0", "13"); rkhSlab(K, [[-0.1, x, y + r1], [w + 0.1, x, y + r1], [w + 0.1, m, y + r1 + r2], [-0.1, m, y + r1 + r2]], 0.2, shade(K.roof, q * 1.08), "", "13"); }
      for (const [p, q] of [[0.25, -1], [w - 0.25, 1]]) { sbSlope(K.F, [p, -D, y], [p, -n1, y], [p, -b, y + r1], [p, -a, y + r1], [q, 0, 0], c); sbTri(K.F, [p, -a, y + r1], [p, -b, y + r1], [p, -m, y + r1 + r2], [q, 0, 0], c); } for (const m of [0.24, 0.76]) dormer(w * m - 0.95, w * m + 0.95, D + 0.1, y + 0.1, y + 1.75, 2.7); rkhStack(K, w / 2 - 0.65, w / 2 + 0.65, m, m + 1.1, y + 2.4, y + 3, y + r1 + r2 + 1.1, 0); rkhDeck(K, 0.4, w - 0.4, D, "bars", t);
    } else {
      const L = w - 0.5, a = 0.25 + L * k * 0.8, b = w - a, m = w / 2, f = D - 1; for (const [p, x, q] of [[-0.1, a, 1.05], [w + 0.1, b, 0.95]] as const) { rkhSlab(K, [[p, f, y - 0.25], [x, f, y + r1], [x, n1 + 0.3, y + r1], [p, n1 + 0.3, y - 0.25]], 0.22, shade(K.roof, q), "02", "3"); rkhSlab(K, [[x, f, y + r1], [m, f - 0.5, y + r1 + r2], [m, n1 + 0.3, y + r1 + r2], [x, n1 + 0.3, y + r1]], 0.22, shade(K.roof, q * 1.08), "0", "2"); }
      for (const [n, q] of [[D, 1], [n1, -1]]) { sbSlope(K.F, [0.25, -n, y], [w - 0.25, -n, y], [b, -n, y + r1], [a, -n, y + r1], [0, q, 0], c); sbTri(K.F, [a, -n, y + r1], [b, -n, y + r1], [m, -n, y + r1 + r2], [0, q, 0], c); } rkhWin(K, 0, D - 0.03, m - 1.7, m + 1.7, y + 0.3, y + 1.95, 5, t, 0); rkhDeck(K, m - 2.3, m + 2.3, D, "boards", t, 0, y, -0.45); rkhDeck(K, 0.1, w - 0.1, D, "boards", t); rkhStack(K, b - 0.5, b + 0.6, 4.4, 5.7, y + 1, y + r1, y + r1 + r2 + 0.9, 0);
    } rkhRest(K, 0.25, 0.25, D, n1, P, Math.max(1, fl - 1));
  } else if (v === 3) {   // a corner tower with a pointed cap beside a long roof
    const y = up, m = (D + n1) / 2 + 0.3, r = 3, x = w - 1.65, z = 1.75, R = 1.55, ty = top + (fl > 1 ? 0.3 : 1.1); body(0.25, w - 0.5, D + 0.5, y); rkhRidge(K, 0.25, w - 0.5, D + 0.5, n1, y, r, m, 0.7, 0.35, 0.3, K.roof, c); wins(0.4, w - 3.2, D + 0.5, 2, P + 0.3, P + H - 0.65, 0.36, 3); if (fl > 2) wins(0.4, w - 3.2, D + 0.5, 2, P + H + 0.8, up - 0.6); dormer(w * 0.18, w * 0.48, D + 0.6, y + 0.2, y + 1.8, m - D - 0.6, false, y + r - 0.05);
    const N = 8, at = (i: number, q: number, h: number): SbP3 => { const a = (i + 0.5) / N * Math.PI * 2; return [x + Math.cos(a) * q, -z + Math.sin(a) * q, h]; }; for (let i = 0; i < N; i++) { const a = (i + 1) / N * Math.PI * 2, h: SbP3 = [Math.cos(a), Math.sin(a), 0], j = i + 1, face = Math.sin(a) > -0.3; if (face || Math.cos(a) > 0.5) sbSlope(K.F, at(i, R, P - 0.02), at(j, R, P - 0.02), at(j, R, ty), at(i, R, ty), h, c); else sbSlope(K.F, at(i, R, y), at(j, R, y), at(j, R, ty), at(i, R, ty), h, c);
      sbTri(K.F, at(i, R + 0.35, ty - 0.12), at(j, R + 0.35, ty - 0.12), [x, -z, ty + 2.9], [h[0], h[1], 0.5], shade(K.roof, 0.96 + 0.05 * (i % 3))); rkhFine(K, () => sbTri(K.F, at(i, R + 0.35, ty - 0.12), at(j, R + 0.35, ty - 0.12), [x, -z, ty - 0.12], [0, 0, -1], shade(K.roof, 0.5)));
      if (Math.sin(a) > 0.3) { const p = at(i, R, 0), q = at(j, R, 0), mix = (u: number): [number, number] => [p[0] + (q[0] - p[0]) * u + h[0] * 0.03, -(p[1] + (q[1] - p[1]) * u) - h[1] * 0.03]; rkhGlass(K, mix(0.14), mix(0.86), P + 0.7, P + H - 0.6, P + H - 0.6, 1, [h[0], -h[1]], 0, t); if (ty > P + H + 1.6) rkhGlass(K, mix(0.14), mix(0.86), ty - 1.75, ty - 0.45, ty - 0.45, 1, [h[0], -h[1]], 0, t); for (const [y0, y1] of [[P + 0.42, P + 0.7], [P + H - 0.6, P + H - 0.36], [ty - 0.45, ty - 0.2]]) rkhFine(K, () => sbSlope(K.F, at(i, R + 0.06, y0), at(j, R + 0.06, y0), at(j, R + 0.06, y1), at(i, R + 0.06, y1), h, t)); } }
    rkhStack(K, w * 0.1, w * 0.1 + 1.1, 4.6, 5.8, y + 1.4, y + 2, y + r + 1, 0); rkhDeck(K, 0.1, w - 3.1, D + 0.5, "bars", t); rkhRest(K, 0.25, 0.5, D + 0.5, n1, P, Math.max(1, fl - 1));
  } else {   // a skirt of roof all round, and a smaller storey under a hip above it
    const y = up, x = 1.5, y2 = y + 2.5; body(0.3, w - 0.3, D, y); wins(0.4, w - 0.4, D, 2, P + 0.25, P + H - 0.65, 0.4, 5); if (fl > 2) wins(0.4, w - 0.4, D, 3, P + H + 0.8, up - 0.6); const e = 0.9, a = -0.45, b = w + 0.45, f = D - e, g = n1 + 0.4;
    rkhSlab(K, [[a, f, y - 0.3], [b, f, y - 0.3], [w - x, D + 1.2, y + 0.75], [x, D + 1.2, y + 0.75]], 0.18, shade(K.roof, 1.05), "0", ""); rkhSlab(K, [[a, g, y - 0.3], [b, g, y - 0.3], [w - x, n1 - 1, y + 0.75], [x, n1 - 1, y + 0.75]], 0.18, shade(K.roof, 0.92), "0", ""); rkhSlab(K, [[a, f, y - 0.3], [x, D + 1.2, y + 0.75], [x, n1 - 1, y + 0.75], [a, g, y - 0.3]], 0.18, K.roof, "3", ""); rkhSlab(K, [[b, f, y - 0.3], [w - x, D + 1.2, y + 0.75], [w - x, n1 - 1, y + 0.75], [b, g, y - 0.3]], 0.18, K.roof, "3", "");
    rkhBox(K, x, w - x, D + 1.2, n1 - 1, y + 0.6, y2, c); rkhWin(K, 0, D + 1.17, x + 0.4, w - x - 0.4, y + 1.15, y2 - 0.25, 7, t, 0); rkhWin(K, 1, x, D + 2, n1 - 1.8, y + 1.15, y2 - 0.25, 3, t); rkhWin(K, 2, x, D + 2, n1 - 1.8, y + 1.15, y2 - 0.25, 3, t); rkhHip(K, x, w - x, D + 1.2, n1 - 1, y2 - 0.05, 1.5, 0.7, w * 0.35); rkhStack(K, w * 0.68, w * 0.68 + 1.1, 4.4, 5.6, y2, y2, y2 + 2.5, 0); rkhDeck(K, 0.1, w - 0.1, D, "slats", t); rkhRest(K, 0.3, 0.3, D, n1, P, Math.max(1, fl - 1));
  }
}
// A wall of stone in wire baskets on a side: courses in two tones, and loose stones behind the wire near by.
function rkhCrates(K: RkhKit, side: number, pos: number, t0: number, t1: number, y0: number, y1: number, c: number, key: number) {
  const F = rkhSide(K, side, pos), rows = Math.max(1, Math.round((y1 - y0) / 0.95)), h = (y1 - y0) / rows, cols = Math.max(1, Math.round((t1 - t0) / 1.7));
  rkhFine(K, () => { for (let i = side ? 1 : 0; i < rows; i += side ? 2 : 1) { sbQ(F, t0, t1, 0.03 + (i % 2) * 0.04, y0 + h * i + 0.04, y0 + h * (i + 1) - 0.02, shade(c, i % 2 ? 1.1 : 0.94)); if (side === 0 || side === 3) for (let j = 0; j < cols; j++) { const p = t0 + (t1 - t0) * (j + 0.12) / cols, q = t0 + (t1 - t0) * (j + 0.88) / cols, k = hash2(i * 7 + key, j, K.seed, 12); if (k < 0.36) sbQ(F, p + (q - p) * k, q, 0.085, y0 + h * (i + 0.2), y0 + h * (i + 0.5 + 0.4 * k), shade(lerpColor(c, 0xa86a4c, 0.8 * k), 0.75 + 0.6 * k)); } } for (let j = 1; j < cols; j++) { const t = t0 + (t1 - t0) * j / cols; sbQ(F, t - 0.03, t + 0.03, 0.095, y0, y1, 0x5a544e); } });
}
// 6: a house of stone in wire baskets and timber slats, with grass on its roof.
function rkhBasket(K: RkhKit) {
  const { w, d, P, top, H, fl, v } = K, D = 1.4, n1 = d - 0.1, c = K.stone, rust = 0x9a5230, wood = rkhLum(K.wood) < 0.32 ? lerpColor(K.wood, 0xb07a48, 0.55) : K.wood, green = lerpColor(RKH_GREEN[Math.floor(K.M(10) * 3)], 0xb0a468, 0.2);
  const crate = (p0: number, p1: number, a: number, b: number, y0: number, y1: number, key: number, parts = "fblrt") => { rkhBox(K, p0, p1, a, b, y0, y1, c, parts, shade(c, 1.12)); rkhCrates(K, 0, a, p0, p1, y0, y1, c, key); if (parts.includes("l")) rkhCrates(K, 1, p0, a, b, y0, y1, c, key + 1); if (parts.includes("r")) rkhCrates(K, 2, w - p1, a, b, y0, y1, c, key + 2); };
  const slats = (p0: number, p1: number, n: number, y0: number, y1: number, col = wood) => { rkhBox(K, p0, p1, n - 0.03, n, y0, y1, shade(col, 0.62), "f"); rkhFine(K, () => { const m = Math.max(3, Math.round((p1 - p0) / 0.6)), x = (p1 - p0) / m; for (let i = 0; i < m; i++) sbQ(K.F, p0 + x * (i + 0.12), p0 + x * (i + 0.8), 0.12 - n, y0, y1, shade(col, 0.92 + 0.16 * hash2(i, K.seed, 4, 4))); }); };
  const garden = (p0: number, p1: number, a: number, b: number, y: number, count = 5, key = 60) => { rkhSlim(K, p0, p1, a, b, y - 0.3, y, rust, "flrt", "bu", green); rkhTufts(K, p0 + 0.4, p1 - 0.4, a + 0.4, b - 0.6, y, count, key); };
  const gl = (p0: number, p1: number, n: number, y0: number, y1: number, k = 1.3) => rkhGlass(K, [p0, n - 0.05], [p1, n - 0.05], y0, y1, y1, Math.max(2, Math.round((p1 - p0) / k)), [0, -1], 0, rust);
  rkhBase(K, "crates"); K.proud = v === 0 || v === 2 ? [0.1, 0] : [0.1, 0.1];
  if (v === 0) {   // a low block of baskets with a garden on it, and a tall one of slats standing forward
    const q = w * 0.48, lo = P + H, hi = Math.max(top, P + H + 1.1); crate(0.15, q, D + 0.7, n1, P, lo - 0.25, 70, "fblr"); rkhWin(K, 0, D + 0.58, 0.9, q - 0.8, P + 0.6, lo - 0.75, 3, rust); garden(-0.35, q, D - 0.4, n1 + 0.25, lo + 0.05); rkhCeil(K, 0, q, D - 0.3, D + 0.6, lo - 0.26);
    rkhBox(K, q, w - 0.15, 0.7, n1, P, hi, wood, "fblr"); slats(q, w - 0.15, 0.7, P, hi); gl(q + 0.6, w - 0.8, 0.52, P + 0.3, P + H - 0.5); for (let i = 1; i < fl; i++) gl(q + 1.2, w - 1.5, 0.52, P + i * H + 0.7, P + (i + 1) * H - 0.6); garden(q - 0.3, w + 0.15, 0.1, n1 + 0.2, hi + 0.3, 5, 61); rkhStack(K, q - 1.1, q - 0.05, 4, 5.2, lo, lo, hi + 1.3, 0); rkhDeck(K, 0.1, q, D + 0.7, "bars", rust); rkhRest(K, 0.15, 0.15, D + 0.7, n1, P, 1);
  } else if (v === 1) {   // two thick walls of baskets like bookends, and glass and screens between them
    const x = 1, hi = top + 0.55; rkhBox(K, x, w - x, D, n1, P, top - 0.2, wood, "f"); rkhBox(K, x, w - x, D, n1, P, top + 0.32, wood, "b"); crate(0.08, x, 0.35, n1, P, hi, 70); crate(w - x, w - 0.08, 0.35, n1, P, hi + 0.7, 74); for (let i = 0; i < fl; i++) { const y = P + i * H, k = i % 2 ? w * 0.36 : w * 0.62; if (i % 2) { slats(x, k, D - 0.35, y + 0.1, y + H - 0.35); gl(k, w - x, D, y + 0.15, y + H - 0.4); } else { gl(x, k, D, y + 0.15, y + H - 0.4); slats(k, w - x, D - 0.35, y + 0.1, y + H - 0.35); } if (i) rkhBox(K, x, w - x, D - 0.5, D, y - 0.25, y + 0.06, rust, "ftu"); }
    rkhSlab(K, [[x, D - 1.2, top - 0.35], [w - x, D - 1.2, top - 0.35], [w - x, n1 + 0.2, top + 0.35], [x, n1 + 0.2, top + 0.35]], 0.26, green, "0", "2", RKH_SOFFIT); rkhTufts(K, x + 0.4, w - x - 0.4, 2.5, 6, top + 0.15, 6); rkhDeck(K, x, w - x, D, "bars", rust); rkhRest(K, 0.08, 0.08, 0.35, n1);
  } else if (v === 2) {   // terraces of baskets that step up the hill, each with a hedge of grass
    const rows = Math.max(2, fl), h = fl > 1 ? H : 2.55; for (let i = 0; i < rows; i++) { const n = 0.8 + i * (rows > 2 ? 1.2 : 1.7), y = P + i * h, a = i % 2 ? 1 : 0.15, b = i % 2 ? w - 0.15 : w - 0.15 - 0.6 * Math.min(i, 1), y1 = y + h - 0.25; crate(a, a + 1.1 + 0.5 * i, n, n1, y, y1, 70 + 4 * i, "flr"); rkhBox(K, a, b, n + 0.3, n1, y, y1, wood, "fbr"); gl(a + 1.1 + 0.5 * i, b - 1.8, n + 0.28, y + (i ? 0.7 : 0.15), y1 - 0.1); slats(b - 1.8, b, n + 0.15, y, y1); garden(a - 0.4, b + 0.3, n - 0.75, n1 + 0.2, y1 + 0.25, 5, 60 + i); }
    rkhStack(K, w * 0.55, w * 0.55 + 1.1, 5.4, 6.6, P + rows * h, P + rows * h, P + rows * h + 1.3, 0); rkhDeck(K, 0.1, w - 0.1, 1.1, "none", rust); rkhRest(K, 0.15, 0.15, 0.8, n1, P, 1);
  } else if (v === 3) {   // a deep frame of rusted steel round the view, pushed out of a block of baskets
    const a = w * 0.3, b = w - 0.25, f = K.out ? -0.75 : 0.2, y0 = fl > 1 ? P + H - 0.1 : P + 0.05, y1 = Math.max(top + 0.2, y0 + 2.9); crate(0.15, w - 0.15, D + 0.4, n1, P, top - 0.2, 70, "fblr"); garden(-0.2, w + 0.2, D - 0.2, n1 + 0.25, top + 0.1, 5);
    rkhBox(K, a, b, f, D + 1.6, y0, y1, rust, "lrtu", shade(rust, 1.1)); for (const [p, q, u, t] of [[a, a + 0.28, y0, y1], [b - 0.28, b, y0, y1], [a + 0.28, b - 0.28, y0, y0 + 0.28], [a + 0.28, b - 0.28, y1 - 0.28, y1]]) sbQ(K.F, p, q, -f, u, t, shade(rust, 1.12)); sbFlat(K.F, a + 0.28, b - 0.28, -f - 0.75, -f, y0 + 0.28, shade(rust, 1.1)); gl(a + 0.28, b - 0.28, f + 0.75, y0 + 0.28, y1 - 0.28, 1.6); rkhFine(K, () => { rkhBox(K, a + 0.27, a + 0.29, f, f + 0.8, y0 + 0.28, y1 - 0.28, shade(rust, 0.7), "r"); rkhBox(K, b - 0.29, b - 0.27, f, f + 0.8, y0 + 0.28, y1 - 0.28, shade(rust, 0.7), "l"); }); rkhCeil(K, a + 0.28, b - 0.28, f + 0.05, f + 0.75, y1 - 0.29);
    if (fl > 1) for (let i = 0; i < fl - 1; i++) { gl(a + 0.3, b - 0.3, D + 0.36, P + i * H + 0.15, P + (i + 1) * H - 0.5); } rkhWin(K, 0, D + 0.28, 0.7, a - 0.6, P + 1, P + 2.3, 1, rust); rkhStack(K, 0.9, 2, 4, 5.3, top, top, y1 + 1.1, 0); rkhDeck(K, 0.1, w - 0.1, D + 0.4, "bars", rust, 0, P, fl > 1 ? K.out : 0); rkhRest(K, 0.15, 0.15, D + 0.4, n1, P, 1);
  } else {   // a wedge of grass that comes out of the hill and rises to the view
    const yb = P + 2.75, yf = top + 0.9; for (const p of [0.12, w - 0.72]) { rkhBox(K, p, p + 0.6, 0.55, n1, P, yb, c, "fblr"); for (const [q, k] of [[p, -1], [p + 0.6, 1]]) sbTri(K.F, [q, -0.55, yb], [q, -n1, yb], [q, -0.55, yf], [k, 0, 0], c); sbQ(K.F, p, p + 0.6, -0.55, yb, yf, c); rkhCrates(K, 0, 0.55, p, p + 0.6, P, yf - 0.1, c, 70); rkhCrates(K, p < 1 ? 1 : 2, 0.12, 0.55, n1, P, yb, c, 72); }
    rkhBox(K, 0.72, w - 0.72, D, n1, P, yb, wood, "b"); rkhBox(K, 0.7, w - 0.7, D, D + 0.1, P, yf - 0.2, wood, "f"); gl(0.75, w * 0.66, D, P + 0.15, yf - 0.4, 1.5); slats(w * 0.66, w - 0.72, D - 0.15, P, yf - 0.3); for (let i = 1; i < fl; i++) rkhBox(K, 0.72, w * 0.66, D - 0.3, D, P + i * H - 0.2, P + i * H + 0.1, rust, "ftu");
    const s = (yf - yb) / (n1 - 0.55), n = -0.75; rkhSlab(K, [[-0.15, n, yf + (0.55 - n) * s], [w + 0.15, n, yf + (0.55 - n) * s], [w + 0.15, n1 + 0.3, yb - 0.3 * s], [-0.15, n1 + 0.3, yb - 0.3 * s]], 0.3, green, "02", "13", RKH_SOFFIT); rkhFine(K, () => { for (let i = 0; i < 3; i++) rkhTufts(K, 0.8, w - 0.8, 1.2 + i * 2.2, 1.4 + i * 2.2, yf + (0.55 - 1.3 - i * 2.2) * s + 0.27, 3, 60 + i); });
    rkhStack(K, w * 0.7, w * 0.7 + 1.1, 3.4, 4.6, yb, yb, yf + 1.4, 0); rkhDeck(K, 0.1, w - 0.1, D, "slats", wood); rkhRest(K, 0.12, 0.12, 1.5, n1, P, 1);
  }
}
// 7: a house among boulders, with a chimney as big as they are.
function rkhBoulder(K: RkhKit) {
  const { w, d, P, top, H, fl, v } = K, D = 1.7, n1 = d - 0.1, rock = lerpColor(K.stone, 0xb06a48, 0.45), c = K.stone, L = lerpColor(K.stone, 0xd8c4a0, 0.4), gl = (p0: number, p1: number, n: number, y0: number, y1: number, k = 1.7) => rkhGlass(K, [p0, n - 0.12], [p1, n - 0.12], y0, y1, y1, Math.max(2, Math.round((p1 - p0) / k)), [0, -1]);
  rkhBase(K, "posts", 1.8, shade(c, 0.96)); if (v === 0 || v === 3) K.head = 0.8;
  // Rocks at the front's foot, clear of the door; `up` is how high the big one at the far end reaches over the floor.
  const rocks = (big: number, up: number) => { rkhRock(K, w - big * 0.95, big * 0.8 + 0.1, 0, big, big * 0.85, P + up, rock, 80); if (K.dn > 2.7) rkhFine(K, () => rkhRock(K, 0.85, 0.95, 0, 0.95, 0.9, Math.max(0.9, P * 0.6), shade(rock, 0.94), 81)); };
  if (v === 0) {   // a slab roof that rests on a boulder, over glass
    rkhStone(K, 0.3, w - 1.4, D + 0.3, n1, P, top - 0.35, c, 50); rkhBox(K, w - 1.4, w - 0.3, D + 1.6, n1, P, top - 0.35, c, "fbr"); for (let i = 0; i < fl; i++) gl(0.8, w - 2.6, D + 0.3, P + i * H + (i ? 0.8 : 0.15), P + (i + 1) * H - 0.5); rocks(Math.min(1.9, w * 0.19), top - P - 0.3); rkhLedge(K, -0.8, w + 0.5, 0.1, n1 + 0.3, top + 0.05, 0.42, L, shade(L, 1.06), 1.7);
    rkhStack(K, w * 0.22, w * 0.22 + 2.1, 3.6, 5.1, top, top + 0.9, top + 2, 0.3, rock); rkhDeck(K, 0.1, w - 2.9, D + 0.3, "stone", c); rkhRest(K, 0.3, 0.3, D + 0.3, n1);
  } else if (v === 1) {   // a great leaning chimney in front, and a low roof on either side of it
    const m = Math.min(w - 2.8, Math.max(K.dn + 1.35, w * 0.52)), e = 1.05; rkhStone(K, 0.2, w - 0.2, D, n1, P, top, c, 50); rkhHip(K, 0.2, w - 0.2, D, n1, top, 2.1, 0.8, w * 0.45); const st = (y0: number, y1: number, a: number, b: number, f: number, g: number, col: number, z = 3.2) => { const q = (k: number, n: number, y: number, x: number): SbP3 => [m + e + k * x, -n, y]; sbSlope(K.F, q(-1, f, y0, a), q(1, f, y0, a), q(1, g, y1, b), q(-1, g, y1, b), [0, 1, 0], col); if (y1 > top) sbSlope(K.F, q(-1, z, y0, a), q(1, z, y0, a), q(1, z, y1, b), q(-1, z, y1, b), [0, -1, 0], shade(col, 0.95)); for (const k of [-1, 1]) sbSlope(K.F, q(k, f, y0, a), q(k, z, y0, a), q(k, z, y1, b), q(k, g, y1, b), [k, 0, 0], shade(col, 0.95)); };
    const y1 = top + 3.3; for (let i = 0; i < 5; i++) { const u = i / 5, t = (i + 1) / 5, x = (k: number) => 1.55 - 0.85 * k ** 0.8, f = (k: number) => 0.2 + 0.95 * k; st(y1 * u - (i === 2 || i === 4 ? 0.3 : 0), y1 * t + (i === 0 || i === 2 ? 0.3 : 0), x(u) + 0.07 * (i % 2), x(t) + 0.07 * (i % 2), f(u) - 0.07 * (i % 2), f(t) - 0.07 * (i % 2), shade(lerpColor(rock, i % 2 ? 0xe0cba4 : c, 0.25 + 0.4 * hash2(i, K.seed, 8, 8)), 0.86 + 0.26 * hash2(i, K.seed, 9, 8)), 3.2 + 0.07 * (i % 2)); } rkhSlim(K, m + e - 0.85, m + e + 0.85, 1, 3.35, y1, y1 + 0.25, L, "ft", "blru");
    for (let i = 0; i < fl; i++) { const y = P + i * H; if (m + e - 1.7 > 1.8) gl(0.7, m + e - 1.6, D, y + (i ? 0.8 : 0.2), y + H - 0.55); if (w - m - e > 2.6) gl(m + e + 1.6, w - 0.6, D, y + (i ? 0.8 : 0.2), y + H - 0.55); } rkhDeck(K, 0.1, m + e - 1.45, D, "bars", K.wood); if (w - m - e > 2) rkhDeck(K, m + e + 1.45, w - 0.1, D, "bars", K.wood); rkhRest(K, 0.2, 0.2, D, n1);
  } else if (v === 2) {   // a cabin of glass and timber perched on rocks
    rkhBox(K, 0.6, w - 0.6, D - 0.2, n1, P, top, K.wood); for (let i = 0; i < fl; i++) { const y = P + i * H; gl(0.65, w - 0.65, D - 0.2, y + 0.15, y + H - 0.4, 1.7); rkhFine(K, () => rkhBox(K, 0.64, w - 0.64, D - 0.38, D - 0.2, y + 0.15, y + H - 0.4, K.frame, "lr")); if (i) rkhBox(K, 0.5, w - 0.5, D - 0.5, D - 0.2, y - 0.25, y + 0.1, L, "flrtu"); } rkhSlab(K, [[-0.4, -0.55, top + 0.15], [w + 0.4, -0.55, top + 0.15], [w + 0.4, n1 + 0.35, top + 0.95], [-0.4, n1 + 0.35, top + 0.95]], 0.32, K.roof, "02", "13", RKH_SOFFIT);
    sbWall(K.F, 0.6, -n1, w - 0.6, -n1, 0, -1, top, top + 0.93, shade(K.wood, 0.95)); for (const [p, k] of [[0.6, -1], [w - 0.6, 1]]) sbTri(K.F, [p, -D + 0.2, top], [p, -n1, top], [p, -n1, top + 0.92], [k, 0, 0], K.wood); const h = Math.max(0.7, P - 0.35); rkhRock(K, w - 1.6, 1.25, 0, 1.55, 1.2, h, rock, 80); rkhFine(K, () => rkhRock(K, w * 0.5 + 1.75, 1, 0, 0.95, 0.85, h * 0.6, shade(rock, 0.92), 82)); if (K.dn > 2.7) rkhFine(K, () => rkhRock(K, 1.2, 1.2, 0, 1.15, 1.1, h, shade(rock, 1.05), 81));
    rkhStack(K, w - 1.9, w - 0.05, 3.2, 5, P, P + H * 0.6, top + 2.3, 0.3, rock); rkhDeck(K, 0.1, w - 0.1, D - 0.2, "bars", K.frame); rkhRest(K, 0.6, -1, D - 0.2, n1);
  } else if (v === 3) {   // two slabs at two heights, wedged on either side of a boulder that comes up through the house
    const m = Math.min(w - 3.1, w * 0.6), lo = Math.max(P + 2.6, top - 0.5), hi = top + 0.9; rkhStone(K, 0.2, m, D + 0.2, n1, P, hi - 0.35, c, 50); rkhStone(K, m, w - 0.2, D + 0.9, n1, P, lo - 0.35, shade(c, 0.94), 53, "fbr"); for (let i = 0; i < fl; i++) { gl(0.7, m - 1, D + 0.2, P + i * H + (i ? 0.8 : 0.15), i === fl - 1 ? hi - 0.5 : P + (i + 1) * H - 0.5); gl(m + 1.3, w - 0.6, D + 0.9, P + i * H + 0.8, Math.min(lo - 0.65, P + (i + 1) * H - 0.6)); }
    rkhLedge(K, m, w + 0.8, 0, n1 + 0.2, lo, 0.38, L, lerpColor(L, RKH_GREEN[1], 0.5), 1.6); rkhLedge(K, -0.8, m + 0.5, -0.4, n1 + 0.3, hi, 0.42, L, shade(L, 1.06), 1.9); rkhRock(K, m + 0.35, 1.35, 0, 1.35, 1.2, lo - 0.3, rock, 80); rkhStack(K, m - 0.7, m + 0.6, 4.2, 5.6, lo, hi, hi + 1.8, 0, rock); rkhDeck(K, 0.1, m - 1.1, D + 0.2, "boards", K.wood); rkhDeck(K, m + 1.7, w - 0.1, D + 0.9, "boards", K.wood); const at = K.up < w / 2 ? K.up + 2.8 : K.up - 1.4; K.under = (side) => (side === 2 || (side === 3 && at > m) ? lo - 0.75 : hi); rkhRest(K, 0.2, 0.2, D + 0.9, n1);
  } else {   // a low gable of heavy timber between a boulder and a chimney
    const q = w - 1.9, r = q * 0.3; rkhStone(K, 0.2, q, D + 0.2, n1, P, top, c, 50); rkhBox(K, q, w - 0.3, D + 1.7, n1, P, P + H - 0.3, c, "fbr"); rkhLedge(K, q, w + 0.3, D + 0.7, n1 + 0.2, P + H, 0.35, L); rkhGable(K, 0.2, q, D + 0.2, n1, top, r, { f: 1.8, e: 0.7, th: 0.34, ends: K.wood, under: RKH_SOFFIT }); const m = (q + 0.2) / 2; for (let i = 0; i < fl; i++) gl(0.8, q - 0.7, D + 0.2, P + i * H + (i ? 0.8 : 0.15), P + (i + 1) * H - 0.5); for (const [a, k] of [[0.9, 1], [q - 0.7, -1]]) rkhGlass(K, [a, D + 0.13], [m, D + 0.13], top + 0.15, top + 0.18, top + r - 0.35, 1, [0, -1]);
    rkhPier(K, 0.05, 0.93, 0.15, 1.1, 0, top + 0.2, rock); rkhRock(K, w - 1.45, 1.3, 0, 1.45, 1.2, P + 1.9, rock, 80); rkhStack(K, q - 0.7, q + 0.74, 3.6, 5.2, P + H, top, top + r + 1.4, 0.15, rock); rkhDeck(K, 0.9, q - 0.4, D + 0.2, "bars", K.wood); rkhRest(K, 0.2, 0.3, D + 0.2, n1, P, 1);
  }
}

// Each kind, how many shapes it has, and how tall a storey of it is.
const RKH_DRAW: readonly (readonly [draw: (K: RkhKit) => void, shapes: number, storey: number])[] = [[rkhCottage, 5, 2.9], [rkhLodge, 5, 3], [rkhProwHouse, 5, 3], [rkhLedges, 6, 3], [rkhCopper, 5, 2.9], [rkhShingle, 5, 2.9], [rkhBasket, 5, 3], [rkhBoulder, 5, 3]];
export function rkhHouse(s: Batch, R: Recipe, b: Rect, rnd: Rand) {
  const [draw, shapes, storey] = RKH_DRAW[(R.design as number) % RKH_KINDS]; draw(rkhStart(s, R, b, rnd, shapes, storey));
}
