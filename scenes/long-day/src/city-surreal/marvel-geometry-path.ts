// How the trucks of the marvels of strange geometry (`pieces`, `sides`, `turning` and `longer`) move: easing, distances from speeds, and ways through
// points on the ground. The journey is planned without any drawing code, so nothing here imports any.
import type { MarvelPose } from "./marvels.ts";

export const mgClamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const mgMix = (a: number, b: number, u: number) => a + (b - a) * u;
// How far on `v` is from a (0) to b (1), with no speed and no acceleration at either end.
export const mgEase = (v: number, a = 0, b = 1) => { const u = mgClamp((v - a) / (b - a)); return u * u * u * (u * (6 * u - 15) + 10); };

// The distance gone at `t` (s) at speeds that are given at a few times, [s, m/s], and change smoothly from each to the next.
export type MgSpeeds = readonly (readonly [t: number, v: number])[];
export function mgGone(K: MgSpeeds, t: number): number {
  let d = 0;
  for (let i = 0; i + 1 < K.length && t > K[i][0]; i++) { const [a, v] = K[i], [b, w] = K[i + 1], u = mgClamp((t - a) / (b - a)); d += (b - a) * (v * u + (w - v) * (u * u * u - u * u * u * u / 2)); }
  return d;
}
export function mgSpeedAt(K: MgSpeeds, t: number): number { let i = 0; while (i + 2 < K.length && t > K[i + 1][0]) i++; const [a, v] = K[i], [b, w] = K[i + 1], u = mgClamp((t - a) / (b - a)); return mgMix(v, w, u * u * (3 - 2 * u)); }
// A marvel's along(t): at the street's speed `v` for the first and the last few seconds, and in between at the even speed that makes it last `secs`.
export function mgAlong(from: number, to: number, secs: number, v: number, hold = 3, ease = 3): (t: number) => number {
  const slow = (to - from - v * (2 * hold + ease)) / (secs - 2 * hold - ease), K: MgSpeeds = [[0, v], [hold, v], [hold + ease, slow], [secs - hold - ease, slow], [secs - hold, v], [secs, v]];
  return (t) => from + mgGone(K, t);
}

// A curve through keys [t, ...values], smooth in all its values. With `rest` it stands still at the first and the last.
export function mgKeys(keys: readonly (readonly number[])[], t: number, rest = false): number[] {
  let i = 0; while (i + 2 < keys.length && t > keys[i + 1][0]) i++;
  const p = keys[i], q = keys[i + 1], h = q[0] - p[0], u = mgClamp((t - p[0]) / h), a = keys[Math.max(0, i - 1)], c = keys[Math.min(keys.length - 1, i + 2)], u2 = u * u, u3 = u2 * u;
  return p.slice(1).map((v, j) => {
    const w = q[j + 1], m0 = rest && a === p ? 0 : (w - a[j + 1]) / (q[0] - a[0]) * h, m1 = rest && c === q ? 0 : (c[j + 1] - v) / (c[0] - p[0]) * h;
    return (2 * u3 - 3 * u2 + 1) * v + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * w + (u3 - u2) * m1;
  });
}

// A way on the ground: its length, and the place `d` metres along it. Past either end it goes straight on.
export interface MgTrack { readonly long: number; at(d: number): [x: number, z: number] }
export function mgTrack(P: readonly (readonly [number, number])[]): MgTrack {
  const n = P.length - 1, D = [0]; for (let i = 1; i <= n; i++) D.push(D[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  return { long: D[n], at(d) { let a = 0, b = n; while (b - a > 1) { const m = (a + b) >> 1; if (D[m] <= d) a = m; else b = m; } const u = (d - D[a]) / (D[b] - D[a]), p = P[a], q = P[b]; return [mgMix(p[0], q[0], u), mgMix(p[1], q[1], u)]; } };
}
// Many points on a smooth curve through a few (a centripetal Catmull-Rom spline).
export function mgCurve(P: readonly (readonly [number, number])[], each = 24): [number, number][] {
  const out: [number, number][] = [], n = P.length, past = (a: readonly number[], b: readonly number[]) => [2 * a[0] - b[0], 2 * a[1] - b[1]], gap = (a: readonly number[], b: readonly number[]) => Math.sqrt(Math.hypot(a[0] - b[0], a[1] - b[1]));
  for (let i = 0; i + 1 < n; i++) {
    const p1 = P[i], p2 = P[i + 1], p0 = P[i - 1] ?? past(p1, p2), p3 = P[i + 2] ?? past(p2, p1), d0 = gap(p0, p1), d1 = gap(p1, p2), d2 = gap(p2, p3);
    const slope = (k: 0 | 1) => [((p1[k] - p0[k]) / d0 - (p2[k] - p0[k]) / (d0 + d1) + (p2[k] - p1[k]) / d1) * d1, ((p2[k] - p1[k]) / d1 - (p3[k] - p1[k]) / (d1 + d2) + (p3[k] - p2[k]) / d2) * d1], X = slope(0), Z = slope(1);
    for (let j = 0; j < each; j++) { const u = j / each, u2 = u * u, u3 = u2 * u, f = (a: number, b: number, m: number[]) => (2 * u3 - 3 * u2 + 1) * a + (u3 - 2 * u2 + u) * m[0] + (3 * u2 - 2 * u3) * b + (u3 - u2) * m[1]; out.push([f(p1[0], p2[0], X), f(p1[1], p2[1], Z)]); }
  }
  out.push([P[n - 1][0], P[n - 1][1]]); return out;
}
// Puts the truck's rear axle `d` metres along a way at `v` m/s, turned from there to a point under its cab.
export function mgOnTrack(track: MgTrack, d: number, v: number, rolled: number, out: MarvelPose): MarvelPose {
  const [x, z] = track.at(d), [a, c] = track.at(d - 0.6), [e, f] = track.at(d + 2.4);
  out.x = x; out.y = 0; out.z = z; out.yaw = -Math.atan2(f - c, e - a); out.pitch = out.roll = 0; out.scale = 1; out.rolled = rolled; out.speed = v; return out;
}
