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
import { DOCK_PLATFORM, dockDoorH, dockDoorW, dockSign, dockUsedBays } from "../facilities.ts";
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
// Art at eye level, about 2z wide with its foot at y, in one of four forms: half a sun, a painted panel,
// nested arches, or a stepped tower of stripes. It shines after dark.
function empArt(s: Batch, w: EmpWall, u: number, y: number, z: number, k: number, v: number, o: number) {
  const c = EMP_NEON[v % 3], d = EMP_TRIM[(v + 1) % 3];
  if (k % 4 === 0) { empFan(s, w, u, y, z, o, [c, EMP_IVORY], 9, EMP_GLOW); empFan(s, w, u, y, z * 0.36, o + 0.02, [d], 5, EMP_GLOW); }
  else if (k % 4 === 1) empPanel(s, w, u, y + z * 0.5, z * 1.19, o, v % 4);
  else if (k % 4 === 2) [c, EMP_IVORY, d, EMP_BLACK].forEach((q, i) => empFan(s, w, u, y, z * (1 - i * 0.26), o + i * 0.02, [q], 7, i < 3 ? EMP_GLOW : -1));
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
  const [x0, z0, x1, z1] = R.rect as number[], r = { x0, z0, x1, z1 }, floors = R.floors as number, wall = R.wall as number, v = R.v as number, low = !!R.low, F = R.f as number[];
  const bands = [{ tile: FACADE.STOREFRONT, floors: 1, floorH: 4.2 }, ...(floors > 1 ? [{ tile: R.tile as number, floors: floors - 1, floorH: 3.4 }] : [])];
  const top = facadeBox(s, x0, z0, x1, z1, CURB_H, bands, wall);
  empRoof(s, r, top, v);
  for (const f of F) {
    const w = empWall(r, f), L = w.len, doors = empOf(R.d, f, 3), posts = empOf(R.b, f, 2), tc = EMP_TRIM[v % 3], next = F.includes((f + 1) % 4), prev = F.includes((f + 3) % 4);
    for (const [a, b] of empSpans(0, L, doors.map(([u, h]) => [u, h + 0.35]))) empSlab(s, w, a, b, CURB_H, CURB_H + 0.62, 0.1, EMP_BLACK, EMP_T);
    const n = Math.round(L / 3.4);
    for (let i = 0; i <= n; i += 2) { const u = Math.min(L - 0.3, Math.max(0.3, i * L / n)); if (empClear(u, 0.75, doors)) empPier(s, w, u, 0.3, CURB_H + EMP_MQ0, 0.16); }
    // Each window has its own art, and fluting under it. (The tile's window is its bay's left 0.7.)
    for (let i = 0; i < n; i++) {
      const bay = L / n, u = (i + 0.37) * bay, k = Math.floor(hash2(R.at![0] + x0, R.at![1] + z0, f, 0xe3) * 12);
      if (!empClear(u, 1.1, doors)) continue;
      empArt(s, w, u, CURB_H + 0.64, bay * 0.31, i % 2 ? 1 : k, k + i, 0.05);
      for (let j = 0; j < 5; j++) empQuad(s, w, u - 0.95 + j * 0.42, u - 0.75 + j * 0.42, CURB_H + 0.06, CURB_H + 0.56, 0.125, j % 2 ? EMP_IVORY : tc, EMP_GLOW);
    }
    empCanopy(s, w, empSpans(prev ? 0.6 : 0.05, next ? L - 0.6 : L - 0.05, posts.map(([u]) => [u, 0.35])), v);
    const c = v % 2 ? EMP_BLACK : EMP_IVORY, mid = L / 2;
    if (low) empCrest(s, w, mid, top, [[L / 2 - 0.02, 0.6, c], [L * 0.3, 1.1, tc]]);
    else {
      empCrest(s, w, mid, top, [[L / 2 - 0.02, 0.6, c], [L * 0.32, 1.35, tc], [2.3, 3.1, c]]);
      empPanel(s, w, mid, top + 0.35, 2.4, 0.27, (v + f) % 4);
    }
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
  if (bays > 1) empArt(s, w, 0.27 * L, CURB_H + 0.2, 0.8, v % 2 ? 2 : 0, v, 0.06);
  for (const k of [-1, 1]) for (let j = 0; j < 3; j++) empQuad(s, w, door + k * (0.86 + j * 0.13) - 0.06, door + k * (0.86 + j * 0.13) + 0.06, CURB_H, CURB_H + 3.02, 0.08, j % 2 ? EMP_BLACK : neon, j % 2 ? -1 : EMP_GLOW);
  // The fan over the door, on its shelf.
  empSlab(s, w, door - 1.05, door + 1.05, CURB_H + 3.02, CURB_H + 3.2, 0.75, EMP_BLACK, EMP_T | EMP_B | EMP_E);
  empFan(s, w, door, CURB_H + 3.2, 1.05, 0.5, [neon, EMP_IVORY], 7, EMP_GLOW);
}

function empCourt(R: Recipe, _g: Batch, s: Batch) {
  const [x0, z0, x1, z1] = R.rect as number[], r = { x0, z0, x1, z1 }, wall = R.wall as number, floors = R.floors as number, v = R.v as number, F = R.f as number[];
  const top = facadeBox(s, x0, z0, x1, z1, CURB_H, [{ tile: FACADE.PUNCHED, floors: 1, floorH: 3.4 }, { tile: R.tile as number, floors: floors - 1, floorH: 3.2 }], wall, R.side as number, FACADE.DOOR);
  empRoof(s, r, top, v, 2);
  const tc = EMP_TRIM[v % 3], neon = EMP_NEON[v % 3], c = v % 2 ? EMP_BLACK : EMP_IVORY;
  for (const f of F) {
    const w = empWall(r, f), L = w.len, door = f === R.side, doors = empOf(R.d, f, 3);
    // A bay of windows up the middle, proud of the wall, under a stepped head with a picture.
    const b0 = L * 0.4, b1 = L * 0.6, y0 = CURB_H + 3.4, P = (u: number, o: number) => empAt(w, u, 0, o), [p, q] = [P(b0, 0.5), P(b1, 0.5)];
    s.wall(p[0], p[2], q[0], q[2], y0, top, wall, R.tile as number, 2, 1, 0, floors - 1);
    for (const u of [b0, b1]) empSlab(s, w, u - 0.22, u + 0.22, door ? y0 : CURB_H, top + 1.2, 0.62, c, EMP_E | EMP_B | EMP_T);
    s.quad(empAt(w, b0, y0, 0), empAt(w, b1, y0, 0), empAt(w, b1, y0, 0.5), empAt(w, b0, y0, 0.5), 0xcfc3a4, EMP_WARM);
    empCrest(s, w, L / 2, top, [[L / 2 - 0.02, 0.6, c], [L * 0.34, 1.3, tc], [2.5, 3.4, c]]);
    empPanel(s, w, L / 2, top + 0.6, 2.5, 0.72, (v + f) % 4);
    empQuad(s, w, 0.1, L - 0.1, top - 0.2, top + 0.05, 0.18, neon, EMP_GLOW);
    for (const u of [0.45, L * 0.2, L * 0.8, L - 0.45]) if (empClear(u, 0.4, doors)) empSlab(s, w, u - 0.28, u + 0.28, CURB_H, top - 0.5, 0.2, EMP_BLACK, EMP_E);
    [0.3, 0.7].forEach((k, i) => { if (empClear(L * k, 1.4, doors)) empArt(s, w, L * k, CURB_H + 0.5, 1.3, v + f + i, v + i, 0.08); });
    if (door) {
      empSlab(s, w, L / 2 - 1.9, L / 2 + 1.9, CURB_H + 3.1, CURB_H + 3.36, 1.3, EMP_BLACK, EMP_T | EMP_E | EMP_B);
      empFan(s, w, L / 2, CURB_H + 3.36, 1.5, 1.1, [neon, EMP_IVORY], 9, EMP_GLOW);
    }
  }
}

function empTower(R: Recipe, _g: Batch, s: Batch) {
  const [x0, z0, x1, z1] = R.rect as number[], r = { x0, z0, x1, z1 }, wall = R.wall as number, v = R.v as number, pod = R.pod as number, F = R.f as number[], tc = EMP_TRIM[v % 3], neon = EMP_NEON[v % 3];
  const podTop = facadeBox(s, x0, z0, x1, z1, CURB_H, [{ tile: R.ground as number, floors: 1, floorH: 5 }, { tile: R.podTile as number, floors: pod - 1, floorH: 3.6 }], wall);
  if (R.sign === "marquee") marqueeCanopy(s, r, R.front as number);
  const c = wall === EMP_BLACK || v % 2 ? EMP_IVORY : EMP_BLACK;
  for (const f of F) {
    const w = empWall(r, f), L = w.len, doors = empOf(R.d, f, 3), posts = empOf(R.b, f, 2), canopy = R.sign === "marquee" && f === R.front;
    const n = Math.max(2, Math.round(L / 6.8)), gap = (u: number) => empClear(u, 0.7, doors) && !(canopy && Math.abs(u - L / 2) < 6);
    for (let i = 0; i <= n; i++) { const u = Math.min(L - 0.5, Math.max(0.5, i * L / n)); if (gap(u)) empPier(s, w, u, 0.45, podTop + (i % 2 ? 0.6 : 1.5), 0.36, c); }
    for (let i = 0; i < n; i++) { const u = (i + 0.5) * L / n; if (empClear(u, 2, doors) && !(canopy && Math.abs(u - L / 2) < 8)) empArt(s, w, u, CURB_H + 0.5, 1.9, v + f + i, v + i, 0.1); }
    empQuad(s, w, 0.1, L - 0.1, podTop - 0.1, podTop + 0.2, 0.06, neon, EMP_GLOW);
    for (const [a, b] of empSpans(0.1, L - 0.1, [...posts.map(([u]) => [u, 0.35]), ...(canopy ? [[L / 2, 5.6]] : [])])) empSlab(s, w, a, b, CURB_H + 4.75, CURB_H + 5.2, 0.28, EMP_GOLD, EMP_T | EMP_B, EMP_GLOW);
    for (const [u, h] of doors) {
      // The way in: a fluted surround with its shelf and a fan of rays.
      for (const k of [-1, 1]) { const m = u + k * (h + 0.75); empSlab(s, w, m - 0.35, m + 0.35, CURB_H, CURB_H + 3.3, 0.5, EMP_BLACK, EMP_E); for (const j of [-0.2, 0, 0.2]) empQuad(s, w, m + j - 0.06, m + j + 0.06, CURB_H + 0.3, CURB_H + 3, 0.53, j ? neon : EMP_IVORY, EMP_GLOW); }
      empSlab(s, w, u - h - 1.4, u + h + 1.4, CURB_H + 3.3, CURB_H + 3.75, 1.0, EMP_BLACK, EMP_T | EMP_B | EMP_E);
      empFan(s, w, u, CURB_H + 3.75, 2, 0.8, [neon, EMP_IVORY, neon, EMP_GOLD], 9, EMP_GLOW);
    }
    const mid = L / 2; if (!doors.some(([u]) => Math.abs(u - mid) < 3)) empPanel(s, w, n % 2 ? mid : mid + L / n / 2, podTop - 3.1, 2.6, 0.1, (v + f) % 4);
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
// A lit speed line round a blank wall, and painted panels between dark piers at eye level.
function empBlank(s: Batch, w: EmpWall, v: number, top: number) {
  const n = Math.max(1, Math.round(w.len / 9));
  empQuad(s, w, 0.1, w.len - 0.1, CURB_H + 4.6, CURB_H + 4.95, 0.06, EMP_NEON[v % 3], EMP_GLOW);
  for (let i = 0; i < n; i++) empPanel(s, w, (i + 0.5) * w.len / n, CURB_H + 1.3, 2.9, 0.07, (v + i) % 4);
  for (let i = 0; i <= n; i++) empSlab(s, w, Math.max(0.05, i * w.len / n - 0.35), Math.min(w.len - 0.05, i * w.len / n + 0.35), CURB_H, top - 0.4, 0.2, EMP_BLACK, EMP_E);
}
function empDock(R: Recipe, g: Batch, s: Batch, _rnd: () => number, t: Trim) {
  const L = R.L as DockLayout, side = L.side, P = DOCK_PLATFORM, H = dockDoorH(L), dw = dockDoorW(L), used = dockUsedBays(L), v = Math.floor(L.look * 997), tc = EMP_TRIM[v % 3], neon = EMP_NEON[v % 3];
  const W: Rect = frontRect(side, L.a0, L.a1, L.wall, 39.5), f = FACE_OF[side], w = empWall(W, f);
  // (Frontage a to u along the wall, by where its own end falls.)
  const [ex, ez] = frontPt(side, L.a0, L.wall), flip = Math.hypot(ex - w.ax, ez - w.az) > 1, U = (a: number) => flip ? L.a1 - a : a - L.a0;
  const lr = (salt: number) => hash2(Math.floor(L.look * 1e6), salt, 0x77, 0);   // (docksite.ts buildDockSite's own, which says which doors stand part open)
  L.bays.forEach((b, i) => {
    if (lr(i) < 0.18 && !used.some((u) => Math.abs(u - i) <= 1)) return;   // (part open)
    // (A used door's is covered from the floor up as the door rises: dockfx.ts draws the dark 14 cm out.)
    const hh = Math.min(H - 0.3, dw * 2 / 1.68 - 0.1);
    empPanel(s, w, U(b), P + (H - hh) / 2, hh, 0.115, (v + i) % 4);
  });
  // Speed lines along the platform's face, and over the doors up to the sign.
  const face = empWall(frontRect(side, L.a0, L.a1, L.edge, L.wall), f), y1 = P + H + 1.15;
  for (const [y, h, c] of [[0.18, 0.16, EMP_IVORY], [0.5, 0.16, tc], [0.82, 0.16, EMP_IVORY]] as const) empQuad(s, face, 0.05, face.len - 0.05, y, y + h, 0.03, c);
  const S = L.deep ? dockSign(L, DC.fac) : null, cut = S ? [[U(S.a), 5.3]] : [];
  if (t.top > y1 + 1.6) for (const [a, b] of empSpans(0.1, w.len - 0.1, cut)) { empQuad(s, w, a, b, y1, y1 + 0.3, 0.09, neon, EMP_GLOW); empQuad(s, w, a, b, y1 + 0.6, y1 + 0.9, 0.09, EMP_IVORY); }
  if (L.deep || t.top < 12) empCrest(s, w, w.len / 2, t.top, [[w.len * 0.42, 0.87, EMP_BLACK], [w.len * 0.28, 1.78, tc], [w.len * 0.14, 2.6, EMP_IVORY]]);
  // A half sun laid in the yard, its middle at the platform.
  const m = (L.bays[used[0]] + (L.a0 + L.a1) / 2) / 2, R0 = Math.min(L.edge - 1, 13), n = 13;
  for (let i = 0; i < n; i += 2) {
    const A = (k: number) => { const q = Math.PI * (0.06 + 0.88 * k / n), a = m + Math.cos(q) * R0, u = Math.max(9.4, Math.min(50.6, a)); return frontPt(side, u, L.edge - 0.06 - Math.sin(q) * R0); };
    const [p0, p1, p2] = [frontPt(side, m, L.edge - 0.06), A(i), A(i + 1)];
    g.tri(p0[0], 0.052, p0[1], p1[0], 0.052, p1[1], p2[0], 0.052, p2[1], i % 4 ? 0x3f7f78 : 0xb5aa8e);
  }
  for (const k of [1, 2, 3]) empBlank(s, empWall(W, (f + k) % 4), v + k, t.top);
}
function empWorks(R: Recipe, _g: Batch, s: Batch, _rnd: () => number, t: Trim) {
  const r = { x0: t.x0, z0: t.z0, x1: t.x1, z1: t.z1 }, v = Math.floor(t.top * 100);
  for (let i = 0; i < 4; i++) if (i !== R.yardSide) empBlank(s, empWall(r, i), v + i, t.top);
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
  for (const k of [-1, 1]) empArt(s, w, 3 + k * 1.82, Y + 0.3, 1.1, v + (k > 0 ? 1 : 0), v + k + 1, 0.05);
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

function* empListed(plan: CityPlan, k: string): Generator<Recipe> {
  for (const l of [...plan.contents!.blocks.values(), ...plan.contents!.streets.values()]) for (const r of l) if (r.k === k) yield r;
}
const empSpires = (plan: CityPlan) => [...empListed(plan, "empGate")].filter((r) => r.tower);
export const EMP_DRESS: CityDress = {
  draws: { empRow, empShop, empCourt, empTower, empSun, empGate, empGarage, empWheel() {} },
  trim: { dock: empDock, warehouse: empWorks },
  lamp: empLamp,
  markReach: 1400,
  marks: (plan) => empSpires(plan).map((r, i) => { const k = r.tower === 1 ? 1 : 0.62, v = r.v as number; return { name: `spire ${i}`, at: r.at!, draw: (b) => empSpire(b, r.half as number, v, k), lights: (b) => empSpireLights(b, v, k) }; }),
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
  // Stepped towers round the horizon, with a likeness of the spire at each end of both sets of streets:
  // nothing in the backdrop moves as the truck does, so every street looks down to one.
  backdrop(b, B) {
    B.fog(); B.ridge(8, 16, 0x6f9a98, B.R + 250);
    const tower = (ang: number, w: number, h: number, k: number, c: number, cap: number, hero = false) => {
      const [x, z] = B.at(ang, B.R + 20), rot = -ang, n = hero ? 9 : 5, cs = Math.cos(ang), sn = Math.sin(ang);
      const face = (to: Batch, d: number, u0: number, u1: number, y0: number, y1: number, q: number, q1 = q) => { const P = (u: number, y: number): [number, number, number] => [x - cs * d - sn * u, y, z - sn * d + cs * u]; to.fade(P(u0, y0), P(u1, y0), P(u1, y1), P(u0, y1), q, q1); };
      let y = 0;
      for (const [f, e] of [[1, 0.42], [0.76, 0.26], [0.54, 0.17]]) {
        const W = w * f, y1 = y + h * e;
        b.box(x, (y + y1) / 2, z, W, h * e, W, B.haze(c, k), rot);
        for (let i = 0; i < n; i++) { const u0 = (i / n - 0.5) * W, u1 = u0 + W / n; if (i % 2) face(b, W / 2 + 0.6, u0, u1, y, y1 - 2, B.haze(0x46525c, k)); else if (hero || B.rnd() < 0.5) face(B.glow, W / 2 + 1.2, u0 + W / n * 0.2, u1 - W / n * 0.2, y, y1 - 2, hero ? 0xd8b070 : 0x8a6c40, 0x2a2018); }
        face(B.glow, W / 2 + 1.4, -W / 2, W / 2, y1 - 2.5, y1, cap);
        y = y1;
      }
      for (const [f, e] of [[0.36, 0.05], [0.22, 0.04]]) { b.box(x, y + h * e / 2, z, w * f, h * e, w * f, B.haze(cap, k * 0.6), rot); face(B.glow, w * f / 2 + 1, -w * f / 2, w * f / 2, y, y + h * e, cap); y += h * e; }
      b.cone(x, y + h * 0.03, z, w * 0.06, h * 0.06, B.haze(cap, k * 0.6), 4, 0, rot + Math.PI / 4);
    };
    const IV = 0xefe6d2, CAP = [EMP_GOLD, EMP_JADE, EMP_CORAL];
    for (let i = 0; i < 4; i++) tower(i * Math.PI / 2 + 0.012, 70, 152, 0.1, IV, CAP[i % 3], true);
    for (let i = 0; i < 30; i++) {
      const a = (i + 0.3 + B.rnd() * 0.4) / 30 * Math.PI * 2, off = Math.abs(((a / (Math.PI / 2)) % 1 + 1.5) % 1 - 0.5);
      if (off >= 0.045) tower(a, 30 + B.rnd() * 24, 45 + B.rnd() * 70, 0.4 + B.rnd() * 0.15, [IV, 0xd7c7a4, 0x5c6670, IV][i % 4], CAP[i % 3]);
    }
  },
};
