// Fizzlebury's houses that the Flummox dreamed or that go the long way round: upside down, in a loop of stairs, on a stalk, and up a ramp.
// (docs/histories/fizzlebury.md, "Fizzlebury's buildings"; the kit and its frame: fizz.ts)
import type { WhP3 } from "../../../src/city-whimsy/whimsy-buildings-town.ts";
import type { Batch } from "../../../src/geom.ts";
import type { Building, BuildingType } from "../../../src/streetbuild.ts";
import type { FizLot } from "./fizz.ts";
import { whCurve } from "../../../src/city-whimsy/whimsy-buildings-town.ts";
import { WH } from "../../../src/city-whimsy/whimsy-palette.ts";
import { fizTrunk, fizWin, fizWinOn } from "../../../src/kit/fizz.ts";
import { kitBetween, kitClamp } from "../../../src/kit/kit.ts";
import { fizDoor, fizLine, fizLot, fizTearAt } from "./fizz.ts";

const FZD_WOOD = 0x8a5a3a, FZD_GRASS = 0x92d85c;
const FZD_CROWN: readonly (readonly [number, number])[] = [[0, 0], [0.8, 0.1], [1, 0.5], [0.66, 0.92], [0, 1]];
const FZD_BASKET: readonly (readonly [number, number])[] = [[0, 0], [0.65, 0], [1, 1], [0, 0.8]];
// Bends a point of a house that was laid out straight.
type FzdBend = (x: number, y: number, z: number) => WhP3;
// The stripe's colour beside cream: the building's second colour, or `other` where that is cream itself.
const fzdStripe = (L: FizLot, other: number) => (L.c2 === WH.cream ? other : L.c2);
// A flat-sided block between two rings of as many corners each, one over the other. `ends` closes its lower (1) and upper (2) end.
function fzdHull(s: Batch, lo: WhP3[], hi: WhP3[], c: number, ends = 3) {
  const n = lo.length, m: WhP3 = [0, 0, 0]; for (const p of [...lo, ...hi]) for (let k = 0; k < 3; k++) m[k] += p[k] / (2 * n);
  const T = (a: WhP3, b: WhP3, q: WhP3) => s.tri(...a, ...b, ...q, c, [(a[0] + b[0] + q[0]) / 3 - m[0], (a[1] + b[1] + q[1]) / 3 - m[1], (a[2] + b[2] + q[2]) / 3 - m[2]]);
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; T(lo[i], lo[j], hi[j]); T(lo[i], hi[j], hi[i]); }
  for (let i = 1; i + 1 < n; i++) { if (ends & 1) T(lo[0], lo[i], lo[i + 1]); if (ends & 2) T(hi[0], hi[i], hi[i + 1]); }
}
// The corners of a level rectangle, for fzdHull; with `cut`, its corners are cut off by so much.
const fzdRing = (at: FzdBend, x0: number, x1: number, y: number, z0: number, z1: number, cut = 0): WhP3[] => cut
  ? [at(x0 + cut, y, z0), at(x1 - cut, y, z0), at(x1, y, z0 + cut), at(x1, y, z1 - cut), at(x1 - cut, y, z1), at(x0 + cut, y, z1), at(x0, y, z1 - cut), at(x0, y, z0 + cut)]
  : [at(x0, y, z0), at(x1, y, z0), at(x1, y, z1), at(x0, y, z1)];

// ---- upsidehouse ------------------------------------------------------------------------------
// It stands on its chimney. Over that are its roof with the ridge down and its gable to the street, its walls with
// everything on them upside down, and its garden, from whose edge the fence and the tree hang.
const FZD_PICKET: readonly (readonly [number, number])[] = [[-0.17, 0.05], [0.17, 0.05], [0.17, -0.85], [0, -1.15], [-0.17, -0.85]];
const fzdUpside = (b: Building, _g: Batch, s: Batch) => fizLot(b, s, (L) => {
  const { m, w, d, M } = L, W = w / 2, dir = M(1) < 0.7 ? -m : m, lean = dir * kitBetween(0.2, 0.55, M(2));
  // (The house keeps 2.2 m free for the tree on the side away from the door.)
  const hw = Math.min(4.1, W - 1.45), cx = m * (W - 0.6 - hw), zf = 0.15, zb = Math.min(d - 0.7, 8.4);
  const yr = 3.75, pitch = kitBetween(0.62, 0.85, M(3)), rh = hw * pitch, ye = yr + rh, wh = kitBetween(3.3, 3.9, M(4)) + (L.floors - 2) * 2.1, yt = ye + wh, H = yt - yr;
  const at: FzdBend = (x, y, z) => { const t = Math.max(0, y - yr) / H; return [x + lean * t * t, y - (x - cx) * 2 * lean * t / H * 0.75, z]; };
  // The chimney, its rim on the ground.
  const cz = 2.55, chx = L.door, topY = yr + (Math.abs(chx - cx) + 1.1) * pitch + 0.3, N = 3, kink = kitBetween(0.2, 0.4, M(5)) * (M(6) < 0.5 ? -1 : 1), st = fzdStripe(L, L.c1);
  const ring = (i: number): WhP3[] => { const t = i / N, r = [1.45, 1.08, 1, 1][i], x = chx + Math.sin(t * Math.PI * 1.5) * kink; return fzdRing((X, Y, Z) => [X, i ? Y + (X - chx) * 0.12 * Math.sin(i * 2.1) : 0, Z], x - r, x + r, t * topY, cz - r, cz + r); };
  for (let i = 0; i < N; i++) fzdHull(s, ring(i), ring(i + 1), i % 2 ? WH.cream : st, 0);
  fizDoor(L, 1.5, L.c2);
  // The walls and gables.
  const y1 = ye + wh * 0.5, bul = 0.28, R = (y: number, o: number) => fzdRing(at, cx - hw - o, cx + hw + o, y, zf - o * 0.6, zb + o * 0.6);
  fzdHull(s, R(ye, 0), R(y1, bul), L.c1, 0); fzdHull(s, R(y1, bul), R(yt + 0.1, -0.1), L.c1, 0);
  const V: [number, number][] = [[-1, 1], [-0.52, 0.44], [0, 0], [0.52, 0.44], [1, 1]], v = (i: number, z: number, o = 0): WhP3 => at(cx + V[i][0] * (hw + 0.75), yr + V[i][1] * rh * 1.02 + o, z);
  for (const [z, f] of [[zf, -1], [zb, 1]]) {
    const G = [at(cx - hw, ye, z), v(1, z, 0.2), v(2, z, 0.2), v(3, z, 0.2), at(cx + hw, ye, z)];
    for (const i of [1, 2, 3]) s.tri(...G[0], ...G[i], ...G[i + 1], L.c1, [0, 0, f]);
  }
  // (The roof is one bent slab: each length of it has the corners below and above at its front and its back, and only the eaves have ends. Its inner side shows at the overhang alone, so it is fine.)
  const z0 = zf - 0.75, z1 = zb + 0.5, th = 0.55, face = (p: WhP3[], n: WhP3) => { s.tri(...p[0], ...p[1], ...p[2], L.roof, n); s.tri(...p[0], ...p[2], ...p[3], L.roof, n); };
  for (let i = 0; i < 4; i++) {
    face([v(i, z0), v(i + 1, z0), v(i + 1, z1), v(i, z1)], [0, -1, 0]);
    face([v(i, z0), v(i + 1, z0), v(i + 1, z0, th), v(i, z0, th)], [0, 0, -1]); face([v(i, z1), v(i + 1, z1), v(i + 1, z1, th), v(i, z1, th)], [0, 0, 1]);
  }
  const f0 = s.mark(); for (let i = 0; i < 4; i++) face([v(i, z0, th), v(i + 1, z0, th), v(i + 1, z1, th), v(i, z1, th)], [0, 1, 0]); s.fineFrom(f0);
  for (const i of [0, 4]) face([v(i, z0), v(i, z1), v(i, z1, th), v(i, z0, th)], [i - 2, 0, 0]);
  // The garden: grass below, and the earth it was pulled up with on top.
  const gx = W + 0.3, gs = -lean, gz0 = -0.95, gz1 = d - 0.2, slab = (y: number, o: number): WhP3[] => [at(gs - gx + o + 1.2, y, gz0 + o), at(gs + gx - o - 1.2, y, gz0 + o), at(gs + gx - o, y, gz0 + o + 1.2), at(gs + gx - o, y, gz1 - o), at(gs - gx + o, y, gz1 - o), at(gs - gx + o, y, gz0 + o + 1.2)];
  fzdHull(s, slab(yt, 0), slab(yt + 0.75, 0.1), FZD_GRASS, 1); fzdHull(s, slab(yt + 0.75, 0.1), slab(yt + 1.25, 1.5), FZD_WOOD, 2);
  // Its window, and the front door of the days when it was the right way up.
  const wall = (x: number, y: number, o: number): WhP3 => { const p = at(cx + x, y, zf - bul * 0.6 * (1 - Math.abs(y - y1) / (wh * 0.5))); return [p[0], p[1], p[2] - o]; };
  const r = kitBetween(0.85, 1, M(7)), wx = hw * 0.42;
  fizWin(s, wall(m * wx, y1 + 0.1, 0.04), [0, 0, -1], r, WH.cream, "arch", Math.PI);
  fizWin(s, at(cx, ye - rh * 0.2, zf - 0.02), [0, 0, -1], Math.min(0.75, rh * 0.28), WH.cream, "arch", Math.PI);
  const door = (q: number, h: number, o: number, c: number) => { const P = ([[-q, 0], [q, 0], [q, -h], [0, -h - q * 0.9], [-q, -h]] as const).map(([x, y]) => wall(x - m * wx, yt + y, o + (y ? 0.12 : 0.2))); for (const i of [1, 2, 3]) s.tri(...P[0], ...P[i], ...P[i + 1], c, [0, 0, -1]); };
  door(0.62, 1.7, 0.06, L.pop); const f = s.mark(); door(0.84, 1.75, 0.03, WH.cream);
  // The fence, with a gap before that door.
  const picket = (x: number, z: number) => { const p = at(x, yt, z), P = FZD_PICKET.map(([u, y]): WhP3 => [p[0] + u, p[1] + y, z]); for (const n of [-1, 1]) for (const i of [1, 2, 3]) s.tri(...P[0], ...P[i], ...P[i + 1], WH.cream, [0, 0, n]); };
  for (let i = 0; i < 4; i++) { const x = gs + m * (gx - 0.35 - i * 0.6); if (Math.abs(x - m * wx - cx) > r + 0.1) picket(x, gz0 + [0.95, 0.35, 0.12, 0.12][i]); }
  for (let i = 0; i < 2; i++) picket(gs - m * (gx - 1.9 - i * 0.6), gz0 + 0.12);
  // (The crutch on the other side.)
  const cr0: WhP3 = [-m * W * 0.55, 0, 2.2], cr1 = v(m > 0 ? 1 : 3, 2.2); fizLine(s, [cr0, [(cr0[0] + cr1[0]) / 2 - m * 0.4, cr1[1] / 2, 2.2], cr1], FZD_WOOD, 0.15);
  s.fineFrom(f);
  // The tree, held by its roots over the edge.
  const tz = 0.75, k = at(gs - m * (W - 0.6), yt, tz), len = Math.min(wh * 0.62, 2.7), cr = kitBetween(1, 1.2, M(8));
  fizTrunk(s, [[k[0] + m * 1.6, k[1] + 1.1, tz], [k[0] - m * 0.2, k[1] + 1.05, tz], [k[0] - m * 0.1, k[1] - len, tz - 0.3]], (i) => [0.08, 0.36, 0.22][i], () => FZD_WOOD, 3);
  s.lathe("fzdcrown", FZD_CROWN, k[0] - m * 0.1, k[1] - len + 0.7, tz - 0.3, cr, cr * 2.1, L.pop, 6, 0, Math.PI);
});

// ---- loopstairs -------------------------------------------------------------------------------
// A line through some points, cut into lengths of about `len` m.
function fzdPath(P: WhP3[], len: number): WhP3[] {
  const fine: WhP3[] = [];
  for (let i = 0; i + 1 < P.length; i++) for (let q = 0; q < 8; q++) {
    const t = q / 8, A = P[Math.max(0, i - 1)], B = P[i], C = P[i + 1], D = P[Math.min(P.length - 1, i + 2)];
    fine.push([0, 1, 2].map((k) => 0.5 * (2 * B[k] + (C[k] - A[k]) * t + (2 * A[k] - 5 * B[k] + 4 * C[k] - D[k]) * t * t + (3 * B[k] - A[k] - 3 * C[k] + D[k]) * t * t * t)) as WhP3);
  }
  fine.push(P[P.length - 1]);
  const run = [0]; for (let i = 1; i < fine.length; i++) run.push(run[i - 1] + Math.hypot(fine[i][0] - fine[i - 1][0], fine[i][1] - fine[i - 1][1], fine[i][2] - fine[i - 1][2]));
  const all = run[run.length - 1], n = Math.max(2, Math.round(all / len)), out: WhP3[] = [];
  for (let i = 0, k = 0; i <= n; i++) { const g = all * i / n; while (k + 2 < run.length && run[k + 1] < g) k++; const t = (g - run[k]) / (run[k + 1] - run[k] || 1); out.push([0, 1, 2].map((q) => kitBetween(fine[k][q], fine[k + 1][q], t)) as WhP3); }
  return out;
}
// A bent teardrop as fizTear draws, of `seg` sides and with a point at each share of its height in `U`, its foot at y; from the point `roof` up it has the colour `tip`.
function fzdTear(s: Batch, y: number, z: number, x: number, R: number, H: number, lean: number, U: readonly number[], roof: number, c: number, tip: number, seg: number, foot: WhP3[] = []) {
  const at = fizTearAt(x, z, R, H, lean), n = foot.length, P = U.map((u) => at(u));
  fizTrunk(s, [...foot, ...P.map((q): WhP3 => [q.p[0], q.p[1] + y, z])], (i) => (i < n ? 0.3 : P[i - n].r), (i) => (i - n < roof ? c : tip), seg);
}
const fzdLoop = (b: Building, _g: Batch, s: Batch) => fizLot(b, s, (L) => {
  const { m, w, M } = L, r = kitClamp(w * 0.28, 2.2, Math.min(3.4, L.d / 2 - 0.6)), cz = r + 0.9, H = 3.1 * L.floors + 1.6, lean = m * kitBetween(0.12, 0.3, M(1)), A = w / 2 - 0.5;
  const body = fizTearAt(0, cz, r, H, lean);
  fzdTear(s, 0, cz, 0, r, H, lean, [0, 0.14, 0.32, 0.6, 0.82, 1], 3, L.c1, L.c1, 9);
  // The stairs: out of one window, over the tip and in at the other.
  const y0 = H * kitBetween(0.34, 0.4, M(2)), y1 = H * kitBetween(0.4, 0.5, M(3)), top = H + kitBetween(1.1, 2, M(4)), z = cz - r * 0.72, sk = kitBetween(-0.25, 0.25, M(5)), st = fzdStripe(L, L.pop);
  const P: WhP3[] = ([[-r * 0.65, y0], [-r * 1.2, y0 + 0.5], [-A, kitBetween(y0, top, 0.45)], [A * (sk - 0.55), kitBetween(y0, top, 0.86)], [A * sk, top], [A * (sk + 0.55), kitBetween(y1, top, 0.84)], [A, kitBetween(y1, top, 0.42)], [r * 1.2, y1 + 0.5], [r * 0.65, y1]] as const).map(([x, y]) => [m * x, y, z]);
  // (There are two steps to each length of the keel that carries them. All of it is banked, the treads turned to the street.)
  const Q = fzdPath(P, 1.4).map((q, i, A): WhP3 => (i % 2 && i + 1 < A.length ? [(A[i - 1][0] + A[i + 1][0]) / 2, (A[i - 1][1] + A[i + 1][1]) / 2, z] : q)), N = Q.length - 1, hw = 0.75, bank = 0.45;
  const nor = Q.map((_, i): WhP3 => { const a = Q[Math.max(0, i - 1)], c = Q[Math.min(N, i + 1)], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1; return [-m * (c[1] - a[1]) / l, m * (c[0] - a[0]) / l, 0]; });
  const at = (i: number, o: number, e: number): WhP3 => { const k = o - e * bank; return [Q[i][0] + nor[i][0] * k, Q[i][1] + nor[i][1] * k, z - e]; };
  const quad = (a: WhP3, b2: WhP3, c: WhP3, d: WhP3, col: number, f: WhP3) => { s.tri(...a, ...b2, ...c, col, f); s.tri(...a, ...c, ...d, col, f); };
  for (let i = 0; i < N; i += 2) {
    const j = Math.min(N, i + 2), u = nor[Math.min(N, i + 1)], c = st;
    quad(at(i, 0, hw), at(j, 0, hw), at(j, 0, -hw), at(i, 0, -hw), c, [u[0], u[1], -bank]);
    quad(at(i, 0, hw), at(j, 0, hw), at(j, -0.55, 0), at(i, -0.55, 0), c, [-u[0] * 0.3, -u[1] * 0.3, -1]);
    quad(at(i, 0, -hw), at(j, 0, -hw), at(j, -0.55, 0), at(i, -0.55, 0), c, [-u[0] * 0.3, -u[1] * 0.3, 1]);
  }
  const f = s.mark();
  for (let i = 0; i < N; i++) {
    // (A step's corner is level with its upper end and upright over its lower one, as far as the flight's slope lets it be.)
    const a = Q[i], c = Q[i + 1], u = nor[i], v = nor[i + 1], up = c[1] > a[1], ex = up ? a[0] : c[0], ey = up ? c[1] : a[1], ux = (u[0] + v[0]) / 2, uy = (u[1] + v[1]) / 2;
    const h = Math.max(0.5, (ex - a[0]) * ux + (ey - a[1]) * uy), l = Math.hypot(c[0] - a[0], c[1] - a[1]), t = kitClamp(((ex - a[0]) * (c[0] - a[0]) + (ey - a[1]) * (c[1] - a[1])) / (l * l), 0.18, 0.82);
    const E = (e: number): WhP3 => { const k = h - e * bank; return [kitBetween(a[0], c[0], t) + ux * k, kitBetween(a[1], c[1], t) + uy * k, z - e]; }, T: WhP3 = [c[0] - a[0], c[1] - a[1], 0], k = i % 2 ? st : WH.cream;
    quad(at(i, 0, hw), E(hw), E(-hw), at(i, 0, -hw), k, [ux - T[0], uy - T[1], 0]); quad(at(i + 1, 0, hw), E(hw), E(-hw), at(i + 1, 0, -hw), k, [ux + T[0], uy + T[1], 0]);
    for (const e of [hw, -hw]) s.tri(...at(i, 0, e), ...at(i + 1, 0, e), ...E(e), k, [0, 0, -e]);
  }
  s.fineFrom(f);
  const win = (y: number, a: number, q: number) => { const B = body(y / H); fizWinOn(s, B.p[0], y, cz, B.r * 1.01, a, q, L.pop, "round", 0, 0.1); };
  win(y0, -m * 0.8, 1.2); win(y1, m * 0.8, 1.2);
  fizDoor(L, 1.6);
});

// ---- stalkcottage -----------------------------------------------------------------------------
const fzdStalk = (b: Building, _g: Batch, s: Batch) => fizLot(b, s, (L) => {
  const { m, w, M } = L, W = w / 2, top = 7 + L.floors * 1.6 + M(1) * 1.7, z = 2.3, hw = kitBetween(1.6, 1.9, M(6)), reach = Math.min(W - hw - 1.4, kitBetween(1.2, 2.4, M(2))), belly = kitBetween(0.9, 1.8, M(3)), foot = kitBetween(0.85, 1.1, M(4)), side = -m, x0 = L.door;
  // The stalk swings out over the door's side, and then back and over to the other.
  const line = (t: number): WhP3 => [x0 * (1 - t) + side * (reach * t * t * t - belly * Math.sin(t * Math.PI) * 0.9), top * t, z + 0.5 * Math.sin(t * Math.PI)];
  const T = [0, 0.1, 0.28, 0.46, 0.64, 0.82, 0.95, 1];
  fizTrunk(s, T.map(line), (i) => (i === 0 ? foot * 1.3 : i === 7 ? 1.1 : kitBetween(foot, 0.42, T[i])), () => L.c2, 6);
  fizDoor(L, 1.7, L.c2);
  // The cottage on its tip nods the way the stalk leans.
  const e = line(1), tilt = side * kitBetween(0.2, 0.36, M(5)), c = Math.cos(tilt), k = Math.sin(tilt), ez = e[2];
  const at: FzdBend = (x, y, q) => [e[0] + x * c + y * k, e[1] - x * k + y * c, ez + q];
  const h = kitBetween(2.1, 2.5, M(5)), hd = 1.7, rh = kitBetween(1.9, 2.6, M(7)), R = (y: number, o: number, q = o) => fzdRing(at, -hw - o, hw + o, y, -hd - q, hd + q);
  fzdHull(s, R(-0.1, -0.1), R(0.2, 0.3), L.c2, 3); fzdHull(s, R(0.2, 0), R(h, 0.35), L.c1, 0);
  // (Its roof swells like a cushion up to a short ridge.)
  fzdHull(s, R(h - 0.15, 0.54), R(h + rh * 0.5, 0.28), L.roof, 1); fzdHull(s, R(h + rh * 0.5, 0.28), R(h + rh, -hw * 0.45, -hd * 0.8), L.roof, 2);
  fizWin(s, at(0, h * 0.52, -hd - 0.24), [0, -0.1, -1], 0.85, WH.cream, "arch", -tilt);
  for (const g of [-1, 1]) fizWin(s, at(g * (hw + 0.22), h * 0.52, 0), [g * c, -g * k, 0], 0.7, WH.cream, "slab");
  // A leaf or two.
  for (const [t, g] of M(9) < 0.5 ? [[0.44, side]] : [[0.36, side], [0.62, -side]]) {
    const o = line(t), l = 3, P = (x: number, y: number, q: number): WhP3 => [o[0] + g * x * l, o[1] + y, o[2] + q], leaf = [P(0.25, 1, 0.1), P(0.72, 1.05, 0), P(1, 0.1, -0.4)], low = P(0.5, -0.15, -0.6);
    for (const n of [-1, 1]) leaf.forEach((q, i) => s.tri(...(i ? leaf[i - 1] : o), ...q, ...low, L.roof, [0, 0, n]));
  }
  // The basket on its pulley.
  const p = at(side * (hw + 1.15), 0.1, 0), by = kitBetween(0.6, 3.4, M(8));
  s.lathe("fzdbasket", FZD_BASKET, p[0], by, p[2], 0.8, 1, L.pop, 6);
  const f = s.mark();
  fizLine(s, [at(side * hw * 0.6, 0.05, 0), p], FZD_WOOD, 0.13); s.cyl(p[0], p[1] - 0.25, p[2], 0.36, 0.18, L.pop, 6, Math.PI / 2);
  fizLine(s, [[p[0], p[1] - 0.3, p[2]], [p[0], by + 0.7, p[2]]], WH.ink, 0.06);
  s.fineFrom(f);
});

// ---- ramphouse --------------------------------------------------------------------------------
const fzdRamp = (b: Building, _g: Batch, s: Batch) => fizLot(b, s, (L) => {
  const { m, w, d, M } = L, R0 = Math.min(w / 2 - 0.1, d / 2 - 0.1, 4.8), cz = R0 + 0.15, top = 7.4 + L.floors * 1.4 + M(1) * 1.2, turns = kitBetween(3.87, 4.2, M(2)), R1 = kitBetween(1.9, 2.2, M(3)), lean = kitBetween(0.4, 1, M(4)) * (M(5) < 0.5 ? -1 : 1), bow = kitBetween(-0.6, 0.6, M(6));
  const ax = (y: number) => { const t = y / top; return lean * t * t + bow * Math.sin(t * Math.PI); }, pr = (y: number) => kitBetween(1.6, 1.05, y / top);
  fizTrunk(s, whCurve(2, (t): WhP3 => [ax(t * top), t * top, cz]), (i) => pr(i / 2 * top), () => L.c1, 5);
  // (The ramp sets out at the door's side, away from it, and is over the porch when it first comes round. Its last length runs in under the house.)
  const n = Math.round(turns * 7), a0 = 1.25, first = 3.95, one = 1 - a0 / (2 * Math.PI), st = fzdStripe(L, L.pop);
  const P = Array.from({ length: n + 1 }, (_, i) => {
    const g = i / 7, y = g < one ? first * g / one : kitBetween(first, top, (g - one) / (turns - one)), a = m * (a0 + g * 2 * Math.PI), R = i === n ? 1 : kitBetween(R0, R1, Math.pow(g / turns, 0.85)), x = ax(y), q = (k: number, o: number): WhP3 => [x + Math.sin(a) * k, y + o, cz - Math.cos(a) * k];
    return { lo: q(R, -0.35), up: q(R, 0.5), in: q(pr(y) * 0.85, 0), inl: q(pr(y) * 0.85, -0.35), out: [Math.sin(a), 0, -Math.cos(a)] as WhP3 };
  });
  for (let i = 0; i < n; i++) { const A = P[i], B = P[i + 1], c = i % 2 ? WH.cream : st; s.tri(...A.lo, ...B.lo, ...B.up, c, A.out); s.tri(...A.lo, ...B.up, ...A.up, c, A.out); }
  // (Its way slopes up from the post to the top of the rail, so that the rail needs no inside. It and the underside are left out from afar.)
  const f = s.mark();
  for (let i = 0; i < n; i++) {
    const A = P[i], B = P[i + 1], U: WhP3 = [0, 1, 0], D: WhP3 = [0, -1, 0];
    s.tri(...A.in, ...B.in, ...B.up, L.c1, U); s.tri(...A.in, ...B.up, ...A.up, L.c1, U); s.tri(...A.inl, ...B.inl, ...B.lo, L.c1, D); s.tri(...A.inl, ...B.lo, ...A.lo, L.c1, D);
  }
  s.tri(...P[0].lo, ...P[0].up, ...P[0].in, st, [-m * Math.cos(a0), 0, -Math.sin(a0)]);
  s.fineFrom(f);
  const r = kitBetween(2.3, 2.7, M(7)), hh = kitBetween(4.4, 5.4, M(8)), x = ax(top), tip = -Math.sign(lean) * kitBetween(0.2, 0.4, M(9)), B = fizTearAt(x, cz, r, hh, tip)(0.3);
  fzdTear(s, top, cz, x, r, hh, tip, [0, 0.22, 0.5, 0.78, 1], 1, L.c2, L.roof, 6, [[x, top - 0.02, cz]]);
  fizWinOn(s, B.p[0], top + B.p[1], cz, B.r * 0.98, -0.15 * m, 1, L.pop, "round");
  fizDoor(L, cz - 1.2, L.c1);
});
// Where each type's door stands: how far from the middle of its front, as a share of its width.
export const FIZZDREAM_DOORS: Record<string, number> = { upsidehouse: 0.17, stalkcottage: 0.14 };
export const FIZZDREAM_TYPES: Record<string, BuildingType> = {
  upsidehouse: { draw: fzdUpside, years: [1927, 1958], width: [8, 13], depth: [7, 11], floors: [2, 3], mats: ["wood"] },
  loopstairs: { draw: fzdLoop, years: [1927, 1958], width: [8, 13], depth: [7, 11], floors: [2, 3], mats: ["stucco"] },
  stalkcottage: { draw: fzdStalk, years: [1927, 1958], width: [8, 13], depth: [7, 11], floors: [1, 3], mats: ["wood"] },
  ramphouse: { draw: fzdRamp, years: [1959, 2023], width: [8, 13], depth: [7, 11], floors: [1, 3], mats: ["stucco"] },
};
