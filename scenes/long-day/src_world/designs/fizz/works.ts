// Fizzlebury's shops and works, and the carts of the Queue.
// (docs/histories/fizzlebury.md, "Fizzlebury's buildings"; the kit and its frame: fizz.ts)
import type { WhP3 } from "../../../src/city-whimsy/whimsy-buildings-town.ts";
import type { Batch } from "../../../src/geom.ts";
import type { Building, BuildingType } from "../../../src/streetbuild.ts";
import type { FizLot } from "./fizz.ts";
import { WH_LENS, whCurve } from "../../../src/city-whimsy/whimsy-buildings-town.ts";
import { WH } from "../../../src/city-whimsy/whimsy-palette.ts";
import { FACADE, FACADE_KINDS } from "../../../src/facadetiles.ts";
import { fizPlain, fizRound, fizTrunk, fizWin } from "../../../src/kit/fizz.ts";
import { fizDoor, fizGlow, fizLot } from "./fizz.ts";

const FZW_WOOD = 0x8a5a3a;

// ---- The Queue's carts ----
// Each is one huge thing on a flat cart, which waits for the Flummox: spout, toe and drawbar all point the way that
// the queue faces, `D` on x.
// A wagon wheel in the plane of the street, its hub at (x, R, z): a flat rim of `N` sides, `spokes` boards right across it
// and a hub, all on the side `out` on z. From afar it is the rim alone.
function fzwWheel(s: Batch, x: number, z: number, R: number, out: 1 | -1, c: number, N: number, spokes: number) {
  const at = (a: number, r: number, q: number): WhP3 => [x + Math.cos(a) * r, R + Math.sin(a) * r, z + q];
  for (let i = 0; i < N; i++) {
    const a = i / N * 2 * Math.PI, q = (i + 1) / N * 2 * Math.PI, A = at(a, R, 0), C = at(q, R * 0.74, out * 0.1);
    s.tri(...A, ...at(q, R, 0), ...C, c, [0, 0, out]); s.tri(...A, ...C, ...at(a, R * 0.74, out * 0.1), c, [0, 0, out]);
  }
  const m = s.mark();
  for (let i = 0; i < spokes; i++) {
    const a = (i + 0.5) * Math.PI / spokes, l = R * 0.8, u = -Math.sin(a) * 0.09, v = Math.cos(a) * 0.09, p = (r: number, k: number): WhP3 => [x + Math.cos(a) * r + u * k, R + Math.sin(a) * r + v * k, z + out * 0.02];
    s.tri(...p(-l, 1), ...p(-l, -1), ...p(l, -1), c, [0, 0, out]); s.tri(...p(-l, 1), ...p(l, -1), ...p(l, 1), c, [0, 0, out]);
  }
  fizRound(s, [x, R, z + out * 0.14], [0, 0, out], R * 0.26, WH.cream, 6); s.fineFrom(m);
}
// An arched window with its curtains drawn back to either side.
function fzwCurtained(s: Batch, p: WhP3, n: WhP3, r: number, frame: number, cloth: number) {
  fizWin(s, p, n, r, frame, "arch");
  const l = Math.hypot(...n), nx = n[0] / l, ny = n[1] / l, nz = n[2] / l, h = Math.hypot(nx, nz), ux = -nz / h, uz = nx / h, vx = -uz * ny, vy = uz * nx - ux * nz, vz = ux * ny;
  const at = (u: number, v: number): WhP3 => [p[0] + (ux * u + vx * v) * r + nx * 0.08, p[1] + vy * v * r + ny * 0.08, p[2] + (uz * u + vz * v) * r + nz * 0.08];
  const m = s.mark(); for (const e of [-1, 1]) s.tri(...at(0, 0.74), ...at(e * 0.52, 0.32), ...at(e * 0.52, -0.84), cloth, n);
  s.fineFrom(m);
}
const fzwCurtOn = (s: Batch, x: number, y: number, z: number, R: number, a: number, r: number, frame: number, cloth: number, up = 0) =>
  fzwCurtained(s, [x + Math.sin(a) * R, y, z - Math.cos(a) * R], [Math.sin(a), up, -Math.cos(a)], r, frame, cloth);
const FZW_BED = 1.62;   // (the top of a cart's bed)
const FZW_BRIM: readonly (readonly [number, number])[] = [[0.5, 0], [1, 1], [0.5, 0.45]];
const FZW_TRAY: readonly (readonly [number, number])[] = [[0.98, 0], [1.05, 0.7], [0, 1]];
const FZW_HOOP: readonly (readonly [number, number])[] = [[1, 0], [1, 1]];
// A round body turned about the upright line at (x, z): its half width and height at each point, from the foot at y0 up.
const fzwTurned = (s: Batch, x: number, y0: number, z: number, P: readonly (readonly [number, number])[], R: number, H: number, col: (i: number) => number, seg: number) =>
  fizTrunk(s, P.map(([, y]): WhP3 => [x, y0 + H * y, z]), (i) => R * P[i][0], col, seg);
function fzwTeapot(L: FizLot, D: number, zc: number, room: number, k: (i: number) => number, pat: number) {
  const { s, w, c1, c2 } = L, R = Math.min(w / 2 - 1.15, room), H = R * (1.45 + 0.4 * k(1)), y0 = FZW_BED, lid = R * (0.45 + 0.2 * k(2)), X = w / 2, tip: WhP3 = [D * (X + 0.15), y0 + H * 0.98, zc];
  fzwTurned(s, 0, y0, zc, [[0.64, 0], [0.98, 0.3], [0.99, 0.58], [0.82, 0.84], [0.52, 1]], R, H, (i) => (pat === 0 && i === 1 ? c2 : c1), 11);
  fzwTurned(s, 0, y0 + H, zc, [[0.6, -0.06], [0.42, 0.62], [0, 1]], R, lid, () => c2, 9);
  fizTrunk(s, [[D * R * 0.7, y0 + H * 0.2, zc], [D * (R + 0.35), y0 + H * 0.34, zc], [D * (X - 0.5), y0 + H * 0.7, zc], tip], (i) => R * [0.42, 0.3, 0.17, 0.21][i], () => c1, 6);
  const hx = X - 0.2 - R * 0.8;
  fizTrunk(s, whCurve(4, (t): WhP3 => { const a = Math.PI * t; return [-D * (R * 0.8 + Math.sin(a) * hx), y0 + H * (0.52 + 0.33 * Math.cos(a)), zc]; }), () => R * 0.13, () => c2, 3);
  for (const a of [-0.62, 0.62]) fzwCurtOn(s, 0, y0 + H * 0.55, zc, R * 0.98, a, R * 0.33, WH.cream, L.pop);
  const m = s.mark();
  fizRound(s, tip, [D * 0.55, 1, 0], R * 0.2, WH.ink, 6); s.lathe("lens", WH_LENS, 0, y0 + H + lid - R * 0.08, zc, R * 0.2, R * 0.34, L.pop, 6);
  if (pat === 1) for (const [a, y] of [[-1.25, 0.45], [0, 0.74], [1.25, 0.45], [3.1, 0.5]]) { const q = R * (y > 0.7 ? 0.93 : 1.01); fizRound(s, [Math.sin(a) * q, y0 + H * y, zc - Math.cos(a) * q], [Math.sin(a), y > 0.7 ? 0.5 : 0, -Math.cos(a)], R * 0.18, c2, 6); }
  s.fineFrom(m);
}
function fzwTopHat(L: FizLot, D: number, zc: number, room: number, k: (i: number) => number, _pat: number) {
  const { s, w, c1, c2 } = L, B = Math.min(w / 2 - 0.1, room + 0.35), R = B * 0.66, H = 4.6 + 1.3 * k(1), y0 = FZW_BED, lean = D * (0.3 + 0.7 * k(2));
  s.lathe("fzwbrim", FZW_BRIM, 0, y0, zc, B, 0.75, c1, 12);
  const P: WhP3[] = [[0, y0 + 0.25, zc], [lean * 0.12, y0 + 0.5 + H * 0.22, zc], [lean * 0.5, y0 + H * 0.62, zc], [lean, y0 + H, zc]];
  fizTrunk(s, P, (i) => R * [1, 0.95, 0.98, 1.24][i], (i) => (i ? c1 : c2), 11);
  s.lathe("fzwtray", FZW_TRAY, lean, y0 + H - 0.12, zc, R * 1.23, 0.3, c1, 11, 0, 0, -lean * 0.12);
  for (const a of [-0.55, 0.55]) fzwCurtOn(s, lean * 0.5, y0 + H * 0.62, zc, R * 0.98, a, R * 0.36, WH.cream, L.pop);
}
function fzwCage(L: FizLot, D: number, zc: number, room: number, k: (i: number) => number, _pat: number) {
  const { s, w, c1, c2 } = L, R = Math.min(w / 2 - 0.5, room), y0 = FZW_BED, y1 = y0 + 0.8, H = 2.2 + 0.8 * k(1), dome = R * (0.75 + 0.3 * k(2)), N = 9, top = y1 + H + dome;
  s.lathe("fzwtray", FZW_TRAY, 0, y0, zc, R, 0.86, c1, 10);
  // (The room in it is a round one with a cushion of a roof, all one skin.)
  fzwTurned(s, 0, y1, zc, [[0.62, 0], [0.69, 0.82], [0.73, 0.84], [0, 1.16]], R, H, (i) => (i ? L.pop : c2), 9);
  for (const a of [0.42 * D]) fzwCurtOn(s, 0, y1 + H * 0.44, zc, R * 0.65, a, R * 0.32, WH.cream, L.pop);
  fizTrunk(s, whCurve(5, (t): WhP3 => [Math.sin(t * 2 * Math.PI) * 0.6, top + 0.5 - Math.cos(t * 2 * Math.PI) * 0.6, zc]), () => 0.14, () => c1, 3);
  // (From afar it has every second bar.)
  let m = 0;
  for (let j = 0; j < N; j++) {
    if (j === 5) m = s.mark();
    const a = (j * 2 % N + 0.5) / N * 2 * Math.PI, q = (r: number, y: number): WhP3 => [Math.sin(a) * r, y, zc - Math.cos(a) * r];
    fizTrunk(s, [q(R * 0.95, y1 - 0.1), q(R * 0.95, y1 + H), q(R * 0.68, y1 + H + dome * 0.68), q(0.05, top)], () => 0.11, () => c1, 3);
  }
  s.lathe("fzwhoop", FZW_HOOP, 0, y1 + H - 0.14, zc, R, 0.3, c1, 9); s.fineFrom(m);
}
function fzwBoot(L: FizLot, D: number, zc: number, room: number, k: (i: number) => number, _pat: number) {
  const { s, w, c1, c2 } = L, y0 = FZW_BED, X = w / 2 - 0.1, R = Math.min(1.5 + 0.25 * k(1), room * 0.75), lx = -D * (X - R - 0.3), H = 5 + 1.3 * k(2), y1 = y0 + 0.4, t = R * 0.86;
  s.boxOpen(3, -D * 0.05, y0 + 0.2, zc, X * 2 - 0.9, 0.4, R * 1.7, WH.cream);
  // (The leg goes straight down to the heel, and the toe and the instep grow out of it.)
  const P: [number, number, number][] = [[X, t * 1.12, 0], [X - 0.2, t * 1.06, t * 0.66], [X - t * 0.85, t, t], [-X + R * 2.5, R * 1.02, R * 0.96], [-X + R + 0.3, R * 1.75, R * 0.98]];
  fizTrunk(s, P.map(([x, y]): WhP3 => [D * x, y1 + y, zc]), (i) => P[i][2], (i) => (i < 2 ? c2 : c1), 9);
  fzwTurned(s, lx, y1 - 0.02, zc, [[0.86, 0], [1.02, 0.18], [0.95, 0.5], [1.12, 1]], R, H, () => c1, 10);
  s.lathe("fzwtray", FZW_TRAY, lx, y1 + H - 0.5, zc, R * 1.22, 0.95, c2, 10);
  fzwCurtOn(s, lx, y1 + H * 0.66, zc, R * 0.98, 0.1 * D, 0.8, WH.cream, L.pop);
}
// The cloth of an umbrella: `N` panels in two colours round an axis from p, which leans over by `lean` on x. `prof`
// gives its half width and height from one end to its hem, and `fold` how far in the cloth is between two ribs.
function fzwCloth(s: Batch, p: WhP3, lean: number, N: number, prof: [number, number][], fold: number, hem: number, c1: number, c2: number, back: number) {
  const sn = Math.sin(lean), cs = Math.cos(lean), M = prof.length - 1;
  const at = (j: number, i: number): WhP3 => { const a = j * Math.PI / N, r = prof[i][0] * (j % 2 ? fold : 1), y = prof[i][1] + (j % 2 && i === M ? hem : 0), u = Math.sin(a) * r; return [p[0] + u * cs + y * sn, p[1] + y * cs - u * sn, p[2] - Math.cos(a) * r]; };
  for (let j = 0; j < 2 * N; j++) {
    const c = (j >> 1) % 2 ? c2 : c1, a = (j + 0.5) * Math.PI / N, o: WhP3 = [Math.sin(a), 0.2, -Math.cos(a)], n: WhP3 = [-o[0], -0.2, -o[2]];
    for (let i = 0; i < M; i++) { s.tri(...at(j, i), ...at(j, i + 1), ...at(j + 1, i + 1), c, o); if (prof[i][0] > 0.01) s.tri(...at(j, i), ...at(j + 1, i + 1), ...at(j + 1, i), c, o); }
    s.tri(...at(j, M), ...at(j + 1, M), p[0] + prof[1][1] * sn, p[1] + prof[1][1] * cs, p[2], back, n);
  }
}
function fzwUmbrella(L: FizLot, D: number, zc: number, room: number, k: (i: number) => number, _pat: number) {
  const { s, w, d, c1, c2 } = L, y0 = FZW_BED;
  if (k(1) < 0.3) {   // (Half furled, it stands on its tip and leans, its handle in the air.)
    const lean = D * (0.12 + 0.1 * k(2)), H = 4.6 + 0.6 * k(3), R = Math.min(2.2, room), p: WhP3 = [-D * 0.9, y0 - 0.2, zc], at = (u: number, y: number): WhP3 => [p[0] + u * Math.cos(lean) + y * Math.sin(lean), p[1] + y * Math.cos(lean) - u * Math.sin(lean), zc];
    fzwCloth(s, p, lean, 6, [[0.35, 0], [R * 0.72, H * 0.5], [R, H]], 0.8, -0.5, c1, c2, c1);
    fizTrunk(s, [at(0, H * 0.4), at(0, H + 1), ...whCurve(4, (t): WhP3 => at(D * 0.85 * (1 - Math.cos(t * Math.PI)), H + 1.2 + 0.85 * Math.sin(t * Math.PI))), at(D * 1.7, H + 0.7)], () => 0.26, () => FZW_WOOD, 5);
    return;
  }
  const R = Math.min(w / 2 + 0.4, (d + 1) / 2, 4.6), z = Math.max(zc, R - 1.1), y1 = 5.3 + 0.3 * k(2), H = R * (0.56 + 0.16 * k(3)), r = Math.min(1.75, room * 0.8);
  fzwCloth(s, [0, y1 + H, z], 0, 8, [[0, 0], [R * 0.66, -H * 0.3], [R, -H]], 0.93, 0.55, c1, c2, c1);
  fizTrunk(s, [[0, y1 + H - 0.1, z], [0, y1 + H + 0.8, z]], (i) => (i ? 0.1 : 0.17), () => FZW_WOOD, 4);
  fizTrunk(s, [[0, 2.7, z], [0, 3.5, z], [0, y1 + H * 0.5, z]], (i) => r * [0.4, 1, 0.94][i], () => c2, 10);
  fizTrunk(s, [[0, 3, z], ...whCurve(4, (t): WhP3 => [D * 1.15 * (1 - Math.cos(t * Math.PI)), 2.75 - 0.85 * Math.sin(t * Math.PI), z]), [D * 2.3, 3.5, z]], () => 0.28, () => FZW_WOOD, 4);
  for (const a of [-0.55, 0.55]) fzwCurtOn(s, 0, 4.45, z, r, a, 0.72, WH.cream, L.pop);
}
function fzwCart(b: Building, _g: Batch, s: Batch) {
  fizLot(b, s, (L) => {
    const { w, d } = L, D = (b.model >> 3) & 1 ? -1 : 1, kind = b.model % 5, e = b.model >> 4, k = (i: number) => { const v = Math.sin((e + 1) * 12.9898 + i * 78.233) * 43758.5453; return v - Math.floor(v); };
    const room = Math.min(2.9, (d - 1.2) / 2), zc = 0.65 + room, W = Math.min(1.2, 0.95 + (w - 7) * 0.12), wx = 1.2 + W, X = wx + 0.75;
    s.box(0, FZW_BED - 0.16, zc, X * 2, 0.32, 2 * (zc - 0.5), FZW_WOOD);
    for (const x of [-wx, wx]) fzwWheel(s, x, 0.24, W, -1, L.pop, 10, 4);
    const m0 = s.mark(); for (const x of [-wx, wx]) fzwWheel(s, x, zc * 2 - 0.24, W, 1, L.pop, 7, 3); s.fineFrom(m0);
    [fzwTeapot, fzwTopHat, fzwCage, fzwBoot, fzwUmbrella][kind](L, D, zc, room, k, Math.floor(k(0) * 3));
    const m = s.mark(), bx = -D * (X - 0.3);
    fizTrunk(s, [[D * (X - 0.2), 1.42, zc], [D * (w / 2 - 0.12), 0.42, zc]], () => 0.18, () => FZW_WOOD, 4); s.boxOpen(3, D * (w / 2 - 0.12), 0.4, zc, 0.24, 0.26, 2, FZW_WOOD);
    s.boxOpen(3, bx, FZW_BED + 0.55, 0.78, 0.62, 1.1, 0.42, L.roof); s.boxFaces(32, bx, FZW_BED + 0.8, 0.56, 0.42, 0.14, 0.02, WH.ink);
    s.fineFrom(m);
    fizDoor(L, zc - 0.6, L.c2, 2.3, L.roof);
  });
}

// ---- The peeping shop ----
// A shop in a frame of its own: O is the middle of its foot at the front, and it is turned by `roll` in the plane of the
// street. `at` is a point `u` m along its front, `v` up it and `n` out of it, and `way` is a direction in the same terms.
interface FzwShop { s: Batch; at: (u: number, v: number, n: number) => WhP3; way: (u: number, v: number, n: number) => WhP3; W: number; H: number }
function fzwShop(s: Batch, O: WhP3, roll: number, W: number, H: number, D: number, c: number, small: boolean, foot: boolean): FzwShop {
  const sn = Math.sin(roll), cs = Math.cos(roll), way = (u: number, v: number, n: number): WhP3 => [u * cs - v * sn, u * sn + v * cs, -n], at = (u: number, v: number, n: number): WhP3 => { const q = way(u, v, n); return [O[0] + q[0], O[1] + q[1], O[2] + q[2]]; };
  // (Its walls swell to the middle and go in at the top, which is a round pillow of its own.)
  const rings = (small ? [[0, 0.43, 0, 0], [0.6, 0.5, 0.03, 0], [0.97, 0.3, -0.18, 0.22]] : [[0, 0.43, 0, 0], [0.46, 0.5, 0.03, 0], [0.8, 0.46, -0.03, 0.04], [0.97, 0.3, -0.18, 0.22]]).map(([v, a, f, k]) => {
    const h = a * W, q = W * 0.13, F = f * H, B = -D + k * D;
    return [[h, F - q], [h, B + q], [h - q, B], [q - h, B], [-h, B + q], [-h, F - q], [q - h, F], [h - q, F]].map(([u, n]) => at(u, v * H, n));
  });
  const outs = [[1, 0, 0], [1, 0, -1], [0, 0, -1], [-1, 0, -1], [-1, 0, 0], [-1, 0, 1], [0, 0, 1], [1, 0, 1]].map(([u, , n]) => way(u, 0.1, n));
  const M = rings.length - 1;
  for (let j = 0; j < M; j++) for (let i = 0; i < 8; i++) { const k = (i + 1) % 8; s.tri(...rings[j][i], ...rings[j][k], ...rings[j + 1][k], c, outs[i]); s.tri(...rings[j][i], ...rings[j + 1][k], ...rings[j + 1][i], c, outs[i]); }
  const tip = at(0, H * 1.04, -D * 0.5);
  for (let i = 0; i < 8; i++) s.tri(...rings[M][i], ...rings[M][(i + 1) % 8], ...tip, c, way(0, 1, 0));
  const m = s.mark(); if (foot) for (let i = 1; i < 7; i++) s.tri(...rings[0][0], ...rings[0][i], ...rings[0][i + 1], c, way(0, -1, 0));
  s.fineFrom(m);
  return { s, at, way, W, H };
}
// Its shop window from u0 to u1, v0 to v1, and the striped awning over it, which comes out by `out` and hangs down by `drop`.
function fzwShopFront(S: FzwShop, u0: number, u1: number, v0: number, v1: number, n: number, out: number, drop: number, stripes: number, c: number, frame: number) {
  const { s, at, way } = S, f = way(0, 0, 1), e = Math.min(0.2, S.W * 0.04);
  const pane = (o: number, q: number, col: number, lit: boolean) => { const A = at(u0 + q, v0 + q, n + o), B = at(u1 - q, v0 + q, n + o), C = at(u1 - q, v1, n + o), E = at(u0 + q, v1, n + o); s.tri(...A, ...B, ...C, col, f, lit); s.tri(...A, ...C, ...E, col, f, lit); };
  const m = s.mark(); pane(0.04, 0, frame, false); s.fineFrom(m);
  s.aux.set(Math.floor(Math.abs(u0 * 7.1 + v1 * 3.3)) + 1 + 56.5 / 128, 3 - 74.5 / 128, FACADE.WHIMSY + FACADE_KINDS); pane(0.08, e, 0xffffff, true); fizPlain(s);
  const w = (u1 - u0 + 2 * e) / stripes, top = v1 + drop * 0.95;
  const strip = (i: number, part: (a: number, b: number, col: number) => void) => part(u0 - e + w * i, u0 - e + w * (i + 1), i % 2 ? WH.cream : c), up = way(0, 1, 1);
  for (let i = 0; i < stripes; i++) strip(i, (a, b, col) => { s.tri(...at(a, top, n), ...at(b, top, n), ...at(b, v1, n + out), col, up); s.tri(...at(a, top, n), ...at(b, v1, n + out), ...at(a, v1, n + out), col, up); });
  const m1 = s.mark();
  for (let i = 0; i < stripes; i++) strip(i, (a, b, col) => s.tri(...at(a, v1, n + out), ...at(b, v1, n + out), ...at((a + b) / 2, v1 - w * 0.42, n + out), col, f));
  for (const [u, k] of [[u0 - e, -1], [u1 + e, 1]]) s.tri(...at(u, top, n), ...at(u, v1, n + out), ...at(u, v1, n), c, way(k, 0, 0));
  s.fineFrom(m1);
}
function fzwPeeping(b: Building, _g: Batch, s: Batch) {
  fizLot(b, s, (L) => {
    const { w, d, c1, c2, M } = L, k = L.floors > 2 ? 1.05 : 0.95, e = M(1) < 0.5 ? 1 : -1, H1 = (6.1 + 0.4 * M(2)) * k, z1 = 0.45;
    const A = fzwShop(s, [0, 0, z1], 0, w, H1, d - z1 - 0.2, c1, false, false), u = L.m * (Math.abs(L.door) - 1.35), u0 = -L.m * w * 0.4;
    fzwShopFront(A, Math.min(u, u0), Math.max(u, u0), 0.5, 3.35, 0.03 * H1 + 0.02, 0.95, 0.7, w > 8.5 ? 7 : 5, L.roof, WH.cream);
    // (The second shop is out of the first one's upper window on a neck, and the third out of the second's.)
    const W2 = w * (0.52 + 0.06 * M(3)), H2 = (2.5 + 0.5 * M(4)) * k, x2 = e * w * 0.06, r2 = -e * (0.06 + 0.06 * M(5)), O2: WhP3 = [x2, H1 + 0.55, -0.15], W3 = w * (0.29 + 0.04 * M(6)), H3 = H2 * 0.68, r3 = -e * (0.2 + 0.12 * M(7));
    const B = fzwShop(s, O2, r2, W2, H2, W2 * 0.62, c2, false, true); fzwShopFront(B, -W2 * 0.33, W2 * 0.33, H2 * 0.1, H2 * 0.42, 0.03 * H2 + 0.02, 0.4, 0.36, 5, L.roof, WH.cream);
    const O3 = B.at(e * W2 * 0.42, H2 + 0.75, 0.4), C = fzwShop(s, O3, r3, W3, H3, W3 * 0.7, c1, true, true);
    const m3 = s.mark(); fzwShopFront(C, -W3 * 0.33, W3 * 0.33, H3 * 0.14, H3 * 0.58, 0.03 * H3 + 0.02, 0.3, 0.28, 3, L.roof, WH.cream); s.fineFrom(m3);
    const y = H1 * 0.81, hole = (p: WhP3, f: WhP3, r: number) => { fizRound(s, p, f, r * 1.25, WH.cream, 8); fizRound(s, [p[0] + f[0] * 0.03, p[1] + f[1] * 0.03, p[2] + f[2] * 0.03], f, r, WH.ink, 8); };
    const p1: WhP3 = [0, y, z1 - 0.1], p2 = B.at(0, H2 * 0.74, 0.05), r = Math.min(0.72, w * 0.085), m = s.mark();
    hole(p1, [0, 0.12, -1], r * 1.3); hole(p2, B.way(0, 0.1, 1), r * 0.85); s.fineFrom(m);
    fizTrunk(s, [[0, y - 0.1, z1 + 0.3], [0, y + 0.15, z1 - 0.5], [x2 * 0.7, H1 + 0.1, -0.3], [x2, H1 + 0.9, 0.3]], () => r, () => c2, 5);
    fizTrunk(s, [B.at(0, H2 * 0.72, -0.3), B.at(e * W2 * 0.12, H2 * 0.95, 0.5), C.at(0, 0.3, -0.5)], () => r * 0.62, () => c1, 4);
    fizDoor(L, 2, c2, 2.3, L.roof);
  });
}

// ---- The barrel works ----
// A barrel on its side, its round end at z0 and `len` m long, `R` across its half at the middle. Its end is boarded in stripes
// that have rolled `turn` tenths of a turn, and it has a hoop at the front.
function fzwBarrel(s: Batch, x: number, y: number, z0: number, R: number, len: number, turn: number, c1: number, c2: number, hoop: number) {
  const N = 10, r = R * 0.84, P = (i: number, z: number): WhP3 => { const a = (turn + i) * 2 * Math.PI / N; return [x + Math.cos(a) * r, y + Math.sin(a) * r, z]; };
  fizTrunk(s, [[x, y, z0], [x, y, z0 + len / 2], [x, y, z0 + len]], (i) => (i === 1 ? R : r), (i) => (i ? c2 : c1), N);
  // (Corners i and -i are one above the other before it rolls, so each two such pairs bound a stripe.)
  const f: WhP3 = [0, 0, -1];
  for (let i = 0; i < 5; i++) { const col = i % 2 ? c2 : c1; if (i < 4) s.tri(...P(i, z0), ...P(i + 1, z0), ...P(-i - 1, z0), col, f); if (i) s.tri(...P(i, z0), ...P(i < 4 ? -i - 1 : 5, z0), ...P(-i, z0), col, f); }
  for (let i = 1; i + 1 < N; i++) s.tri(...P(0, z0 + len), ...P(i, z0 + len), ...P(i + 1, z0 + len), c2, [0, 0, 1]);
  const m = s.mark(); fizTrunk(s, [[x, y, z0 - 0.1], [x, y, z0 + len * 0.1]], (i) => R * (i ? 0.905 : 0.885), () => hoop, N); s.fineFrom(m);
}
function fzwBarrels(b: Building, _g: Batch, s: Batch) {
  fizLot(b, s, (L) => {
    const { w, d, c1, c2, M } = L, n = w > 24.9 && M(1) < 0.4 ? 5 : Math.max(2, Math.round(w / 6.6)), R = w / (2 * n), at = (i: number) => (i - (n - 1) / 2) * 2 * R, z0 = 0.45, len = d - z0 - 0.1;
    // (The ordinary door is in the middle of the front: in the dip between two barrels, or at the foot of the middle one.)
    const mid = n % 2 ? (n - 1) / 2 : -1, big = M(2) < 0.5 ? 0 : n - 1;
    for (let i = 0; i < n; i++) {
      const l = len * (i === big ? 1 : 0.86 + 0.14 * M(10 + i)); fzwBarrel(s, at(i), R, z0, R, l, 0, i % 2 ? c2 : c1, i % 2 ? c1 : c2, L.roof); const q = s.mark();
      fizWin(s, [at(i), R * (i === big || i === mid ? 1.42 : 1.05), z0 - 0.02], [0, 0, -1], Math.min(1, R * (i === big || i === mid ? 0.24 : 0.3)), L.pop); s.fineFrom(q);
    }
    const x = at(big), h = Math.min(2.9, R * 1.05), a = Math.min(1.35, R * 0.5), m = s.mark();
    s.boxFaces(36, x, h / 2, z0 - 0.05, 2 * a + 0.3, h + 0.15, 0.3, WH.cream); s.fineFrom(m);
    s.boxFaces(32, x, h / 2, z0 - 0.12, 2 * a, h, 0.24, L.pop);
    const q = s.mark(); s.boxFaces(32, x, h / 2, z0 - 0.14, 0.1, h, 0.26, WH.ink); for (const e of [-1, 1]) s.boxFaces(32, x + e * a * 0.5, h * 0.72, z0 - 0.14, a * 0.55, h * 0.24, 0.26, WH.cream); s.fineFrom(q);
    // (The one that has rolled up is a little smaller and lies in a dip.)
    const j = Math.floor(M(3) * (n - 1)), r = Math.min(3.1, R * (0.78 + 0.14 * M(4))), y = R + Math.sqrt((R + r) * (R + r) - R * R) - 0.12, l = len * (0.62 + 0.2 * M(5));
    fzwBarrel(s, at(j) + R, y, z0 - 0.2, r, l, M(6) < 0.5 ? -1 : 1, j % 2 ? c1 : c2, j % 2 ? c2 : c1, L.roof);
    fizWin(s, [at(j) + R, y, z0 - 0.22], [0, 0, -1], Math.min(1, r * 0.32), L.pop);
    fizDoor(L, 1.7, c2, 2.3, L.roof);
  });
}

// ---- The funnel works ----
function fzwFunnels(b: Building, _g: Batch, s: Batch) {
  fizLot(b, s, (L) => {
    const { w, d, c1, c2, M } = L, k = 0.8 + 0.12 * L.floors, m1 = L.m, f = 1, back = d - 0.35, mz = (f + back) / 2, X = w / 2 - 0.15, S = 4, ye = (3.9 + 0.5 * M(1)) * k, yr = ye + (1.9 + 0.7 * M(2)) * k, sag = 1.3 + 0.6 * M(3);
    // (The shed is bent like a hammock: its ridge and eaves are lowest in the middle, and its walls bulge.)
    const drop = (x: number) => sag * (1 - (x / X) * (x / X)), sec = (i: number): WhP3[] => { const x = -X + 2 * X * i / (S - 1), q = drop(x); return [[x, 0, f + 0.15], [x, 1.7, f - 0.25], [x, ye - q * 0.4, f], [x, yr - q, mz], [x, ye - q * 0.4, back], [x, 1.7, back + 0.25], [x, 0, back - 0.15]]; };
    const way: WhP3[] = [[0, 0, -1], [0, 0, -1], [0, 1, -0.4], [0, 1, 0.4], [0, 0, 1], [0, 0, 1]];
    for (let i = 0; i + 1 < S; i++) { const A = sec(i), B = sec(i + 1); for (let j = 0; j < 6; j++) { const c = j === 2 || j === 3 ? c2 : c1; s.tri(...A[j], ...B[j], ...B[j + 1], c, way[j]); s.tri(...A[j], ...B[j + 1], ...A[j + 1], c, way[j]); } }
    for (const [i, e] of [[0, -1], [S - 1, 1]]) { const A = sec(i); for (let j = 1; j < 6; j++) s.tri(...A[0], ...A[j], ...A[j + 1], c1, [e, 0, 0]); }
    // Two or three funnels grow out of the roof on bent stalks, the largest over the jar.
    const n = w > 23 ? 3 : 2, jar = -m1 * Math.min(w * 0.33, 7), roofY = (x: number) => yr - drop(x);
    for (let i = 0; i < n; i++) {
      const x = -m1 * X * (n === 3 ? [0.62, 0.02, -0.5][i] : [0.5, -0.35][i]), r = Math.min(2.6, w * 0.16, d * 0.32) * [1, 0.7, 0.85][i], h = (2.3 + 0.9 * M(20 + i)) * k * [1.25, 0.85, 1][i], l = (M(30 + i) - 0.5) * 1.6, y = roofY(x) - 0.4, z = mz - d * 0.06;
      const tip: WhP3 = [x + l * 1.5, y + h + r * 0.95, z - 0.45], P: WhP3[] = [[x, y, z], [x + l * 0.2, y + h * 0.6, z], [x + l * 0.8, y + h, z - 0.1], tip], T: WhP3 = [l * 0.7, r * 0.95, -0.35];
      fizTrunk(s, P, (q) => r * [0.26, 0.2, 0.24, 1][q], () => (i % 2 ? c1 : L.roof), 7);
      fizRound(s, tip, T, r * 1.02, WH.cream, 8);
      const q = 0.03 / Math.hypot(...T), o = s.mark(); fizRound(s, [tip[0] + T[0] * q, tip[1] + T[1] * q, tip[2] + T[2] * q], T, r * 0.84, WH.ink, 8); s.fineFrom(o);
    }
    // One fat pipe comes out of the roof, runs along the front under the eaves and goes thin at a very small spout.
    const x0 = m1 * X * 0.62, y1 = Math.max(3.95, ye - 0.9), zp = 0.42;
    const P: WhP3[] = [[x0, roofY(x0) - 0.3, mz - 0.3], [x0, yr + 0.7, mz * 0.6 + 0.3], [x0 * 0.98, ye + 0.2, zp], [x0 * 0.6, y1, zp], [jar * 0.75, y1, zp], [jar, y1 - 0.35, zp], [jar, 2.15, zp]];
    fizTrunk(s, P, (i) => [0.55, 0.55, 0.52, 0.46, 0.34, 0.24, 0.09][i], () => L.pop, 5);
    const m = s.mark();
    s.boxOpen(3, jar, 0.35, 0.5, 0.95, 0.7, 0.8, FZW_WOOD); fizGlow(s); fzwTurned(s, jar, 0.7, 0.5, [[0.8, 0], [1, 0.3], [0.9, 0.75], [0.55, 1]], 0.42, 1.05, () => WH.lamp, 7); fizPlain(s);
    // (The bellows stand at the end of the roof that the pipe leaves from.)
    const bx = m1 * X * 0.86, by = roofY(bx) - 0.7, R = Math.min(1.3, d * 0.18);
    fizTrunk(s, Array.from({ length: 6 }, (_, i): WhP3 => [bx - m1 * i * 0.05, by + Math.min(i, 4.1) * 0.75 * k, mz]), (i) => (i === 5 ? 0 : R * (i % 2 ? 1 : 0.7)), (i) => (i % 2 ? WH.cream : c1), 6);
    s.fineFrom(m);
    const far = w > 15 ? [0, m1 * w * 0.13] : [m1 * w * 0.04]; for (const x of far) fizWin(s, [x, 2.2, f - 0.27], [0, 0.1, -1], 0.85, WH.cream);
    fizDoor(L, 1.5, c2, 2.3, L.roof);
  });
}
// Where each type's door stands: how far from the middle of its front, as a share of its width.
export const FIZZWORK_DOORS: Record<string, number> = { peepingshop: 0.29, funnelworks: 0.34 };
export const FIZZWORK_TYPES: Record<string, BuildingType> = {
  carthouse: { draw: fzwCart, years: [1801, 1829], width: [7, 9], depth: [6, 9], floors: [1, 1], mats: ["wood"], corner: "may" },
  peepingshop: { draw: fzwPeeping, years: [1867, 1926], width: [6, 11], depth: [7, 14], floors: [2, 3], mats: ["wood"], shop: "always" },
  barrelworks: { draw: fzwBarrels, years: [1830, 1958], width: [9, 26], depth: [5, 17], floors: [2, 3], mats: ["wood"] },
  funnelworks: { draw: fzwFunnels, years: [1959, 2023], width: [9, 26], depth: [5, 17], floors: [2, 3], mats: ["metal"] },
};
