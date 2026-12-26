// This file builds the Flummox, the striped animal as big as a hill that has been asleep in Fizzlebury's Kite Meadow
// since 1801 (docs/histories/fizzlebury.md). It is drawn as a hill: its stripes run round it as a map's contours do, and
// its face is a swelling in one edge of the hill, with two closed eyes and nothing else on it.
//
// Its frame has the meadow's middle at the origin, +x east, +z south and y up from the grass. It lies along x with its
// rump to the west and its face to the south-east. The blanket (butter, teal and tangerine) covers its rear half and runs
// down off the rump to the meadow's north-west corner, where it is still on the needles. It is four meshes:
//   the body, with both ears, the eyes and the part of the blanket that lies on it, which breathes;
//   the tip of the south ear, which twitches; the curl of the tail, which tightens and lets go;
//   and what lies still on the grass (flummoxStill): paws, tail, the blanket's end, the knitting and the lanterns.
import * as THREE from "three@0.187.0";
import { Batch } from "../geom.ts";
import { WH_ACCENT, WH_BODY, WH_GLOW } from "./whimsy-buildings-town.ts";
import type { WhP3 } from "./whimsy-buildings-town.ts";
import { WH } from "./whimsy-palette.ts";
import type { CityPlan } from "../cityplan.ts";
import { DRAW } from "../contents.ts";
import { CURB_H } from "../grid.ts";

// (The plum is lighter than WH.plum, which reads as black in the shade.)
const FMX_PLUM = 0x8450b8, FMX_CREAM = WH.cream;
const FMX_KNIT = [WH_BODY.butter, WH_ACCENT.teal, WH_ACCENT.tangerine];
const fmxClamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const fmxEase = (u: number) => { const t = fmxClamp(u, 0, 1); return t * t * (3 - 2 * t); };
// fmxKeys reads column j of a list of keyed rows at t, eased between them.
const fmxKeys = (K: readonly (readonly number[])[], t: number, j = 1) => { let i = 0; while (i + 2 < K.length && K[i + 1][0] <= t) i++; const a = K[i], b = K[i + 1]; return a[j] + (b[j] - a[j]) * fmxEase((t - a[0]) / (b[0] - a[0])); };
// fmxCurve takes n even steps along a smooth curve through K. Its last `tip` steps close up, for a round end (fmxEnds).
const fmxCurve = (K: readonly WhP3[], n: number, tip = 0): WhP3[] => {
  const c = new THREE.CatmullRomCurve3(K.map((p) => new THREE.Vector3(...p)), false, "centripetal");
  return Array.from({ length: n + 1 }, (_, i): WhP3 => { const j = i - (n - tip), v = c.getPointAt(Math.min(1, j > 0 ? (n - tip + tip * Math.sin(j / tip * Math.PI / 2)) / n : i / n)); return [v.x, v.y, v.z]; });
};
// fmxEnds is the share of its radius that a tube has at step i of n: it is closed at the start and round over its last `tip` steps.
const fmxEnds = (n: number, tip: number) => (i: number) => (i === 0 ? 0 : i > n - tip ? Math.cos((i - n + tip) / tip * Math.PI / 2) : 1);
// fmxSheet draws a grid of points as one smooth surface into a batch, with normals from the grid. Each step between two
// rows has one colour, which gives a stripe a clean edge. `wrap` joins the last column to the first (the grid holds it
// once), and a row whose points all meet is a pole. The surface faces the way (next row) x (next column) points, or the
// other way with `flip`.
function fmxSheet(b: Batch, P: readonly (readonly WhP3[])[], col: (i: number) => number, wrap: boolean, flip = false) {
  const ni = P.length, nk = P[0].length, pos: number[] = [], nrm: number[] = [], cl: number[] = [];
  const A = new THREE.Vector3(), B = new THREE.Vector3(), c = new THREE.Color(), sg = flip ? -1 : 1;
  const at = (i: number, k: number) => P[i][wrap ? (k + nk) % nk : Math.max(0, Math.min(nk - 1, k))];
  const mean = (i: number): WhP3 => { const m: WhP3 = [0, 0, 0]; for (const p of P[i]) for (let j = 0; j < 3; j++) m[j] += p[j] / nk; return m; };
  const N = P.map((row, i) => {
    const [a0, a1] = [Math.max(0, i - 1), Math.min(ni - 1, i + 1)];
    if (row.every((p) => Math.hypot(p[0] - row[0][0], p[1] - row[0][1], p[2] - row[0][2]) < 1e-3)) {
      const m = mean(i === 0 ? 1 : i - 1), n: WhP3 = [row[0][0] - m[0], row[0][1] - m[1], row[0][2] - m[2]], l = Math.hypot(...n) || 1;
      return row.map((): WhP3 => [n[0] / l, n[1] / l, n[2] / l]);
    }
    return row.map((_, k): WhP3 => {
      const p = at(a0, k), q = at(a1, k), r = at(i, k - 1), s = at(i, k + 1);
      A.set(q[0] - p[0], q[1] - p[1], q[2] - p[2]); B.set(s[0] - r[0], s[1] - r[1], s[2] - r[2]); A.cross(B).normalize().multiplyScalar(sg);
      return [A.x, A.y, A.z];
    });
  });
  const put = (i: number, k: number) => { const kk = wrap ? k % nk : k; pos.push(...P[i][kk]); nrm.push(...N[i][kk]); cl.push(c.r, c.g, c.b); };
  const same = (p: WhP3, q: WhP3) => Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]) < 1e-3;
  for (let i = 0; i + 1 < ni; i++) for (let k = 0; k < (wrap ? nk : nk - 1); k++) {
    if (k === 0) c.set(col(i));
    const p = at(i, k), q = at(i, k + 1), r = at(i + 1, k + 1), s = at(i + 1, k);
    const tri = (x: [number, number], y: [number, number], z: [number, number]) => { put(...x); if (flip) { put(...z); put(...y); } else { put(...y); put(...z); } };
    if (!same(p, q)) tri([i, k], [i + 1, k + 1], [i, k + 1]);
    if (!same(r, s)) tri([i, k], [i + 1, k], [i + 1, k + 1]);
  }
  b.stamp({ pos: new Float32Array(pos), nrm: new Float32Array(nrm), col: new Float32Array(cl), aux: null, count: pos.length / 3 }, 0, 0, 0, 0);
}
// fmxTube draws a smooth tube along `pts`. At each point `rx` is half its width, which lies level at the start, and `ry` half
// its height. It draws the steps between the points `from` and `to` alone, so that a line can be cut in two and still match.
function fmxTube(b: Batch, pts: readonly WhP3[], rx: (i: number) => number, ry: (i: number) => number, col: (i: number) => number, seg = 12, from = 0, to = pts.length - 1) {
  const T = new THREE.Vector3(), U = new THREE.Vector3(), V = new THREE.Vector3(), n = pts.length;
  const P = pts.map((p, i): WhP3[] => {
    const a = pts[Math.max(0, i - 1)], c = pts[Math.min(n - 1, i + 1)];
    T.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]).normalize();
    if (i === 0) { U.set(-T.z, 0, T.x); if (U.length() < 0.1) U.set(1, 0, 0); }
    U.addScaledVector(T, -U.dot(T)).normalize(); V.crossVectors(U, T);
    return Array.from({ length: seg }, (_, k): WhP3 => { const g = (k / seg) * Math.PI * 2, x = Math.cos(g) * rx(i), y = Math.sin(g) * ry(i); return [p[0] + U.x * x + V.x * y, p[1] + U.y * x + V.y * y, p[2] + U.z * x + V.z * y]; });
  });
  fmxSheet(b, P.slice(from, to + 1), (i) => col(i + from), true);
}

// How it lies in the meadow: its own frame, which all that follows is drawn in, is turned by `turn` about the meadow's middle
// and moved by (x, z). The meadow narrows to the west and leans, and so does it.
const FMX_LIE = { x: 3, z: 0, turn: -0.175 };
const fmxLay = (x: number, z: number, L: { x: number; z: number; turn: number }): [number, number] => { const c = Math.cos(L.turn), s = Math.sin(L.turn); return [L.x + c * x + s * z, L.z - s * x + c * z]; };

// ---- the body ----
// Seen from above it is an ellipse, `a` by `b` about (x, z), and its height along x is FMX_RIDGE's [x, height]: a high rump, a
// dip and a lower crown. `plan` and `crown` are powers that fill out its flanks and its top. The head swells `out` metres
// from the ellipse round the angle FMX_FACE.
const FMX_BODY = { x: -3, z: -2.4, a: 27, b: 12, plan: 0.8, crown: 0.75 };
const FMX_RIDGE = [[-30, 13], [-15, 17], [6, 13], [19, 14.5], [30, 12.5]];
const FMX_FACE = 0.62;   // (the plan angle its face looks along)
const FMX_HEAD = { out: 6, wide: 0.42 };
// fmxHide is the point of its side at plan angle `ang` and `v` from its top (0) to the grass (1), `out` metres off it.
function fmxHide(ang: number, v: number, out = 0): WhP3 {
  const F = FMX_BODY, th = Math.min(1, v / 0.86) * Math.PI / 2, tuck = 1 - 0.1 * fmxEase((v - 0.8) / 0.2);
  const r = Math.sin(th) ** F.plan * tuck, off = ((ang - FMX_FACE + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  const head = Math.exp(-1 * (off / FMX_HEAD.wide) ** 2) * fmxEase(v / 0.7);
  const rr = 1 + out / 20, x = F.x + Math.cos(ang) * (F.a * r * rr + FMX_HEAD.out * head * tuck * tuck), z = F.z + Math.sin(ang) * (F.b * r * rr + FMX_HEAD.out * head * tuck * tuck);
  const low = 0.2, y = v < 0.86 ? low + (1 - low) * Math.cos(th) ** F.crown : low * (1 - (v - 0.86) / 0.14);
  return [x, y * fmxKeys(FMX_RIDGE, x) + out * 0.6, z];
}
// fmxTop is the height of its back over (x, z), its head aside, or 0 off it.
function fmxTop(x: number, z: number): number {
  const F = FMX_BODY, q = Math.hypot((x - F.x) / F.a, (z - F.z) / F.b); if (q >= 1) return 0;
  return (0.2 + 0.8 * (1 - q ** (2 / F.plan)) ** (F.crown / 2)) * fmxKeys(FMX_RIDGE, x);
}
// (The bands from its top to the grass, each a share of the way down. The wide cream one holds its eyes.)
const FMX_BANDS = [0, 0.12, 0.22, 0.32, 0.42, 0.52, 0.76, 0.89, 1];
function fmxBody(b: Batch) {
  const vs: number[] = [], band: number[] = [];
  for (let i = 0; i + 1 < FMX_BANDS.length; i++) { const n = i === 5 ? 3 : i < 5 && i ? 1 : 2; for (let k = 0; k < n; k++) { vs.push(FMX_BANDS[i] + (FMX_BANDS[i + 1] - FMX_BANDS[i]) * k / n); band.push(i); } }
  vs.push(1);
  // (Its plan angles, closest together round its face.)
  const as = Array.from({ length: 36 }, (_, k) => { const u = k / 36 * Math.PI * 2; return FMX_FACE + u - 0.45 * Math.sin(u); });
  fmxSheet(b, vs.map((v) => as.map((a) => fmxHide(a, v))), (i) => (band[i] % 2 ? FMX_CREAM : FMX_PLUM), true, true);
  for (const s of [-1, 1]) {
    const eye = Array.from({ length: 8 }, (_, i): WhP3 => { const t = i / 3.5 - 1; return fmxHide(FMX_FACE + s * (0.17 + 0.085 * t), 0.6 + 0.045 * (1 - t * t), 0.1); });
    fmxTube(b, eye, (i) => (i % 7 ? 0.34 : 0), (i) => (i % 7 ? 0.34 : 0), () => WH.ink, 5);
  }
}
// fmxOut is a point in the head's own frame: f metres out from its middle along its face, l to its left (the south-west), at y.
const FMX_OUT = [Math.cos(0.72), Math.sin(0.72)];
const fmxOut = (f: number, l: number, y: number): WhP3 => [17 + FMX_OUT[0] * f - FMX_OUT[1] * l, y, 4 + FMX_OUT[1] * f + FMX_OUT[0] * l];
const FMX_EAR_ROUND = fmxEnds(22, 4), fmxEarW = (i: number) => (2 + fmxEase(i / 17.6)) * FMX_EAR_ROUND(i), fmxEarH = (i: number) => 1.35 * FMX_EAR_ROUND(i);
const FMX_EAR = fmxCurve([fmxOut(-1.5, 1.5, 9.5), fmxOut(-1.2, 3.6, 12.9), fmxOut(-0.1, 6.4, 12.6), fmxOut(1.6, 8.5, 9.6), fmxOut(3.7, 10, 6.2), fmxOut(6, 10.8, 3.4), fmxOut(8.4, 11.2, 1.8), fmxOut(10.7, 11.3, 1.9)], 22, 4);   // (the south ear, whose tip begins at step FMX_EAR_CUT)
const FMX_EAR_CUT = 17;
const FMX_EAR2 = fmxCurve([fmxOut(-1.5, -1.5, 9.5), fmxOut(-2, -3.6, 13), fmxOut(-4.4, -6, 14), fmxOut(-7.4, -9, 13.2), fmxOut(-9, -12, 10.4), fmxOut(-9, -14.4, 6.4), fmxOut(-7.6, -16, 3), fmxOut(-4.6, -17, 1.6), fmxOut(-1.6, -17.2, 1.8)], 22, 4);
const fmxEarCol = (i: number) => (i >= FMX_EAR_CUT ? FMX_CREAM : FMX_PLUM);
function fmxEars(b: Batch) {
  fmxTube(b, FMX_EAR2, fmxEarW, fmxEarH, fmxEarCol, 8);
  fmxTube(b, FMX_EAR, fmxEarW, fmxEarH, fmxEarCol, 8, 0, FMX_EAR_CUT);
}
// (A moving tip begins one step inside the rest of its ear or tail, a little thinner there, and so shows no gap as it turns.)
function fmxEarTip(b: Batch) {
  const o = FMX_EAR_CUT - 1, lap = (i: number) => (i === o ? 0.94 : 1);
  fmxTube(b, FMX_EAR, (i) => fmxEarW(i) * lap(i), (i) => fmxEarH(i) * lap(i), fmxEarCol, 8, o);
}
// ---- the blanket ----
// The blanket is a strip along FMX_CLOTH, from its first row on the back to its open one. The body's mesh has it as far as step
// FMX_CLOTH_SPLIT, where it has come down to the grass, and the still mesh has the rest.
const FMX_CLOTH = fmxCurve([[-1.5, 0, -3.4], [-10, 0, -3.4], [-20, 0, -4], [-29, 0, -5], [-37, 0, -4], [-43.1, 0, -1.4]], 26);
const FMX_CLOTH_SPLIT = 17;
// fmxDrape is the height of the cloth over (x, z): it lies on the back and falls no steeper than cloth of its weight does.
function fmxDrape(x: number, z: number): number {
  let h = fmxTop(x, z);
  for (let r = 1; r <= 4; r++) for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + r; h = Math.max(h, fmxTop(x + Math.cos(a) * r, z + Math.sin(a) * r) - 2.6 * r); }
  return Math.max(0.12, h + 0.35 + 0.45 * Math.min(1, h / 3));
}
function fmxClothGrid(): WhP3[][] {
  const n = FMX_CLOTH.length - 1;
  return FMX_CLOTH.map((p, i) => {
    const a = FMX_CLOTH[Math.max(0, i - 1)], c = FMX_CLOTH[Math.min(n, i + 1)], l = Math.hypot(c[0] - a[0], c[2] - a[2]), nx = -(c[2] - a[2]) / l, nz = (c[0] - a[0]) / l, u = i / n;
    // (w0 to its north side, w1 to its south)
    const w0 = fmxKeys([[0, 13], [0.45, 11.5], [0.72, 5], [1, 4.2]], u), w1 = fmxKeys([[0, 12], [0.42, 11], [0.7, 4.8], [1, 4.2]], u);
    return Array.from({ length: 13 }, (_, k): WhP3 => { const t = k / 6 - 1, w = t < 0 ? t * w0 : t * w1, x = p[0] + nx * w, z = p[2] + nz * w; return [x, fmxDrape(x, z), z]; });
  });
}
const fmxKnit = (i: number) => FMX_KNIT[(i >> 1) % 3];
function fmxCloth(b: Batch, G: readonly (readonly WhP3[])[], i0: number) {
  fmxSheet(b, G, (i) => fmxKnit(i + i0), false, true);
  // (its hem, a rolled edge along both sides)
  for (const k of [0, G[0].length - 1]) fmxTube(b, G.map((q) => q[k]), () => 0.34, () => 0.34, (i) => fmxKnit(i + i0), 4);
  if (!i0) fmxTube(b, G[0], () => 0.5, () => 0.5, () => fmxKnit(0), 6);
}
// ---- what lies still on the grass ----
const FMX_TAIL = fmxCurve([[-25, 2.6, 2.5], [-30.5, 2.2, 5.6], [-31.4, 1.9, 10.4], [-26, 1.8, 13.8], [-14, 1.7, 14.2], [-5, 1.8, 14], [-0.6, 4, 13.8], [-1.2, 7.4, 13.6], [-4.6, 8.4, 13.4], [-6.8, 6, 13.4], [-5, 4.2, 13.4], [-3.4, 5.6, 13.4]], 44, 3);
const FMX_TAIL_CUT = 28;
const fmxTailR = (i: number) => (2.2 - 1.2 * i / 44) * fmxEnds(44, 3)(i), fmxTailCol = (i: number) => ((i >> 1) % 2 ? FMX_CREAM : FMX_PLUM);
function fmxStill(b: Batch) {
  // its paws, under its chin
  for (const s of [-1, 1]) {
    const pts = fmxCurve([fmxOut(6, s * 4, 1.5), fmxOut(12, s * 3.9, 1.6), fmxOut(17, s * 3.4, 1.5)], 7, 4), E = fmxEnds(7, 4);
    fmxTube(b, pts, (i) => 2.7 * E(i), (i) => 1.6 * E(i), () => FMX_CREAM, 10);
  }
  fmxTube(b, FMX_TAIL, fmxTailR, fmxTailR, fmxTailCol, 8, 0, FMX_TAIL_CUT);
  fmxCloth(b, fmxClothGrid().slice(FMX_CLOTH_SPLIT - 1).map((r, i) => (i ? r : r.map((p): WhP3 => [p[0], p[1] - 0.1, p[2]]))), FMX_CLOTH_SPLIT - 1);
  fmxKnitting(b);
  FMX_LANTERNS.forEach(([x, z], k) => fmxLantern(b, x, 0, z, [WH.lamp, WH.orange, WH.lamp, WH.pink][k % 4]));
}
// flummoxStill draws what does not move, in the meadow's own frame, for a mesh of its own (FlummoxFx) or a chunk's batch. The
// lanterns and the loops on the needle glow after dark (WH_GLOW), but only in the facade material (facade.ts).
export function flummoxStill(b: Batch) {
  const s = new Batch(); fmxStill(s); b.stamp(s.take(), FMX_LIE.x, 0, FMX_LIE.z, FMX_LIE.turn);
}
// ---- the knitting ----
// fmxEdge is the point u of the way across the blanket's open edge (0 at its south side), f metres on from it, at y.
function fmxEdge(u: number, f: number, y: number): WhP3 {
  const n = FMX_CLOTH.length - 1, a = FMX_CLOTH[n - 1], c = FMX_CLOTH[n], l = Math.hypot(c[0] - a[0], c[2] - a[2]), dx = (c[0] - a[0]) / l, dz = (c[2] - a[2]) / l, w = (u * 2 - 1) * 4.2;
  return [c[0] - dz * w + dx * f, y, c[2] + dx * w + dz * f];
}
const FMX_WOOD = 0xb87a48;
function fmxNeedle(b: Batch, p: WhP3, q: WhP3) {
  const at = (t: number): WhP3 => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
  fmxTube(b, [p, at(0.12), at(0.96)], (i) => (i ? 0.36 : 0), (i) => (i ? 0.36 : 0), () => FMX_WOOD, 6);
  b.lathe("fmxBall", FMX_BALL, q[0], q[1] - 0.9, q[2], 0.9, 1.8, WH_ACCENT.red, 8);
}
const FMX_BALL: readonly (readonly [number, number])[] = [[0, 0], [0.7, 0.14], [1, 0.5], [0.7, 0.86], [0, 1]];
function fmxLantern(b: Batch, x: number, y: number, z: number, c: number) {
  b.aux.set(0, 0, WH_GLOW); b.lathe("fmxBall", FMX_BALL, x, y, z, 0.68, 1.4, c, 6); b.aux.set(0, 0, -1);
  b.cyl(x, y + 1.42, z, 0.34, 0.2, WH.ink, 5);
}
// (Whoever has waited longest by it has set a lantern down on the grass: [x, z] of each.)
const FMX_LANTERNS = [[35.4, 9.5], [33, 16], [34, 3], [20.5, 17.4], [7, 15.6], [-19, 17], [-34.4, 9], [25, -16], [-12, -18]];
function fmxKnitting(b: Batch) {
  // one needle lies through the open row, whose loops go round it, and the other stands in it, half way through a stitch
  fmxNeedle(b, fmxEdge(1.03, 0.4, 0.7), fmxEdge(-0.3, 0.4, 0.95));
  fmxNeedle(b, fmxEdge(0.7, -0.6, 0.5), fmxEdge(0.05, -1, 9.2));
  b.aux.set(0, 0, WH_GLOW);
  for (let k = 0; k < 8; k++) { const p = fmxEdge((k + 0.5) / 8, 0.4, 0.75); b.lathe("fmxBall", FMX_BALL, p[0], p[1] - 0.55, p[2], 0.5, 1.1, FMX_KNIT[k % 3], 5); }
  b.aux.set(0, 0, -1);
  // the ball of yarn, wound in bands, and its loose end
  const Y = [-38, 2.4, 4.8];
  b.lathe("fmxYarn", [[0, 0], [0.6, 0.1], [0.92, 0.3], [1, 0.5], [0.92, 0.7], [0.6, 0.9], [0, 1]], Y[0], Y[1] - 2.5, Y[2], 2.5, 5, WH_ACCENT.tangerine, 10);
  for (const [rx, rz] of [[0.5, 0.3], [-0.7, 0.9]]) {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, rz)), v = new THREE.Vector3();
    const ring = Array.from({ length: 11 }, (_, k): WhP3 => { v.set(Math.cos(k * Math.PI / 5) * 2.5, 0, Math.sin(k * Math.PI / 5) * 2.5).applyQuaternion(q); return [v.x + Y[0], v.y + Y[1], v.z + Y[2]]; });
    fmxTube(b, ring, () => 0.24, () => 0.24, () => WH_BODY.butter, 3);
  }
  fmxTube(b, fmxCurve([[Y[0] - 1.6, 0.5, Y[2] + 1.4], [Y[0] - 3.4, 0.2, Y[2] + 1.6], [Y[0] - 4.6, 0.2, Y[2] - 0.4], fmxEdge(0, 0.5, 0.6)], 8), () => 0.22, () => 0.22, () => WH_ACCENT.tangerine, 3);
}
function fmxTailTip(b: Batch) { const o = FMX_TAIL_CUT - 1, w = (i: number) => fmxTailR(i) * (i === o ? 0.94 : 1); fmxTube(b, FMX_TAIL, w, w, fmxTailCol, 8, o); }

// ---- the ground it covers ----
// (These circles, [x, z, radius] in its own frame, hold everything of it that comes lower than 3.5 m.)
const FMX_GROUND = [[-20, -4, 12.5], [-8, -3, 13], [6, -3, 13], [17, 1, 12], [28, 12, 7.9], [15.5, 16.4, 6.4], [19, -13, 6.5], [23, -4, 9], [-22, -8, 10.5], [-10, -8, 10.5], [4, -7, 9], [-29, 7.5, 5.5], [-28, 12, 4.8], [-22, 14, 4.2], [-15, 14, 4.2], [-8, 14, 4.2], [-2.5, 13, 5.4], [-31, -5, 7], [-37.5, -3.5, 6], [-42, -1.5, 6], [-38, 4.8, 4.9]];
// flummoxGround gives those circles and one round each lantern, for a meadow at (x, z) turned by `rot`.
export function flummoxGround(x = 0, z = 0, rot = 0): { x: number; z: number; r: number }[] {
  return [...FMX_GROUND, ...FMX_LANTERNS.map((p) => [...p, 0.9])].map(([px, pz, r]) => { const [mx, mz] = fmxLay(px, pz, FMX_LIE), [wx, wz] = fmxLay(mx, mz, { x, z, turn: rot }); return { x: wx, z: wz, r }; });
}

// flummoxBreath is how full of breath it is (0 to 1) at time t. It breathes in for 3.6 s, out for 4.6 s and rests for 1.8 s.
const FMX_BREATH = 10;
function flummoxBreath(t: number) { const u = (((t % FMX_BREATH) + FMX_BREATH) % FMX_BREATH) / FMX_BREATH; return u < 0.36 ? fmxEase(u / 0.36) : 1 - fmxEase((u - 0.36) / 0.46); }

// FlummoxFx builds it (place) and poses it from the scene's time alone (update). `mat` is the moving parts' material and `lit`
// the still ones', the facade material if their lamps are to glow. With `lit` null the still parts are left for a chunk to draw.
// Everything repeats after 60 s: an ear's twitch comes every two breaths and the tail's curl every three.
export class FlummoxFx {
  readonly group = new THREE.Group();
  private body: THREE.Mesh | null = null; private ear: THREE.Mesh | null = null; private tail: THREE.Mesh | null = null;
  private ep = new THREE.Vector3(...FMX_EAR[FMX_EAR_CUT]); private tp = new THREE.Vector3(...FMX_TAIL[FMX_TAIL_CUT]);
  private ea = new THREE.Vector3();
  constructor(world: THREE.Object3D, private readonly mat: THREE.Material, private readonly lit: THREE.Material | null = mat) { world.add(this.group); }
  clear() { for (const o of [...this.group.children]) { this.group.remove(o); if (o instanceof THREE.Mesh) o.geometry.dispose(); } this.body = this.ear = this.tail = null; }
  place(x: number, z: number, rot = 0, baseY = 0) {
    this.clear(); const [px, pz] = fmxLay(FMX_LIE.x, FMX_LIE.z, { x, z, turn: rot }); this.group.position.set(px, baseY, pz); this.group.rotation.y = rot + FMX_LIE.turn;
    const piece = (make: (b: Batch) => void, mat: THREE.Material, at?: THREE.Vector3) => { const b = new Batch(); make(b); const m = b.build(mat)!; if (at) { m.geometry.translate(-at.x, -at.y, -at.z); m.position.copy(at); } this.group.add(m); return m; };
    this.body = piece((b) => { fmxBody(b); fmxEars(b); fmxCloth(b, fmxClothGrid().slice(0, FMX_CLOTH_SPLIT + 1), 0); }, this.mat);
    this.ear = piece(fmxEarTip, this.mat, this.ep); this.tail = piece(fmxTailTip, this.mat, this.tp);
    if (this.lit) piece(fmxStill, this.lit);
    this.update(0);
  }
  // Lays it down in a city whose contents have a `flummox`, at that recipe's frame. (Its still parts are the recipe's own, below.)
  find(plan: CityPlan) {
    for (const rows of plan.contents?.blocks.values() ?? []) for (const r of rows) if (r.k === "flummox" && r.at) { this.place(r.at[0], r.at[1], r.at[2], CURB_H); return; }
    this.clear();
  }
  update(t: number) {
    if (!this.body || !this.ear || !this.tail) return;
    const k = flummoxBreath(t), up = 1 + 0.045 * k, wide = 1 + 0.015 * k, long = 1 + 0.005 * k;
    // (It is scaled about the ground under its middle, so what touches the grass stays on it.)
    this.body.scale.set(long, up, wide);
    // (The ear goes with the head it hangs from. Its tip flicks twice at the end of every second breath.)
    const w = (n: number) => { const p = FMX_BREATH * n; return ((t % p) + p) % p; };
    this.ear.position.set(this.ep.x * long, this.ep.y * up, this.ep.z * wide);
    const e = w(2) - 8.2, flick = e > 0 && e < 1.4 ? Math.sin(e / 1.4 * Math.PI) * Math.sin(e / 1.4 * Math.PI * 2) ** 2 : 0;
    this.ear.quaternion.setFromAxisAngle(this.ea.set(-FMX_OUT[1], 0, FMX_OUT[0]), 0.75 * flick);
    this.tail.rotation.z = 0.09 * Math.sin(w(3) / (FMX_BREATH * 3) * Math.PI * 2);
  }
}
DRAW.flummox = (_R, _g, s) => { const n0 = s.mark(); flummoxStill(s); s.liftFrom(n0, CURB_H); };
