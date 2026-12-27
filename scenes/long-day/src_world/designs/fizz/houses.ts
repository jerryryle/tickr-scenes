// Fizzlebury's houses that people made: tied in a knot, buttoned up, under a hat, and in a scarf.
// (docs/histories/fizzlebury.md, "Fizzlebury's buildings"; the kit and its frame: fizz.ts)
import type { WhP3 } from "../../../src/city-whimsy/whimsy-buildings-town.ts";
import type { Batch } from "../../../src/geom.ts";
import type { Building, BuildingType } from "../../../src/streetbuild.ts";
import { WH } from "../../../src/city-whimsy/whimsy-palette.ts";
import { fizRound, fizWin } from "../../../src/kit/fizz.ts";
import { kitBetween } from "../../../src/kit/kit.ts";
import { fizDoor, fizLot } from "./fizz.ts";

type FzhLine = readonly (readonly [number, number])[];
// A smooth line through some points (Catmull and Rom's), as n + 1 points, closer together where it bends: `bend` is
// how many metres of it a turn of 1 rad counts for.
function fzhLine(P: readonly WhP3[], n: number, bend = 0): WhP3[] {
  const K = 12, fine: WhP3[] = [], far: number[] = [0], out: WhP3[] = [];
  for (let i = 0; i + 1 < P.length; i++) for (let k = i ? 1 : 0; k <= K; k++) {
    const t = k / K, a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)];
    const q = (j: number) => b[j] + 0.5 * t * (c[j] - a[j] + t * (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j] + t * (3 * (b[j] - c[j]) + d[j] - a[j])));
    fine.push([q(0), q(1), q(2)]);
  }
  const way = (i: number) => { const a = fine[i - 1], c = fine[i], l = Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]) || 1; return [(c[0] - a[0]) / l, (c[1] - a[1]) / l, (c[2] - a[2]) / l, l]; };
  for (let i = 1; i < fine.length; i++) { const u = way(Math.max(1, i - 1)), v = way(i); far.push(far[i - 1] + v[3] + bend * Math.hypot(v[0] - u[0], v[1] - u[1], v[2] - u[2])); }
  for (let i = 0, k = 1; i <= n; i++) {
    const s = far[far.length - 1] * i / n; while (k < far.length - 1 && far[k] < s) k++;
    const t = (s - far[k - 1]) / (far[k] - far[k - 1] || 1), a = fine[k - 1], b = fine[k];
    out.push([kitBetween(a[0], b[0], t), kitBetween(a[1], b[1], t), kitBetween(a[2], b[2], t)]);
  }
  return out;
}
// A smooth skin over a line (Batch.skin) whose colour is picked for each side as well as for each length.
function fzhSkin(s: Batch, pts: WhP3[], r: (i: number) => number, col: (i: number, k: number) => number, seg: number) {
  const n = s.mark(); let v = 0;
  s.skin(pts, r, () => 0xffffff, seg);
  s.recolorFrom(n, () => { const q = Math.floor(v++ / 6); return col(Math.floor(q / seg), q % seg); });
}
// Moves every corner written since mark n0; `f` is given its place and the number of its triangle. (Batch.view is in place.)
function fzhWarp(s: Batch, n0: number, f: (x: number, y: number, z: number, tri: number) => WhP3) {
  const { pos, count } = s.view();
  for (let q = n0; q < count; q++) { const o = q * 3, p = f(pos[o], pos[o + 1], pos[o + 2], Math.floor((q - n0) / 3)); pos[o] = p[0]; pos[o + 1] = p[1]; pos[o + 2] = p[2]; }
}
// A window that is not drawn from afar, glass and all.
function fzhWin(s: Batch, p: WhP3, n: WhP3, r: number, frame: number) { const m = s.mark(); fizWin(s, p, n, r, frame); s.fineFrom(m); }
// The knot: one end comes up out of the ground with the door in it, goes round a big loop, crosses in front of itself,
// ducks behind the loop, and comes up through it and over its top into the air, where its end is round. (u runs across the
// lot from the middle to the door's side, 1 where the loop is widest, and v up, 1 at the loop's top; z is in half widths
// of the tube.)
const FZH_KNOT: readonly WhP3[] = [
  [0.77, 0, 1.3], [0.78, 0.14, 1.5], [0.5, 0.33, 3.1], [0, 0.4, 2.6], [-0.55, 0.45, 1.2], [-0.97, 0.66, 2], [-0.62, 0.94, 2.9],
  [0, 1, 3.2], [0.66, 0.93, 2.6], [0.98, 0.66, 1.6], [0.6, 0.38, 1.05], [0, 0.17, 1.2], [-0.6, 0.12, 2.0], [-0.93, 0.25, 3], [-0.62, 0.46, 3.4],
  [-0.25, 0.68, 2.4], [-0.02, 1, 1.05], [0.06, 1.24, 1.2], [0.24, 1.42, 1.5], [0.56, 1.5, 1.6]];
const fzhKnot = (b: Building, _g: Batch, s: Batch) => fizLot(b, s, (L) => {
  const { m, w, M } = L, r = Math.min(w * (0.108 + 0.014 * M(2)), (L.d - 0.4) / 4.5), A = w / 2 - r - 0.05, H = L.floors * 2.1 + 2.4 + M(1) * 0.9, N = 17, tip = M(3) < 0.4 ? -1 : 0.6 + M(3) * 0.5;
  const P = fzhLine(FZH_KNOT.map(([u, v, z], i): WhP3 => [i < 2 ? L.door : (i > 16 ? u * tip : u) * A * m, v * H, z * r + 0.15]), N - 2, 4), e = P[N - 2], q = P[N - 3], end = Math.hypot(e[0] - q[0], e[1] - q[1], e[2] - q[2]) / r;
  for (const k of [0.5, 0.85]) P.push([e[0] + (e[0] - q[0]) / end * k, e[1] + (e[1] - q[1]) / end * k, e[2] + (e[2] - q[2]) / end * k]);
  fzhSkin(s, P, (i) => r * (i < N - 1 ? 1.04 : i < N ? 0.8 : 0), (_i, k) => (k < 2 ? L.c2 : L.c1), 5);
  // (A window looks out of the side of the tube that is nearest to the street.)
  for (const i of [4, 6, 8, 13]) {
    const a = P[i - 1], c = P[i + 1], l = Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]), T = [(c[0] - a[0]) / l, (c[1] - a[1]) / l, (c[2] - a[2]) / l];
    const n: WhP3 = [T[2] * T[0], T[2] * T[1], T[2] * T[2] - 1], q = r * 1.04 / Math.hypot(...n);
    fzhWin(s, [P[i][0] + n[0] * q, P[i][1] + n[1] * q, P[i][2] + n[2] * q], n, r * 0.55, L.pop);
  }
  fizDoor(L, r * 1.3 + 0.3);
});
// The coat: one round body whose two halves have a colour each. The half on the far side from the door was buttoned one hole
// too high, so all of it sits higher, from its hem to its shoulder. It laps over the other down the front, and the shirt
// under both shows at the hem. The house's top is a lump of the lower half's colour that has slumped to one side.
const FZH_COAT = [0.86, 1, 0.96, 0.78, 0.42];
const fzhButtons = (b: Building, _g: Batch, s: Batch) => fizLot(b, s, (L) => {
  const { m, w, M } = L, R = w / 2 - 0.3, Rz = Math.min(R, (L.d - 0.7) / 2), cz = Rz + 0.45, H = L.floors * 2.5 + 1.2 + M(1) * 0.8, up = 1 + M(2) * 0.35, N = FZH_COAT.length - 1, SEG = 10, hem = 0.5, out = 0.24, shirt = L.c2 === WH.cream ? L.pop : WH.cream;
  const n0 = s.mark(), side = (k: number) => (k < SEG / 2 ? 1 : -1), rad = (t: number) => { const q = Math.max(0, Math.min(N - 1e-6, t * N)), i = Math.floor(q); return kitBetween(FZH_COAT[i], FZH_COAT[i + 1], q - i); };
  const lap = (t: number) => (t > 0.99 ? 0.15 : 0.6 + 0.3 * Math.cos(t * N * Math.PI));
  fzhSkin(s, FZH_COAT.map((_, i): WhP3 => [0, hem + H * i / N, 0]), (i) => R * FZH_COAT[i], (_i, k) => (side(k) * m > 0 ? L.c2 : L.c1), SEG);
  fzhWarp(s, n0, (x, y, z, tri) => {
    const high = side(Math.floor(tri / 2) % SEG) * m < 0, edge = high && Math.abs(x) < 0.01 && z < 0;
    return [x + (edge ? m * lap((y - hem) / H) : 0), y + (high ? up : 0), cz + z * Rz / R - (edge ? out : 0)];
  });
  // (The high half's cut side, where its shoulder stands over the other's.)
  for (const e of [-1, 1]) for (let i = 2; i < N; i++) {
    const p = (j: number, o: number): WhP3 => [0, hem + H * j / N + o, cz + e * Rz * FZH_COAT[j]];
    s.tri(...p(i, 0), ...p(i + 1, 0), ...p(i + 1, up), L.c1, [m, 0, 0]); s.tri(...p(i, 0), ...p(i + 1, up), ...p(i, up), L.c1, [m, 0, 0]);
  }
  const n1 = s.mark(); s.tubeSeg(0, (hem + up) / 2, 0, R * 0.82, hem + up, shirt, 5); fzhWarp(s, n1, (x, y, z) => [x, y, cz + z * Rz / R]);
  const on = (t: number, o = 0): WhP3 => { const q = Math.floor(Math.min(t * N, N - 1e-6)), k = t * N - q; return [m * kitBetween(lap(q / N), lap((q + 1) / N), k), hem + up + H * t, cz - Rz * rad(t) - out - o]; };
  const n2 = s.mark();   // (the lap's edge, turned back to the wall)
  for (let i = 0; i < N; i++) { const p = on(i / N), q = on((i + 1) / N), o = out + 0.1; s.tri(...p, ...q, q[0], q[1], q[2] + o, L.roof, [m, 0, 0]); s.tri(...p, q[0], q[1], q[2] + o, p[0], p[1], p[2] + o, L.roof, [m, 0, 0]); }
  s.fineFrom(n2);
  const r = 0.66 + 0.016 * w;
  for (const t of [0.14, 0.42, 0.69]) {
    const p = on(t), n: WhP3 = [0, (rad(t - 0.1) - rad(t + 0.1)) * Rz / (0.2 * H), -1], q = Math.hypot(...n), at = (o: number, i = 0, j = 0): WhP3 => [p[0] - m * 0.4 + i, p[1] + (n[1] * o + j) / q, p[2] + (-o + j * n[1]) / q];
    fizRound(s, at(0.32), n, r, L.pop, 8);
    const f = s.mark(); fizRound(s, at(0.2), n, r * 1.14, L.roof, 8);
    for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) fizRound(s, at(0.35, i * r * 0.27, j * r * 0.27), n, r * 0.17, WH.ink, 4);
    s.fineFrom(f);
  }
  for (const e of [-1, 1]) { const a = e * 0.82, t = 0.5, q = rad(t) * 0.97; fzhWin(s, [Math.sin(a) * R * q, hem + H * t + (e * m < 0 ? up : 0), cz - Math.cos(a) * Rz * q], [Math.sin(a), 0.2, -Math.cos(a)], 0.85, L.roof); }
  const y = hem + H, n3 = s.mark(), k = (M(3) < 0.5 ? -1 : 1) * R, top = 1 + R * 0.22 + M(5) * 0.7;
  s.skin([[0, y - H * 0.1, 0], [0, y + up + 0.1, 0], [k * 0.1, y + up + top * 0.7, 0], [k * 0.2, y + up + top, 0]], (i) => R * [0.6, 0.5, 0.4, 0][i], () => L.c2, 8);
  fzhWarp(s, n3, (x, v, z) => [x, v, cz + z * Math.max(0.7, Rz / R)]);
  const lean = (M(4) - 0.5) * 1.8; fzhWarp(s, n0, (x, v, z) => [x + lean * (v / (H + up)) ** 2, v, z]);
  fizDoor(L, 2.2 + Rz * 0.1);
});
// The hat: its brim is as wide as the lot, droops at the sides and the back, and is turned up over the door.
const FZH_BRIM: FzhLine = [[0.4, 0], [1, 0], [0.4, 0.16]];
type FzhHat = "topper" | "bowler" | "sun";
const FZH_CROWNS: Record<FzhHat, FzhLine> = {
  topper: [[0.96, 0], [0.9, 0.35], [1.12, 0.97], [0, 1]], bowler: [[1, 0], [1.02, 0.5], [0.7, 0.88], [0, 1]],
  sun: [[1.02, 0], [0.94, 0.55], [0.6, 0.92], [0, 1]],
};
const fzhUnderHat = (b: Building, _g: Batch, s: Batch) => fizLot(b, s, (L) => {
  const { w, M } = L, kind = (["topper", "sun", "bowler"] as const)[Math.floor(M(1) * 3)], r = Math.min(w * 0.35, (L.d - 1.2) / 2), cz = r + 0.7, B = Math.min(w / 2 + 0.3, L.d - cz + 0.3), lean = (M(2) - 0.5) * 0.3, wide = Math.max(1, Math.min(1.35, w * 0.35 / r));
  // (How high the brim's underside is at a place that is `q` of the way out to its edge, `front` of it towards the street.)
  const under = (q: number, front: number) => 3.75 - Math.max(0, (q - 0.4) / 0.6) * (1.75 - 2.4 * front * front), near = cz + 1.1, h0 = s.mark();
  s.lathe("fzhhut", [[0.86, 0], [1, 1]], 0, 0, 0, r, 1, L.c1, 9);
  fzhWarp(s, h0, (X, y, z) => { const x = X * wide, f = Math.max(0, -z / r); return [x, y > 0.5 ? under(Math.hypot(x / (w / 2), z / (z < 0 ? near : B)), f) : 0, z + cz]; });
  for (const e of [-1, 1]) { const a = e * Math.asin(Math.min(0.88, 2.2 / r)); fizWin(s, [Math.sin(a) * r * wide, 2.35, cz - Math.cos(a) * r], [Math.sin(a), 0, -Math.cos(a)], 0.78, L.c2); }
  const n0 = s.mark(); s.lathe("fzhbrim", FZH_BRIM, 0, 0, 0, 1, 1, L.roof, 14);
  fzhWarp(s, n0, (x, y, z) => { const q = Math.hypot(x, z) || 1; return [x * w / 2, y * 2.2 + under(q, Math.max(0, -z / q)), cz + z * (z < 0 ? near : B)]; });
  const C = r * (kind === "sun" ? 0.86 : 1.1), H = (kind === "topper" ? 1.3 : kind === "sun" ? 0.62 : 1.1) * C + L.floors * (kind === "topper" ? 0.9 : 0.3) + M(3) * 0.8, n1 = s.mark();
  s.lathe("fzhcrown" + kind, FZH_CROWNS[kind], 0, 0, 0, C, H, L.roof, 9); s.tubeSeg(0, H * 0.13, 0, C * 1.05, H * 0.22, L.pop, 9);
  fzhWin(s, [0, H * 0.52, -C * 1.02], [0, 0.1, -1], 0.75, L.c2);
  // (Its foot rises at the front as the brim does.)
  fzhWarp(s, n1, (x, y, z) => [x * wide + lean * y * y / H * 1.1, y + 3.6 + (z < 0 ? 0.6 * (z / C) ** 2 * Math.max(0, 1 - y / H) : 0), z + cz]);
  fizDoor(L, 0.9 + r * 0.2);
});
// The scarf: fat turns round a plump house, up to its eyebrows, and a long end that goes on to next door.
const fzhScarf = (b: Building, _g: Batch, s: Batch) => fizLot(b, s, (L) => {
  const { m, w, M } = L, R = Math.min(w / 2 - 0.75, L.d / 2 - 0.8), cz = R + 0.85, T = L.floors, y0 = 2.6, th = 1.75 + M(1) * 0.35, top = y0 + T * th, SEG = 8, wide = Math.max(1, Math.min(1.35, (w / 2 - 0.75) / R)), n0 = s.mark();
  const stripe = (k: number) => (k % 2 ? L.pop : WH.cream);
  s.lathe("fzhplump", [[0.8, 0], [1, 1]], 0, 0, cz, R, y0 + 0.5, L.c1, SEG);
  // (Its top is the body's own: a dome that has slumped to one side.)
  const k = (M(3) < 0.5 ? -1 : 1) * R * (0.12 + 0.2 * M(4)), high = 1.6 + R * 0.55 + M(2) * 0.8;
  s.skin([[0, top - 0.5, cz], [k * 0.12, top + high * 0.42, cz], [k * 0.55, top + high * 0.86, cz], [k * 1.3, top + high, cz]], (i) => R * [1, 0.88, 0.5, 0][i], () => L.c1, SEG);
  for (let i = 0; i < T; i++) {
    const n = s.mark(), a = M(5) * 6.3 + i; let v = 0;
    s.lathe("fzhroll", [[0.96, 0], [1.16, 0.22], [0.98, 1]], 0, 0, 0, 1, 1, WH.cream, SEG);
    s.recolorFrom(n, () => stripe(Math.floor(v++ / 6) % SEG + i));
    fzhWarp(s, n, (x, y, z) => [x * R, y0 + (i - 0.08 + y * 1.22) * th + (x * Math.sin(a) + z * Math.cos(a)) * 0.27, cz + z * R]);
  }
  for (const a of [-0.45, 0.45]) fzhWin(s, [Math.sin(a) * R * 0.92, top + 0.5, cz - Math.cos(a) * R * 0.92], [Math.sin(a), 0.1, -Math.cos(a)], 0.9, L.c2);
  fzhWarp(s, n0, (x, y, z) => [x * wide, y, z]);
  // (The scarf's end is flat, seen from both sides, with a fringe.)
  const X = m * w / 2, Y = Math.min(6.2, top - 0.6), z = cz - R * 0.6, h = 0.72, P = fzhLine([[-m * R * wide * 0.8, Y + 0.4, cz - R * 0.3], [-X, Y - 0.8, z], [-X - m * 1.2, Y - 0.6, z], [-X - m * 1.75, Y - 1.2, z], [-X - m * 1.7, Y - 2.1, z]], 5);
  const edge = (i: number, e: number): WhP3 => { const a = P[Math.max(0, i - 1)], c = P[Math.min(5, i + 1)], l = Math.hypot(c[0] - a[0], c[1] - a[1]); return [P[i][0] - (c[1] - a[1]) / l * h * e, P[i][1] + (c[0] - a[0]) / l * h * e, P[i][2]]; };
  for (let i = 0; i < 5; i++) for (const f of [-1, 1] as const) { s.tri(...edge(i, -1), ...edge(i, 1), ...edge(i + 1, 1), stripe(i), [0, 0, f]); s.tri(...edge(i, -1), ...edge(i + 1, 1), ...edge(i + 1, -1), stripe(i), [0, 0, f]); }
  const f = s.mark(), [x0, fy0] = edge(5, -1), [x1, fy1] = edge(5, 1);   // (The fringe hangs from the end's own slanted edge.)
  for (let i = 0; i < 4; i++) for (const q of [-1, 1] as const) {
    const u = (i + 0.08) / 4, v = (i + 0.78) / 4, a = kitBetween(x0, x1, u), c = kitBetween(x0, x1, v), ya = kitBetween(fy0, fy1, u), yc = kitBetween(fy0, fy1, v), y = Math.min(fy0, fy1) - 0.5;
    s.tri(a, ya, z, c, yc, z, c, y, z, L.roof, [0, 0, q]); s.tri(a, ya, z, c, y, z, a, y, z, L.roof, [0, 0, q]);
  }
  s.fineFrom(f);
  fizDoor(L, cz - R * 0.7);
});
// Where each type's door stands: how far from the middle of its front, as a share of its width.
export const FIZZHOUSE_DOORS: Record<string, number> = { knothouse: 0.3, buttonhouse: 0.24, scarfhouse: 0.08 };
export const FIZZHOUSE_TYPES: Record<string, BuildingType> = {
  knothouse: { draw: fzhKnot, years: [1830, 1866], width: [8, 13], depth: [7, 11], floors: [2, 3], mats: ["stucco"] },
  buttonhouse: { draw: fzhButtons, years: [1830, 1899], width: [8, 13], depth: [7, 11], floors: [2, 3], mats: ["stucco"] },
  hathouse: { draw: fzhUnderHat, years: [1900, 1926], width: [8, 13], depth: [7, 11], floors: [1, 3], mats: ["wood"] },
  scarfhouse: { draw: fzhScarf, years: [1900, 1926], width: [8, 13], depth: [7, 11], floors: [2, 3], mats: ["stucco"] },
};
