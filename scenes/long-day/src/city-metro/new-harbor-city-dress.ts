// New Harbor City's own drawing (docs/long-day-cities.md, "New Harbor City"): its lit pictures and planted
// awnings, flower lamps, arches and Halos over the streets, gondolas and butterflies. Every top-level name
// starts with "nhc", "NHC" or "Nhc", since the build joins all modules in one scope.
import type { CityDress } from "../citydress.ts";
import { MoverPath, type MoverPose } from "../citymovers.ts";
import type { CityPlan } from "../cityplan.ts";
import { DOOR_H, FACE_OF, frontRect, standBox, WIDE_DOOR_H } from "../citykit.ts";
import type { Recipe, Trim } from "../contents.ts";
import { DC, overhead, pavementObstacle } from "../decor.ts";
import { panelTile } from "../facadetiles.ts";
import { DOCK_PLATFORM, dockDoorH, dockSign, wideDoor } from "../facilities.ts";
import type { DockLayout, StandLayout } from "../facilities.ts";
import { Batch } from "../geom.ts";
import { CURB_H } from "../grid.ts";
import { shade } from "../colour.ts";
import { hash2 } from "../rng.ts";
import { GARAGE_H } from "../route.ts";
import { frontPt } from "../shapes.ts";
import type { Rect } from "../shapes.ts";

// (`R: any`: a recipe's fields are those of NHC_FIELDS in new-harbor-city-look.ts, whose types no file states.)
const NHC_WHITE = 0xeef4ee, NHC_TEAL = 0x38d8cc, NHC_DEEP = 0x14707c, NHC_GREENS = [0x3f9a48, 0x6cc04c, 0x2c7a4c];
const NHC_HUES = [0xff5fa2, 0xffc21f, 0x40c8ff, 0xc070ff, 0xff7a3c, 0x50e0a0], NHC_EDGES = [NHC_TEAL, 0xa8f05a, 0x68c8ff, 0xff8fc0];
const NHC_GLOW = -6, NHC_WARM = -2;   // (tiles that shine after dark in their own colour, and in lamplight)

// ---- flat art -----------------------------------------------------------------------------------
// Each kind is a list of flat shapes from back to front, about 2 across round its middle, every one fanned
// from its first point: 0 a flower, 1 a butterfly, 2 a koi, 3 a dragonfly.
type NhcLayers = [c: number, pts: number[]][];
const nhcRing = (n: number, r: number) => Array.from({ length: n }, (_, i) => [Math.cos(i / n * 2 * Math.PI) * r, Math.sin(i / n * 2 * Math.PI) * r]).flat();
const nhcPetals = (n: number, r: number, c: number, d: number, turn = 0): NhcLayers => Array.from({ length: n }, (_, i) => {
  const a = turn + i / n * 2 * Math.PI, e = 2.5 / n, P = (q: number, k: number) => [Math.cos(q) * k * r, Math.sin(q) * k * r];
  return [i % 2 ? c : d, [0, 0, ...P(a - e, 0.66), ...P(a, 1), ...P(a + e, 0.66)]];
});
const nhcPair = (c: number, p: number[]): NhcLayers => [[c, p], [c, p.map((v, i) => (i % 2 ? v : -v))]];
const nhcArts = new Map<number, NhcLayers>();
function nhcArt(kind: number, v: number): NhcLayers {
  const key = kind * 6 + v % 6, c = NHC_HUES[v % 6], d = NHC_HUES[(v + 1) % 6];
  let L = nhcArts.get(key);
  if (!L) nhcArts.set(key, L = kind === 0 ? [...nhcPetals(8, 1, c, 0xfff4e8), [v % 6 === 1 ? 0xa04a1c : 0xffd23c, nhcRing(6, 0.3)]]
    : kind === 1 ? [...nhcPair(c, [0.02, 0, 0.3, 0.8, 0.95, 0.9, 0.86, 0.06]), ...nhcPair(d, [0.02, 0, 0.8, -0.08, 0.6, -0.8, 0.14, -0.62]), ...nhcPair(0xfff4e8, [0.22, 0.16, 0.4, 0.62, 0.78, 0.7, 0.68, 0.2]), [0x12303c, [-0.06, 0.45, 0.06, 0.45, 0.06, -0.55, -0.06, -0.55]]]
    : kind === 2 ? [[0xff9c4a, [-0.45, 0, -1, 0.45, -0.85, 0, -1, -0.4]], [0xff9c4a, [0.4, 0.3, 0.02, 0.52, -0.25, 0.5, -0.15, 0.25]], [0xff7a2a, [0.95, 0, 0.5, 0.36, -0.2, 0.3, -0.55, 0, -0.2, -0.26, 0.5, -0.32]], [0xfff4e8, [0.3, 0.3, -0.05, 0.28, 0, -0.28, 0.4, -0.3]], [0x12303c, [0.63, 0.08, 0.7, 0.14, 0.77, 0.08, 0.7, 0.02]]]
    : [...nhcPair(d, [0, 0.34, 0.55, 0.78, 0.95, 0.72, 0.9, 0.46]), ...nhcPair(0xfff4e8, [0, 0.26, 0.9, 0.26, 0.86, -0.06, 0.45, -0.1]), [c, [-0.1, 0.6, 0.1, 0.6, 0.04, -1, -0.04, -1]], [0x12303c, nhcRing(6, 0.17).map((q, i) => (i % 2 ? q + 0.66 : q))]]);
  return L;
}

// ---- walls --------------------------------------------------------------------------------------
// One side of a box footprint, and what is drawn on it into batch `s`: u runs along it from its left as the
// street sees it, o out from it.
const NHC_T = 1, NHC_B = 2, NHC_E = 4;   // a slab's faces besides its front: top, underside, ends
class NhcWall {
  constructor(readonly s: Batch, readonly ax: number, readonly az: number, readonly dx: number, readonly dz: number, readonly len: number) {}
  at(u: number, y: number, o: number): [number, number, number] { return [this.ax + this.dx * u - this.dz * o, y, this.az + this.dz * u + this.dx * o]; }
  // The wall that stands out from this one at u, from o0 to o1, facing back along it (k -1) or on along it (k 1).
  fin(u: number, o0: number, o1: number, k: number) { const [x, , z] = this.at(u, 0, k > 0 ? o1 : o0); return new NhcWall(this.s, x, z, this.dz * k, -this.dx * k, o1 - o0); }
  // The same stretch seen from behind, t further back.
  back(t = 0) { const [x, , z] = this.at(this.len, 0, -t); return new NhcWall(this.s, x, z, -this.dx, -this.dz, this.len); }
  q(u0: number, u1: number, y0: number, y1: number, o: number, c: number, tile = -1) { this.s.quad(this.at(u0, y0, o), this.at(u1, y0, o), this.at(u1, y1, o), this.at(u0, y1, o), c, tile); }
  g(u0: number, u1: number, y0: number, y1: number, o: number, c: number) { this.q(u0, u1, y0, y1, o, c, NHC_GLOW); }
  slab(u0: number, u1: number, y0: number, y1: number, o: number, c: number, faces: number, tile = -1, o0 = 0) {
    const P = this.at.bind(this);
    this.q(u0, u1, y0, y1, o, c, tile);
    if (faces & NHC_T) this.s.quad(P(u0, y1, o), P(u1, y1, o), P(u1, y1, o0), P(u0, y1, o0), c, -1);
    if (faces & NHC_B) this.s.quad(P(u0, y0, o0), P(u1, y0, o0), P(u1, y0, o), P(u0, y0, o), c, -1);
    if (faces & NHC_E) { this.s.quad(P(u0, y0, o0), P(u0, y0, o), P(u0, y1, o), P(u0, y1, o0), c, -1); this.s.quad(P(u1, y0, o), P(u1, y0, o0), P(u1, y1, o0), P(u1, y1, o), c, -1); }
  }
  shape(u: number, y: number, k: number, o: number, p: number[], c: number, tile = NHC_GLOW) {
    const P = (i: number) => this.at(u + p[i] * k, y + p[i + 1] * k, o), face = [-this.dz, 0, this.dx] as const;
    this.s.aux.set(0, 0, tile);
    for (let i = 2; i + 3 < p.length; i += 2) this.s.tri(...P(0), ...P(i), ...P(i + 2), c, face, true);
    this.s.aux.set(0, 0, -1);
  }
  art(kind: number, u: number, y: number, k: number, o: number, v: number, tile = NHC_GLOW) { nhcArt(kind, v).forEach(([c, p], i) => this.shape(u, y, k, o + i * 0.004 * Math.max(1, k), p, c, tile)); }
  // Picture i of the city's painted cell (src_world/art/panel-metro-new-harbor-city.ts), w wide, its foot at y.
  pic(u: number, y: number, w: number, i: number, o: number) {
    const a = this.at(u - w / 2, 0, o), b = this.at(u + w / 2, 0, o), n = ((i % 12) + 12) % 12;
    this.s.wall(a[0], a[2], b[0], b[2], y, y + w * NHC_TALL, 0xffffff, panelTile("metro-new-harbor-city", "lit"), (n % 4 + 0.01) / 4, 0.245, (2 - Math.floor(n / 4) + 0.01) / 3, 0.98 / 3);
  }
  // Leaves that hang from a height y along u0 to u1, in two greens.
  leaves(u0: number, u1: number, y: number, o: number, drop = 0.5, every = 1.05) {
    const n = Math.max(2, Math.round((u1 - u0) / every)), b = (u1 - u0) / n;
    for (let i = 0; i < n; i++) this.shape(u0 + (i + 0.5) * b, y, 1, o, [-b * 0.55, 0, b * 0.55, 0, b * 0.1, -drop * (i % 3 ? 1 : 0.6)], NHC_GREENS[i % 2]);
  }
  // A planted awning: a white edge over a band of light, leaves hanging from it, planting on top, and its
  // underside lit. Its foot is at y and it reaches `out`.
  awning(u0: number, u1: number, y: number, out: number, v: number) {
    if (u1 - u0 < 1) return;
    const P = this.at.bind(this), c = NHC_EDGES[v % 4];
    this.g(u0, u1, y, y + 0.26, out, c); this.q(u0, u1, y + 0.26, y + 0.5, out, NHC_WHITE);
    this.s.quad(P(u0, y + 0.5, out), P(u1, y + 0.5, out), P(u1, y + 0.72, 0.02), P(u0, y + 0.72, 0.02), NHC_GREENS[v % 2], -1);
    this.s.quad(P(u0, y, 0.02), P(u1, y, 0.02), P(u1, y, out), P(u0, y, out), 0xdff0e4, NHC_WARM);
    for (const [u, k] of [[u0, -1], [u1, 1]]) { const f = this.fin(u, 0, out, k); f.q(0, f.len, y, y + 0.5, 0, NHC_WHITE); }
    this.leaves(u0 + 0.1, u1 - 0.1, y + 0.04, out + 0.02);
  }
  // A ring standing in the wall's plane.
  hoop(u: number, y: number, r0: number, r1: number, o: number, c: number, n: number, tile = -1) {
    for (let i = 0; i < n; i++) { const P = (j: number, r: number) => { const a = j / n * 2 * Math.PI; return this.at(u + Math.cos(a) * r, y + Math.sin(a) * r, o); }; this.s.quad(P(i, r1), P(i + 1, r1), P(i + 1, r0), P(i, r0), c, tile); }
  }
}
const NHC_TALL = 152 / 3 / 64;   // a picture's height over its width
function nhcWall(s: Batch, r: Rect, side: number): NhcWall {
  const c = [[r.x0, r.z1], [r.x1, r.z1], [r.x1, r.z0], [r.x0, r.z0]], [ax, az] = c[side], [bx, bz] = c[(side + 1) % 4], len = Math.hypot(bx - ax, bz - az);
  return new NhcWall(s, ax, az, (bx - ax) / len, (bz - az) / len, len);
}
// The two faces, `t` apart, of a thing that stands across the street at local x 0, seen from either end of it.
const nhcAcross = (b: Batch, half: number, t: number) => [1, -1].map((k) => new NhcWall(b, k * t / 2, k * half, 0, -k, half * 2));
// u0 to u1 without the stretches round the places in `cuts` (pairs: middle, half).
function nhcSpans(u0: number, u1: number, cuts: number[][]) {
  const out: [number, number][] = []; let a = u0;
  for (const [m, h] of [...cuts].sort((p, q) => p[0] - q[0])) { if (m + h <= a || m - h >= u1) continue; if (m - h - a > 0.4) out.push([a, m - h]); a = Math.max(a, m + h); }
  if (u1 - a > 0.4) out.push([a, u1]);
  return out;
}
// ---- street fronts ------------------------------------------------------------------------------
// What hangs on one building's front (tools/streetleaves.ts), seven numbers for each piece: its kind, where it starts and ends along the front from the
// left as the street sees it, two heights over the pavement, how far out the wall is there, and its look.
const NHC_SIGN = { awning: 0, blade: 1, lamp: 2, line: 3, lanterns: 4 };
function nhcSign(R: any, _g: Batch, s: Batch) {
  const w = nhcWall(s, { x0: -R.w / 2, x1: R.w / 2, z0: 0, z1: 1 }, 2), P = R.p as number[];
  for (let i = 0; i < P.length; i += 7) {
    const [kind, a, b, y0, y1, o, v] = P.slice(i, i + 7), y = CURB_H + y0, [x, , z] = w.at(0, 0, o + 0.02), q = new NhcWall(s, x, z, w.dx, w.dz, w.len);
    if (kind === NHC_SIGN.awning) q.awning(a, b, y, 1, v);
    else if (kind === NHC_SIGN.blade) nhcBlade(q, a, y, CURB_H + y1, v);
    else if (kind === NHC_SIGN.line) q.g(a, b, y, y + 0.22, 0.045, NHC_EDGES[v % 4]);
    else if (kind === NHC_SIGN.lamp) nhcBell(q, a, y, 0.3, NHC_HUES[v % 6], 0.2);
    else { const n = Math.max(1, Math.round((b - a) / 2.3)); for (let k = 0; k < n; k++) nhcBell(q, a + (k + 0.5) * (b - a) / n, y, 0.32, k % 2 ? 0xffe2a0 : NHC_HUES[v % 6], 0.24); }
  }
}
// A bell of flowers that hangs from a short arm, lit after dark: the streetlight's, smaller.
function nhcBell(w: NhcWall, u: number, y: number, out: number, c: number, r: number) {
  const [x, , z] = w.at(u, 0, out); w.slab(u - 0.03, u + 0.03, y, y + 0.06, out + 0.03, NHC_WHITE, NHC_T | NHC_E);
  w.s.aux.set(0, 0, NHC_GLOW); w.s.cone(x, y - 0.24, z, r, 0.48, c, 4); w.s.aux.set(0, 0, -1);
}
// An upright sign that stands out from the wall at u, seen from both ways along the street: a white board with a lit field and a flower, a butterfly or a fish on it.
function nhcBlade(w: NhcWall, u: number, y0: number, y1: number, v: number) {
  const i0 = 0.1, e = 1, m = (e - i0) / 2, c = [NHC_DEEP, 0xffffff, 0x1f7f5a][v % 3], art = Math.floor(v / 3) % 4;
  for (const k of [-1, 1]) {
    const f = w.fin(u + k * 0.07, i0, e, k); f.q(0, f.len, y0, y1, 0, NHC_WHITE); f.g(0.08, f.len - 0.08, y0 + 0.08, y1 - 0.08, 0.015, c);
    for (let j = 0, n = y1 - y0 > 2.4 ? 2 : 1; j < n; j++) f.art([0, 1, 2, 0][art], m, y0 + (y1 - y0) * (j + 0.5) / n, 0.36, 0.03, v + j);
  }
  w.q(u - 0.07, u + 0.07, y0, y1, e, NHC_WHITE); const P = w.at.bind(w); w.s.quad(P(u - 0.07, y1, e), P(u + 0.07, y1, e), P(u + 0.07, y1, i0), P(u - 0.07, y1, i0), NHC_WHITE, -1);
}
// A shop that stands on a block of works is the stock one's glass and plain wall under a planted awning. A tall one has a line of light
// along its top.
function nhcShopfront(w: NhcWall, v: number, top: number) {
  w.awning(0.05, w.len - 0.05, CURB_H + 3.3, 1.15, v);
  if (top > CURB_H + 8.3) w.g(0.02, w.len - 0.02, top - 0.35, top + 0.05, 0.08, NHC_EDGES[v % 3]);
}
function nhcLot(R: any, _g: Batch, s: Batch, rnd: () => number, t: Trim) {
  const v = Math.floor(rnd() * 60);
  if (R.use === "shop" || R.use === "tower" || R.use === "pavilion") nhcShopfront(nhcWall(s, t, 2), v, t.top);
}
// A park's hut: a planted awning all round it and a green roof.
function nhcStand(R: any, _g: Batch, s: Batch) {
  const L = R.L as StandLayout, B = standBox(L), r = frontRect(L.side, B.a0, B.a1, B.n0, B.n1), v = Math.floor(L.look * 997);
  if (L.stand === "container") return;
  const top = CURB_H + (wideDoor(DC.fac) ? WIDE_DOOR_H : DOOR_H) + 0.75;
  for (let f = 0; f < 4; f++) { const w = nhcWall(s, r, f); w.awning(-0.1, w.len + 0.1, top - 0.5, 0.95, v); }
  s.prism((r.x0 + r.x1) / 2, top + 0.95, (r.z0 + r.z1) / 2, B.a1 - B.a0 + 0.7, 1.8, B.n1 - B.n0 + 1.2, NHC_GREENS[v % 2], L.side < 2 ? 0 : Math.PI / 2);
}
// One picture on a wall, w wide, its foot at y. The frame's +z is out from the wall. Every picture on a building is
// one of these, so that the script can keep two alike out of a view.
function nhcPic(R: any, _g: Batch, s: Batch) { new NhcWall(s, -R.w / 2, 0, 1, 0, R.w).pic(R.w / 2, R.y, R.w, R.v, 0); }

// ---- docks and garages --------------------------------------------------------------------------
// Over a dock's doors, a white ledge with a line of light and hanging leaves.
function nhcDock(R: any, _g: Batch, s: Batch, _rnd: () => number, t: Trim) {
  const L = R.L as DockLayout, side = L.side, w = nhcWall(s, frontRect(side, L.a0, L.a1, L.wall, 39.5), FACE_OF[side]), v = Math.floor(L.look * 997);
  const [ex, ez] = frontPt(side, L.a0, L.wall), flip = Math.hypot(ex - w.ax, ez - w.az) > 1, U = (a: number) => flip ? L.a1 - a : a - L.a0;
  const y = DOCK_PLATFORM + dockDoorH(L) + 1.15, S = L.deep ? dockSign(L, DC.fac) : null;
  if (t.top > y + 1) for (const [a, b] of nhcSpans(0.1, w.len - 0.1, S ? [[U(S.a), 5.3]] : [])) { w.slab(a, b, y, y + 0.5, 0.3, NHC_WHITE, NHC_T | NHC_B | NHC_E); w.g(a, b, y + 0.12, y + 0.38, 0.32, NHC_EDGES[v % 4]); w.leaves(a, b, y + 0.05, 0.31, 0.7, 1.3); }
}
// Planting along the parapets of a garage's roof.
function nhcRoof(R: any, _g: Batch, s: Batch) {
  for (const [a0, a1, n0, n1] of [[25, 41.5, 3, 3.3], [29, 37.5, 41.7, 42]]) {   // (garage.ts garageRoof's)
    const r = frontRect(R.side, a0, a1, n0, n1), long = r.x1 - r.x0 > r.z1 - r.z0;
    for (const f of long ? [0, 2] : [1, 3]) { const q = nhcWall(s, r, f); if (q.len > 2) q.leaves(0.1, q.len - 0.1, GARAGE_H + 1.0, 0.05, -0.45, 1.5); }
  }
}

// ---- things that stand in the streets -----------------------------------------------------------
// A glass tree: a white trunk that flares into a bowl of glass petals, its middle shining green after dark.
function nhcGlassTree(s: Batch, x: number, y: number, z: number, h: number, v: number) {
  const R = h * 0.4, n = 8, P = (a: number, r: number, t: number) => [x + Math.cos(a) * r, y + t * h, z + Math.sin(a) * r] as const;
  s.tubeSeg(x, y + h * 0.36, z, h * 0.035, h * 0.72, NHC_WHITE, 5); s.cone(x, y + h * 0.3, z, h * 0.11, h * 0.5, NHC_GREENS[0], 6);
  s.aux.set(0, 0, NHC_GLOW);
  for (let i = 0; i < n; i++) {
    const a = i / n * 2 * Math.PI, e = Math.PI / n, c = i % 2 ? NHC_HUES[v % 6] : 0x7fe8d0;
    for (const k of [1, -1]) { s.tri(...P(a, 0, 0.66), ...P(a - e, R * 0.6, 0.82), ...P(a + e, R * 0.6, 0.82), 0x6dffb0, [0, k, 0], true); s.tri(...P(a - e, R * 0.6, 0.82), ...P(a, R, 1), ...P(a + e, R * 0.6, 0.82), c, [0, k, 0], true); }
  }
  s.aux.set(0, 0, -1);
}
// A small glasshouse on a park's grass.
function nhcHouse(R: any, _g: Batch, s: Batch) {
  const r = { x0: -1.7, z0: -1.3, x1: 1.7, z1: 1.3 }, y = CURB_H - 0.1;
  for (let f = 0; f < 4; f++) {
    const w = nhcWall(s, r, f), L = w.len;
    w.slab(-0.1, L + 0.1, y, y + 0.55, 0.1, NHC_WHITE, NHC_T); w.g(0, L, y + 0.55, y + 2.7, 0, [0x58c8c0, 0x68b8d8, 0x78c890][R.v % 3]);
    for (const u of [0.06, L / 2, L - 0.06]) w.q(u - 0.06, u + 0.06, y + 0.55, y + 2.7, 0.03, NHC_WHITE);
  }
  s.prism(0, y + 3.2, 0, 3.8, 1, 3, NHC_WHITE); s.aux.set(0, 0, NHC_GLOW); s.prism(0, y + 3.27, 0, 3.3, 1, 3, 0x8ff0dc); s.aux.set(0, 0, -1);
}
// Two pictures in a glass case on the pavement, seen from both ways along it.
function nhcCase(R: any, _g: Batch, s: Batch) {
  pavementObstacle(0, 0, 0.62); s.box(0, 1.5, 0, 0.2, 2.75, 1.44, NHC_WHITE);
  for (const w of nhcAcross(s, 0.65, 0.24)) { w.pic(0.65, 0.65, 1.3, R.v, 0); w.pic(0.65, 1.74, 1.3, R.v + 7, 0); w.leaves(0, 1.3, 2.86, 0, -0.5, 0.45); }
}
// The streetlight: a white stalk that bends over the road, with three bells of flowers hanging from it.
function nhcLamp(s: Batch, x: number, z: number, hx: number, hz: number) {
  const L = Math.hypot(hx - x, hz - z) || 1, w = new NhcWall(s, x, z, (hx - x) / L, (hz - z) / L, L), v = Math.floor(hash2(Math.round(x * 7), Math.round(z * 7), 0, 0x91) * 60), c = NHC_HUES[v % 6];
  s.tubeSeg(x, 3.2, z, 0.1, 6.2, NHC_WHITE, 4);
  const arm = [[-0.95, 7.1], [0, 6.2], [L * 0.45, 7.7], [L, 7.45]];
  for (const q of [w, w.back()]) {
    const U = (u: number) => (q === w ? u : L - u);
    for (const [i, j] of [[0, 1], [1, 2], [2, 3]]) { const [a, b] = q === w ? [arm[i], arm[j]] : [arm[j], arm[i]]; s.quad(q.at(U(a[0]), a[1] - 0.1, 0.03), q.at(U(b[0]), b[1] - 0.1, 0.03), q.at(U(b[0]), b[1] + 0.1, 0.03), q.at(U(a[0]), a[1] + 0.1, 0.03), NHC_WHITE, -1); }
  }
  s.aux.set(0, 0, NHC_GLOW);
  for (const [u, y, r] of [[-0.95, 6.55, 0.42], [L * 0.6, 7.3, 0.36], [L, 6.95, 0.46]]) { const [px, , pz] = w.at(u, 0, 0); s.cone(px, y, pz, r, 0.8, u === L ? 0xfff0c8 : c, 4); }
  s.aux.set(0, 0, -1);
}
// A planted arch across a street: white ribs with leaves, and a great flower at its crown.
function nhcArch(R: any, _g: Batch, s: Batch) {
  const h = R.half, v = R.v, n = 8, Y = (u: number) => CURB_H + 6.5 + 1.5 * (1 - (u / h - 1) ** 2), c = NHC_EDGES[v % 4];
  for (const k of [-1, 1]) { pavementObstacle(0, k * h, 0.3); s.box(0, 3.4, k * h, 0.4, 6.9, 0.4, NHC_WHITE); }
  for (const w of nhcAcross(s, h, 0.44)) {
    for (let i = 0; i < n; i++) {
      const a = i * h * 2 / n, b = a + h * 2 / n, ya = Y(a), yb = Y(b), q = (p: number, r: number, col: number, t: number) => s.quad(w.at(a, ya + p, 0), w.at(b, yb + p, 0), w.at(b, yb + r, 0), w.at(a, ya + r, 0), col, t);
      q(0, 0.26, c, NHC_GLOW); q(0.26, 0.55, NHC_WHITE, -1);
      w.shape((a + b) / 2, (ya + yb) / 2 + 0.06, 1, 0.02, [-0.5, 0, 0.5, 0, i % 2 ? 0.2 : -0.2, -0.7], NHC_GREENS[i % 2]);
    }
    w.art(0, h, Y(h) + 0.75, 1.5, 0.06, v);
  }
  overhead(-0.6, -h - 0.3, 0.6, h + 0.3);
}
// A water lily in a junction, inside the crossings and clear of every painted line.
function nhcLily(R: any, _g: Batch, s: Batch) {
  if (DC.plan?.climate?.snowCover) return;
  s.aux.set(0, 0, NHC_GLOW);
  const P = nhcRing(10, 4.2), c = NHC_HUES[R.v % 6], ring = (l: NhcLayers, k: number, y: number) => { for (const [q, p] of l) for (let j = 2; j + 3 < p.length; j += 2) s.tri(p[0] * k, y, p[1] * k, p[j] * k, y, p[j + 1] * k, p[j + 2] * k, y, p[j + 3] * k, q, [0, 1, 0], true); };
  ring([[0x155a62, P]], 1, 0.03); ring(nhcPetals(10, 1, c, 0xd8a8c8), 3.7, 0.055); ring(nhcPetals(6, 1, 0xe8d8e0, 0xe8c840, 0.3), 1.7, 0.08);
  s.aux.set(0, 0, -1);
}

// ---- the gondolas -------------------------------------------------------------------------------
const NHC_LINE = 1.4, NHC_CABLE = 12.9;   // m from a pylon to the line it holds, and the cable's height
// A pylon with its arm over the pavement (local +z), the cable to the next one, and at either end of a line
// the station that the cabins come out of.
function nhcPylon(R: any, _g: Batch, s: Batch) {
  pavementObstacle(0, 0, 0.25);
  s.tubeSeg(0, 6.6, 0, 0.2, 13.2, NHC_WHITE, 5); s.box(0, 13, NHC_LINE / 2, 0.3, 0.28, NHC_LINE + 0.5, NHC_WHITE);
  if (R.next) {
    const [x, z] = R.next, L = Math.hypot(x, z - NHC_LINE), q = new NhcWall(s, 0, NHC_LINE, x / L, (z - NHC_LINE) / L, L);
    for (const w of [q, q.back()]) w.q(0, L, NHC_CABLE - 0.06, NHC_CABLE + 0.06, 0.01, 0x40606a);
  }
  if (R.end) {
    const r = { x0: -2.3, x1: 2.3, z0: 0.3, z1: 2.45 };
    for (let f = 0; f < 4; f++) { const w = nhcWall(s, r, f); w.q(0, w.len, 9.5, 13.4, 0, NHC_WHITE); w.g(0, w.len, 13.1, 13.5, 0.03, NHC_TEAL); }
    s.quad([-2.3, 13.4, 2.45], [2.3, 13.4, 2.45], [2.3, 13.4, 0.3], [-2.3, 13.4, 0.3], NHC_GREENS[1], -1); s.quad([-2.3, 9.5, 0.3], [2.3, 9.5, 0.3], [2.3, 9.5, 2.45], [-2.3, 9.5, 2.45], 0xdff0e4, NHC_WARM);
  }
  overhead(-2.4, 0.26, 2.4, 2.6);
}
function nhcCabin(b: Batch, c: number) {
  b.box(0, -0.4, 0, 0.12, 0.8, 0.12, NHC_WHITE); b.box(0, -0.85, 0, 2.3, 0.16, 1.8, NHC_WHITE);
  b.aux.set(0, 0, NHC_WARM); b.box(0, -1.5, 0, 2.1, 1.15, 1.6, 0x9fdce0); b.aux.set(0, 0, NHC_GLOW); b.box(0, -2.5, 0, 2.3, 0.9, 1.8, c); b.aux.set(0, 0, -1);
}
// Half of a butterfly 2.6 m across, upright, its wing towards +z or -z and its face up and down the street.
function nhcWing(b: Batch, v: number, k: number) {
  b.aux.set(0, 0, NHC_GLOW);
  for (const f of [1, -1]) nhcArt(1, v).forEach(([c, p], i) => { if (i % 2 === 0) for (let j = 2; j + 3 < p.length; j += 2) { const P = (n: number) => [f * i * 0.006, p[n + 1], (i < 6 ? p[n] : p[n] / 2) * k] as const; b.tri(...P(0), ...P(j), ...P(j + 2), c, [f, 0, 0], true); } });
  b.aux.set(0, 0, -1);
}

// ---- the Halos ----------------------------------------------------------------------------------
// A Halo is a white ring 22 m across that stands astride a street on two posts, over the cameras, with a
// creature or a flower of coloured glass in it. `lit` draws what shines after dark, a little proud.
const NHC_HALO_R = 11, NHC_HALO_Y = 15.8;
function nhcHalo(w: NhcWall, u: number, y: number, v: number, lit: boolean) {
  const o = lit ? 0.1 : 0, R = NHC_HALO_R;
  if (!lit) w.hoop(u, y, R - 1.3, R, 0, NHC_WHITE, 24);
  w.hoop(u, y, R - 0.95, R - 0.4, o + 0.04, NHC_EDGES[v % 4], 24);
  w.art([1, 0, 3, 2][v % 4], u, y, 8.6, o + 0.06 - 0.6, v, -1);
}
function nhcHaloMark(b: Batch, half: number, v: number, lit: boolean) {
  const y = NHC_HALO_Y + NHC_HALO_R, foot = y - Math.sqrt(NHC_HALO_R ** 2 - half * half) + 0.4;
  nhcAcross(b, half, 1.3).forEach((w, i) => {
    nhcHalo(w, half, y, v, lit);
    if (!lit && !i) for (let j = 0; j < 24; j++) for (const r of [NHC_HALO_R, NHC_HALO_R - 1.3]) { const P = (q: number, o: number) => w.at(half + Math.cos(q * Math.PI / 12) * r, y + Math.sin(q * Math.PI / 12) * r, o); const p = [P(j, 0), P(j + 1, 0), P(j + 1, -1.3), P(j, -1.3)]; if (r === NHC_HALO_R) p.reverse(); b.quad(p[0], p[1], p[2], p[3], 0xb4c8c8, -1); }
  });
  for (const k of [-1, 1]) if (lit) b.box(0, foot / 2 + 4, k * half, 0.68, 0.4, 0.68, NHC_EDGES[v % 4]); else b.box(0, foot / 2, k * half, 0.6, foot, 0.6, NHC_WHITE);
}

// What `draw` draws, k times as bright, which keeps an upright face's colours clear at noon, when the sun is overhead.
function nhcBright(b: Batch, k: number, draw: (b: Batch) => void) { const q = new Batch(); draw(q); const m = q.take(); for (let i = 0; i < m.count * 9; i++) m.col[i] *= k; b.stamp(m, 0, 0, 0, 0); }
// A great Halo stands on a plinth on the open ground past the end of a street, square to the street: the same ring,
// 45 m across and 4 m deep and `up` m higher on its plinth, with its creature or flower cut from thick glass, the same from both sides.
const NHC_GREAT_R = 22.5, NHC_GREAT_Y = 23.5, NHC_GREAT_RIM = 3.6, NHC_GREAT_T = 4;
const NHC_GREAT_EDGES = [0xffc21f, 0xff5fa2, 0xff7a3c, 0xa8f05a];   // (colours that stand out against the sky)
function nhcGreat(b: Batch, v: number, up: number, lit: boolean) {
  const R = NHC_GREAT_R, r = R - NHC_GREAT_RIM, y = NHC_GREAT_Y + up, n = 32, edge = NHC_GREAT_EDGES[v % 4], kind = [1, 0, 3, 2][v % 4], o = lit ? 0.4 : 0;
  const [w, back] = nhcAcross(b, R, 0), at = (a: number, q: number, t: number) => w.at(R + Math.cos(a) * q, y + Math.sin(a) * q, t);
  for (const q of [w, back]) {
    if (!lit) for (const a of [r, R - 0.9]) q.hoop(R, y, a, a + 0.9, NHC_GREAT_T / 2, NHC_WHITE, n);
    q.hoop(R, y, r + 0.9, R - 0.9, NHC_GREAT_T / 2 + o, edge, n);
  }
  if (!lit) for (let i = 0; i < n; i++) for (const q of [R, r]) {
    const a = i / n * 2 * Math.PI, e = (i + 1) / n * 2 * Math.PI, t = NHC_GREAT_T / 2, p = [at(a, q, t), at(e, q, t), at(e, q, -t), at(a, q, -t)];
    if (q === R) p.reverse();
    b.quad(p[0], p[1], p[2], p[3], 0xb4c8c8, -1);
  }
  // The creature reaches the ring all round it. A layer that lies over another is half a metre thicker, which keeps
  // the two apart from hundreds of metres off.
  const art = nhcArt(kind, v), k = r * 1.02 / Math.max(...art.flatMap(([, p]) => p.map((_, i) => (i % 2 ? 0 : Math.hypot(p[i], p[i + 1])))));
  art.forEach(([c, p], i) => {
    const t = 0.6 + 0.5 * (kind === 0 ? Math.floor(i / 8) : kind === 2 ? Math.max(0, i - 1) : i >> 1) + o, flip = p.map((q, j) => (j % 2 ? q : -q));
    w.shape(R, y, k, t, p, c, -1); back.shape(R, y, k, t, flip, c, -1);
    if (lit) return;
    let area = 0; for (let j = 0; j < p.length; j += 2) { const m = (j + 2) % p.length; area += p[j] * p[m + 1] - p[m] * p[j + 1]; }
    for (let j = 0; j < p.length; j += 2) {
      const m = (j + 2) % p.length, P = (q: number, d: number) => w.at(R + p[q] * k, y + p[q + 1] * k, d), s = Math.sign(area), du = (p[m + 1] - p[j + 1]) * s, dy = (p[j] - p[m]) * s, face = [w.dx * du, dy, w.dz * du] as const, dark = shade(c, 0.72);
      b.tri(...P(j, t), ...P(m, t), ...P(m, -t), dark, face); b.tri(...P(j, t), ...P(m, -t), ...P(j, -t), dark, face);
    }
  });
  // The plinth, in two steps with a line of light round each, and leaves that rise from it along the ring.
  for (const [hx, hz, y0, y1] of [[6.5, 15, -0.3, 1.6], [4.2, 12, 1.6, 4 + up]]) {
    if (lit) for (let f = 0; f < 4; f++) { const q = nhcWall(b, { x0: -hx, x1: hx, z0: -hz, z1: hz }, f); q.q(0, q.len, y1 - 0.7, y1 - 0.25, 0.1, edge); }
    else b.span(-hx, y0, -hz, hx, y1, hz, NHC_WHITE);
  }
  if (!lit) for (const q of [w, back]) for (const s of [1, -1]) [[6, 0, 11.5, 7], [9.5, 1, 15.5, 5]].forEach(([u, i, tip, h]) => q.shape(R, 3.8 + up, 1, 2.6 + i * 0.3, [s * (u - 2.4), 0, s * (u + 2.4), 0, s * (tip + 1.5), h * 0.7, s * (tip + 2.5), h * 1.5, s * (tip - 1.5), h], NHC_GREENS[i], -1));
}

function* nhcListed(plan: CityPlan, k: string): Generator<any> {
  const C = plan.contents!;
  for (const l of [...C.blocks.values(), ...C.streets.values(), C.outskirts]) for (const r of l) if (r.k === k) yield r;
}
export const NHC_DRESS: CityDress = {
  draws: {
    nhcSign, nhcPic, nhcMural: nhcPic, nhcRoof, nhcArch, nhcLily, nhcHouse, nhcCase, nhcPylon,
    nhcHalo: (R: any, _g, s) => { for (const k of [-1, 1]) { pavementObstacle(0, k * R.half, 0.4); for (const w of nhcAcross(s, 0.4, 0.66)) { const q = new NhcWall(s, w.ax, w.az + k * R.half, w.dx, w.dz, w.len); for (let i = 0; i < 3; i++) q.shape(0.4, CURB_H + i * 1.9, 0.36, 0.1 + i % 2 * 0.05, [-1, 0, 1, 0.4, 0.8, 5.4, -0.8, 4.8], NHC_GREENS[i]); } } },
    // (What a great Halo has of its own in the land's tile is the planting round its plinth.)
    nhcGreat: (R: any, _g, s) => { for (const [x, z, r] of [[7.6, 5, 1.7], [7.4, 9, 1.4], [7.9, -2, 1.3], [7.5, -8, 1.8], [7.2, -13, 1.3], [4, 16.4, 1.8], [0, 16.8, 1.4], [3, -16.4, 1.5]]) for (const k of [1, -1]) s.ico(x * k, r * 0.4, z * k, r, NHC_GREENS[Math.round(r * 10 + R.v) % 3], 0.8); },
    nhcTree: (R: any, _g, s) => { pavementObstacle(0, 0, 0.4); const k = R.h * 0.4; overhead(-k, -k, k, k); nhcGlassTree(s, 0, 0, 0, R.h, R.v); },
  },
  trim: { lotBuilding: nhcLot, dock: nhcDock, stand: nhcStand },
  lamp: nhcLamp,
  markReach: 900,
  marks: (plan) => [
    ...[...nhcListed(plan, "nhcHalo")].map((r: Recipe & { half: number; v: number }, i) => ({ name: `halo ${i}`, at: r.at!, draw: (b: Batch) => nhcHaloMark(b, r.half, r.v, false), lights: (b: Batch) => nhcHaloMark(b, r.half, r.v, true) })),
    ...[...nhcListed(plan, "nhcGreat")].map((r: Recipe & { v: number; up: number }, i) => ({ name: `great halo ${i}`, at: r.at!, draw: (b: Batch) => nhcBright(b, 1.6, (q) => nhcGreat(q, r.v, r.up, false)), lights: (b: Batch) => nhcGreat(b, r.v, r.up, true) })),
  ],
  movers: (plan) => {
    const lines = [...nhcListed(plan, "nhcPylon")].filter((r) => r.line).map((r) => new MoverPath(Array.from({ length: r.line.length / 2 }, (_, i) => [r.line[i * 2], r.line[i * 2 + 1]] as [number, number])));
    const cabins = lines.flatMap((p) => Array.from({ length: Math.max(1, Math.floor(p.length / 48)) }, (_, i, l = Math.max(1, Math.floor(p.length / 48))) => ({ p, d: i * p.length / l })));
    // (Butterflies keep over the pavements, by the arches and the Halos.)
    const homes = [...nhcListed(plan, "nhcArch"), ...nhcListed(plan, "nhcHalo")].flatMap((r) => [-1, 1].map((k) => { const [x, z, a] = r.at!; return { x: x + Math.sin(a) * r.half * k, z: z + Math.cos(a) * r.half * k, a }; }));
    return [
      ...[0xff6f8f, 0xffc21f].map((c, j) => { const C = cabins.filter((_, i) => i % 2 === j); return { n: C.length, reach: 260, draw: (b: Batch) => nhcCabin(b, c), pose(t: number, i: number, p: MoverPose) { const q = C[i]; q.p.at((q.d + t * 4) % q.p.length, p); p.y = NHC_CABLE; p.roll = Math.sin(t * 1.1 + i) * 0.04; } }; }),
      ...[0, 1, 2, 3].map((j) => { const H = homes.filter((_, i) => i % 2 === j >> 1), k = j % 2 ? 1 : -1; return { n: H.length, reach: 110, draw: (b: Batch) => nhcWing(b, (j >> 1) * 3, k), pose(t: number, i: number, p: MoverPose) {
        const h = H[i], a = t * 0.5 + i * 2.4; p.x = h.x + Math.cos(a) * 1.1; p.z = h.z + Math.sin(a) * 1.1; p.y = 6.6 + Math.sin(t * 0.7 + i * 1.7) * 1.1; p.yaw = h.a + Math.sin(a) * 0.3 + k * (0.45 + 0.45 * Math.sin(t * 7 + i)); p.scale = 1.3;
      } }; }),
    ].filter((m) => m.n);
  },
  // Open water with low green islands.
  backdrop(b, B) {
    B.fog();
    for (let i = 0; i < 40; i++) {
      const P = (j: number, y: number, d: number) => { const [x, z] = B.at(j / 40 * 2 * Math.PI, B.R + d); return [x, y, z]; };
      const hill = (j: number) => 10 + 30 * Math.max(0, Math.sin(j * 0.9) * Math.sin(j * 2.3 + 1));
      b.quad(P(i, -4, 90), P(i + 1, -4, 90), P(i + 1, 9, 90), P(i, 9, 90), i % 2 ? 0x3f9fb4 : 0x4aacbe, -1);
      b.quad(P(i, 8, 80), P(i + 1, 8, 80), P(i + 1, hill((i + 1) % 40), 80), P(i, hill(i), 80), B.haze(0x3f9a5a, 0.25), -1);
    }
  },
};
