// Empire Point's own drawing (docs/long-day-cities.md, "Empire Point"): its Art Deco buildings, lamps,
// docks, sun gates and spire. Every top-level name starts with "emp", "EMP" or "Emp", since the build
// joins all modules in one scope.
import type { CityDress } from "../citydress.ts";
import { moverBeam } from "../citymovers.ts";
import { GARAGE_H } from "../route.ts";
import type { CityPlan } from "../cityplan.ts";
import { FACE_OF, frontRect } from "../citykit.ts";
import type { Recipe, Trim } from "../contents.ts";
import { DC, marqueeCanopy, overhead, pavementObstacle } from "../decor.ts";
import { facadeBox } from "../facade.ts";
import { FACADE, panelTile } from "../facadetiles.ts";
import { DOCK_PLATFORM, dockDoorH, dockDoorW, dockUsedBays } from "../facilities.ts";
import type { DockLayout } from "../facilities.ts";
import type { Batch } from "../geom.ts";
import { CURB_H } from "../grid.ts";
import { CS } from "../palette.ts";
import { hash2 } from "../rng.ts";
import { frontPt } from "../shapes.ts";
import type { Rect } from "../shapes.ts";
import { shade } from "../colour.ts";

const EMP_IVORY = 0xf2ead6, EMP_BLACK = 0x2c2f36, EMP_GOLD = 0xd8a93a, EMP_JADE = 0x2f9f93, EMP_CORAL = 0xe0674a;
const EMP_GLOW = -6, EMP_WARM = -2;   // (tiles that shine after dark in their own colour, and in lamplight)
const EMP_TRIM = [EMP_JADE, EMP_CORAL, EMP_GOLD], EMP_NEON = [0x3fe0c8, 0xff7a4c, 0xffc04a];

// ---- walls --------------------------------------------------------------------------------------
// One side of a box footprint: u runs along it from its left as the street sees it, o out from it.
interface EmpWall { ax: number; az: number; dx: number; dz: number; len: number }
function empWall(r: Rect, side: number): EmpWall {
  const c = [[r.x0, r.z1], [r.x1, r.z1], [r.x1, r.z0], [r.x0, r.z0]], [ax, az] = c[side], [bx, bz] = c[(side + 1) % 4], len = Math.hypot(bx - ax, bz - az);
  return { ax, az, dx: (bx - ax) / len, dz: (bz - az) / len, len };
}
const empAt = (w: EmpWall, u: number, y: number, o: number): [number, number, number] => [w.ax + w.dx * u - w.dz * o, y, w.az + w.dz * u + w.dx * o];
function empQuad(s: Batch, w: EmpWall, u0: number, u1: number, y0: number, y1: number, o: number, c: number, tile = -1) {
  s.quad(empAt(w, u0, y0, o), empAt(w, u1, y0, o), empAt(w, u1, y1, o), empAt(w, u0, y1, o), c, tile);
}
// A slab on a wall, from o0 to o out of it: its front, and those of its other faces that can be seen,
// so that a piece costs 2 triangles a face and none for what is hidden.
const EMP_T = 1, EMP_B = 2, EMP_E = 4, EMP_K = 8;   // top, underside, ends, back
function empSlab(s: Batch, w: EmpWall, u0: number, u1: number, y0: number, y1: number, o: number, c: number, faces: number, tile = -1, o0 = 0) {
  const P = (u: number, y: number, n: number) => empAt(w, u, y, n);
  empQuad(s, w, u0, u1, y0, y1, o, c, tile);
  if (faces & EMP_T) s.quad(P(u0, y1, o), P(u1, y1, o), P(u1, y1, o0), P(u0, y1, o0), c, -1);
  if (faces & EMP_B) s.quad(P(u0, y0, o0), P(u1, y0, o0), P(u1, y0, o), P(u0, y0, o), c, -1);
  if (faces & EMP_E) { s.quad(P(u0, y0, o0), P(u0, y0, o), P(u0, y1, o), P(u0, y1, o0), c, -1); s.quad(P(u1, y0, o), P(u1, y0, o0), P(u1, y1, o0), P(u1, y1, o), c, -1); }
  if (faces & EMP_K) s.quad(P(u1, y0, o0), P(u0, y0, o0), P(u0, y1, o0), P(u1, y1, o0), c, -1);
}
// A half-round fan of n rays standing flat on a wall, its middle at (u, y).
function empFan(s: Batch, w: EmpWall, u: number, y: number, r: number, o: number, cols: number[], n: number, tile = -1, both = false) {
  s.aux.set(0, 0, tile);
  const face = [-w.dz, 0, w.dx] as const, back = [w.dz, 0, -w.dx] as const;
  for (let i = 0; i < n; i++) {
    const a = Math.PI * i / n, b = Math.PI * (i + 1) / n, p = empAt(w, u, y, o), q = empAt(w, u - Math.cos(a) * r, y + Math.sin(a) * r, o), t = empAt(w, u - Math.cos(b) * r, y + Math.sin(b) * r, o);
    s.tri(...p, ...q, ...t, cols[i % cols.length], face, true);
    if (both) s.tri(...p, ...q, ...t, cols[i % cols.length], back, true);
  }
  s.aux.set(0, 0, -1);
}
// One frame of the city's painted cell, `h` tall: 0 a sunburst, 1 a tower in rays, 2 a fountain, 3 a winged wheel.
function empPanel(s: Batch, w: EmpWall, u: number, y: number, h: number, o: number, frame: number) {
  empQuad(s, w, u - h * 0.84, u + h * 0.84, y, y + h, o, 0xffffff, panelTile("metro-empire-point", "lit", frame));
}
// Art at eye level, about 2z wide with its foot at y: the painted panel `p`, or for 4 half a sun, for 5
// nested arches, and for 6 a stepped tower of stripes. It shines after dark.
function empArt(s: Batch, w: EmpWall, u: number, y: number, z: number, p: number, v: number, o: number) {
  const c = EMP_NEON[v % 3], d = EMP_TRIM[(v + 1) % 3];
  if (p === 4) { empFan(s, w, u, y, z, o, [c, EMP_IVORY], 9, EMP_GLOW); empFan(s, w, u, y, z * 0.36, o + 0.02, [d], 5, EMP_GLOW); }
  else if (p < 4) empPanel(s, w, u, y + z * 0.5, z * 1.19, o, p);
  else if (p === 5) [c, EMP_IVORY, d, EMP_BLACK].forEach((q, i) => empFan(s, w, u, y, z * (1 - i * 0.26), o + i * 0.02, [q], 7, i < 3 ? EMP_GLOW : -1));
  else for (let i = -2; i <= 2; i++) empQuad(s, w, u + (i * 0.38 - 0.16) * z, u + (i * 0.38 + 0.16) * z, y, y + z * (1.75 - Math.abs(i) * 0.5), o, i % 2 ? EMP_IVORY : c, EMP_GLOW);
}
// A stepped parapet over a wall whose top is at y: each step is [half its width, its height over y, colour].
function empCrest(s: Batch, w: EmpWall, u: number, y: number, steps: [number, number, number][], o = 0.14) {
  let y0 = y - 0.5;
  steps.forEach(([hw, h, c], i) => { empSlab(s, w, u - hw, u + hw, y0, y + h, o + i * 0.05, c, EMP_T | EMP_E | EMP_K, -1, -0.36 - i * 0.05); y0 = y + h - 0.02; });
}
// A flat roof, inlaid with a low stepped block for the camera that looks down on it.
function empRoof(s: Batch, r: Rect, y: number, v: number, high = 1) {
  const c = CS.roofs[v % CS.roofs.length], cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2, w = r.x1 - r.x0, d = r.z1 - r.z0;
  s.quad([r.x0, y, r.z1], [r.x1, y, r.z1], [r.x1, y, r.z0], [r.x0, y, r.z0], c, -1);
  if (w < 9 || d < 9) return;
  const tier = (k: number, y0: number, y1: number, col: number) => { const q = { x0: cx - w * k / 2, x1: cx + w * k / 2, z0: cz - d * k / 2, z1: cz + d * k / 2 }; for (let i = 0; i < 4; i++) { const W = empWall(q, i); empQuad(s, W, 0, W.len, y0, y1, 0, col); } s.quad([q.x0, y1, q.z1], [q.x1, y1, q.z1], [q.x1, y1, q.z0], [q.x0, y1, q.z0], col, -1); };
  tier(0.62, y, y + 0.5 * high, shade(EMP_TRIM[v % 3], 0.8)); tier(0.34, y + 0.5 * high, y + 1.3 * high, EMP_IVORY);
}
// u0 to u1 without the stretches round the places in `cuts` (pairs: middle, half).
function empSpans(u0: number, u1: number, cuts: number[][]): [number, number][] {
  const out: [number, number][] = []; let a = u0;
  for (const [m, h] of [...cuts].sort((p, q) => p[0] - q[0])) { if (m + h <= a || m - h >= u1) continue; if (m - h - a > 0.4) out.push([a, m - h]); a = Math.max(a, m + h); }
  if (u1 - a > 0.4) out.push([a, u1]);
  return out;
}
const empOf = (l: unknown, side: number, n: number) => { const L = (l as number[] | undefined) ?? [], out: number[][] = []; for (let i = 0; i < L.length; i += n) if (L[i] === side) out.push(L.slice(i + 1, i + n)); return out; };

// ---- street fronts ------------------------------------------------------------------------------
const EMP_MQ0 = 3.62, EMP_MQ1 = 4.34, EMP_MQ = 0.95;   // a canopy's underside, top and reach
// The streamlined canopy along a front: ivory over a neon band over ivory, its underside lit.
function empCanopy(s: Batch, w: EmpWall, spans: [number, number][], v: number) {
  const neon = EMP_NEON[v % 3], y = (k: number) => CURB_H + EMP_MQ0 + (EMP_MQ1 - EMP_MQ0) * k;
  for (const [a, b] of spans) {
    empQuad(s, w, a, b, y(0), y(0.34), EMP_MQ, EMP_IVORY); empQuad(s, w, a, b, y(0.34), y(0.66), EMP_MQ, neon, EMP_GLOW);
    empSlab(s, w, a, b, y(0.66), y(1), EMP_MQ, EMP_IVORY, EMP_T);
    const P = (u: number, o: number) => empAt(w, u, y(0), o);
    s.quad(P(a, 0), P(b, 0), P(b, EMP_MQ), P(a, EMP_MQ), 0xcfc3a4, EMP_WARM);
    for (const [u, k] of [[a, 1], [b, -1]]) { const p = empAt(w, u, y(0), k > 0 ? 0 : EMP_MQ), q = empAt(w, u, y(0), k > 0 ? EMP_MQ : 0); s.quad(p, q, [q[0], y(1), q[2]], [p[0], y(1), p[2]], EMP_IVORY, -1); }
  }
}
// A street corner between walls A (its right end) and B (its left end): the canopy carried round it,
// and a drum over it, ringed in neon, stepping up past the roof.
function empCorner(s: Batch, A: EmpWall, top: number, v: number) {
  const [x, , z] = empAt(A, A.len, 0, 0), y0 = CURB_H + EMP_MQ0, y1 = CURB_H + EMP_MQ1, neon = EMP_NEON[v % 3], wall = v % 2 ? EMP_BLACK : EMP_IVORY, hi = top + 2.6;
  s.cyl(x, (y0 + y1) / 2 - 0.02, z, 1.42, y1 - y0 + 0.1, EMP_IVORY, 8);   // (its ends stand off the canopies')
  s.tubeSeg(x, (y1 + hi) / 2, z, 1.2, hi - y1, wall, 8);
  s.aux.set(0, 0, EMP_GLOW); s.tubeSeg(x, (y0 + y1) / 2, z, 1.46, 0.24, neon, 8); for (const y of [hi - 0.55, hi - 1.35]) s.tubeSeg(x, y, z, 1.25, 0.34, neon, 8); s.aux.set(0, 0, -1);
  s.cyl(x, hi + 0.25, z, 0.95, 0.5, EMP_GOLD, 8); s.cyl(x, hi + 0.8, z, 0.5, 0.6, EMP_IVORY, 6);
}
// A pier of dark stone from the ground to y1.
function empPier(s: Batch, w: EmpWall, u: number, hw: number, y1: number, o: number, c = EMP_BLACK) {
  empSlab(s, w, u - hw, u + hw, CURB_H, y1, o, c, EMP_E | EMP_T);
}
const empClear = (u: number, h: number, l: number[][]) => l.every(([m, half]) => Math.abs(u - m) > half + h);

function empShop(R: Recipe, _g: Batch, s: Batch) {
  const [x0, z0, x1, z1] = R.rect as number[], r = { x0, z0, x1, z1 }, floors = R.floors as number, wall = R.wall as number, v = R.v as number, low = !!R.low, F = R.f as number[], pic = R.pic as number[] | undefined;
  const bands = [{ tile: FACADE.STOREFRONT, floors: 1, floorH: 4.2 }, ...(floors > 1 ? [{ tile: R.tile as number, floors: floors - 1, floorH: 3.4 }] : [])];
  const top = facadeBox(s, x0, z0, x1, z1, CURB_H, bands, wall);
  empRoof(s, r, top, v);
  for (const f of F) {
    const w = empWall(r, f), L = w.len, doors = empOf(R.d, f, 3), posts = empOf(R.b, f, 2), tc = EMP_TRIM[v % 3], next = F.includes((f + 1) % 4), prev = F.includes((f + 3) % 4);
    for (const [a, b] of empSpans(0, L, doors.map(([u, h]) => [u, h + 0.35]))) empSlab(s, w, a, b, CURB_H, CURB_H + 0.62, 0.1, EMP_BLACK, EMP_T);
    const n = Math.round(L / 3.4);
    for (let i = 0; i <= n; i += 2) { const u = Math.min(L - 0.3, Math.max(0.3, i * L / n)); if (empClear(u, 0.75, doors)) empPier(s, w, u, 0.3, CURB_H + EMP_MQ0, 0.16); }
    // One window of the shop, the nearest to the middle, has a picture, and fluting under it. The others keep
    // the goods their tile paints. (The tile's window is its bay's left 0.7.)
    const bay = L / n, u = Array.from({ length: n }, (_, i) => (i + 0.37) * bay).filter((q) => empClear(q, 1.1, doors)).sort((p, q) => Math.abs(p - L / 2) - Math.abs(q - L / 2))[0];
    if (pic?.[0] === f && u !== undefined) {
      empArt(s, w, u, CURB_H + 0.64, bay * 0.31, pic[1], v, 0.05);
      for (let j = 0; j < 5; j++) empQuad(s, w, u - 0.95 + j * 0.42, u - 0.75 + j * 0.42, CURB_H + 0.06, CURB_H + 0.56, 0.125, j % 2 ? EMP_IVORY : tc, EMP_GLOW);
    }
    empCanopy(s, w, empSpans(prev ? 0.6 : 0.05, next ? L - 0.6 : L - 0.05, posts.map(([u]) => [u, 0.35])), v);
    const c = v % 2 ? EMP_BLACK : EMP_IVORY, mid = L / 2;
    if (low) empCrest(s, w, mid, top, [[L / 2 - 0.02, 0.6, c], [L * 0.3, 1.1, tc]]);
    else empCrest(s, w, mid, top, [[L / 2 - 0.02, 0.6, c], [L * 0.32, 1.35, tc], [L * 0.14, 2.1, c]]);
    if (floors > 1) for (const k of [-1, 1]) empSlab(s, w, mid + k * L * 0.3 - 0.22, mid + k * L * 0.3 + 0.22, CURB_H + EMP_MQ1, top - 0.5, 0.2, tc, EMP_E);
    if (next) empCorner(s, w, top, v);
  }
}

function empRow(R: Recipe, _g: Batch, s: Batch) {
  const side = R.side as number, r = frontRect(side, R.a0 as number, R.a1 as number, R.n0 as number, (R.n0 as number) + 10), f = FACE_OF[side], floors = R.floors as number, wall = R.wall as number, v = R.v as number, rise = R.rise as number;
  const top = facadeBox(s, r.x0, r.z0, r.x1, r.z1, CURB_H, [{ tile: R.tile as number, floors, floorH: 3.1 }], wall, f, FACADE.DOOR);
  empRoof(s, r, top, v);
  const w = empWall(r, f), L = w.len, tc = EMP_TRIM[v % 3], neon = EMP_NEON[v % 3], c = v % 2 ? EMP_BLACK : EMP_IVORY;
  const bays = Math.max(1, Math.round(L / 3.4)), door = (Math.floor(bays / 2) + 0.5) / bays * L;
  // (The crest climbs house by house to the middle of the row.)
  empCrest(s, w, L / 2, top, [[L / 2 - 0.01, 0.5 + rise * 0.5, c], [L * 0.3, 1.1 + rise * 0.6, tc]]);
  empQuad(s, w, 0.05, L - 0.05, top - 0.15, top + 0.05, 0.17, neon, EMP_GLOW);
  empSlab(s, w, 0.02, 0.42, CURB_H, top - 0.5, 0.14, c === wall ? EMP_BLACK : c, EMP_E);
  for (let i = 1; i < floors; i++) empQuad(s, w, 0.42, L - 0.02, CURB_H + i * 3.1 - 0.22, CURB_H + i * 3.1 + 0.16, 0.04, i % 2 ? tc : EMP_IVORY);
  for (const k of [-1, 1]) for (let j = 0; j < 3; j++) empQuad(s, w, door + k * (0.86 + j * 0.13) - 0.06, door + k * (0.86 + j * 0.13) + 0.06, CURB_H, CURB_H + 3.02, 0.08, j % 2 ? EMP_BLACK : neon, j % 2 ? -1 : EMP_GLOW);
  // The fan over the door, on its shelf.
  empSlab(s, w, door - 1.05, door + 1.05, CURB_H + 3.02, CURB_H + 3.2, 0.75, EMP_BLACK, EMP_T | EMP_B | EMP_E);
  empFan(s, w, door, CURB_H + 3.2, 1.05, 0.5, [neon, EMP_IVORY], 7, EMP_GLOW);
}

function empCourt(R: Recipe, _g: Batch, s: Batch) {
  const [x0, z0, x1, z1] = R.rect as number[], r = { x0, z0, x1, z1 }, wall = R.wall as number, floors = R.floors as number, v = R.v as number, F = R.f as number[], pic = R.pic as number[] | undefined;
  const top = facadeBox(s, x0, z0, x1, z1, CURB_H, [{ tile: FACADE.PUNCHED, floors: 1, floorH: 3.4 }, { tile: R.tile as number, floors: floors - 1, floorH: 3.2 }], wall, R.side as number, FACADE.DOOR);
  empRoof(s, r, top, v, 2);
  const tc = EMP_TRIM[v % 3], neon = EMP_NEON[v % 3], c = v % 2 ? EMP_BLACK : EMP_IVORY;
  for (const f of F) {
    const w = empWall(r, f), L = w.len, door = f === R.side, doors = empOf(R.d, f, 3);
    // A bay of windows up the middle, proud of the wall, under a stepped head, which has the building's picture.
    const b0 = L * 0.4, b1 = L * 0.6, y0 = CURB_H + 3.4, P = (u: number, o: number) => empAt(w, u, 0, o), [p, q] = [P(b0, 0.5), P(b1, 0.5)];
    s.wall(p[0], p[2], q[0], q[2], y0, top, wall, R.tile as number, 2, 1, 0, floors - 1);
    for (const u of [b0, b1]) empSlab(s, w, u - 0.22, u + 0.22, door ? y0 : CURB_H, top + 1.2, 0.62, c, EMP_E | EMP_B | EMP_T);
    s.quad(empAt(w, b0, y0, 0), empAt(w, b1, y0, 0), empAt(w, b1, y0, 0.5), empAt(w, b0, y0, 0.5), 0xcfc3a4, EMP_WARM);
    empCrest(s, w, L / 2, top, [[L / 2 - 0.02, 0.6, c], [L * 0.34, 1.3, tc], pic?.[0] === f ? [2.5, 3.4, c] : [L * 0.14, 2.1, c]]);
    if (pic?.[0] === f) empPanel(s, w, L / 2, top + 0.6, 2.5, 0.72, pic[1]);
    empQuad(s, w, 0.1, L - 0.1, top - 0.2, top + 0.05, 0.18, neon, EMP_GLOW);
    for (const u of [0.45, L * 0.2, L * 0.8, L - 0.45]) if (empClear(u, 0.4, doors)) empSlab(s, w, u - 0.28, u + 0.28, CURB_H, top - 0.5, 0.2, EMP_BLACK, EMP_E);
    if (door) {
      empSlab(s, w, L / 2 - 1.9, L / 2 + 1.9, CURB_H + 3.1, CURB_H + 3.36, 1.3, EMP_BLACK, EMP_T | EMP_E | EMP_B);
      empFan(s, w, L / 2, CURB_H + 3.36, 1.5, 1.1, [neon, EMP_IVORY], 9, EMP_GLOW);
    }
  }
}

function empTower(R: Recipe, _g: Batch, s: Batch) {
  const [x0, z0, x1, z1] = R.rect as number[], r = { x0, z0, x1, z1 }, wall = R.wall as number, v = R.v as number, pod = R.pod as number, F = R.f as number[], pic = R.pic as number[] | undefined, tc = EMP_TRIM[v % 3], neon = EMP_NEON[v % 3];
  const podTop = facadeBox(s, x0, z0, x1, z1, CURB_H, [{ tile: R.ground as number, floors: 1, floorH: 5 }, { tile: R.podTile as number, floors: pod - 1, floorH: 3.6 }], wall);
  if (R.sign === "marquee") marqueeCanopy(s, r, R.front as number);
  const c = wall === EMP_BLACK || v % 2 ? EMP_IVORY : EMP_BLACK;
  for (const f of F) {
    const w = empWall(r, f), L = w.len, doors = empOf(R.d, f, 3), posts = empOf(R.b, f, 2), canopy = R.sign === "marquee" && f === R.front;
    const n = Math.max(2, Math.round(L / 6.8)), gap = (u: number) => empClear(u, 0.7, doors) && !(canopy && Math.abs(u - L / 2) < 6);
    for (let i = 0; i <= n; i++) { const u = Math.min(L - 0.5, Math.max(0.5, i * L / n)); if (gap(u)) empPier(s, w, u, 0.45, podTop + (i % 2 ? 0.6 : 1.5), 0.36, c); }
    empQuad(s, w, 0.1, L - 0.1, podTop - 0.1, podTop + 0.2, 0.06, neon, EMP_GLOW);
    for (const [a, b] of empSpans(0.1, L - 0.1, [...posts.map(([u]) => [u, 0.35]), ...(canopy ? [[L / 2, 5.6]] : [])])) empSlab(s, w, a, b, CURB_H + 4.75, CURB_H + 5.2, 0.28, EMP_GOLD, EMP_T | EMP_B, EMP_GLOW);
    for (const [u, h] of doors) {
      // The way in: a fluted surround with its shelf and a fan of rays.
      for (const k of [-1, 1]) { const m = u + k * (h + 0.75); empSlab(s, w, m - 0.35, m + 0.35, CURB_H, CURB_H + 3.3, 0.5, EMP_BLACK, EMP_E); for (const j of [-0.2, 0, 0.2]) empQuad(s, w, m + j - 0.06, m + j + 0.06, CURB_H + 0.3, CURB_H + 3, 0.53, j ? neon : EMP_IVORY, EMP_GLOW); }
      empSlab(s, w, u - h - 1.4, u + h + 1.4, CURB_H + 3.3, CURB_H + 3.75, 1.0, EMP_BLACK, EMP_T | EMP_B | EMP_E);
      empFan(s, w, u, CURB_H + 3.75, 2, 0.8, [neon, EMP_IVORY, neon, EMP_GOLD], 9, EMP_GLOW);
    }
    const mid = L / 2; if (pic?.[0] === f && !doors.some(([u]) => Math.abs(u - mid) < 3)) empPanel(s, w, n % 2 ? mid : mid + L / n / 2, podTop - 3.1, 2.6, 0.1, pic[1]);
  }
  if (R.floors === undefined) { empRoof(s, r, podTop, v, 2); return; }
  const q = { x0: x0 + (R.inset as number), z0: z0 + (R.inset as number), x1: x1 - (R.inset as number), z1: z1 - (R.inset as number) }, tw = R.towerWall as number, tile = R.tile as number;
  s.quad([x0, podTop, z1], [x1, podTop, z1], [x1, podTop, z0], [x0, podTop, z0], tc, -1);
  let top = facadeBox(s, q.x0, q.z0, q.x1, q.z1, podTop, [{ tile, floors: R.floors as number, floorH: 3.6 }], tw), rr: Rect = q;
  for (let i = 0; i < 4; i++) { const w = empWall(q, i); for (const k of [0.04, 0.35, 0.65, 0.96]) empSlab(s, w, w.len * k - 0.4, w.len * k + 0.4, podTop, top + 1.2, 0.3, c, EMP_E | EMP_T); }
  // The head steps in twice, each step edged in neon.
  for (const [d, h] of [[2.5, 3.6 * ((R.crown as number | undefined) ?? 1)], [2.2, 2.6]]) {
    const p = { x0: rr.x0 + d, z0: rr.z0 + d, x1: rr.x1 - d, z1: rr.z1 - d };
    if (p.x1 - p.x0 < 3 || p.z1 - p.z0 < 3) break;
    s.quad([rr.x0, top, rr.z1], [rr.x1, top, rr.z1], [rr.x1, top, rr.z0], [rr.x0, top, rr.z0], CS.roofs[0], -1);
    facadeBox(s, p.x0, p.z0, p.x1, p.z1, top, [{ tile, floors: 1, floorH: h }], tw);
    top += h; rr = p;
    for (let i = 0; i < 4; i++) { const w = empWall(p, i); empQuad(s, w, 0, w.len, top - 0.7, top - 0.2, 0.05, neon, EMP_GLOW); }
  }
  s.cone((rr.x0 + rr.x1) / 2, top + 4, (rr.z0 + rr.z1) / 2, Math.min(rr.x1 - rr.x0, rr.z1 - rr.z0) * 0.5, 8, tc, 4, 0, Math.PI / 4);
  s.quad([rr.x0, top, rr.z1], [rr.x1, top, rr.z1], [rr.x1, top, rr.z0], [rr.x0, top, rr.z0], EMP_IVORY, -1);
}

// ---- docks and works ----------------------------------------------------------------------------
// A plain wall between dark piers at its ends.
function empBlank(s: Batch, w: EmpWall, top: number) {
  for (const u of [0.4, w.len - 0.4]) empSlab(s, w, u - 0.35, u + 0.35, CURB_H, top - 0.4, 0.2, EMP_BLACK, EMP_E);
}
function empDock(R: Recipe, g: Batch, s: Batch, _rnd: () => number, t: Trim) {
  const L = R.L as DockLayout, side = L.side, P = DOCK_PLATFORM, H = dockDoorH(L), dw = dockDoorW(L), used = dockUsedBays(L), v = Math.floor(L.look * 997), tc = EMP_TRIM[v % 3];
  const W: Rect = frontRect(side, L.a0, L.a1, L.wall, 39.5), f = FACE_OF[side], w = empWall(W, f);
  // (Frontage a to u along the wall, by where its own end falls.)
  const [ex, ez] = frontPt(side, L.a0, L.wall), flip = Math.hypot(ex - w.ax, ez - w.az) > 1, U = (a: number) => flip ? L.a1 - a : a - L.a0;
  // One shut door has a picture, beside a used one where it can be. (docksite.ts buildDockSite leaves some
  // doors part open, by the same number as here.)
  const shut = L.bays.map((_, i) => i).filter((i) => !used.includes(i) && (hash2(Math.floor(L.look * 1e6), i, 0x77, 0) >= 0.18 || used.some((q) => Math.abs(q - i) <= 1))).sort((i, j) => Math.abs(i - used[0]) - Math.abs(j - used[0]));
  if (shut.length) { const hh = Math.min(H - 0.3, dw * 2 / 1.68 - 0.1); empPanel(s, w, U(L.bays[shut[0]]), P + (H - hh) / 2, hh, 0.115, v % 2 * 3); }
  // Speed lines along the platform's face.
  const face = empWall(frontRect(side, L.a0, L.a1, L.edge, L.wall), f);
  for (const [y, h, c] of [[0.18, 0.16, EMP_IVORY], [0.5, 0.16, tc], [0.82, 0.16, EMP_IVORY]] as const) empQuad(s, face, 0.05, face.len - 0.05, y, y + h, 0.03, c);
  if (L.deep || t.top < 12) empCrest(s, w, w.len / 2, t.top, [[w.len * 0.42, 0.87, EMP_BLACK], [w.len * 0.28, 1.78, tc], [w.len * 0.14, 2.6, EMP_IVORY]]);
  // A half sun laid in the yard, its middle at the platform, where no door has a picture.
  const m = (L.bays[used[0]] + (L.a0 + L.a1) / 2) / 2, R0 = Math.min(L.edge - 1, 13), n = 13;
  if (!shut.length) for (let i = 0; i < n; i += 2) {
    const A = (k: number) => { const q = Math.PI * (0.06 + 0.88 * k / n), a = m + Math.cos(q) * R0, u = Math.max(9.4, Math.min(50.6, a)); return frontPt(side, u, L.edge - 0.06 - Math.sin(q) * R0); };
    const [p0, p1, p2] = [frontPt(side, m, L.edge - 0.06), A(i), A(i + 1)];
    g.tri(p0[0], 0.052, p0[1], p1[0], 0.052, p1[1], p2[0], 0.052, p2[1], i % 4 ? 0x3f7f78 : 0xb5aa8e);
  }
  for (const k of [1, 2, 3]) empBlank(s, empWall(W, (f + k) % 4), t.top);
}
function empWorks(R: Recipe, _g: Batch, s: Batch, _rnd: () => number, t: Trim) {
  const r = { x0: t.x0, z0: t.z0, x1: t.x1, z1: t.z1 }, v = Math.floor(t.top * 100);
  for (let i = 0; i < 4; i++) if (i !== R.yardSide) empBlank(s, empWall(r, i), t.top);
  const w = empWall(r, R.yardSide as number);
  empCrest(s, w, w.len / 2, t.top, [[w.len * 0.42, 0.87, EMP_BLACK], [w.len * 0.28, 1.78, EMP_TRIM[v % 3]], [w.len * 0.14, 2.6, EMP_IVORY]]);
}

// ---- streets ------------------------------------------------------------------------------------
// The streetlight: a dark tapered shaft with a torch of lit ivory opening upward in steps.
function empFrustum(s: Batch, x: number, z: number, r0: number, r1: number, y0: number, y1: number, c: number, tile = -1) {
  const K = [[1, 1], [1, -1], [-1, -1], [-1, 1]];
  for (let i = 0; i < 4; i++) { const [ax, az] = K[i], [bx, bz] = K[(i + 1) % 4]; s.quad([x + ax * r0, y0, z + az * r0], [x + bx * r0, y0, z + bz * r0], [x + bx * r1, y1, z + bz * r1], [x + ax * r1, y1, z + az * r1], c, tile); }
}
function empLamp(s: Batch, x: number, z: number, _hx: number, _hz: number) {
  pavementObstacle(x, z, 0.23);
  empFrustum(s, x, z, 0.24, 0.2, CURB_H, 0.95, EMP_BLACK); empFrustum(s, x, z, 0.15, 0.1, 0.95, 5.5, EMP_BLACK);
  empFrustum(s, x, z, 0.2, 0.34, 5.5, 5.95, EMP_GOLD);
  empFrustum(s, x, z, 0.3, 0.42, 5.95, 6.5, EMP_IVORY, EMP_WARM); empFrustum(s, x, z, 0.5, 0.58, 6.5, 6.85, EMP_IVORY, EMP_WARM);
  s.quad([x - 0.58, 6.85, z + 0.58], [x + 0.58, 6.85, z + 0.58], [x + 0.58, 6.85, z - 0.58], [x - 0.58, 6.85, z - 0.58], EMP_IVORY, -1);
}
// A sunburst laid in the middle of a junction, inside the crossings and clear of every painted line.
function empSun(R: Recipe, g: Batch) { empRays(g, 0, 0.02, 0, R.v as number); }
function empRays(g: Batch, x: number, y: number, z: number, v: number) {
  const cols = [[0xc9bc9a, 0x2f7f78], [0xc9bc9a, 0xb5603f], [0xb8923c, 0x3c4048]][v % 3], n = 16;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 2 * Math.PI, b = ((i + 1) / n) * 2 * Math.PI, r = i % 2 ? 3.1 : 4.3, c = cols[i % 2];
    g.tri(x, y, z, x + Math.cos(a) * r, y, z + Math.sin(a) * r, x + Math.cos(b) * r, y, z + Math.sin(b) * r, c);
  }
}

// On a garage's roof: art on the stair tower either side of its door, a fan over it, and a sun laid in the lane.
function empGarage(R: Recipe, _g: Batch, s: Batch) {
  const side = R.side as number, v = R.v as number, w = empWall(frontRect(side, 29.5, 35.5, 40.2, 41.97), FACE_OF[side]), Y = GARAGE_H;
  for (const k of [-1, 1]) { const c = v + k + 1; empArt(s, w, 3 + k * 1.82, Y + 0.3, 1.1, [4, c % 4, 5, 6][(v + (k > 0 ? 1 : 0)) % 4], c, 0.05); }
  empFan(s, w, 3, Y + 3.6, 3, 0, EMP_RAYS[v % 3], 13, EMP_GLOW, true);
  const [x, z] = frontPt(side, 34, 33.6);
  empRays(s, x, Y + 0.015, z, v);   // (clear of the deck, its paint and the top of the ramp)
}

// ---- landmarks ----------------------------------------------------------------------------------
// A square tier of a landmark in stripes of ivory and dark window, its top closed.
function empTier(b: Batch, hw: number, y0: number, y1: number, n: number, c0 = EMP_IVORY, c1 = 0x4a5560) {
  const r = { x0: -hw, z0: -hw, x1: hw, z1: hw };
  for (let i = 0; i < 4; i++) { const w = empWall(r, i); for (let k = 0; k < n; k++) empQuad(b, w, w.len * k / n, w.len * (k + 1) / n, y0, y1, 0, k % 2 ? c1 : c0); }
  b.quad([-hw, y1, hw], [hw, y1, hw], [hw, y1, -hw], [-hw, y1, -hw], c0, -1);
}
// The spire stands astride a street on two legs, as its lower sisters do: `k` is its share of the spire's height.
const EMP_GATE_Y = 15.6, EMP_RAYS = [[0xffc04a, 0xfff0c8], [0xff7a4c, 0xffe2a8], [0x3fe0c8, 0xfff0c8]];
const EMP_SPIRE: [number, number, number][] = [[8.6, 0, 36], [7.2, 36, 70], [5.6, 70, 94]], EMP_CROWN: [number, number][] = [[4.6, 94], [3.5, 100], [2.5, 106], [1.5, 112]];
const empSq = (hw: number, i: number) => empWall({ x0: -hw, z0: -hw, x1: hw, z1: hw }, i);
function empSpire(b: Batch, half: number, v: number, k: number) {
  const Y = (y: number) => EMP_GATE_Y + y * k, cols = EMP_RAYS[v % 3];
  for (const e of [-1, 1]) b.box(0, 10, e * half, 1, 11.2, 1, EMP_IVORY);
  b.quad([-8.6, Y(0), -8.6], [8.6, Y(0), -8.6], [8.6, Y(0), 8.6], [-8.6, Y(0), 8.6], EMP_GOLD, -1);
  for (const [hw, y0, y1] of EMP_SPIRE) empTier(b, hw, Y(y0), Y(y1), 7);
  EMP_CROWN.forEach(([hw, y], i) => empTier(b, hw, Y(y), Y(y + 6), 1, i % 2 ? EMP_IVORY : cols[0]));
  for (const i of [1, 3]) empFan(b, empSq(8.6, i), 8.6, Y(0) + 0.6, 7.4, 0.25, cols, 13);
  for (let i = 0; i < 4; i++) empFan(b, empSq(5.6, i), 5.6, Y(94), 5.2, -0.1, cols, 7, -1, true);
  b.cone(0, Y(118) + 8, 0, 0.8, 16, 0xc9d2d6, 5);
  if (k < 1) return;
  // The airship moored to the mast, its nose to it.
  const y = Y(131);
  b.pod("empShip", [[0, 0], [0.55, 0.06], [0.9, 0.2], [1, 0.42], [0.82, 0.7], [0.4, 0.92], [0, 1]], 3, y, 0, 44, 5, 5, 0xc9d2d6, 10);
  b.box(22, y - 5.4, 0, 8, 1.6, 1.8, EMP_BLACK);
  for (const [w, h] of [[0.4, 9], [9, 0.4]]) b.box(43, y, 0, 6, h, w, EMP_JADE);
}
function empSpireLights(b: Batch, v: number, k: number) {
  const Y = (y: number) => EMP_GATE_Y + y * k, cols = EMP_RAYS[v % 3];
  for (let i = 0; i < 4; i++) {
    const up = (hw: number, y0: number, y1: number, u0: number, u1: number, c0: number, c1: number) => { const w = empSq(hw, i), L = w.len; b.fade(empAt(w, L * u0, y0, 0.12), empAt(w, L * u1, y0, 0.12), empAt(w, L * u1, y1, 0.12), empAt(w, L * u0, y1, 0.12), c0, c1); };
    for (const [hw, y0, y1] of EMP_SPIRE) for (const j of [0, 2, 4, 6]) up(hw, Y(y0), Y(y1), j / 7, (j + 1) / 7, 0xffe2a8, 0x5a4c48);
    EMP_CROWN.forEach(([hw, y], j) => up(hw, Y(y), Y(y + 6), 0, 1, cols[j % 2], shade(cols[j % 2], 0.7)));
    empFan(b, empSq(5.6, i), 5.6, Y(94), 5.2, 0.05, cols, 7, -1, true);
    if (i % 2) empFan(b, empSq(8.6, i), 8.6, Y(0) + 0.6, 7.4, 0.35, cols, 13);
  }
  b.box(0, Y(118) + 16.5, 0, 1.2, 1.2, 1.2, 0xff4a3a);
  if (k === 1) for (let i = 0; i < 6; i++) b.box(8 + i * 6, Y(131), i % 2 ? 5.1 : -5.1, 1.6, 0.8, 0.4, 0xffe2a8);
}
// A sun gate: two pylons on the pavements and a great fan of rays between their heads, 15.6 m over the road.
function empGate(R: Recipe, _g: Batch, s: Batch) {
  const half = R.half as number, cols = EMP_RAYS[(R.v as number) % 3], r = half - 0.8, Y = EMP_GATE_Y;
  if (!R.tower) overhead(-1, 0.77 - half, 1, half - 0.77);   // (what hangs: the pylons reach the ground)
  for (const k of [-1, 1]) {
    const z = k * half, tier = (w: number, y0: number, y1: number, c: number, tile = -1) => { const q = { x0: -w / 2, x1: w / 2, z0: z - w / 2, z1: z + w / 2 }; for (let i = 0; i < 4; i++) { const W = empWall(q, i); empQuad(s, W, 0, w, y0, y1, 0, c, tile); } s.quad([q.x0, y1, q.z1], [q.x1, y1, q.z1], [q.x1, y1, q.z0], [q.x0, y1, q.z0], c, -1); };
    pavementObstacle(0, z, 0.75);
    tier(1.5, 0, 1.3, EMP_BLACK); tier(1.34, 1.3, 5.2, 0x2b4a4c); tier(1.15, 5.2, Y, EMP_IVORY);
    for (let i = 0; i < 4; i++) { const W = empWall({ x0: -0.67, x1: 0.67, z0: z - 0.67, z1: z + 0.67 }, i); empFan(s, W, 0.67, 1.7, 0.58, 0.03, cols, 5, EMP_GLOW); for (const u of [0.25, 0.67, 1.09]) empQuad(s, W, u - 0.05, u + 0.05, 2.6, 5, 0.03, cols[0], EMP_GLOW); }
    if (R.tower) continue;   // (a spire stands on these: its landmark draws the rest)
    tier(1.5, Y, Y + 1.9, EMP_BLACK); tier(1.15, Y + 1.9, Y + 3.6, cols[0], EMP_GLOW); tier(0.7, Y + 3.6, Y + 5.6, EMP_IVORY, EMP_WARM);
    s.quad([-0.75, Y, z - 0.75], [0.75, Y, z - 0.75], [0.75, Y, z + 0.75], [-0.75, Y, z + 0.75], EMP_BLACK, -1);
    // A lit stripe up each pylon, and a fan, looking each way along the street.
    const w: EmpWall = { ax: 0, az: k * 10, dx: 0, dz: -k, len: 20 };
    for (const c of [10 - half, 10 + half]) empQuad(s, w, c - 0.18, c + 0.18, 5.4, Y - 0.6, 0.6, cols[0], EMP_GLOW);
    empFan(s, w, 10, Y + 1, r, 0.2, cols, 13, EMP_GLOW); empFan(s, w, 10, Y + 1, 2.6, 0.3, [cols[1], cols[0]], 5, EMP_GLOW);
  }
  if (R.tower) return;
  s.box(0, Y + 0.5, 0, 0.9, 1, half * 2 - 1.5, EMP_BLACK);
  for (let i = 0; i < 13; i++) {   // (the fan's rim)
    const P = (q: number, x: number) => [x, Y + 1 + Math.sin(q) * r, Math.cos(q) * r], q0 = Math.PI * i / 13, q1 = Math.PI * (i + 1) / 13;
    s.quad(P(q0, 0.2), P(q0, -0.2), P(q1, -0.2), P(q1, 0.2), EMP_GOLD, -1);
  }
}

// ---- the grand buildings ------------------------------------------------------------------------
// Three towers that each fill a block: the Sunburst (v 0) is ivory under a crown of gold arches, the Ziggurat
// (1) a jade and coral stair of setbacks, and the Torch (2) black with a flame of gold fins on its eight sides.
// A tile draws a ground floor, which the street sees close (empGrand), and a landmark the rest (empGrandTop).
// Every side is laid out on one pitch from its middle, where the entrance fills three bays. The kerb door is one of
// the entrance's three ways in, since it stands 2.8 to 3 m off the middle.
const EMP_GLASS = 0x2b3d4e, EMP_HALL_Y = 6.4, EMP_BAY = 3.95;
interface EmpCoat { wall: number; dark: number; base: number; band: number; trim: number; neon: number; up: number; down: number }
const EMP_COATS: EmpCoat[] = [
  { wall: EMP_IVORY, dark: 0xcdbb92, base: EMP_BLACK, band: EMP_GOLD, trim: EMP_CORAL, neon: 0xffc04a, up: 0xffdfa0, down: 0x56493f },
  { wall: 0xe4dcc2, dark: 0x3a958a, base: 0x1f5450, band: EMP_JADE, trim: EMP_CORAL, neon: 0xff7a4c, up: 0xbdf0dc, down: 0x3a4c4e },
  { wall: 0x474b56, dark: 0x8a6c30, base: 0x24272e, band: EMP_GOLD, trim: EMP_GOLD, neon: 0x3fe0c8, up: 0xe8a83c, down: 0x2a2830 },
];
// Side i of an upright prism of n sides, r from its middle at (0, 0) to each.
function empSide(r: number, n: number, i: number): EmpWall {
  const a = i / n * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), t = r * Math.tan(Math.PI / n);
  return { ax: s * r - c * t, az: c * r + s * t, dx: c, dz: -s, len: 2 * t };
}
function empLid(b: Batch, r: number, n: number, y: number, c: number) {
  for (let i = 0; i < n; i++) { const w = empSide(r, n, i); b.tri(0, y, 0, ...empAt(w, 0, y, 0), ...empAt(w, w.len, y, 0), c); }
}
// A half-round band from r0 to r1 on a wall, o out from it, with its underside back to the wall.
function empArc(s: Batch, w: EmpWall, u: number, y: number, r0: number, r1: number, o: number, c: number, tile = -1) {
  const n = 12, P = (i: number, r: number, q: number) => empAt(w, u - Math.cos(Math.PI * i / n) * r, y + Math.sin(Math.PI * i / n) * r, q);
  for (let i = 0; i < n; i++) { s.quad(P(i, r0, o), P(i + 1, r0, o), P(i + 1, r1, o), P(i, r1, o), c, tile); s.quad(P(i + 1, r0, o), P(i, r0, o), P(i, r0, 0), P(i + 1, r0, 0), shade(c, 0.8), -1); }
}

function empGrand(R: Recipe, _g: Batch, s: Batch) {
  const [x0, z0, x1, z1] = R.rect as number[], v = R.v as number, C = EMP_COATS[v], Y = EMP_HALL_Y, P = EMP_BAY;
  for (let f = 0; f < 4; f++) {
    const w = empWall({ x0, z0, x1, z1 }, f), m = w.len / 2, doors = empOf(R.d, f, 3), rays = [C.neon, EMP_IVORY];
    empQuad(s, w, 0, w.len, CURB_H, Y, 0, C.base);
    // The piers the tower stands on, with two dark flutes each, and its solid corners.
    for (const k of [-1, 1]) {
      for (const q of [2.5, 3.5]) { const u = m + k * q * P; empSlab(s, w, u - 0.5, u + 0.5, CURB_H, Y - 0.5, 0.5, C.wall, EMP_E); for (const j of [-0.2, 0.2]) empQuad(s, w, u + j - 0.07, u + j + 0.07, 1.3, Y - 0.9, 0.53, C.base); }
      const e = m + k * 4.5 * P, [a, b] = k < 0 ? [-0.5, e + 0.5] : [e - 0.5, w.len + 0.5];
      empSlab(s, w, a, b, CURB_H, Y - 0.5, 0.5, C.wall, EMP_E);
      for (const j of [0.9, 1.5, 2.1]) empQuad(s, w, e + k * j - 0.12, e + k * j + 0.12, 1.3, Y - 0.9 - Math.abs(j - 1.5), 0.53, C.band, EMP_GLOW);
      empQuad(s, w, a - 0.02, b + 0.02, CURB_H, 1, 0.54, C.base);
      // Two shop windows, each under a fan of coloured glass.
      for (const q of [2, 4]) {
        const c = m + k * q * P;
        empQuad(s, w, c - 1.42, c + 1.42, 0.85, 4.0, 0.05, C.band); empQuad(s, w, c - 1.3, c + 1.3, 0.97, 3.88, 0.08, EMP_GLASS, EMP_WARM);
        const n0 = s.mark(); for (const j of [-0.65, 0, 0.65]) empQuad(s, w, c + j - 0.05, c + j + 0.05, 0.97, 3.88, 0.11, C.base); empQuad(s, w, c - 1.3, c + 1.3, 3.1, 3.2, 0.13, C.base); [[1.05, 0.4], [0.62, 0.85], [0.24, 1.5]].forEach(([hw, h], i) => empQuad(s, w, c - hw, c + hw, 0.97, 0.97 + h, 0.15 + i * 0.02, [C.base, C.band, C.trim][i])); s.fineFrom(n0);   // (what it shows: a little stepped stand)
        empFan(s, w, c, 4.1, 1.42, 0.08, rays, 7, EMP_GLOW); empFan(s, w, c, 4.1, 0.5, 0.11, [C.trim], 5, EMP_GLOW);
      }
    }
    // A lesser way in on either side, between gold jambs, under a shelf and a fan.
    for (const c of [m - 3 * P, m + 3 * P]) {
      empQuad(s, w, c - 0.8, c + 0.8, CURB_H, 3.3, 0.06, C.band);
      for (const k of [-1, 1]) { empQuad(s, w, c + k * 0.38 - 0.3, c + k * 0.38 + 0.3, 0.45, 3.05, 0.09, EMP_GLASS, EMP_WARM); empSlab(s, w, c + k * 1.05 - 0.22, c + k * 1.05 + 0.22, CURB_H, 3.3, 0.34, C.band, EMP_E); }
      empSlab(s, w, c - 1.4, c + 1.4, 3.3, 3.7, 0.7, C.wall, EMP_T | EMP_B | EMP_E); empQuad(s, w, c - 1.4, c + 1.4, 3.42, 3.58, 0.73, C.neon, EMP_GLOW);
      empFan(s, w, c, 3.7, 1.35, 0.4, [...rays, C.trim, EMP_IVORY], 9, EMP_GLOW);
    }
    // The great entrance: three ways in between jambs that step in, under a lit canopy, with a window over it.
    for (const [a, b, o, c] of [[5.1, 6.4, 0.95, C.wall], [4.6, 5.1, 0.7, C.band], [4.1, 4.6, 0.45, C.trim]]) for (const k of [-1, 1]) empSlab(s, w, m + (k < 0 ? -b : a), m + (k < 0 ? -a : b), CURB_H, Y, o, c, EMP_E);
    empQuad(s, w, m - 4.1, m + 4.1, CURB_H, 3.6, 0.04, C.band);
    for (const c of [m - 2.8, m, m + 2.8]) {
      const door = doors.find(([u]) => Math.abs(u - c) < 0.5), leaf = (a: number, z: number) => empQuad(s, w, a, z, 0.45, 3.35, 0.08, EMP_GLASS, EMP_WARM);
      if (door) { leaf(c - 1.2, door[0] - door[1] - 0.16); leaf(door[0] + door[1] + 0.16, c + 1.2); } else for (const k of [-1.2, -0.58, 0.04, 0.66]) leaf(c + k, c + k + 0.54);
    }
    empQuad(s, w, m - 4.1, m + 4.1, 4.5, Y, 0.05, EMP_GLASS, EMP_WARM);
    for (let i = -3; i <= 3; i++) empQuad(s, w, m + i * 1.02 - 0.09, m + i * 1.02 + 0.09, 4.5, Y, 0.1, C.band);
    empSlab(s, w, m - 4.9, m + 4.9, 3.6, 4.5, 1.6, C.base, EMP_T | EMP_E); empSlab(s, w, m - 3.2, m + 3.2, 4.5, 4.85, 1.35, C.band, EMP_T | EMP_E);
    for (const [y, c] of [[3.68, C.neon], [4.28, C.neon]]) empQuad(s, w, m - 4.9, m + 4.9, y, y + 0.14, 1.63, c, EMP_GLOW);
    for (let i = -4; i <= 4; i++) empFan(s, w, m + i * 1.06, 3.88, 0.36, 1.63, [i % 2 ? EMP_IVORY : C.neon], 3, EMP_GLOW);
    s.quad(empAt(w, m - 4.9, 3.6, 0), empAt(w, m + 4.9, 3.6, 0), empAt(w, m + 4.9, 3.6, 1.6), empAt(w, m - 4.9, 3.6, 1.6), 0xcfc3a4, EMP_WARM);
    // The ledge over it all, which the jambs break through.
    for (const [a, b] of [[-0.75, m - 6.4], [m + 6.4, w.len + 0.75]]) { empSlab(s, w, a, b, Y - 0.5, Y, 0.75, C.band, EMP_T | EMP_B | EMP_E); empQuad(s, w, a, b, Y - 0.32, Y - 0.18, 0.78, C.neon, EMP_GLOW); }
  }
}

// What stands on it. `lit` draws only what shines after dark, a little proud of the rest.
function empGrandTop(b: Batch, half: number, v: number, lit: boolean) {
  const C = EMP_COATS[v], e = 0.14;
  // Light thrown up a wall.
  const wash = (w: EmpWall, u0: number, u1: number, y0: number, y1: number, o: number) => b.fade(empAt(w, u0, y0, o + e), empAt(w, u1, y0, o + e), empAt(w, u1, y1, o + e), empAt(w, u0, y1, o + e), C.up, C.down);
  // The lowest tier, from the ground floor's top to y1: on each side three bays of wide windows either side of the entrance.
  const foot = (y1: number, floor: number) => {
    for (let i = 0; i < 4; i++) {
      const w = empSide(half, 4, i), m = w.len / 2, P = EMP_BAY, g = 4.5 * P, y0 = EMP_HALL_Y, floors = Math.floor((y1 - y0) / floor), edges: [number, number][] = [[-0.5, m - g], [m + g, w.len + 0.5], ...[-3.5, -2.5, 2.5, 3.5].map((k): [number, number] => [m + k * P - 0.4, m + k * P + 0.4])];
      if (lit) for (const [u0, u1] of edges) wash(w, u0, u1, y0, y1 - 0.9, 0.5);
      else {
        empQuad(b, w, m - g, m + g, y0, y1, 0, EMP_GLASS);
        for (let y = y0; y < y1 - 0.5; y += floor) empQuad(b, w, m - g, m + g, y, y + 0.9, 0.06, C.dark);
        for (const [u0, u1] of edges) empSlab(b, w, u0, u1, y0, y1, 0.5, C.wall, EMP_E);
      }
      for (const k of [-4, -3, -2, 2, 3, 4]) {
        const u = m + k * P;
        if (!lit) for (const j of [-0.5, 0.5]) empQuad(b, w, u + j - 0.07, u + j + 0.07, y0, y1, 0.3, C.band);
        else for (let j = 0; j < floors; j++) { const h = hash2(k, j + i * 9, v, 0); if (h < 0.6) empQuad(b, w, u - 1.4, u + 1.4, y0 + j * floor + 1, y0 + (j + 1) * floor - 0.1, e, h < 0.25 ? 0xffe6b4 : 0xf0b860); }
      }
      if (lit) empQuad(b, w, -0.8, w.len + 0.8, y1 - 0.55, y1 - 0.2, 0.8 + e, C.neon); else empSlab(b, w, -0.8, w.len + 0.8, y1 - 0.9, y1, 0.8, C.band, EMP_T | EMP_B);
    }
    if (!lit) empLid(b, half + 0.4, 4, y1 - 0.02, C.dark);
  };
  // A tier of the tower over it, n sides r out, from y0 to y1, its piers `p` apart and its windows `floor` tall. Its pieces
  // lie side by side, and each light has the corners of the piece it lies on: a large quad's depth is a little out
  // where the far plane's squeeze begins (citymovers.ts pastFar), and would hide a smaller one laid over it.
  const tier = (n: number, r: number, y0: number, y1: number, p: number, floor: number) => {
    const o = n > 4 ? 0.35 : 0.5, q = o * Math.tan(Math.PI / n), Y = y1 - 0.9, floors = Math.round((Y - y0) / floor), h = (Y - y0) / floors;   // (`q`: how far a side's corner slab runs on, to meet the next side's)
    for (let i = 0; i < n; i++) {
      const w = empSide(r, n, i), m = w.len / 2, bays = Math.max(1, Math.floor((m - 1.1) / p - 0.5) * 2 + 1), g = bays * p / 2, at = (k: number) => m - g + k * p;
      for (let k = 0; k <= bays; k++) {
        const u0 = k ? at(k) - 0.4 : -q, u1 = k < bays ? at(k) + 0.4 : w.len + q;
        if (lit) wash(w, u0, u1, y0, Y, o); else empSlab(b, w, u0, u1, y0, Y, o, v === 2 && k % 2 && k < bays ? 0xb08a36 : C.wall, EMP_E);
        // (The piers in the middle run on over the ledge, to a stepped head.)
        const d = Math.abs(k - bays / 2);
        if (!lit && d < 2) empSlab(b, w, u0, u1, y1, y1 + 3.2 - d, o + 0.05, C.wall, EMP_E | EMP_T | EMP_K);
        if (k === bays) continue;
        for (let j = 0; j < floors; j++) {
          const a = at(k) + 0.4, c = at(k + 1) - 0.4, y = y0 + j * h, z = hash2(k + i * 31, j, Math.round(r * 10) + v, 0);
          if (!lit) { empQuad(b, w, a, c, y, y + 0.9, 0, C.dark); empQuad(b, w, a, c, y + 0.9, y + h, 0, EMP_GLASS); } else if (z < 0.42) empQuad(b, w, a, c, y + 0.9, y + h, e, z < 0.12 ? 0xffc46a : z < 0.28 ? 0xffe6b4 : 0xf0b860);
        }
      }
      const s = q * (o + 0.3) / o;
      if (lit) empQuad(b, w, -s, w.len + s, Y, y1, o + 0.3 + e, C.neon); else empSlab(b, w, -s, w.len + s, Y, y1, o + 0.3, C.band, EMP_T | EMP_B);
    }
    if (!lit) empLid(b, r + 0.4, n, y1 - 0.02, C.dark);
  };
  // The head of the great entrance, up the middle of each side of the lowest tier.
  const head = (f: number) => {
    const w = empSide(half, 4, f), m = w.len / 2, y0 = EMP_HALL_Y, q = 1.5 * EMP_BAY;
    if (v === 0) {
      // A half-round window of rays in three nested arches.
      const y = 9.4;
      if (!lit) {
        empQuad(b, w, m - q, m + q, y0, 20, 0.3, C.wall);
        for (const [r0, r1, o, c] of [[5.1, 5.9, 0.95, C.wall], [4.6, 5.1, 0.7, C.band], [4.1, 4.6, 0.45, C.trim]]) { empArc(b, w, m, y, r0, r1, o, c); for (const k of [-1, 1]) empSlab(b, w, m + (k < 0 ? -r1 : r0), m + (k < 0 ? -r0 : r1), y0, y, o, c, EMP_E); }
        empQuad(b, w, m - 4.1, m + 4.1, y0, y, 0.33, EMP_GLASS); empFan(b, w, m, y, 4.1, 0.33, [EMP_GLASS, 0x3c5366], 12);
      } else { empQuad(b, w, m - 4.1, m + 4.1, y0, y, 0.33 + e, 0xffd890); empFan(b, w, m, y, 4.1, 0.33 + e, [0xffc04a, 0xfff0c8], 12); empArc(b, w, m, y, 4.65, 5.05, 0.7 + e, C.neon); }
      for (let i = -3; i <= 3; i++) empQuad(b, w, m + i * 1.02 - 0.09, m + i * 1.02 + 0.09, y0, y, 0.55, C.band);
      empFan(b, w, m, y, 1.5, 0.6, [C.trim, C.band], 5);
    } else {
      // Tall windows between fins, which step up to the middle on the Ziggurat and stand level on the Torch.
      const tall = v === 1 ? [10.5, 13, 15.5, 18, 15.5, 13, 10.5] : [13.2, 13.2, 13.2, 13.2, 13.2], n = tall.length, a = 2 * q / n, U = (i: number) => m - q + i * a;
      if (!lit) empQuad(b, w, m - q, m + q, y0, v === 1 ? 18 : 16, 0.04, C.wall);
      tall.forEach((y, i) => {
        empQuad(b, w, U(i) + 0.2, U(i + 1) - 0.2, y0, y, 0.1 + (lit ? e : 0), lit ? (i % 2 ? 0xffe2a0 : 0xffd080) : EMP_GLASS);
        for (let h = y0 + 1.8; h < y - 0.6; h += 1.8) empQuad(b, w, U(i) + 0.2, U(i + 1) - 0.2, h, h + 0.35, 0.3, C.band);
        empFan(b, w, (U(i) + U(i + 1)) / 2, y, a / 2 - 0.1, 0.2 + (lit ? e : 0), [C.neon, EMP_IVORY], 5);
      });
      for (let i = 0; i <= n; i++) { const y = Math.max(tall[i - 1] ?? 0, tall[i] ?? 0) + (v === 1 ? 1.5 : 8 - Math.abs(i - n / 2) * 1.2); if (!lit) empSlab(b, w, U(i) - 0.28, U(i) + 0.28, y0, y, 0.95, v === 1 ? C.wall : C.band, EMP_E | EMP_T | EMP_K); else if (v === 2) b.fade(empAt(w, U(i) - 0.28, 9, 0.95 + e), empAt(w, U(i) + 0.28, 9, 0.95 + e), empAt(w, U(i) + 0.28, y, 0.95 + e), empAt(w, U(i) - 0.28, y, 0.95 + e), C.up, 0x7a5420); }
    }
  };
  for (let f = 0; f < 4; f++) head(f);
  if (v === 0) {
    foot(20, 4.5); tier(4, 13.8, 20, 50, 2.5, 7); tier(4, 10, 50, 90, 2.5, 7);
    // The crown: five vaults crossed at right angles, each narrower and higher than the last, with rays in its ends.
    let y = 90;
    for (const [i, r] of [9.6, 7.8, 6, 4.2, 2.6].entries()) {
      const n = 8, rise = r * 1.5, d = r + 0.2 - i * 0.1, cols = i % 2 ? [EMP_IVORY, EMP_CORAL] : [EMP_GOLD, EMP_IVORY];
      for (let f = 0; f < 4; f++) {
        const w = empSide(d, 4, f), o = lit ? e : 0, Q = (k: number, q: number, o: number) => { const a = Math.PI * k / n; return empAt(w, w.len / 2 - Math.cos(a) * q * r, y + Math.sin(a) * rise * q, o); }, M = empAt(w, w.len / 2, y, o), face = [-w.dz, 0, w.dx] as const;
        for (let k = 0; k < n; k++) {
          if (!lit || k % 2) b.tri(...M, ...Q(k, 0.88, o), ...Q(k + 1, 0.88, o), lit ? [0xffe2a0, 0xffb84a][i % 2] : cols[k % 2], face);
          b.quad(Q(k + 1, 0.88, o), Q(k, 0.88, o), Q(k, 1, o), Q(k + 1, 1, o), lit ? 0xffc860 : EMP_GOLD, -1);
          if (!lit) b.quad(Q(k + 1, 1, 0), Q(k, 1, 0), Q(k, 1, -d), Q(k + 1, 1, -d), shade(EMP_GOLD, k % 2 ? 1.05 : 0.95), -1);
        }
      }
      y += rise * 0.6;
    }
    if (!lit) { b.cone(0, y + 3, 0, 1.7, 12, EMP_IVORY, 8); b.cone(0, y + 14, 0, 0.8, 22, 0xd5dde0, 6); } else b.box(0, y + 25, 0, 1.3, 1.3, 1.3, 0xff4a3a);
  } else if (v === 1) {
    foot(18, 3.8);
    const T: [number, number, number][] = [[17.2, 18, 30], [13.8, 30, 44], [10.6, 44, 59], [7.6, 59, 73], [4.8, 73, 84]];
    for (const [r, y0, y1] of T) {
      tier(4, r, y0, y1, 3.2, 6.4);
      // A stepped crest over the middle of each side, with a fan on it.
      for (let i = 0; i < 4; i++) {
        const w = empSide(r, 4, i), m = w.len / 2, k = r / 17;
        if (!lit) empCrest(b, w, m, y1, [[5 * k, 1.6 * k, C.band], [3.6 * k, 3.4 * k, C.trim], [2.2 * k, 5.2 * k, C.wall]], 0.85);
        empFan(b, w, m, y1 + 0.4 * k, 2 * k, 1.02 + (lit ? e : 0), [C.neon, EMP_IVORY], 7);
      }
    }
    // A lantern over the top step.
    for (const [r, y0, y1] of [[3.4, 84, 88], [2.4, 88, 93]]) for (let i = 0; i < 8; i++) { const w = empSide(r, 8, i); if (lit) empQuad(b, w, 0, w.len, y0 + 0.4, y1 - 0.5, e, i % 2 ? 0xfff0c8 : C.neon); else empQuad(b, w, 0, w.len, y0, y1, 0, i % 2 ? C.band : EMP_IVORY); }
    if (!lit) { empLid(b, 3.4, 8, 88, C.band); b.cone(0, 97, 0, 2.6, 8, EMP_CORAL, 8); b.cone(0, 103, 0, 0.4, 8, EMP_GOLD, 5); }
  } else {
    foot(16, 4.6); tier(8, 16.5, 16, 34, 2.2, 8); tier(8, 11.8, 34, 80, 2.2, 7.5); tier(8, 9.6, 80, 92, 1.8, 5.5);
    // The flame: rings of gold fins, each closer in and higher than the last.
    for (const [r, y0, y1] of [[8.4, 92, 103], [6.2, 96, 111], [4, 103, 118]]) for (let i = 0; i < 8; i++) {
      const w = empSide(r, 8, i), L = w.len, up = (a: number, c: number, y: number, o: number, q: number) => { const A = empAt(w, a, y0, o), B = empAt(w, c, y0, o), T = empAt(w, (a + c) / 2, y, o - r * 0.12), face = [-w.dz, 0.2, w.dx] as const; if (lit) b.tri(...A, ...B, ...T, q, face); else { b.tri(...A, ...B, ...T, q, face); b.tri(...A, ...B, ...T, q, [w.dz, 0.2, -w.dx]); } };
      if (lit) { b.fade(empAt(w, 0, y0, e), empAt(w, L, y0, e), empAt(w, L, y1 - 5, e), empAt(w, 0, y1 - 5, e), 0xffc24e, 0xb06a20); }
      else { empQuad(b, w, 0, L, y0, y1 - 5, 0, EMP_GOLD); empQuad(b, w, L * 0.36, L * 0.64, y0, y1 - 6, 0.1, C.base); }
      up(0, L * 0.5, y1, 0.12 + (lit ? e : 0), lit ? 0xffd870 : 0xe6bc4c); up(L * 0.5, L, y1, 0.12 + (lit ? e : 0), lit ? 0xe89a34 : 0xc2922c);
    }
    if (!lit) { empLid(b, 8.4, 8, 98, C.base); empLid(b, 6.2, 8, 106, C.base); b.cone(0, 120, 0, 3.6, 14, EMP_GOLD, 8); b.cone(0, 131, 0, 0.5, 14, 0xd5dde0, 5); } else b.box(0, 138.4, 0, 1.2, 1.2, 1.2, 0xff4a3a);
  }
}

function* empListed(plan: CityPlan, k: string): Generator<Recipe> {
  for (const l of [...plan.contents!.blocks.values(), ...plan.contents!.streets.values()]) for (const r of l) if (r.k === k) yield r;
}
const empSpires = (plan: CityPlan) => [...empListed(plan, "empGate")].filter((r) => r.tower);
export const EMP_DRESS: CityDress = {
  draws: { empRow, empShop, empCourt, empTower, empGrand, empSun, empGate, empGarage, empWheel() {} },
  trim: { dock: empDock, warehouse: empWorks },
  lamp: empLamp,
  markReach: 1400,
  marks: (plan) => [
    ...empSpires(plan).map((r, i) => { const k = r.tower === 1 ? 1 : 0.62, v = r.v as number; return { name: `spire ${i}`, at: r.at!, draw: (b: Batch) => empSpire(b, r.half as number, v, k), lights: (b: Batch) => empSpireLights(b, v, k) }; }),
    ...[...empListed(plan, "empGrand")].map((r) => { const [x0, z0, x1, z1] = r.rect as number[], v = r.v as number, half = (x1 - x0) / 2; return { name: ["sunburst", "ziggurat", "torch"][v], at: [r.at![0] + (x0 + x1) / 2, r.at![1] + (z0 + z1) / 2, 0] as [number, number, number], draw: (b: Batch) => empGrandTop(b, half, v, false), lights: (b: Batch) => empGrandTop(b, half, v, true) }; }),
  ],
  movers: (plan) => {
    const W = [...empListed(plan, "empWheel")], S = empSpires(plan), M = S.find((r) => r.tower === 1) ?? S[0];
    return [
      { // A gold sun that turns on each corner drum.
        n: W.length, reach: 120,
        draw(b) {
          for (const k of [-1, 1]) for (let i = 0; i < 16; i++) {
            const a = i / 16 * Math.PI * 2, c = (i + 1) / 16 * Math.PI * 2, r = i % 2 ? 1 : 1.5;
            b.aux.set(0, 0, EMP_GLOW); b.tri(0.12 * k, 0, 0, 0, Math.sin(a) * r, Math.cos(a) * r, 0, Math.sin(c) * r, Math.cos(c) * r, i % 2 ? 0x2f9f93 : 0xffc04a, [k, 0, 0], true);
          }
          b.aux.set(0, 0, -1);
        },
        pose(t, i, p) { const r = W[i]; p.x = r.at![0]; p.z = r.at![1]; p.y = r.y as number; p.yaw = t * 0.9 + i * 1.7; },
      },
      { // Lit cars that climb the spires, up the faces that look along the street.
        n: S.length * 2, reach: 420,
        draw(b) { b.aux.set(0, 0, EMP_GLOW); b.box(0, 0, 0, 0.9, 5, 3, 0xffd27a); b.box(0, 0, 0, 1, 1, 3.1, 0xff5a3a); b.aux.set(0, 0, -1); },
        pose(t, i, p) { const r = S[i >> 1], [x, z, rot] = r.at!, d = i % 2 ? 8.9 : -8.9, u = (t / 9 + i * 0.37) % 2, k = r.tower === 1 ? 1 : 0.62; p.x = x + Math.cos(rot) * d; p.z = z - Math.sin(rot) * d; p.yaw = rot; p.y = 27 + (36 * k - 14) * (u < 1 ? u : 2 - u); },
      },
      { // Searchlights from the spire's crown.
        beam: true, n: 3, draw: (b) => moverBeam(b, 260, 1.6, 15, 0xffe6b0, 10),
        pose(t, i, p) { p.x = M.at![0]; p.z = M.at![1]; p.y = 130; p.yaw = t * 0.11 + i * 2.1; p.pitch = -0.75 - 0.25 * Math.sin(t * 0.17 + i * 2); },
      },
    ];
  },
  // Two lines of hazy hills, and before them the plain low blocks of the town's far side, some with a light on after dark.
  backdrop(b, B) {
    B.fog(); B.ridge(22, 52, 0x7f9fb0, B.R + 300, 60); B.ridge(10, 26, 0x6f9a98, B.R + 220, 48);
    for (let i = 0; i < 72; i++) {
      const a = (i + B.rnd() * 0.6) / 72 * Math.PI * 2, [x, z] = B.at(a, B.R + 60 + B.rnd() * 110), h = 12 + B.rnd() * 20, w = 34 + B.rnd() * 44, cs = Math.cos(a), sn = Math.sin(a);
      b.box(x, h / 2, z, w * 0.5, h, w, B.haze([0xb9c4c0, 0xa8b4b4, 0x8a9ca4][i % 3], 0.7), -a);
      for (let k = 0; k < 2; k++) { const u = (B.rnd() - 0.5) * w * 0.7, y = 4 + B.rnd() * (h - 9), e = w * 0.25 + 1, P = (q: number, v: number): [number, number, number] => [x - cs * e - sn * q, v, z - sn * e + cs * q]; B.glow.fade(P(u - 2, y), P(u + 2, y), P(u + 2, y + 3), P(u - 2, y + 3), 0x8a6c40, 0x8a6c40); }
    }
  },
};
