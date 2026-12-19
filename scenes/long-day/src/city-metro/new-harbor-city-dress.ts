// New Harbor City's own drawing (docs/long-day-cities.md, "New Harbor City"): its lit pictures and planted
// awnings, flower lamps, arches and Halos over the streets, gondolas and butterflies. Every top-level name
// starts with "nhc", "NHC" or "Nhc", since the build joins all modules in one scope.
import type { CityDress } from "../citydress.ts";
import { MoverPath, type MoverPose } from "../citymovers.ts";
import type { CityPlan } from "../cityplan.ts";
import { DOOR_H, DOOR_HALF, FACE_OF, frontRect, standBox, WIDE_DOOR_H, WIDE_DOOR_HALF } from "../citykit.ts";
import type { Recipe, Trim } from "../contents.ts";
import { DC, overhead, pavementObstacle } from "../decor.ts";
import { BAY } from "../facade.ts";
import { panelTile } from "../facadetiles.ts";
import { DOCK_PLATFORM, dockDoorH, dockDoorW, dockSign, dockUsedBays, wideDoor } from "../facilities.ts";
import type { DockLayout, StandLayout } from "../facilities.ts";
import { Batch } from "../geom.ts";
import { CURB_H } from "../grid.ts";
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
// from its first point: 0 a flower, 1 a butterfly, 2 a koi, 3 a leaf, 4 a dragonfly, 5 a lily pad.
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
    : kind === 2 ? [[0xff7a2a, [0.95, 0, 0.5, 0.36, -0.2, 0.3, -0.55, 0, -0.2, -0.26, 0.5, -0.32]], [0xff9c4a, [-0.45, 0, -1, 0.45, -0.85, 0, -1, -0.4]], [0xfff4e8, [0.3, 0.3, -0.05, 0.28, 0, -0.28, 0.4, -0.3]]]
    : kind === 3 ? [[NHC_GREENS[v % 2], [0, -1, 0.5, -0.4, 0.5, 0.25, 0, 1, -0.5, 0.25, -0.5, -0.4]], [0xc8f08a, [-0.04, -1, 0.04, -1, 0, 0.8]]]
    : kind === 4 ? [...nhcPair(0x9cf4f0, [0, 0.35, 0.9, 0.75, 1, 0.5]), ...nhcPair(0xd8fbf6, [0, 0.25, 0.85, 0.1, 0.8, -0.12]), [c, [-0.09, 0.6, 0.09, 0.6, 0.04, -1, -0.04, -1]]]
    : [[0x3fb070, nhcRing(9, 0.95).slice(0, 16)], ...nhcPetals(6, 0.62, c, 0xfff4e8)]);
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
  // Leaves that hang from a height y along u0 to u1, in two greens. (Too small to see from 110 m: geom.ts fineFrom.)
  leaves(u0: number, u1: number, y: number, o: number, drop = 0.5, every = 1.05) {
    const n = Math.max(2, Math.round((u1 - u0) / every)), b = (u1 - u0) / n, n0 = this.s.mark();
    for (let i = 0; i < n; i++) this.shape(u0 + (i + 0.5) * b, y, 1, o, [-b * 0.55, 0, b * 0.55, 0, b * 0.1, -drop * (i % 3 ? 1 : 0.6)], NHC_GREENS[i % 2]);
    this.s.fineFrom(n0);
  }
  // A planted awning: a white edge over a band of light, leaves hanging from it, planting on top, and its
  // underside lit. Its foot is at y and it reaches `out`.
  awning(u0: number, u1: number, y: number, out: number, v: number) {
    if (u1 - u0 < 1) return;
    const P = this.at.bind(this), c = NHC_EDGES[v % 4];
    this.g(u0, u1, y, y + 0.26, out, c); this.q(u0, u1, y + 0.26, y + 0.5, out, NHC_WHITE);
    this.s.quad(P(u0, y + 0.5, out), P(u1, y + 0.5, out), P(u1, y + 0.72, 0.02), P(u0, y + 0.72, 0.02), NHC_GREENS[v % 2], -1);
    const n0 = this.s.mark();
    this.s.quad(P(u0, y, 0.02), P(u1, y, 0.02), P(u1, y, out), P(u0, y, out), 0xdff0e4, NHC_WARM);
    for (const [u, k] of [[u0, -1], [u1, 1]]) { const f = this.fin(u, 0, out, k); f.q(0, f.len, y, y + 0.5, 0, NHC_WHITE); }
    this.leaves(u0 + 0.1, u1 - 0.1, y + 0.04, out + 0.02);
    this.s.fineFrom(n0);   // (its underside, its ends and its leaves)
  }
  // A picture hung out from the wall, read from both ways along the street.
  hung(u: number, y: number, i: number, w = 1.75) {
    this.slab(u - 0.09, u + 0.09, y - 0.5, y + w * NHC_TALL + 0.1, 0.16, NHC_WHITE, NHC_E | NHC_T);
    for (const k of [-1, 1]) this.fin(u + k * 0.06, 0.12, 0.12 + w, k).pic(w / 2, y, w, i + (k > 0 ? 5 : 0), 0);
    this.slab(u - 0.06, u + 0.06, y, y + w * NHC_TALL, 0.12 + w, NHC_WHITE, NHC_T | NHC_B, NHC_GLOW, 0.12);
  }
  // Planting up a wall from y0 to y1, in leaves that lean from side to side, with a flower here and there.
  vine(u: number, y0: number, y1: number, r: number, v: number) {
    const n = Math.max(1, Math.round((y1 - y0) / 2.6)), h = (y1 - y0) / n;
    for (let i = 0; i < n; i++) { const k = (i + v) % 2 ? 1 : -1, y = y0 + i * h; this.shape(u, y, 1, 0.1 + (i % 2) * 0.05, [-r, 0, r, k * r * 0.5, r * 0.8, h * 1.05, -r * 0.8, h * 1.05 - k * r * 0.5], NHC_GREENS[(i + v) % 3]); }
    for (let i = 0; i < n; i += 3) this.art(0, u + ((i + v) % 2 ? 0.4 : -0.4) * r, y0 + (i + 0.6) * h, r * 0.6, 0.2, v + i);
  }
  // A blank wall: pictures over planting in leaning bands, under a line of light.
  blank(v: number, top: number) {
    const L = this.len, n = Math.max(1, Math.round(L / 5.2)), b = L / n, y1 = Math.min(top - 0.3, CURB_H + 4.4), w = Math.min(3.1, b * 0.72, (y1 - CURB_H - 0.9) / NHC_TALL);
    if (L < 2.2 || w < 1) return;
    for (let i = 0; i < n * 2; i++) this.shape((i + 0.5) * b / 2, CURB_H + 0.3, 1, 0.05, [-b / 4, 0, b / 4, 0, i === n * 2 - 1 ? b / 4 : b / 2.4, y1 - CURB_H - 0.3, i ? -b / 12 : -b / 4, y1 - CURB_H - 0.3], NHC_GREENS[(i + v) % 3], -1);
    for (let i = 0; i < n; i++) this.pic((i + 0.5) * b, CURB_H + 0.85, w, v + i * 5, 0.09);
    this.g(0.05, L - 0.05, y1, y1 + 0.28, 0.08, NHC_EDGES[v % 4]);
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
const nhcOf = (L: number[] = [], side: number, n: number) => { const out: number[][] = []; for (let i = 0; i < L.length; i += n) if (L[i] === side) out.push(L.slice(i + 1, i + n)); return out; };
const nhcClear = (u: number, h: number, l: number[][]) => l.every(([m, half]) => Math.abs(u - m) > half + h);

// ---- street fronts ------------------------------------------------------------------------------
// A street front: a picture in each bay but the doors', the awning over them, and a picture hung out at one end.
function nhcShopfront(w: NhcWall, v: number, bay: number, doors: number[][], posts: number[][]) {
  const L = w.len, n = Math.max(1, Math.round(L / bay)), b = L / n;
  for (let i = 0; i < n; i++) for (const [k, hw] of [[0.5, Math.min(1.4, b * 0.43)], [0.24, Math.min(0.9, b * 0.22)], [0.76, Math.min(0.9, b * 0.22)]]) {
    const u = (i + k) * b;
    if (hw < 0.55 || !nhcClear(u, hw + 0.15, doors)) continue;
    w.pic(u, CURB_H + 0.85, hw * 2, v + i * 5 + (k < 0.5 ? 3 : 0), 0.07);
    if (k === 0.5) break;
  }
  for (const [a, e] of nhcSpans(0.05, L - 0.05, posts.map(([u]) => [u, 0.35]))) w.awning(a, e, CURB_H + 3.3, 1.15, v);
  const u = v % 2 ? 0.5 : L - 0.5;
  if (L > 3 && nhcClear(u, 1.2, posts)) w.hung(u, CURB_H + 4.15, v * 5 + 2);
}
// A tall front over its awning: planting up it, and lines of light at its corners and along its top.
function nhcHigh(w: NhcWall, v: number, top: number) {
  const L = w.len, y0 = CURB_H + 4.3;
  if (top < y0 + 4) return;
  for (const u of [0.02, L - 0.3]) w.g(u, u + 0.28, y0, top, 0.06, 0xa8e8f0);
  w.g(0.02, L - 0.02, top - 0.35, top + 0.05, 0.08, NHC_EDGES[v % 3]);
  w.vine(L * (v % 2 ? 0.3 : 0.7), y0, Math.min(top - 0.6, y0 + 13), Math.min(1.3, L * 0.1), v);
}
function nhcFront(R: any, _g: Batch, s: Batch) {
  const [x0, z0, x1, z1] = R.rect, r = { x0, z0, x1, z1 };
  for (const f of R.f as number[]) { const w = nhcWall(s, r, f), v = R.v + f * 3; nhcShopfront(w, v, R.bay, nhcOf(R.d, f, 3), nhcOf(R.b, f, 2)); nhcHigh(w, v, R.top); }
}
function nhcLot(R: any, _g: Batch, s: Batch, rnd: () => number, t: Trim) {
  const w = nhcWall(s, t, 2), L = w.len, v = Math.floor(rnd() * 60), bays = Math.max(1, Math.round(L / BAY)), D = t.z1 - t.z0;
  const house = R.use === "house" || R.use === "row", door = house ? L * (Math.floor(bays / 2) + 0.5) / bays : bays > 1 ? L - L * Math.round(bays / 2) / bays : L / 2;
  if (R.use === "row") return;
  if (house) {
    const b = L / bays;
    for (let i = 0; i < bays; i++) { const u = (i + 0.5) * b; if (Math.abs(u - door) > b * 0.6) w.pic(u, CURB_H + 0.8, Math.min(2.3, b * 0.8), v + i * 5, 0.07); }
    w.awning(0.1, L - 0.1, CURB_H + 2.73, 0.7, v);
    if (v % 3 === 0 && L > 4) for (const q of [w, w.back()]) q.art(0, q === w ? L * 0.3 : L * 0.7, t.top + 1.2, 0.95, -0.2, v);   // a flower on its parapet
  } else {
    nhcShopfront(w, v, BAY, [[door, 0.8]], []);
    if (R.use === "tower" || t.top > 9) nhcHigh(w, v, t.top);
  }
  // Its side walls, which a corner or a gap shows to the street.
  if (D > 4) for (const k of [1, 3]) {
    const q = nhcWall(s, t, k), P = (u: number) => (k === 1 ? D - u : u);   // (u from the street's end)
    for (let u = 2.3, i = 0; u < D - 1.6 && i < (house ? 1 : 3); u += 4.6, i++) q.pic(P(u), CURB_H + 0.85, house ? 2.1 : 2.6, v + k * 3 + i * 5 + 1, 0.06);
    if (t.top > 3.6) q.g(0.1, D - 0.1, CURB_H + 3.05, CURB_H + 3.28, 0.06, NHC_EDGES[(v + k) % 4]);
  }
}
function nhcRow(R: any, _g: Batch, s: Batch, rnd: () => number, t: Trim) {
  if (t.front < 0) return;
  const w = nhcWall(s, t, t.front), L = w.len, v = Math.floor(rnd() * 60), n = Math.max(1, Math.round(L / BAY)), b = L / n;
  for (let i = 0; i < n; i++) if (i !== Math.floor(n / 2)) w.pic((i + 0.5) * b, CURB_H + 0.85, b * 0.74, v + i * 5, R.gable === undefined ? 0.07 : 0.8);
  if (R.gable === undefined) w.awning(0.1, L - 0.1, CURB_H + 2.75, 0.8, v);
  for (const k of [1, 3]) { const q = nhcWall(s, t, (t.front + k) % 4); q.pic(q.len / 2, CURB_H + 0.85, 2.8, v + k * 5, 0.06); }
}

// A park's hut, or a yard's container: pictures round it under a planted awning, a green roof and a flower on it.
function nhcStand(R: any, _g: Batch, s: Batch) {
  const L = R.L as StandLayout, B = standBox(L), box = L.stand === "container", f = FACE_OF[L.side], r = frontRect(L.side, B.a0, B.a1, B.n0, B.n1), v = Math.floor(L.look * 997), wide = wideDoor(DC.fac);
  const top = CURB_H + (box ? 2.9 : (wide ? WIDE_DOOR_H : DOOR_H) + 0.75), y = CURB_H + 0.3, dh = wide ? WIDE_DOOR_HALF : DOOR_HALF;
  for (let i = 0; i < 4; i++) {
    const w = nhcWall(s, r, (f + i) % 4), l = w.len;
    if (i) for (let j = 0, n = Math.max(1, Math.floor(l / 2.4)); j < n; j++) w.pic((j + 0.5) * l / n, y, Math.min(2.3, l / n - 0.15), v + i * 5 + j * 7, 0.16);
    else if (!box) {
      const [x, z] = frontPt(L.side, L.a + dh + 0.3, B.n0), [x1, z1] = frontPt(L.side, B.a1, B.n0), u = [[x, z], [x1, z1]].map(([p, q]) => Math.hypot(p - w.ax, q - w.az)), m = Math.abs(u[1] - u[0]);
      w.pic((u[0] + u[1]) / 2, y, Math.min(2.1, m), v, 0.16);
    }
    w.awning(-0.1, l + 0.1, top - 0.5, 0.95, v);
  }
  const cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2, w = nhcWall(s, r, f), d = B.n1 - B.n0;
  if (!box) s.prism(cx, top + 0.95, cz, B.a1 - B.a0 + 0.7, 1.8, d + 1.2, NHC_GREENS[v % 2], L.side < 2 ? 0 : Math.PI / 2);
  for (const q of [w, w.back()]) q.art(0, q.len / 2, top + (box ? 1 : 2.4), 1, -d / 2 * (q === w ? 1 : -1) + 0.05, v);
}

// ---- docks and garages --------------------------------------------------------------------------
function nhcDock(R: any, g: Batch, s: Batch, _rnd: () => number, t: Trim) {
  const L = R.L as DockLayout, side = L.side, P = DOCK_PLATFORM, H = dockDoorH(L), dw = dockDoorW(L), used = dockUsedBays(L), v = Math.floor(L.look * 997);
  const W: Rect = frontRect(side, L.a0, L.a1, L.wall, 39.5), f = FACE_OF[side], w = nhcWall(s, W, f);
  // (Frontage a to u along the wall, by where its own end falls.)
  const [ex, ez] = frontPt(side, L.a0, L.wall), flip = Math.hypot(ex - w.ax, ez - w.az) > 1, U = (a: number) => flip ? L.a1 - a : a - L.a0;
  L.bays.forEach((b, i) => {
    // (docksite.ts buildDockSite leaves some doors part open, by this same number.)
    if (hash2(Math.floor(L.look * 1e6), i, 0x77, 0) < 0.18 && !used.some((u) => Math.abs(u - i) <= 1)) return;
    // Each door is a window into the glasshouse: a picture over planting.
    // (A used door's lies under the dark that covers the door from the floor up as it rises, 14 cm out: dockfx.ts.)
    const u = U(b), y0 = P + 0.06, y1 = P + H - 0.1, pw = Math.min(dw * 2 - 0.16, (y1 - y0 - 0.3) / NHC_TALL), py = y1 - pw * NHC_TALL - 0.06;
    w.g(u - dw + 0.04, u + dw - 0.04, y0, y1, 0.112, [NHC_DEEP, 0x1c6a44, 0x2a5aa0][(v + i) % 3]);
    for (const k of [-1, 0, 1]) w.shape(u + k * dw * 0.62, y0, 1, 0.12, [-dw * 0.3, 0, dw * 0.3, 0, k * 0.1, py - y0 + 0.1], NHC_GREENS[(i + k + 1) % 2]);
    w.pic(u, py, pw, v + i * [5, 7, 1][v % 3], 0.128);
  });
  // A lit line and hanging leaves over the doors, light along the platform's face, and flowers on the roof's edge.
  const face = nhcWall(s, frontRect(side, L.a0, L.a1, L.edge, L.wall), f), y1 = P + H + 1.15, S = L.deep ? dockSign(L, DC.fac) : null;
  face.g(0.05, face.len - 0.05, 0.3, 0.62, 0.03, NHC_EDGES[v % 4]);
  if (t.top > y1 + 1) for (const [a, b] of nhcSpans(0.1, w.len - 0.1, S ? [[U(S.a), 5.3]] : [])) { w.slab(a, b, y1, y1 + 0.5, 0.3, NHC_WHITE, NHC_T | NHC_B | NHC_E); w.g(a, b, y1 + 0.12, y1 + 0.38, 0.32, NHC_EDGES[v % 4]); w.leaves(a, b, y1 + 0.05, 0.31, 0.7, 1.3); }
  for (let i = 0; i < 5; i++) { const u = (i + 0.5) * w.len / 5, k = [1.2, 1.7, 2.1, 1.6, 1.3][i]; w.art(i % 2 ? 3 : 0, u, t.top + k * 0.9, k, 0.09, v + i); }
  // Lily pads painted on the yard's floor.
  const m = (L.bays[used[0]] + (L.a0 + L.a1) / 2) / 2, deep = Math.min(L.edge - 1.2, 15);
  for (const [a, n, k] of [[m, 0.55, 3.4], [m - 7.5, 0.3, 1.8], [m + 7.5, 0.72, 2], [m - 13, 0.7, 1.5], [m + 13, 0.35, 1.6]]) if (L.deep || k > 3) { const r = Math.min(k, deep * 0.4), [x, z] = frontPt(side, Math.max(10 + r, Math.min(50 - r, a)), L.edge - deep * n); nhcFlat(g, 5, x, 0.052, z, r, v + Math.round(a), -1); }
  for (const k of [1, 2, 3]) nhcWall(s, W, (f + k) % 4).blank(v + k * 3, t.top);
}
// A picture lying flat.
function nhcFlat(b: Batch, kind: number, x: number, y: number, z: number, k: number, v: number, tile = NHC_GLOW) {
  b.aux.set(0, 0, tile);
  nhcArt(kind, v).forEach(([c, p], i) => { for (let j = 2; j + 3 < p.length; j += 2) b.tri(x + p[0] * k, y + i * 0.007, z - p[1] * k, x + p[j] * k, y + i * 0.007, z - p[j + 1] * k, x + p[j + 2] * k, y + i * 0.007, z - p[j + 3] * k, c, [0, 1, 0], tile !== -1); });
  b.aux.set(0, 0, -1);
}
// On a garage's roof: pictures on the stair tower either side of its door, a glass tree on top of it, and
// planting along the parapets.
function nhcRoof(R: any, _g: Batch, s: Batch) {
  const side = R.side, v = R.v, w = nhcWall(s, frontRect(side, 29.5, 35.5, 40.2, 41.97), FACE_OF[side]), Y = GARAGE_H;
  for (const k of [-1, 1]) w.pic(3 + k * 1.95, Y + 0.5, 1.75, v + k * 4 + 4, 0.05);
  w.g(0.1, 5.9, Y + 2.55, Y + 2.85, 0.06, NHC_EDGES[v % 4]);
  const [x, z] = frontPt(side, 32.5, 41.1); nhcGlassTree(s, x, Y + 2.9, z, 5.2, v);
  for (const [a0, a1, n0, n1] of [[25, 41.5, 3, 3.3], [29, 37.5, 41.7, 42]]) {   // (garage.ts garageRoof's)
    const r = frontRect(side, a0, a1, n0, n1), c = NHC_EDGES[v % 4], long = r.x1 - r.x0 > r.z1 - r.z0;
    for (const f of long ? [0, 2] : [1, 3]) { const q = nhcWall(s, r, f); if (q.len > 2) { q.g(0.1, q.len - 0.1, Y + 0.55, Y + 0.8, 0.03, c); q.leaves(0.1, q.len - 0.1, Y + 1.0, 0.05, -0.45, 1.5); } }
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
// A giant flower, h m to its middle, its face to the road and from it.
function nhcBloom(R: any, _g: Batch, s: Batch) {
  const h = R.h, v = R.v, k = h * 0.36;
  pavementObstacle(0, 0, 0.3); overhead(-k, -0.5, k, 0.5);
  s.tubeSeg(0, h / 2, 0, 0.09, h, NHC_GREENS[0], 4);
  for (const w of [new NhcWall(s, k, 0.06, -1, 0, k * 2), new NhcWall(s, -k, -0.06, 1, 0, k * 2)]) { w.art(0, k, h, k, 0.16, v); const n0 = s.mark(); for (const e of [-1, 1]) w.shape(k, h * 0.2, h * 0.3, 0, [0, 0, e * 0.8, 0.5, e, 1.1, e * 0.2, 0.7], NHC_GREENS[1]); s.fineFrom(n0); }
}
// A small glasshouse on open ground, a picture on each side.
function nhcHouse(R: any, _g: Batch, s: Batch) {
  const r = { x0: -1.7, z0: -1.3, x1: 1.7, z1: 1.3 }, v = R.v, y = CURB_H - 0.1;
  for (let f = 0; f < 4; f++) { const w = nhcWall(s, r, f), L = w.len; w.slab(-0.1, L + 0.1, y, y + 0.55, 0.1, NHC_WHITE, NHC_T); w.g(0, L, y + 0.55, y + 2.7, 0, [0x58c8c0, 0x68b8d8, 0x78c890][v % 3]); w.pic(L / 2, y + 0.68, 2.4, v + f * 5, 0.03); }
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
    const n0 = s.mark();
    for (const e of [-1, 1]) q.shape(U(0), 2.6, 1, 0.1, [0, 0, e * 0.5, 0.75, e * 0.62, 1.6, e * 0.12, 1], NHC_GREENS[1]);
    s.fineFrom(n0);
  }
  s.aux.set(0, 0, NHC_GLOW);
  for (const [u, y, r] of [[-0.95, 6.55, 0.42], [L * 0.6, 7.3, 0.36], [L, 6.95, 0.46]]) { const [px, , pz] = w.at(u, 0, 0); s.cone(px, y, pz, r, 0.8, u === L ? 0xfff0c8 : c, 4); }
  s.aux.set(0, 0, -1);
}
// A planted arch across a street: white ribs with leaves and flowers, and a picture over the middle.
function nhcArch(R: any, _g: Batch, s: Batch) {
  const h = R.half, v = R.v, n = 8, Y = (u: number) => CURB_H + 6.5 + 1.5 * (1 - (u / h - 1) ** 2), c = NHC_EDGES[v % 4];
  for (const k of [-1, 1]) { pavementObstacle(0, k * h, 0.3); s.box(0, 3.4, k * h, 0.4, 6.9, 0.4, NHC_WHITE); }
  for (const w of nhcAcross(s, h, 0.44)) {
    for (let i = 0; i < n; i++) {
      const a = i * h * 2 / n, b = a + h * 2 / n, ya = Y(a), yb = Y(b), q = (p: number, r: number, col: number, t: number) => s.quad(w.at(a, ya + p, 0), w.at(b, yb + p, 0), w.at(b, yb + r, 0), w.at(a, ya + r, 0), col, t);
      q(0, 0.26, c, NHC_GLOW); q(0.26, 0.55, NHC_WHITE, -1);
      w.shape((a + b) / 2, (ya + yb) / 2 + 0.06, 1, 0.02, [-0.5, 0, 0.5, 0, i % 2 ? 0.2 : -0.2, -0.7], NHC_GREENS[i % 2]);
    }
    for (const k of [0.34, 1.66]) w.art(0, h * k, Y(h * k) + 0.35, 0.85, 0.06, v + (k > 1 ? 2 : 0));
    w.pic(h, Y(h) + 0.4, 2.7, v * 5, 0.02);
  }
  overhead(-0.6, -h - 0.3, 0.6, h + 0.3);
}
// What shines in each junction: a water lily, inside the crossings and clear of every painted line.
function nhcLily(R: any, _g: Batch, s: Batch) {
  if (DC.plan?.climate?.snowCover) return;
  s.aux.set(0, 0, NHC_GLOW);
  const P = nhcRing(10, 4.2), c = NHC_HUES[R.v % 6], ring = (l: NhcLayers, k: number, y: number) => { for (const [q, p] of l) for (let j = 2; j + 3 < p.length; j += 2) s.tri(p[0] * k, y, p[1] * k, p[j] * k, y, p[j + 1] * k, p[j + 2] * k, y, p[j + 3] * k, q, [0, 1, 0], true); };
  ring([[0x155a62, P]], 1, 0.03); ring(nhcPetals(10, 1, c, 0xd8a8c8), 3.7, 0.055); ring(nhcPetals(6, 1, 0xe8d8e0, 0xe8c840, 0.3), 1.7, 0.08);
  s.aux.set(0, 0, -1);
}
// A picture in lit glass in a pavement. (None under snow.)
function nhcInlay(R: any, _g: Batch, s: Batch) { if (!DC.plan?.climate?.snowCover) nhcFlat(s, [2, 5, 1, 2, 4][R.v % 5], 0, CURB_H + 0.024, 0, 1.15, R.v); }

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
    for (let f = 0; f < 4; f++) { const w = nhcWall(s, r, f); w.q(0, w.len, 9.5, 13.4, 0, NHC_WHITE); w.pic(w.len / 2, 10.1, Math.min(3, w.len - 0.1), R.end * 3 + f * 5, 0.03); w.g(0, w.len, 13.1, 13.5, 0.03, NHC_TEAL); }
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
function nhcHalo(b: Batch, w: NhcWall, u: number, y: number, k: number, v: number, lit: boolean) {
  const o = lit ? 0.1 * k : 0, R = NHC_HALO_R * k;
  if (!lit) w.hoop(u, y, R - 1.3 * k, R, 0, NHC_WHITE, 24);
  w.hoop(u, y, R - 0.95 * k, R - 0.4 * k, o + 0.04 * k, NHC_EDGES[v % 4], 24);
  w.art([1, 0, 4, 2][v % 4], u, y, 8.6 * k, o + 0.06 * k - 0.6 * k, v, -1);
}
function nhcHaloMark(b: Batch, half: number, v: number, lit: boolean) {
  const y = NHC_HALO_Y + NHC_HALO_R, foot = y - Math.sqrt(NHC_HALO_R ** 2 - half * half) + 0.4;
  nhcAcross(b, half, 1.3).forEach((w, i) => {
    nhcHalo(b, w, half, y, 1, v, lit);
    if (!lit && !i) for (let j = 0; j < 24; j++) for (const r of [NHC_HALO_R, NHC_HALO_R - 1.3]) { const P = (q: number, o: number) => w.at(half + Math.cos(q * Math.PI / 12) * r, y + Math.sin(q * Math.PI / 12) * r, o); const p = [P(j, 0), P(j + 1, 0), P(j + 1, -1.3), P(j, -1.3)]; if (r === NHC_HALO_R) p.reverse(); b.quad(p[0], p[1], p[2], p[3], 0xb4c8c8, -1); }
  });
  for (const k of [-1, 1]) if (lit) b.box(0, foot / 2 + 4, k * half, 0.68, 0.4, 0.68, NHC_EDGES[v % 4]); else b.box(0, foot / 2, k * half, 0.6, foot, 0.6, NHC_WHITE);
}

function* nhcListed(plan: CityPlan, k: string): Generator<any> {
  for (const l of [...plan.contents!.blocks.values(), ...plan.contents!.streets.values()]) for (const r of l) if (r.k === k) yield r;
}
export const NHC_DRESS: CityDress = {
  draws: {
    nhcFront, nhcRoof, nhcArch, nhcLily, nhcInlay, nhcBloom, nhcHouse, nhcCase, nhcPylon,
    nhcHalo: (R: any, _g, s) => { for (const k of [-1, 1]) { pavementObstacle(0, k * R.half, 0.4); for (const w of nhcAcross(s, 0.4, 0.66)) { const q = new NhcWall(s, w.ax, w.az + k * R.half, w.dx, w.dz, w.len); q.vine(0.4, CURB_H, 5.6, 0.36, R.v); } } },
    nhcTree: (R: any, _g, s) => { pavementObstacle(0, 0, 0.4); const k = R.h * 0.4; overhead(-k, -k, k, k); nhcGlassTree(s, 0, 0, 0, R.h, R.v); },
  },
  trim: { lotBuilding: nhcLot, rowHouse: nhcRow, dock: nhcDock, stand: nhcStand },
  lamp: nhcLamp,
  markReach: 900,
  marks: (plan) => [...nhcListed(plan, "nhcHalo")].map((r: Recipe & { half: number; v: number }, i) => ({ name: `halo ${i}`, at: r.at!, draw: (b: Batch) => nhcHaloMark(b, r.half, r.v, false), lights: (b: Batch) => nhcHaloMark(b, r.half, r.v, true) })),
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
  // Open water with green islands, wind turbines, and giants at both ends of the two ways that most of its
  // streets run: glass trees, a glasshouse dome with a flower in it, and Halos, up to 150 m tall.
  backdrop(b, B) {
    B.fog();
    for (let i = 0; i < 40; i++) {
      const P = (j: number, y: number, d: number) => { const [x, z] = B.at(j / 40 * 2 * Math.PI, B.R + d); return [x, y, z]; };
      const hill = (j: number) => 10 + 30 * Math.max(0, Math.sin(j * 0.9) * Math.sin(j * 2.3 + 1));
      b.quad(P(i, -4, 90), P(i + 1, -4, 90), P(i + 1, 9, 90), P(i, 9, 90), i % 2 ? 0x3f9fb4 : 0x4aacbe, -1);
      b.quad(P(i, 8, 80), P(i + 1, 8, 80), P(i + 1, hill((i + 1) % 40), 80), P(i, hill(i), 80), B.haze(0x3f9a5a, 0.25), -1);
    }
    const put = (a: number, draw: (to: Batch, lit: boolean) => void) => { const [x, z] = B.at(a, B.R + 20), r = Math.PI / 2 - a; for (const lit of [false, true]) { const p = new Batch(); draw(p, lit); (lit ? B.glow : b).stamp(p.take(), x, 4, z, r, 0xffffff, false); } };
    [270, 260, 281, 180, 190, 170, 90, 100, 80, 0, 350, 11].forEach((deg, i) => put(deg * Math.PI / 180, (p, lit) => {
      const w = new NhcWall(p, 70, 0, -1, 0, 140), v = i;   // (facing the town, local -z)
      if (i % 3 === 0) { if (!lit) { w.q(64, 67, 0, 30, -1, 0xb8ccd0); w.q(73, 76, 0, 30, -1, 0xb8ccd0); } nhcHalo(p, w, 70, 78, 5, v, lit); }
      else if (i % 3 === 1) for (const [x, h] of [[-34, 96], [0, 134], [32, 80]]) nhcGiantTree(p, x, h, v, lit);
      else {
        if (!lit) for (let j = 0; j < 10; j++) w.shape(70, 0, 62, 0, [0, 0, ...[j, j + 1].flatMap((m) => [Math.cos(m * Math.PI / 10), Math.sin(m * Math.PI / 10)])], j % 2 ? 0x7fc4c8 : 0x9fd8d4, -1);
        for (let j = 0; j <= 10; j++) { const a = j / 10 * Math.PI, e = 0.015; w.shape(70, 0, 63, 0.5, [0, 0, Math.cos(a - e), Math.sin(a - e), Math.cos(a + e), Math.sin(a + e)], lit ? 0x58b8b0 : 0xe4eeec, -1); }
        w.art(0, 70, 34, 27, 1, v, -1);
      }
    }));
    for (let i = 0; i < 9; i++) put(0.5 + i * 0.69, (p, lit) => { const w = new NhcWall(p, 40, 0, -1, 0, 80); if (lit) { w.q(38.5, 41.5, 92, 95, 2, 0xff5a4a); return; } w.shape(40, 0, 1, 0, [-1.6, 0, 1.6, 0, 1, 92, -1, 92], 0xdce6e8, -1); for (let k = 0; k < 3; k++) { const a = i + k * 2.094; w.shape(40, 92, 40, 1, [0, 0, Math.cos(a - 0.12) * 0.3, Math.sin(a - 0.12) * 0.3, Math.cos(a), Math.sin(a)], 0xe8f0f0, -1); } });
  },
};
// A glass tree on the skyline, flat, its bowl up at h.
function nhcGiantTree(b: Batch, x: number, h: number, v: number, lit: boolean) {
  const w = new NhcWall(b, x + 60, 0, -1, 0, 120), R = h * 0.34, c = NHC_HUES[(v + (x > 0 ? 1 : x < 0 ? 2 : 0)) % 6];
  if (!lit) { w.shape(60, 0, 1, 0, [-h * 0.06, 0, h * 0.06, 0, h * 0.025, h * 0.75, -h * 0.025, h * 0.75], 0xdce8e6, -1); w.shape(60, h * 0.08, 1, 1, [-h * 0.09, 0, h * 0.09, 0, 0, h * 0.5], 0x3f9a58, -1); }
  for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.36, P = (q: number, k: number) => [Math.sin(a + q) * R * k, Math.cos(a + q) * R * k * 0.75]; w.shape(60, h * 0.68, 1, 2, [0, 0, ...P(-0.16, 0.7), ...P(0, 1.25), ...P(0.16, 0.7)], i % 2 ? c : 0x7fe8c8, -1); }
  w.shape(60, h * 0.68, R * 0.42, 3, nhcRing(8, 1), 0x58e0a0, -1);
}
