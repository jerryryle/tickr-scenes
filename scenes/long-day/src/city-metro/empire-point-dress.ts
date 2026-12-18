// Empire Point's own drawing (docs/long-day-cities.md, "Empire Point"): its Art Deco buildings, lamps,
// docks, sun gates and spire. Every top-level name starts with "emp", "EMP" or "Emp", since the build
// joins all modules in one scope.
import type { CityDress } from "../citydress.ts";
import type { CityMark } from "../citymovers.ts";
import { moverBeam } from "../citymovers.ts";
import type { CityPlan } from "../cityplan.ts";
import { FACE_OF, frontRect } from "../citykit.ts";
import type { Recipe, Trim } from "../contents.ts";
import { DC, marqueeCanopy, pavementObstacle } from "../decor.ts";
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
function empPanel(s: Batch, w: EmpWall, u: number, y: number, h: number, o: number, frame: number, lit = true) {
  empQuad(s, w, u - h * 0.84, u + h * 0.84, y, y + h, o, 0xffffff, panelTile("metro-empire-point", lit ? "lit" : "still", frame));
}
// A stepped parapet over a wall whose top is at y: each step is [half its width, its height over y, colour].
function empCrest(s: Batch, w: EmpWall, u: number, y: number, steps: [number, number, number][], o = 0.14) {
  let y0 = y - 0.5;
  steps.forEach(([hw, h, c], i) => { empSlab(s, w, u - hw, u + hw, y0, y + h, o + i * 0.05, c, EMP_T | EMP_E | EMP_K, -1, -0.3 - i * 0.03); y0 = y + h - 0.02; });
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
  s.cyl(x, (y0 + y1) / 2, z, 1.42, y1 - y0, EMP_IVORY, 10);
  s.aux.set(0, 0, EMP_GLOW); s.tubeSeg(x, (y0 + y1) / 2, z, 1.46, 0.24, neon, 10); s.aux.set(0, 0, -1);
  s.tubeSeg(x, (y1 + hi) / 2, z, 1.2, hi - y1, wall, 10);
  s.aux.set(0, 0, EMP_GLOW); for (const y of [hi - 0.5, hi - 1.15, hi - 1.8]) s.tubeSeg(x, y, z, 1.25, 0.26, neon, 10); s.aux.set(0, 0, -1);
  s.cyl(x, hi + 0.25, z, 0.95, 0.5, EMP_GOLD, 10); s.cyl(x, hi + 0.8, z, 0.5, 0.6, EMP_IVORY, 8);
}
// A pier of dark stone from the ground to y1, with a step near its top.
function empPier(s: Batch, w: EmpWall, u: number, hw: number, y1: number, o: number, c = EMP_BLACK) {
  empSlab(s, w, u - hw, u + hw, CURB_H, y1, o, c, EMP_E | EMP_T);
  empQuad(s, w, u - hw * 0.4, u + hw * 0.4, y1 - 1.5, y1 - 0.25, o + 0.03, EMP_GOLD, EMP_GLOW);
}
const empClear = (u: number, h: number, l: number[][]) => l.every(([m, half]) => Math.abs(u - m) > half + h);

function empShop(R: Recipe, _g: Batch, s: Batch) {
  const [x0, z0, x1, z1] = R.rect as number[], r = { x0, z0, x1, z1 }, floors = R.floors as number, wall = R.wall as number, v = R.v as number, low = !!R.low, F = R.f as number[];
  const bands = [{ tile: FACADE.STOREFRONT, floors: 1, floorH: 4.2 }, ...(floors > 1 ? [{ tile: R.tile as number, floors: floors - 1, floorH: 3.4 }] : [])];
  const top = facadeBox(s, x0, z0, x1, z1, CURB_H, bands, wall);
  empRoof(s, r, top, v);
  for (const f of F) {
    const w = empWall(r, f), L = w.len, doors = empOf(R.d, f, 3), posts = empOf(R.b, f, 2), next = F.includes((f + 1) % 4), prev = F.includes((f + 3) % 4);
    for (const [a, b] of empSpans(0, L, doors.map(([u, h]) => [u, h + 0.35]))) empSlab(s, w, a, b, CURB_H, CURB_H + 0.62, 0.1, EMP_BLACK, EMP_T);
    const n = Math.round(L / 3.4);
    for (let i = 0; i <= n; i += 2) { const u = Math.min(L - 0.3, Math.max(0.3, i * L / n)); if (empClear(u, 0.75, doors)) empPier(s, w, u, 0.3, CURB_H + EMP_MQ0, 0.16); }
    empCanopy(s, w, empSpans(prev ? 0.6 : 0.05, next ? L - 0.6 : L - 0.05, posts.map(([u]) => [u, 0.35])), v);
    const c = v % 2 ? EMP_BLACK : EMP_IVORY, tc = EMP_TRIM[v % 3], mid = L / 2;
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
  // The fan over the door, on its shelf.
  empSlab(s, w, door - 1.05, door + 1.05, CURB_H + 3.02, CURB_H + 3.2, 0.75, EMP_BLACK, EMP_T | EMP_B | EMP_E);
  empFan(s, w, door, CURB_H + 3.2, 1.05, 0.5, [neon, EMP_IVORY], 7, EMP_GLOW, true);
}

function empCourt(R: Recipe, _g: Batch, s: Batch) {
  const [x0, z0, x1, z1] = R.rect as number[], r = { x0, z0, x1, z1 }, wall = R.wall as number, floors = R.floors as number, v = R.v as number, F = R.f as number[];
  const top = facadeBox(s, x0, z0, x1, z1, CURB_H, [{ tile: FACADE.PUNCHED, floors: 1, floorH: 3.4 }, { tile: R.tile as number, floors: floors - 1, floorH: 3.2 }], wall, R.side as number, FACADE.DOOR);
  empRoof(s, r, top, v, 2);
  const tc = EMP_TRIM[v % 3], neon = EMP_NEON[v % 3], c = v % 2 ? EMP_BLACK : EMP_IVORY;
  for (const f of F) {
    const w = empWall(r, f), L = w.len, door = f === R.side;
    // A bay of windows up the middle, proud of the wall, under a stepped head with a picture.
    const b0 = L * 0.4, b1 = L * 0.6, y0 = CURB_H + 3.4, P = (u: number, o: number) => empAt(w, u, 0, o), [p, q] = [P(b0, 0.5), P(b1, 0.5)];
    s.wall(p[0], p[2], q[0], q[2], y0, top, wall, R.tile as number, 2, 1, 0, floors - 1);
    for (const u of [b0, b1]) empSlab(s, w, u - 0.22, u + 0.22, door ? y0 : CURB_H, top + 1.2, 0.62, c, EMP_E | EMP_B | EMP_T);
    s.quad(empAt(w, b0, y0, 0), empAt(w, b1, y0, 0), empAt(w, b1, y0, 0.5), empAt(w, b0, y0, 0.5), 0xcfc3a4, EMP_WARM);
    empCrest(s, w, L / 2, top, [[L / 2 - 0.02, 0.6, c], [L * 0.34, 1.3, tc], [2.5, 3.4, c]]);
    empPanel(s, w, L / 2, top + 0.6, 2.5, 0.72, (v + f) % 4);
    empQuad(s, w, 0.1, L - 0.1, top - 0.2, top + 0.05, 0.18, neon, EMP_GLOW);
    for (const u of [0.45, L * 0.2, L * 0.8, L - 0.45]) empSlab(s, w, u - 0.28, u + 0.28, CURB_H, top - 0.5, 0.2, EMP_BLACK, EMP_E);
    if (door) {
      empSlab(s, w, L / 2 - 1.9, L / 2 + 1.9, CURB_H + 3.1, CURB_H + 3.36, 1.3, EMP_BLACK, EMP_T | EMP_E | EMP_B);
      empFan(s, w, L / 2, CURB_H + 3.36, 1.5, 1.1, [neon, EMP_IVORY], 9, EMP_GLOW, true);
    } else empPanel(s, w, L / 2, CURB_H + 0.75, 2, 0.06, (v + f + 2) % 4);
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
    empQuad(s, w, 0.1, L - 0.1, podTop - 0.1, podTop + 0.2, 0.06, neon, EMP_GLOW);
    for (const [a, b] of empSpans(0.1, L - 0.1, [...posts.map(([u]) => [u, 0.35]), ...(canopy ? [[L / 2, 5.6]] : [])])) empSlab(s, w, a, b, CURB_H + 4.75, CURB_H + 5.2, 0.28, EMP_GOLD, EMP_T | EMP_B, EMP_GLOW);
    for (const [u, h] of doors) {
      // The way in: a stepped surround with its shelf and a fan of rays.
      for (const k of [-1, 1]) empSlab(s, w, u + k * (h + 0.75) - 0.35, u + k * (h + 0.75) + 0.35, CURB_H, CURB_H + 3.3, 0.5, EMP_BLACK, EMP_E);
      empSlab(s, w, u - h - 1.4, u + h + 1.4, CURB_H + 3.3, CURB_H + 3.75, 1.0, EMP_BLACK, EMP_T | EMP_B | EMP_E);
      empFan(s, w, u, CURB_H + 3.75, 2, 0.8, [neon, EMP_IVORY, neon, EMP_GOLD], 9, EMP_GLOW, true);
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
// Two speed lines round a blank wall, the upper lit, and painted panels between dark piers at eye level.
function empBlank(s: Batch, w: EmpWall, v: number, top: number) {
  const n = Math.max(1, Math.round(w.len / 9));
  empQuad(s, w, 0.1, w.len - 0.1, CURB_H + 4.6, CURB_H + 4.95, 0.06, EMP_NEON[v % 3], EMP_GLOW); empQuad(s, w, 0.1, w.len - 0.1, CURB_H + 5.3, CURB_H + 5.65, 0.06, EMP_IVORY);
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
    if (used.includes(i) || (lr(i) < 0.18 && !used.some((u) => Math.abs(u - i) <= 1))) return;
    const hh = Math.min(H - 0.3, dw * 2 / 1.68 - 0.1);
    empPanel(s, w, U(b), P + (H - hh) / 2, hh, 0.125, (v + i) % 4);
  });
  // Speed lines along the platform's face, and over the doors up to the sign.
  const face = empWall(frontRect(side, L.a0, L.a1, L.edge, L.wall), f), y1 = P + H + 1.15;
  for (const [y, h, c] of [[0.18, 0.16, EMP_IVORY], [0.5, 0.16, tc], [0.82, 0.16, EMP_IVORY]] as const) empQuad(s, face, 0.05, face.len - 0.05, y, y + h, 0.03, c);
  const S = L.deep ? dockSign(L, DC.fac) : null, cut = S ? [[U(S.a), 5.3]] : [];
  if (t.top > y1 + 1.6) for (const [a, b] of empSpans(0.1, w.len - 0.1, cut)) { empQuad(s, w, a, b, y1, y1 + 0.3, 0.06, neon, EMP_GLOW); empQuad(s, w, a, b, y1 + 0.6, y1 + 0.9, 0.06, EMP_IVORY); }
  if (L.deep || t.top < 12) empCrest(s, w, w.len / 2, t.top, [[w.len * 0.42, 0.8, EMP_BLACK], [w.len * 0.28, 1.7, tc], [w.len * 0.14, 2.6, EMP_IVORY]]);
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
  empCrest(s, w, w.len / 2, t.top, [[w.len * 0.42, 0.8, EMP_BLACK], [w.len * 0.28, 1.7, EMP_TRIM[v % 3]], [w.len * 0.14, 2.6, EMP_IVORY]]);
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
function empSun(R: Recipe, g: Batch) {
  const v = R.v as number, cols = [[0xc9bc9a, 0x2f7f78], [0xc9bc9a, 0xb5603f], [0xb8923c, 0x3c4048]][v % 3], n = 16, y = 0.02;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 2 * Math.PI, b = ((i + 1) / n) * 2 * Math.PI, r = i % 2 ? 3.1 : 4.3, c = cols[i % 2];
    g.tri(0, y, 0, Math.cos(a) * r, y, Math.sin(a) * r, Math.cos(b) * r, y, Math.sin(b) * r, c);
  }
}
function empGate(R: Recipe) { for (const k of [-1, 1]) pavementObstacle(0, k * (R.half as number), 0.8); }

// A garage's street face: speed lines along its deck's edge, and a tall fin at the corner away from its ramp.
function empGarage(_R: Recipe, _g: Batch, _s: Batch) {}

// ---- landmarks ----------------------------------------------------------------------------------
// A square tier of a landmark in stripes of ivory and dark window, its top closed.
function empTier(b: Batch, hw: number, y0: number, y1: number, n: number, c0 = EMP_IVORY, c1 = 0x4a5560) {
  const r = { x0: -hw, z0: -hw, x1: hw, z1: hw };
  for (let i = 0; i < 4; i++) { const w = empWall(r, i); for (let k = 0; k < n; k++) empQuad(b, w, w.len * k / n, w.len * (k + 1) / n, y0, y1, 0, k % 2 ? c1 : c0); }
  b.quad([-hw, y1, hw], [hw, y1, hw], [hw, y1, -hw], [-hw, y1, -hw], c0, -1);
}
const EMP_SPIRE: [number, number, number][] = [[12.5, 0, 14], [11, 14, 62], [8.5, 62, 98], [6.2, 98, 122]];
function empSpire(b: Batch) {
  EMP_SPIRE.forEach(([hw, y0, y1], i) => empTier(b, hw, y0, y1, i ? 9 : 5, i ? EMP_IVORY : EMP_BLACK, i ? 0x4a5560 : 0xb88f3a));
  for (const [hw, y0, y1, c] of [[5, 122, 128, EMP_GOLD], [3.9, 128, 134, EMP_IVORY], [2.8, 134, 140, EMP_GOLD], [1.7, 140, 146, EMP_IVORY]]) empTier(b, hw, y0, y1, 1, c);
  for (let i = 0; i < 4; i++) for (const [hw, y, r] of [[6.2, 122, 5.6], [5, 128, 4.4], [3.9, 134, 3.4]]) empFan(b, empWall({ x0: -hw, z0: -hw, x1: hw, z1: hw }, i), hw, y, r, -0.1, [EMP_GOLD, EMP_IVORY], 7, -1, true);
  b.cone(0, 157, 0, 0.9, 22, 0xc9d2d6, 5);
  // The airship moored to the mast, its nose to it.
  b.pod("empShip", [[0, 0], [0.55, 0.06], [0.9, 0.2], [1, 0.42], [0.82, 0.7], [0.4, 0.92], [0, 1]], 3, 161, 0, 44, 5, 5, 0xc9d2d6, 10);
  b.box(22, 155.6, 0, 8, 1.6, 1.8, EMP_BLACK);
  for (const [w, h] of [[0.4, 9], [9, 0.4]]) b.box(43, 161, 0, 6, h, w, EMP_JADE);
}
const empGlowUp = (b: Batch, hw: number, y0: number, y1: number, c0: number, c1: number, k = 1) => {
  for (let i = 0; i < 4; i++) { const w = empWall({ x0: -hw, z0: -hw, x1: hw, z1: hw }, i), u0 = w.len * (0.5 - k / 2), u1 = w.len * (0.5 + k / 2); b.fade(empAt(w, u0, y0, 0.15), empAt(w, u1, y0, 0.15), empAt(w, u1, y1, 0.15), empAt(w, u0, y1, 0.15), c0, c1); }
};
function empSpireLights(b: Batch) {
  for (const [hw, y0, y1] of EMP_SPIRE.slice(1)) {
    for (let i = 0; i < 4; i++) { const w = empWall({ x0: -hw, z0: -hw, x1: hw, z1: hw }, i); for (const k of [0, 2, 4, 6, 8]) b.fade(empAt(w, w.len * k / 9, y0, 0.12), empAt(w, w.len * (k + 1) / 9, y0, 0.12), empAt(w, w.len * (k + 1) / 9, y1, 0.12), empAt(w, w.len * k / 9, y1, 0.12), 0xffe2a8, 0x3a3440); }
  }
  for (const [hw, y0, y1, c] of [[5, 122, 128, 0x3fe0c8], [3.9, 128, 134, 0xffd27a], [2.8, 134, 140, 0x3fe0c8], [1.7, 140, 146, 0xfff0c8]]) empGlowUp(b, hw, y0, y1, c, shade(c, 0.6));
  for (let i = 0; i < 4; i++) empFan(b, empWall({ x0: -6.2, z0: -6.2, x1: 6.2, z1: 6.2 }, i), 6.2, 122, 5.6, 0.05, [0xffc04a, 0x3fe0c8], 7, -1, true);
  b.box(0, 168.5, 0, 1.2, 1.2, 1.2, 0xff4a3a);
  for (let i = 0; i < 6; i++) b.box(8 + i * 6, 161, i % 2 ? 5.1 : -5.1, 1.6, 0.8, 0.4, 0xffe2a8);
}
// A sun gate: two pylons on the pavements and a great fan of rays between their heads, 15.6 m over the road.
const EMP_GATE_Y = 15.6;
const EMP_RAYS = [[EMP_GOLD, EMP_IVORY], [EMP_CORAL, EMP_IVORY], [EMP_JADE, EMP_IVORY]], EMP_RAYS_LIT = [[0xffc04a, 0xfff0c8], [0xff7a4c, 0xffe2a8], [0x3fe0c8, 0xfff0c8]];
function empGateFans(b: Batch, half: number, cols: number[], d: number, tile = -1) {
  for (const k of [-1, 1]) {   // (one looking each way along the street)
    const w: EmpWall = { ax: k * d, az: k * 10, dx: 0, dz: -k, len: 20 };
    empFan(b, w, 10, EMP_GATE_Y + 1, half + 0.2, 0, cols, 13, tile); empFan(b, w, 10, EMP_GATE_Y + 1, 2.6, 0.25, [cols[1], cols[0]], 5, tile);
  }
}
function empGateMark(b: Batch, half: number, v: number) {
  for (const k of [-1, 1]) {
    const z = k * half, box = (w: number, y0: number, y1: number, c: number) => b.box(0, (y0 + y1) / 2, z, w, y1 - y0, w, c);
    box(1.5, 0, 1.3, EMP_BLACK); box(1.15, 1.3, EMP_GATE_Y, EMP_IVORY); box(1.5, EMP_GATE_Y, EMP_GATE_Y + 1.9, EMP_BLACK); box(1.15, EMP_GATE_Y + 1.9, EMP_GATE_Y + 3.6, EMP_GOLD); box(0.7, EMP_GATE_Y + 3.6, EMP_GATE_Y + 5.6, EMP_IVORY);
    for (const e of [-1, 1]) b.box(e * 0.6, 7.5, z, 0.12, 11.6, 0.36, EMP_BLACK);
  }
  b.box(0, EMP_GATE_Y + 0.5, 0, 0.9, 1, half * 2 - 1.5, EMP_BLACK);
  empGateFans(b, half - 1, EMP_RAYS[v % 3], 0.2);
  for (let i = 0; i < 13; i++) {   // (the fan's rim)
    const P = (q: number, x: number) => [x, EMP_GATE_Y + 1 + Math.sin(q) * (half - 0.8), Math.cos(q) * (half - 0.8)], q0 = Math.PI * i / 13, q1 = Math.PI * (i + 1) / 13;
    b.quad(P(q0, 0.2), P(q0, -0.2), P(q1, -0.2), P(q1, 0.2), EMP_GOLD, -1);
  }
}
function empGateLights(b: Batch, half: number, v: number) {
  empGateFans(b, half - 1, EMP_RAYS_LIT[v % 3], 0.3);
  for (const k of [-1, 1]) {
    for (const e of [-1, 1]) { const x = e * 0.62, z = k * half, zz = (q: number) => z - e * q; b.fade([x, 1.4, zz(-0.5)], [x, 1.4, zz(0.5)], [x, 12, zz(0.5)], [x, 12, zz(-0.5)], 0xffe2a8, 0x2c2a38); }
    b.box(0, EMP_GATE_Y + 4.6, k * half, 0.75, 2.05, 0.75, EMP_RAYS_LIT[v % 3][0]);
  }
  for (const e of [-1, 1]) b.box(e * 0.47, EMP_GATE_Y + 0.5, 0, 0.06, 0.3, half * 2 - 1.6, EMP_RAYS_LIT[v % 3][0]);
}

function* empListed(plan: CityPlan, k: string): Generator<Recipe> {
  for (const l of [...plan.contents!.blocks.values(), ...plan.contents!.streets.values()]) for (const r of l) if (r.k === k) yield r;
}
export const EMP_DRESS: CityDress = {
  draws: { empRow, empShop, empCourt, empTower, empSun, empGate, empGarage, empWheel() {} },
  trim: { dock: empDock, warehouse: empWorks },
  lamp: empLamp,
  markReach: 1400,
  marks: (plan) => [
    { name: "spire", at: [459, 46, 0], draw: empSpire, lights: empSpireLights },
    ...[...empListed(plan, "empGate")].map((r): CityMark => ({ name: `gate ${r.at![0]},${r.at![1]}`, at: r.at!, draw: (b) => empGateMark(b, r.half as number, r.v as number), lights: (b) => empGateLights(b, r.half as number, r.v as number) })),
  ],
  movers: (plan) => {
    const W = [...empListed(plan, "empWheel")];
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
      { // The cars that ride up and down the outside of the spire, lit.
        n: 4, reach: 420,
        draw(b) { b.aux.set(0, 0, EMP_GLOW); b.box(0, 0, 0, 1.2, 3, 2, 0xffd27a); b.aux.set(0, 0, -1); },
        pose(t, i, p) { const a = i * Math.PI / 2, u = (t / 14 + i * 0.27) % 2; p.x = 459 + Math.cos(a) * 11.6; p.z = 46 + Math.sin(a) * 11.6; p.yaw = a; p.y = 16 + 44 * (u < 1 ? u : 2 - u); },
      },
      { // Searchlights from the spire's crown.
        beam: true, n: 3, draw: (b) => moverBeam(b, 260, 1.6, 15, 0xffe6b0, 10),
        pose(t, i, p) { p.x = 459; p.z = 46; p.y = 148; p.yaw = t * 0.11 + i * 2.1; p.pitch = -0.75 - 0.25 * Math.sin(t * 0.17 + i * 2); },
      },
    ];
  },
  // Stepped towers round the horizon, with a great one at each end of both sets of streets: nothing in
  // the backdrop moves as the truck does, so every street looks down to one.
  backdrop(b, B) {
    B.ridge(8, 16, 0x6f9a98, B.R + 250);
    const tower = (ang: number, w: number, h: number, k: number, c: number, cap: number) => {
      const [x, z] = B.at(ang, B.R + 20), col = B.haze(c, k), dark = B.haze(0x46525c, k), rot = -ang;
      let y = 0;
      for (const [f, e] of [[1, 0.45], [0.74, 0.25], [0.5, 0.17]]) {
        b.box(x, y + h * e / 2, z, w * f, h * e, w * f, col, rot);
        const u = (q: number) => [x - Math.cos(ang) * (w * f / 2 + 0.5) - Math.sin(ang) * q, z - Math.sin(ang) * (w * f / 2 + 0.5) + Math.cos(ang) * q];
        for (const q of [-0.26, 0.26]) { const [px, pz] = u(q * w * f); b.box(px, y + h * e / 2, pz, 1, h * e * 0.94, w * f * 0.16, dark, rot); }
        y += h * e;
      }
      b.cone(x, y + h * 0.065, z, w * 0.24, h * 0.13, B.haze(cap, k * 0.7), 4, 0, rot + Math.PI / 4);
    };
    const IV = 0xefe6d2, CH = 0x5c6670, TN = 0xd7c7a4;
    for (let i = 0; i < 4; i++) tower(i * Math.PI / 2 + 0.012, 64, 150 + (i % 2) * 18, 0.22, IV, [EMP_GOLD, EMP_JADE, EMP_CORAL, EMP_GOLD][i]);
    for (let i = 0; i < 30; i++) {
      const a = (i + 0.3 + B.rnd() * 0.4) / 30 * Math.PI * 2, off = Math.abs(((a / (Math.PI / 2)) % 1 + 1.5) % 1 - 0.5);
      if (off < 0.045) continue;
      tower(a, 30 + B.rnd() * 24, 45 + B.rnd() * 70, 0.4 + B.rnd() * 0.15, [IV, TN, CH, IV][i % 4], [EMP_JADE, EMP_GOLD, EMP_CORAL][i % 3]);
    }
  },
};
