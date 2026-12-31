// A horse, for everything horse-drawn in the Victorian city: the carriages the trucks become there
// (truck.ts carriage) and its traffic (city-victorian/victorian-vehicles.ts). A horse is HORSE_PARTS
// parts, each built once (horseParts) and placed every frame by a matrix (poseHorse), so a
// city's traffic can draw a part of every horse of a kind as one instanced mesh. Its pose comes from
// how far it has come (odo), how fast it goes (v), the time (t) and a number of its own (seed),
// alone, so scrubbing replays it: a walk, a trot and a longer trot as it goes faster, a gallop at
// a motor's speeds, and standing, a horse shifts its weight, swishes its tail and tosses its head
// now and then.
//
// The horse's frame: +x forward, y up, z to its right; the origin on the ground under its withers
// (the top of its shoulders), where a collar's traces or a shaft's tug are hitched. Units are metres.
//
// The body is lofted from elliptical rings along its length (loft.ts ringLoft), flat-shaded like the rest of the
// scene. It wears a carriage horse's harness: a collar and hames, a cart saddle with its girth and
// tugs, a crupper and breeching, and a bridle with blinkers, its reins run back to the hames; a
// ridden horse wears a bridle and girth alone (HorseLook ridden). Each
// leg is two parts, the upper hung from its elbow or stifle and the lower from its knee or hock,
// set by two-bone inverse kinematics on each hoof's place. The elbow or stifle itself swings about
// a pivot above it (the top of the shoulder blade, the hip) as the leg swings, and the lower part
// stretches a little where a fetlock would give, which together keep a hoof planted through the
// stride.
//
// The hindquarters deform with the hind legs. Each thigh is lofted with its gaskin in one piece,
// and that piece, with the breeching on it, is cut along a lattice of lines in the side view into
// pieces that each move by an affine map: the croup stays with the body, the thigh shears as the
// stifle swings, and the hamstrings stretch to the gaskin (the lattice: hsH). An affine map is
// all a part's matrix holds, so the instanced meshes draw a deforming hindquarter as they draw any
// rigid part, and neighbouring pieces meet exactly.
import * as THREE from "three@0.187.0";
import { Batch } from "./geom.ts";
import { ringLoft } from "./loft.ts";
import type { LoftRing } from "./loft.ts";

// The parts: body (with the collar and saddle, and the croup), neck and head, tail, then the four
// upper legs (fore left, fore right, hind left, hind right: a hind one is a gaskin), the four lower
// legs in the same order, and each side's (left, right) thigh, hamstrings, and upper and lower
// stifle's front.
export const HORSE_PARTS = 19;
export interface HorseState { odo: number; v: number; t: number; seed: number }
// A coat (the body's colour), its mane, tail and lower legs' colour, and its harness's. A `ridden`
// horse wears only a bridle without blinkers and a girth (its rider's part carries the saddle).
export interface HorseLook { coat: number; mane: number; harness: number; ridden?: boolean }
export const HORSE_COATS: readonly HorseLook[] = [
  { coat: 0x6a3e24, mane: 0x241812, harness: 0x1a1412 },   // bay
  { coat: 0x3a2618, mane: 0x16100c, harness: 0x1a1412 },   // dark brown
  { coat: 0x9a6a3a, mane: 0x4a2e1a, harness: 0x1a1412 },   // chestnut
  { coat: 0x8a8a86, mane: 0x3a3a3a, harness: 0x1a1412 },   // grey
  { coat: 0x1c1a1a, mane: 0x0e0c0c, harness: 0x3a1a12 },   // black
];
const hsBRASS = 0xc09a3e, hsHOOF = 0x2a2420, hsEYE = 0x0a0808;

// ---- the legs' skeleton ------------------------------------------------------------------------
// Each leg's top joint in the horse's frame (an elbow before, a stifle behind), its upper and lower
// bones' lengths, and where its hoof stands at rest. Legs are in part order (FL, FR, HL, HR).
// `p` is the pivot the elbow or stifle swings about with the leg (the top of the shoulder blade, the
// hip joint), from the elbow or stifle.
interface hsLegSpec { fore: boolean; x: number; y: number; z: number; a: number; b: number; hoof: number; p: [number, number] }
const hsLEGS: hsLegSpec[] = [
  { fore: true, x: 0.3, y: 0.98, z: -0.155, a: 0.49, b: 0.51, hoof: 0.32, p: [0, 0.6] },
  { fore: true, x: 0.3, y: 0.98, z: 0.155, a: 0.49, b: 0.51, hoof: 0.32, p: [0, 0.6] },
  { fore: false, x: -0.89, y: 0.98, z: -0.16, a: 0.5, b: 0.58, hoof: -1.16, p: [-0.2, 0.24] },
  { fore: false, x: -0.89, y: 0.98, z: 0.16, a: 0.5, b: 0.58, hoof: -1.16, p: [-0.2, 0.24] },
];
// How far an elbow or stifle follows its leg's swing about the pivot: a third of the way for an
// elbow, so it moves little enough that the shoulders the body carries still cover it, and half for
// a stifle, which the hindquarters' lattice follows (hsH); the lower part's stretch (poseHorse)
// makes up the reach.
const hsSWING = 0.35, hsSWING_HIND = 0.5;
const hsNECK: [number, number] = [0.3, 1.42];   // the neck's pivot (it nods and tosses about it)
const hsTAIL: [number, number] = [-1.3, 1.48];   // the tail's root

// ---- geometry helpers ----------------------------------------------------------------------------
type hsV3 = [number, number, number];
// A thin straight strap or rod from A to B, `w` across and `t` thick (a box along it).
function hsRod(b: Batch, A: hsV3, B: hsV3, w: number, t: number, color: number) {
  const dx = B[0] - A[0], dy = B[1] - A[1], dz = B[2] - A[2], len = Math.hypot(dx, dy, dz) || 1e-3;
  const rz = Math.asin(THREE.MathUtils.clamp(dy / len, -1, 1)), ry = Math.atan2(-dz, dx);
  b.boxR((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2, len, t, w, color, 0, ry, rz);
}
// The body's cross-section at x: its middle's height, half width and half height (the rings the
// barrel is lofted from, hsBODY, read between). Behind the flank it is the croup alone, narrowing
// below to the inside of the thighs, which hsTHIGH gives.
const hsBODY: [number, number, number, number][] = [
  [0.52, 1.17, 0.12, 0.15], [0.45, 1.2, 0.21, 0.26], [0.32, 1.25, 0.27, 0.36], [0.1, 1.27, 0.3, 0.36], [-0.15, 1.26, 0.31, 0.34],
  [-0.45, 1.25, 0.315, 0.32], [-0.75, 1.3, 0.29, 0.3],
  [-0.92, 1.34, 0.27, 0.27], [-1.06, 1.355, 0.24, 0.245], [-1.18, 1.36, 0.2, 0.2], [-1.28, 1.37, 0.13, 0.13], [-1.34, 1.37, 0.07, 0.08], [-1.37, 1.36, 0.03, 0.03],
];
function hsBodyAt(x: number): [number, number, number] {
  for (let i = 0; i + 1 < hsBODY.length; i++) {
    const p = hsBODY[i], q = hsBODY[i + 1];
    if (x <= p[0] && x >= q[0]) { const f = (p[0] - x) / (p[0] - q[0]); return [p[1] + (q[1] - p[1]) * f, p[2] + (q[2] - p[2]) * f, p[3] + (q[3] - p[3]) * f]; }
  }
  const e = x > hsBODY[0][0] ? hsBODY[0] : hsBODY[hsBODY.length - 1];
  return [e[1], e[2], e[3]];
}
// A strap round the barrel at x, `w` wide along it, standing `out` off the coat; `from` and `to`
// (radians round the ring, 0 at the right side, up positive) give how much of the ring it covers.
function hsBand(b: Batch, x: number, w: number, color: number, from = -Math.PI, to = Math.PI, out = 0.014) {
  const [yc, hw, hh] = hsBodyAt(x), n = 14;
  for (let k = 0; k < n; k++) {
    const a0 = from + (to - from) * k / n, a1 = from + (to - from) * (k + 1) / n;
    const P = (a: number): hsV3 => [x, yc + (hh + out) * Math.sin(a), (hw + out) * Math.cos(a)];
    hsRod(b, P(a0), P(a1), w, 0.02, color);
  }
}
// The barrel's top line (y) at x, and its side (z) at a height.
const hsTopAt = (x: number) => { const [yc, , hh] = hsBodyAt(x); return yc + hh; };
const hsSideAt = (x: number, y: number) => { const [yc, hw, hh] = hsBodyAt(x); const s = THREE.MathUtils.clamp((y - yc) / hh, -1, 1); return hw * Math.sqrt(1 - s * s); };

// ---- the hindquarters ------------------------------------------------------------------------------
// Each hind leg's thigh and gaskin are one loft per side (hsTHIGH), from inside the croup down to
// the hock: the thigh's broad mass with the buttock behind it and the stifle in front, then the
// gaskin narrowing to the hock. Its rings (middle x, y, z, half width across, half depth along the
// body) are the right leg's, from the top down; the left leg's mirror them. The last ring is the
// cannon's top ring's size and is put round the hock joint where the legs stand at rest (hsHind), so
// the gaskin and cannon meet on the joint the lower part turns about.
const hsTHIGH: LoftRing[] = [
  [-1.0, 1.48, 0.1, 0.1, 0.2], [-1.04, 1.32, 0.145, 0.145, 0.29], [-1.05, 1.12, 0.15, 0.155, 0.28], [-1.03, 0.98, 0.165, 0.14, 0.235],
  [-1.06, 0.9, 0.17, 0.12, 0.2], [-1.1, 0.82, 0.175, 0.095, 0.16], [-1.16, 0.71, 0.175, 0.07, 0.1], [-1.22, 0.62, 0.165, 0.058, 0.075], [-1.19, 0.56, 0.16, 0.05, 0.062],
];
// The right thigh's ring at height y, read between hsTHIGH's (null above or below it).
function hsThighRing(y: number): LoftRing | null {
  for (let i = 0; i + 1 < hsTHIGH.length; i++) {
    const p = hsTHIGH[i], q = hsTHIGH[i + 1];
    if (y > p[1] || y < q[1]) continue;
    const f = (p[1] - y) / (p[1] - q[1]), m = (j: number) => p[j] + (q[j] - p[j]) * f;
    return [m(0), y, m(2), m(3), m(4)];
  }
  return null;
}
// The coat's outside (z) at (x, y): the barrel's or the right thigh's, whichever stands further out.
function hsOuterAt(x: number, y: number) {
  const r = hsThighRing(y), u = r ? (x - r[0]) / r[4] : 1;
  return Math.max(hsSideAt(x, y), r && Math.abs(u) < 1 ? r[2] + r[3] * Math.sqrt(1 - u * u) : 0);
}

// The hindquarters deform with the legs by a lattice of points in the side view (x, y): the coat
// between them moves as they do, each triangle of the lattice by an affine map of its own, so
// neighbouring pieces meet exactly along the edge they share. The point of hip (hsH) and the point
// of buttock (hsB) are the pelvis's and stay with the body, so the croup above the line through
// them is the body's and never moves. The stifle (the hind leg's joint in hsLEGS) goes with the
// thigh bone, and hsK and hsQ, behind and below the stifle, go with the gaskin. Below the croup,
// the lattice is a fan of wedges about the stifle, each between two of its points and moving as
// they do: the thigh (hsH, hsB), which shears as the stifle swings; the hamstrings (hsB, hsK),
// which stretch and turn with the hock; the gaskin (hsK, hsQ), a rigid part; and the stifle's front
// (hsQ round to hsH), which the flank's fold stretches over. Both ends of the gaskin's edges move
// with the gaskin, so the parts either side of it meet it exactly.
const hsH: [number, number] = [-0.7, 1.45], hsB: [number, number] = [-1.45, 1.1], hsK: [number, number] = [-1.36, 0.8], hsQ: [number, number] = [-0.89, 0.72];
// The stifle's front is two wedges, either side of hsM on the line halving it. hsM turns about the
// stifle by the mean of its edges' turns and keeps its distance (poseHorse), so the stifle's
// front stays the size it is: one affine map across both edges would stretch the coat between
// them out to twice its distance from the stifle as the leg swings.
const hsM: [number, number] = (() => {
  const S = [hsLEGS[2].x, hsLEGS[2].y], a = Math.atan2(hsH[1] - S[1], hsH[0] - S[0]), b = Math.atan2(hsQ[1] - S[1], hsQ[0] - S[0]), m = (a + b) / 2;
  return [S[0] + 0.3 * Math.cos(m), S[1] + 0.3 * Math.sin(m)];
})();

// A triangle soup in the horse's frame, which stands in for a Batch for ringLoft: each triangle has
// its colour and a hint of which way is out.
interface hsTri { p: hsV3[]; c: number; f: hsV3 }
class hsSoup {
  t: hsTri[] = [];
  tri(ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number, c: number, f: hsV3) {
    this.t.push({ p: [[ax, ay, az], [bx, by, bz], [cx, cy, cz]], c, f: [f[0], f[1], f[2]] });
  }
  // A strap from A to B lying flat on the coat, whose outward direction there is `out`: `w` wide
  // along the coat and `t` thick off it.
  rod(A: hsV3, B: hsV3, w: number, t: number, c: number, out: hsV3) {
    const d = new THREE.Vector3(B[0] - A[0], B[1] - A[1], B[2] - A[2]).normalize();
    const e2 = new THREE.Vector3(...out);
    e2.addScaledVector(d, -e2.dot(d)).normalize();
    const e1 = new THREE.Vector3().crossVectors(d, e2).normalize();
    const P = (e: hsV3, i: number, j: number): hsV3 => [e[0] + (i * e1.x * w + j * e2.x * t) / 2, e[1] + (i * e1.y * w + j * e2.y * t) / 2, e[2] + (i * e1.z * w + j * e2.z * t) / 2];
    const quad = (a: hsV3, b: hsV3, q: hsV3, r: hsV3, f: hsV3) => { this.t.push({ p: [a, b, q], c, f }, { p: [a, q, r], c, f }); };
    const s: [number, number][] = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
    for (let k = 0; k < 4; k++) {
      const [i0, j0] = s[k], [i1, j1] = s[(k + 1) % 4], n = (i0 + i1) / 2, m = (j0 + j1) / 2;
      quad(P(A, i0, j0), P(B, i0, j0), P(B, i1, j1), P(A, i1, j1), [n * e1.x + m * e2.x, n * e1.y + m * e2.y, n * e1.z + m * e2.z]);
    }
    quad(P(A, 1, 1), P(A, -1, 1), P(A, -1, -1), P(A, 1, -1), [-d.x, -d.y, -d.z]);
    quad(P(B, 1, 1), P(B, -1, 1), P(B, -1, -1), P(B, 1, -1), [d.x, d.y, d.z]);
  }
}
// hsCut splits a polygon where g (linear in a point) changes sign: its part where g >= 0, and the rest.
function hsCut(P: hsV3[], g: (p: hsV3) => number): [hsV3[], hsV3[]] {
  const a: hsV3[] = [], b: hsV3[] = [];
  for (let i = 0; i < P.length; i++) {
    const p = P[i], q = P[(i + 1) % P.length], gp = g(p), gq = g(q);
    (gp >= 0 ? a : b).push(p);
    if ((gp >= 0) !== (gq >= 0)) {
      const f = gp / (gp - gq), r: hsV3 = [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f, p[2] + (q[2] - p[2]) * f];
      a.push(r); b.push(r);
    }
  }
  return [a, b];
}
// The side of the line through P and Q in the side view a point is on: positive on ref's side.
function hsLine(P: readonly number[], Q: readonly number[], ref: readonly number[]) {
  const ux = Q[0] - P[0], uy = Q[1] - P[1], s = Math.sign(ux * (ref[1] - P[1]) - uy * (ref[0] - P[0]));
  return (p: hsV3) => s * (ux * (p[1] - P[1]) - uy * (p[0] - P[0]));
}
// The hindquarters' pieces: the body's (above the pelvis's line, both sides), and each side's
// (left, right) thigh, hamstrings, gaskin and stifle's front (its upper and lower wedges), in the
// horse's frame.
interface hsPieces { body: hsTri[]; thigh: hsTri[][]; ham: hsTri[][]; gaskin: hsTri[][]; front: hsTri[][]; frontLow: hsTri[][] }
function hsSplit(tris: hsTri[]): hsPieces {
  const S = [hsLEGS[2].x, hsLEGS[2].y];
  const out: hsPieces = { body: [], thigh: [[], []], ham: [[], []], gaskin: [[], []], front: [[], []], frontLow: [[], []] };
  // (Each line through the stifle halves what is left of the fan, keeping its wedges whole.)
  const gHB = hsLine(hsH, hsB, [-1, 2]), gSH = hsLine(S, hsH, hsB), gSB = hsLine(S, hsB, [-1, 2]), gSK = hsLine(S, hsK, hsB), gSQ = hsLine(S, hsQ, [0, S[1]]), gSM = hsLine(S, hsM, hsH);
  const put = (to: hsTri[], P: hsV3[], t: hsTri) => {
    for (let i = 1; i + 1 < P.length; i++) {
      const A = P[0], B = P[i], C = P[i + 1];
      const n = new THREE.Vector3(B[0] - A[0], B[1] - A[1], B[2] - A[2]).cross(new THREE.Vector3(C[0] - A[0], C[1] - A[1], C[2] - A[2]));
      if (n.lengthSq() > 1e-12) to.push({ p: [A, B, C], c: t.c, f: t.f });
    }
  };
  for (const t of tris) {
    const [R, L] = hsCut(t.p, (p) => p[2]);
    [L, R].forEach((P, side) => {
      if (P.length < 3) return;
      const [up, low] = hsCut(P, gHB);
      if (up.length >= 3) put(out.body, up, t);
      if (low.length < 3) return;
      const [back, fore] = hsCut(low, gSH);
      if (back.length >= 3) {
        const [th, rest] = hsCut(back, gSB);
        if (th.length >= 3) put(out.thigh[side], th, t);
        if (rest.length >= 3) {
          const [hm, gk] = hsCut(rest, gSK);
          if (hm.length >= 3) put(out.ham[side], hm, t);
          if (gk.length >= 3) put(out.gaskin[side], gk, t);
        }
      }
      if (fore.length >= 3) {
        const [fr, gk] = hsCut(fore, gSQ);
        if (fr.length >= 3) {
          const [hi, lo] = hsCut(fr, gSM);
          if (hi.length >= 3) put(out.front[side], hi, t);
          if (lo.length >= 3) put(out.frontLow[side], lo, t);
        }
        if (gk.length >= 3) put(out.gaskin[side], gk, t);
      }
    });
  }
  return out;
}
// hsEmit writes triangles into a part, put into its frame by m (the inverse of its rest place) if given.
function hsEmit(b: Batch, tris: hsTri[], m?: THREE.Matrix4) {
  const v = new THREE.Vector3(), q: number[] = [], f = new THREE.Vector3();
  for (const t of tris) {
    q.length = 0;
    for (const p of t.p) { v.set(p[0], p[1], p[2]); if (m) v.applyMatrix4(m); q.push(v.x, v.y, v.z); }
    f.set(t.f[0], t.f[1], t.f[2]); if (m) f.transformDirection(m);
    b.tri(q[0], q[1], q[2], q[3], q[4], q[5], q[6], q[7], q[8], t.c, [f.x, f.y, f.z]);
  }
}
// The hindquarters of a look, in pieces: the thighs and gaskins, and a carriage horse's breeching
// round the buttocks with its hip straps up over the croup, which deform with the thighs.
function hsHind(look: HorseLook): hsPieces {
  const s = new hsSoup(), sb = s as unknown as Batch;
  const R = hsRestPose();
  for (const z of [-1, 1]) {
    const rings = hsTHIGH.map(([x, y, zz, w, h]) => [x, y, z * zz, w, h] as LoftRing), j = R.hock[z < 0 ? 0 : 1], last = rings[rings.length - 1];
    last[0] = j[0]; last[1] = j[1] - 0.035; last[2] = hsLEGS[z < 0 ? 2 : 3].z;
    ringLoft(sb, rings, 12, look.coat);
  }
  if (!look.ridden) {
    const H = look.harness, by = 1.05, o = 0.014, r = hsThighRing(by)!, ends: hsV3[] = [];
    for (const z of [-1, 1]) {
      // (The breeching runs from the thigh's middle back round the buttock to the crease between
      // them, and across it to the other side.)
      const pts: hsV3[] = [[-0.9, by, z * (hsOuterAt(-0.9, by) + o)]];
      for (let a = 0; a <= 125; a += 12.5) { const t = a * Math.PI / 180; pts.push([r[0] - (r[4] + o) * Math.sin(t), by, z * (r[2] + (r[3] + o) * Math.cos(t))]); }
      for (let q = 0; q + 1 < pts.length; q++) {
        const mx = (pts[q][0] + pts[q + 1][0]) / 2, mz = (pts[q][2] + pts[q + 1][2]) / 2;
        s.rod(pts[q], pts[q + 1], 0.07, 0.016, H, [(mx - r[0]) / r[4], 0, (mz - z * r[2]) / r[3]]);
      }
      ends.push(pts[pts.length - 1]);
      for (const x of [-0.98, -1.16]) {   // (a hip strap, up the side to the croup)
        const top = hsTopAt(x), [yc] = hsBodyAt(x), up: hsV3[] = [];
        for (const f of [0, 0.25, 0.5, 0.7, 0.85, 0.95]) { const y = by + (top - by) * f; up.push([x, y, z * (hsOuterAt(x, y) + o)]); }
        up.push([x, top + 0.012, 0]);
        for (let q = 0; q + 1 < up.length; q++) s.rod(up[q], up[q + 1], 0.04, 0.016, H, [0, Math.max(0, (up[q][1] + up[q + 1][1]) / 2 - yc), (up[q][2] + up[q + 1][2]) / 2]);
      }
    }
    s.rod(ends[0], ends[1], 0.07, 0.016, H, [-1, 0, 0]);
  }
  return hsSplit(s.t);
}

// ---- the head ------------------------------------------------------------------------------------
// The head is built in its own coordinates from the poll: s down its line toward the muzzle (hsHU),
// o square to it out of the face (hsHN) and z across. hsHeadP turns them into the neck part's frame.
const hsHU: [number, number] = [0.47, -0.883], hsHN: [number, number] = [0.883, 0.47], hsPOLL: [number, number] = [0.715, 2.085];
const hsHeadP = (s: number, o: number, z: number): hsV3 => [hsPOLL[0] - hsNECK[0] + hsHU[0] * s + hsHN[0] * o, hsPOLL[1] - hsNECK[1] + hsHU[1] * s + hsHN[1] * o, z];
// The head's sections, 0.62 m from poll to lips. Each is an octagon, given by s and the four
// corners (o, half width) of its right half: the edge of the flat face, the cheekbone, the side of
// the jaw and the jaw's lower edge. The face runs straight from the forehead to the nose. The head
// is widest at the eyes, nearly a third of the way down, and deepest just below them at the jowl, whose
// round edge stands clear of the throat. Below the jowl it narrows quickly to the bars of the jaw,
// then swells a little at the nostrils and slopes off to the lips.
type hsSec = [s: number, face: [number, number], cheek: [number, number], jaw: [number, number], under: [number, number]];
const hsHEAD: hsSec[] = [
  [-0.02, [-0.05, 0.035], [-0.075, 0.06], [-0.12, 0.06], [-0.15, 0.04]],
  [0.08, [-0.012, 0.055], [-0.045, 0.085], [-0.13, 0.085], [-0.19, 0.05]],
  [0.17, [0, 0.07], [-0.037, 0.108], [-0.15, 0.1], [-0.228, 0.055]],
  [0.25, [0, 0.055], [-0.05, 0.096], [-0.16, 0.102], [-0.238, 0.06]],
  [0.33, [-0.002, 0.044], [-0.055, 0.074], [-0.145, 0.086], [-0.2, 0.05]],
  [0.4, [-0.005, 0.038], [-0.055, 0.058], [-0.11, 0.056], [-0.142, 0.034]],
  [0.49, [-0.007, 0.036], [-0.045, 0.057], [-0.095, 0.052], [-0.13, 0.034]],
  [0.55, [-0.012, 0.04], [-0.047, 0.066], [-0.1, 0.056], [-0.135, 0.035]],
  [0.605, [-0.03, 0.032], [-0.055, 0.052], [-0.093, 0.046], [-0.12, 0.028]],
];
const hsMUZZLE = 6;   // the first band of the head's loft that is the muzzle, in the darker colour
// A triangle faced away from the point m.
function hsAway(b: Batch, A: hsV3, B: hsV3, C: hsV3, m: hsV3, color: number) {
  b.tri(...A, ...B, ...C, color, [(A[0] + B[0] + C[0]) / 3 - m[0], (A[1] + B[1] + C[1]) / 3 - m[1], (A[2] + B[2] + C[2]) / 3 - m[2]]);
}
// hsHead lofts the sections and caps both ends; `color` gives each band's colour.
function hsHead(b: Batch, color: (band: number) => number) {
  const n = hsHEAD.length;
  const rings = hsHEAD.map(([s, ...c]) => [...c.map(([o, w]) => hsHeadP(s, o, w)), ...c.map(([o, w]) => hsHeadP(s, o, -w)).reverse()]);
  const mid = hsHEAD.map(([s, f, , , u]) => hsHeadP(s, (f[0] + u[0]) / 2, 0));
  for (let i = 0; i + 1 < n; i++) for (let j = 0; j < 8; j++) {
    const k = (j + 1) % 8, R = rings[i], S = rings[i + 1], m: hsV3 = [(mid[i][0] + mid[i + 1][0]) / 2, (mid[i][1] + mid[i + 1][1]) / 2, 0];
    hsAway(b, R[j], S[j], S[k], m, color(i)); hsAway(b, R[j], S[k], R[k], m, color(i));
  }
  // (A cap faces away from its neighbour section.)
  for (const [i, o] of [[0, 1], [n - 1, n - 2]]) for (let j = 1; j < 7; j++) hsAway(b, rings[i][0], rings[i][j], rings[i][j + 1], mid[o], color(Math.min(i, n - 2)));
}
// The place on the head's skin at s and u, on the side `side` (±1), and the way out of it there. u
// counts the section's corners from the face's edge (0) to the jaw's lower edge (3), and the place
// stands `lift` off the skin.
function hsSkin(s: number, u: number, side: number, lift: number): { p: hsV3; n: hsV3 } {
  let i = 0;
  while (i + 2 < hsHEAD.length && s > hsHEAD[i + 1][0]) i++;
  const P = hsHEAD[i], Q = hsHEAD[i + 1], f = (s - P[0]) / (Q[0] - P[0]);
  const at = (v: number): [number, number] => {
    const k = Math.min(2, Math.floor(v)), g = v - k, c = (h: hsSec, a: 0 | 1) => { const p = h[k + 1] as [number, number], q = h[k + 2] as [number, number]; return p[a] + (q[a] - p[a]) * g; };
    return [c(P, 0) + (c(Q, 0) - c(P, 0)) * f, c(P, 1) + (c(Q, 1) - c(P, 1)) * f];
  };
  const [o, w] = at(u), [o0, w0] = at(Math.max(0, u - 0.3)), [o1, w1] = at(Math.min(3, u + 0.3)), l = Math.hypot(o1 - o0, w1 - w0);
  const no = (w1 - w0) / l, nw = (o0 - o1) / l;
  return { p: hsHeadP(s, o + no * lift, side * (w + nw * lift)), n: [hsHN[0] * no, hsHN[1] * no, side * nw] };
}
// A pricked ear on the side `side`: a leaf standing on the corner of the poll, widest two fifths of
// the way up, its tip turned in, and its hollow (coloured `inn`) toward the front.
function hsEar(b: Batch, side: number, out: number, inn: number) {
  const [x, y] = hsHeadP(-0.005, -0.075, 0), P = (dx: number, dy: number, dz: number): hsV3 => [x + dx, y + dy, side * (0.046 + dz)];
  const root = [P(0.022, -0.02, 0), P(0, -0.02, 0.022), P(-0.025, -0.02, 0), P(0, -0.02, -0.02)];
  const wide = [P(0.022, 0.06, 0.008), P(0.012, 0.06, 0.042), P(-0.022, 0.06, 0.012), P(0.006, 0.06, -0.02)], tip = P(0.035, 0.162, 0.004), m = P(0, 0.05, 0.01);
  for (let j = 0; j < 4; j++) {
    const k = (j + 1) % 4, c = j === 0 || j === 3 ? inn : out;
    hsAway(b, root[j], wide[j], wide[k], m, c); hsAway(b, root[j], wide[k], root[k], m, c); hsAway(b, wide[j], tip, wide[k], m, c);
  }
}

// The parts' builders, in their own frames (each leg hangs from its elbow, stifle, knee or hock at
// the origin, down its own -y; the neck and head turn about hsNECK, the tail about hsTAIL).
export function horseParts(look: HorseLook): ((b: Batch) => void)[] {
  const coat = look.coat, dark = new THREE.Color(coat).multiplyScalar(0.6).getHex(), H = look.harness, hind = hsHind(look), rest = hsRestPose();
  const body = (b: Batch) => {
    ringLoft(b, hsBODY.map(([x, y, w, h]) => [x, y, 0, w, h] as LoftRing), 12, coat);
    hsEmit(b, hind.body);
    // Shoulders, standing out of the barrel's sides and down to the elbows.
    for (const z of [-1, 1]) ringLoft(b, [[0.2, 1.5, z * 0.17, 0.1, 0.1], [0.36, 1.2, z * 0.2, 0.11, 0.16], [0.32, 0.98, z * 0.17, 0.085, 0.1]], 8, coat);
    if (look.ridden) { hsBand(b, -0.3, 0.07, H, -Math.PI - 0.5, 0.5); return; }
    // The collar, round the neck's foot in front of the shoulders and leaning back, its hames up
    // its sides to brass tips, and a terret on top for the reins.
    const cx = 0.44, cy = 1.47, ux = -0.78, uy = 0.63, ra = 0.215, rb = 0.36, n = 14;
    const cp = (a: number, o: number): hsV3 => [cx + ux * (rb + o) * Math.sin(a), cy + uy * (rb + o) * Math.sin(a), (ra + o) * Math.cos(a)];
    for (let k = 0; k < n; k++) {
      const a0 = (k / n) * Math.PI * 2, a1 = ((k + 1) / n) * Math.PI * 2;
      hsRod(b, cp(a0, 0), cp(a1, 0), 0.11, 0.09, H);
      hsRod(b, cp(a0, 0.05), cp(a1, 0.05), 0.04, 0.03, 0x2a2018);
    }
    for (const z of [-1, 1]) {
      const A: hsV3 = [cx - ux * rb * 0.6, cy - uy * rb * 0.6, z * (ra + 0.05)], B: hsV3 = [cx + ux * rb * 0.75, cy + uy * rb * 0.75, z * (ra * 0.55 + 0.05)];
      hsRod(b, A, B, 0.035, 0.03, H);
      b.ico(B[0] + ux * 0.07, B[1] + uy * 0.07, z * ra * 0.45, 0.03, hsBRASS);
      b.box(cx + 0.02, cy - 0.06, z * (ra + 0.07), 0.06, 0.06, 0.03, hsBRASS);   // (the hame tug, where the traces hook on)
    }
    b.cyl(cx + ux * (rb + 0.06), cy + uy * (rb + 0.06), 0, 0.035, 0.015, hsBRASS, 8, Math.PI / 2);
    // The cart saddle over the back, its girth round the barrel, a shaft's tug either side, and
    // its terrets.
    const sx = -0.16, st = hsTopAt(sx);
    b.boxR(sx, st + 0.01, 0, 0.24, 0.05, 0.26, H, 0, 0, 0);
    for (const z of [-1, 1]) b.boxR(sx, st - 0.06, z * 0.17, 0.22, 0.16, 0.04, H, z * 0.7, 0, 0);
    hsBand(b, sx, 0.08, H);
    for (const z of [-1, 1]) {
      b.box(sx, 1.12, z * (hsSideAt(sx, 1.12) + 0.04), 0.14, 0.09, 0.04, H);
      b.cyl(sx, st + 0.06, z * 0.08, 0.025, 0.012, hsBRASS, 8, 0, 0, Math.PI / 2);
    }
    // The crupper along the spine to the tail (the breeching is the hindquarters': hsHind).
    for (let x = sx - 0.12; x > -1.26; x -= 0.12) hsRod(b, [x, hsTopAt(x) + 0.012, 0], [x - 0.12, hsTopAt(x - 0.12) + 0.012, 0], 0.05, 0.02, H);
  };
  const neck = (b: Batch) => {
    const [px, py] = hsNECK;
    const ring = (x: number, y: number, w: number, h: number): LoftRing => [x - px, y - py, 0, w, h];
    // (The neck is slim where it meets the head, so the jowl stands out from the throat.)
    ringLoft(b, [ring(0.2, 1.38, 0.17, 0.33), ring(0.38, 1.58, 0.14, 0.26), ring(0.5, 1.783, 0.108, 0.165), ring(0.6, 1.942, 0.082, 0.107), ring(0.65, 2.04, 0.07, 0.075)], 10, coat);
    hsHead(b, (band) => band >= hsMUZZLE ? dark : coat);
    // The mane along the crest, plaited flat.
    const crest: [number, number][] = [[0.66, 2.1], [0.6, 2.03], [0.53, 1.93], [0.45, 1.82], [0.37, 1.72], [0.28, 1.64], [0.18, 1.6]];
    for (let k = 0; k + 1 < crest.length; k++) hsRod(b, [crest[k][0] - px, crest[k][1] - py, 0], [crest[k + 1][0] - px, crest[k + 1][1] - py, 0], 0.06, 0.05, look.mane);
    // What lies on the head is laid along its skin (hsSkin): `lay` puts a strap, `w` wide and `t`
    // thick, between two places on it.
    const s = new hsSoup();
    const lay = (z: number, s0: number, u0: number, s1: number, u1: number, w: number, t: number, c: number, lift = 0.003) => {
      const A = hsSkin(s0, u0, z, lift), B = hsSkin(s1, u1, z, lift);
      s.rod(A.p, B.p, w, t, c, [A.n[0] + B.n[0], A.n[1] + B.n[1], A.n[2] + B.n[2]]);
    };
    // A flat dark mark between four places on the skin. (Its lift clears the swell of the nostrils,
    // which it spans.)
    const mark = (z: number, ...at: [number, number][]) => {
      const [A, B, C, D] = at.map(([sa, u]) => hsSkin(sa, u, z, 0.009)), f = A.n;
      b.tri(...A.p, ...B.p, ...C.p, hsEYE, f); b.tri(...A.p, ...C.p, ...D.p, hsEYE, f);
    };
    // A strap over the face at s, from cheek to cheek.
    const over = (at: number, u: number, w: number) => {
      s.rod(hsSkin(at, 0, -1, 0.003).p, hsSkin(at, 0, 1, 0.003).p, w, 0.014, H, [hsHN[0], hsHN[1], 0]);
      for (const z of [-1, 1]) { lay(z, at, 0, at, 1, w, 0.014, H); lay(z, at, 1, at, u, w, 0.014, H); }
    };
    // The forelock falls from between the ears to a point on the forehead, a shallow ridge down it.
    const ridge = hsHeadP(0.075, 0.007, 0), under = hsHeadP(0.05, -0.1, 0);
    for (const z of [-1, 1]) {
      const edge = hsHeadP(0.06, -0.025, z * 0.04);
      hsAway(b, hsHeadP(-0.03, -0.054, 0), edge, ridge, under, look.mane); hsAway(b, edge, hsHeadP(0.165, 0.002, 0), ridge, under, look.mane);
    }
    over(0.075, 1.3, 0.025);   // the browband
    over(0.4, 2, 0.03);   // the noseband
    for (const z of [-1, 1]) {
      hsEar(b, z, coat, dark);
      lay(z, 0.168, 0.7, 0.21, 0.7, 0.033, 0.02, hsEYE);
      mark(z, [0.53, 0.3], [0.545, 0.75], [0.58, 0.85], [0.57, 0.45]);   // the nostril
      mark(z, [0.505, 1.65], [0.505, 1.85], [0.59, 1.7], [0.59, 1.5]);   // the mouth
      // The bridle's cheek straps down to the bit's rings, a carriage horse's blinkers beside its
      // eyes, and its reins back along the neck to the hames (a ridden horse's eyes go bare, and
      // its reins are its rider's).
      lay(z, 0.03, 1.3, 0.17, 1.3, 0.025, 0.014, H); lay(z, 0.17, 1.3, 0.5, 1.8, 0.025, 0.014, H);
      const bit = hsSkin(0.5, 1.8, z, 0.008).p;
      b.cyl(bit[0], bit[1], bit[2], 0.022, 0.01, hsBRASS, 8, Math.PI / 2);
      if (look.ridden) continue;
      const e = hsSkin(0.185, 0.9, z, 0.022).p;
      b.boxR(e[0], e[1], e[2], 0.1, 0.09, 0.012, H, 0, z * 0.15, 0);
      const m: hsV3 = [0.54 - px, 1.66 - py, z * 0.135];
      hsRod(b, bit, m, 0.02, 0.01, H);
      hsRod(b, m, [0.32 - px, 1.74 - py, z * 0.118], 0.02, 0.01, H);
    }
    hsEmit(b, s.t);
  };
  const tail = (b: Batch) => {
    ringLoft(b, [[0, 0, 0, 0.045, 0.05], [-0.06, -0.1, 0, 0.06, 0.06], [-0.1, -0.28, 0, 0.075, 0.06], [-0.11, -0.5, 0, 0.08, 0.055], [-0.1, -0.68, 0, 0.065, 0.045], [-0.08, -0.78, 0, 0.03, 0.02]], 7, look.mane);
  };
  // (The legs: the upper coat-coloured, the lower in the points' colour down to dark hooves.)
  const foreUp = (b: Batch) => ringLoft(b, [[0, 0.06, 0, 0.08, 0.1], [0, -0.06, 0, 0.08, 0.1], [0.005, -0.26, 0, 0.06, 0.075], [0, -0.44, 0, 0.048, 0.058], [0, -0.5, 0, 0.052, 0.062]], 8, coat);
  // (A gaskin is its side's hindquarters below the stifle's line, put in its own frame from where
  // it stands at rest.)
  const gaskin = (sd: number) => (b: Batch) => hsEmit(b, hind.gaskin[sd], rest.inv[sd]);
  const lower = (len: number) => (b: Batch) => {
    const hsL = len;
    ringLoft(b, [[0, 0.02, 0, 0.05, 0.06], [0, -0.08, 0, 0.04, 0.045], [0, -(hsL - 0.15), 0, 0.037, 0.044], [0.008, -(hsL - 0.11), 0, 0.045, 0.055], [0.025, -(hsL - 0.07), 0, 0.037, 0.04]], 8, look.mane);
    ringLoft(b, [[0.03, -(hsL - 0.065), 0, 0.048, 0.05], [0.045, -(hsL - 0.005), 0, 0.058, 0.068]], 8, hsHOOF);
  };
  const piece = (p: hsTri[]) => (b: Batch) => hsEmit(b, p);
  return [body, neck, tail, foreUp, foreUp, gaskin(0), gaskin(1), lower(hsLEGS[0].b), lower(hsLEGS[1].b), lower(hsLEGS[2].b), lower(hsLEGS[3].b),
    piece(hind.thigh[0]), piece(hind.thigh[1]), piece(hind.ham[0]), piece(hind.ham[1]), piece(hind.front[0]), piece(hind.front[1]),
    piece(hind.frontLow[0]), piece(hind.frontLow[1])];
}

// ---- the gait ------------------------------------------------------------------------------------
// A gait's stride (m a full cycle of the legs), the share of it each hoof stands on the ground, each
// leg's place in the cycle (FL, FR, HL, HR: a leg's hoof comes down when the cycle reaches 1 - its
// place), how high fore and hind hooves lift, the body's bob and pitch (`beats` times a cycle, `rock`
// of a cycle early) and the head's nod. The walk is four-beat in lateral sequence (left hind, left
// fore, right hind, right fore); the trot moves diagonal pairs together, and lengthens above
// hsGAIT_AT[1]; the gallop is transverse on the right lead, its hinds then its fores, with a moment
// in the air. The pelvis rolls (`sway`, radians) to lift the hip over each hind leg as it bears
// weight, most at the walk.
//
// A hoof on the ground stays put: it sweeps back under the horse by exactly as far as the horse
// goes (the stride times the share on the ground), and it leaves and meets the ground at rest
// (hsHoof). The gait follows from the distance gone alone, so the cadence rises with the speed
// within a gait, and each faster gait takes a longer stride.
interface hsGait { S: number; duty: number; off: [number, number, number, number]; liftF: number; liftH: number; bob: number; pitch: number; nod: number; beats: number; rock: number; sway: number }
const hsWALK: hsGait = { S: 1.75, duty: 0.62, off: [0.75, 0.25, 0, 0.5], liftF: 0.12, liftH: 0.09, bob: 0.02, pitch: 0.012, nod: 0.07, beats: 2, rock: 0, sway: 0.05 };
const hsTROT: hsGait = { S: 2.8, duty: 0.42, off: [0, 0.5, 0.5, 0], liftF: 0.26, liftH: 0.15, bob: 0.045, pitch: 0.012, nod: 0.02, beats: 2, rock: 0, sway: 0.025 };
const hsLONG: hsGait = { S: 4.6, duty: 0.26, off: [0, 0.5, 0.5, 0], liftF: 0.3, liftH: 0.18, bob: 0.05, pitch: 0.012, nod: 0.015, beats: 2, rock: 0, sway: 0.02 };
const hsGALLOP: hsGait = { S: 7.5, duty: 0.16, off: [0.72, 0.62, 0, 0.9], liftF: 0.3, liftH: 0.22, bob: 0.06, pitch: 0.07, nod: 0.12, beats: 1, rock: 0.25, sway: 0.015 };
const hsGAITS = [hsWALK, hsTROT, hsLONG, hsGALLOP];
// The speeds (m/s, the horse's own size) about which it changes up to the next gait, each change
// made over 0.4 m/s either side. A dray's or coal cart's walk and a cab's trot stay clear of them.
const hsGAIT_AT = [2.5, 5.9, 12];
// Below about 0.6 m/s the legs step in turn, each in a band of speed of its own (low end, width:
// hsSETTLE), between the walk and standing square, so a horse halting squares up in four steps.
const hsSETTLE: [number, number][] = [[0.17, 0.16], [0.43, 0.16], [0.04, 0.16], [0.3, 0.16]];
const hsFract = (x: number) => x - Math.floor(x);
const hsSs = THREE.MathUtils.smoothstep;
// hsHoof gives a hoof's place (x from its rest, y up) at `f` through its cycle of gait G: on the
// ground for the first `duty` of it, sweeping back by the stride's share on the ground; in the air
// for the rest, its speed over the ground eased from rest to rest.
const hsHP = [0, 0];
function hsHoof(G: hsGait, f: number, lift: number) {
  const D = G.S * G.duty;
  if (f < G.duty) { hsHP[0] = D / 2 - D * (f / G.duty); hsHP[1] = 0; return hsHP; }
  // (Off the ground it eases from its last place to its next, setting off back under the horse at
  // up to the stride's share on the ground a cycle, so a long stride's hoof snaps up off the ground
  // instead of trailing far behind and swinging far ahead.)
  const u = (f - G.duty) / (1 - G.duty), e = u * u * (3 - 2 * u), M = Math.min(G.S - D, D);
  hsHP[0] = -D / 2 + D * e - M * u * (1 - u) * (1 - 2 * u); hsHP[1] = lift * Math.sin(Math.PI * Math.pow(u, 0.8));
  return hsHP;
}

const hsM4 = new THREE.Matrix4(), hsL = new THREE.Matrix4(), hsLi = new THREE.Matrix4(), hsTm = new THREE.Matrix4(), hsD = new THREE.Matrix4(), hsBr = new THREE.Matrix4();
const hsQq = new THREE.Quaternion(), hsEe = new THREE.Euler(), hsVv = new THREE.Vector3(), hsOne = new THREE.Vector3(1, 1, 1);
const hsPv = new THREE.Vector3(), hsJv = new THREE.Vector3(), hsSv = new THREE.Vector3(), hsGw = [0, 0, 0, 0], hsGx = new Array<number>(16).fill(0), hsHx = [0, 0, 0, 0], hsHy = [0, 0, 0, 0];
const hsAt = (o: THREE.Matrix4, x: number, y: number, z: number, rx: number, ry: number, rz: number) => o.compose(hsVv.set(x, y, z), hsQq.setFromEuler(hsEe.set(rx, ry, rz)), hsOne);

// hsLeg solves leg k by two-bone IK for its hoof at (tx, ty), its elbow or stifle carried by the
// body's place L, into hsLg: the elbow or stifle (jx, jy), the upper bone's angle (up), the knee or
// hock (kx, ky), the lower bone's angle (lo) and its stretch (sy).
const hsLg = { jx: 0, jy: 0, up: 0, kx: 0, ky: 0, lo: 0, sy: 1 };
function hsLeg(k: number, L: THREE.Matrix4, tx: number, ty: number) {
  const G = hsLEGS[k];
  hsJv.set(G.x, G.y, G.z).applyMatrix4(L);
  // (The elbow or stifle swings about its pivot a share, hsSWING, of the way the hoof has swung
  // about it from rest.)
  hsPv.set(G.x + G.p[0], G.y + G.p[1], G.z).applyMatrix4(L);
  const r = (G.fore ? hsSWING : hsSWING_HIND) * (Math.atan2(ty - hsPv.y, tx - hsPv.x) - Math.atan2(-G.y - G.p[1], G.hoof - G.x - G.p[0])), c = Math.cos(r), sn = Math.sin(r);
  const ex = hsJv.x - hsPv.x, ey = hsJv.y - hsPv.y;
  hsJv.x = hsPv.x + ex * c - ey * sn; hsJv.y = hsPv.y + ex * sn + ey * c;
  let dx = tx - hsJv.x, dy = ty - hsJv.y, d = Math.hypot(dx, dy);
  const dMax = G.a + G.b - 0.004, dMin = Math.abs(G.a - G.b) + 0.05;
  // (Out of reach, the leg straightens and the lower part stretches by up to a quarter, the give
  // of a fetlock the part has not got, before the hoof leaves the ground.)
  let sy = 1;
  if (d > dMax) { const e = Math.min(d, dMax + 0.25 * G.b); sy = 1 + (e - dMax) / G.b; dx *= dMax / d; dy *= dMax / d; d = dMax; } else if (d < dMin) { dx *= dMin / d; dy *= dMin / d; d = dMin; }
  const al = Math.atan2(dy, dx), A = Math.acos(THREE.MathUtils.clamp((G.a * G.a + d * d - G.b * G.b) / (2 * G.a * d), -1, 1));
  const up = al + (G.fore ? A : -A);   // (a knee bends forward of the line, a hock back)
  hsLg.jx = hsJv.x; hsLg.jy = hsJv.y; hsLg.up = up; hsLg.sy = sy;
  hsLg.kx = hsJv.x + G.a * Math.cos(up); hsLg.ky = hsJv.y + G.a * Math.sin(up);
  hsLg.lo = Math.atan2(hsJv.y + dy - hsLg.ky, hsJv.x + dx - hsLg.kx);
}
// The hind legs standing square at rest: each gaskin's frame's inverse (the frame its part is built
// in), hsK and hsQ in that frame, and the hock joint, left then right.
let hsRestMade: { inv: THREE.Matrix4[]; k: THREE.Vector3[]; q: THREE.Vector3[]; hock: [number, number][] } | null = null;
function hsRestPose() {
  if (hsRestMade) return hsRestMade;
  const inv: THREE.Matrix4[] = [], kk: THREE.Vector3[] = [], qq: THREE.Vector3[] = [], hock: [number, number][] = [], I = new THREE.Matrix4();
  for (const k of [2, 3]) {
    const G = hsLEGS[k];
    hsLeg(k, I, G.hoof, 0);
    hock.push([hsLg.kx, hsLg.ky]);
    const m = hsAt(new THREE.Matrix4(), hsLg.jx, hsLg.jy, G.z, 0, 0, hsLg.up + Math.PI / 2).invert();
    inv.push(m); kk.push(new THREE.Vector3(hsK[0], hsK[1], G.z).applyMatrix4(m)); qq.push(new THREE.Vector3(hsQ[0], hsQ[1], G.z).applyMatrix4(m));
  }
  return (hsRestMade = { inv, k: kk, q: qq, hock });
}
// hsAffine sets m to the map of the side view (z kept) that takes P1, P2, P3 to Q1, Q2, Q3.
function hsAffine(m: THREE.Matrix4, P1: readonly number[], P2: readonly number[], P3: readonly number[], Q1: readonly number[], Q2: readonly number[], Q3: readonly number[]) {
  const ax = P2[0] - P1[0], ay = P2[1] - P1[1], bx = P3[0] - P1[0], by = P3[1] - P1[1], det = ax * by - ay * bx;
  const fx = Q2[0] - Q1[0], fy = Q2[1] - Q1[1], gx = Q3[0] - Q1[0], gy = Q3[1] - Q1[1];
  const m00 = (fx * by - gx * ay) / det, m01 = (gx * ax - fx * bx) / det, m10 = (fy * by - gy * ay) / det, m11 = (gy * ax - fy * bx) / det;
  return m.set(m00, m01, 0, Q1[0] - m00 * P1[0] - m01 * P1[1], m10, m11, 0, Q1[1] - m10 * P1[0] - m11 * P1[1], 0, 0, 1, 0, 0, 0, 0, 1);
}
const hsS0 = [0, 0], hsS1 = [0, 0], hsK1 = [0, 0], hsQ1 = [0, 0], hsM1 = [0, 0];
const hsTurn = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
// poseHorse writes its parts' matrices into out[i..i + HORSE_PARTS), each `base` (the horse's
// frame in its rig's) times the part's place in the horse's frame. `abreast` poses horses abreast
// that share their parts (one part draws them all, off the frame's middle): they turn only about
// z, so they do not roll, shake their heads or swish their tails sideways.
export function poseHorse(s: HorseState, base: THREE.Matrix4, out: THREE.Matrix4[], i: number, abreast = false) {
  const v = Math.abs(s.v), seed = s.seed, sp = hsFract(seed * 0.618);
  // How much it walks, trots, trots on or gallops (gw), and how much it is moving at all (go).
  let up = 1;
  for (let g = 0; g < 3; g++) { const c = hsSs(v, hsGAIT_AT[g] - 0.4, hsGAIT_AT[g] + 0.4); hsGw[g] = up - c; up = c; }
  hsGw[3] = up;
  const go = hsSs(v, 0.02, 0.35);
  // Standing, it rests a hind leg, by turns (rest: the right one, positive; the left, negative),
  // the hip on that side dropped.
  const sw = Math.sin((s.t / (9 + 5 * hsFract(seed * 0.37)) + seed * 3.1) * Math.PI * 2);
  const restR = (1 - go) * hsSs(sw, 0.25, 0.6), restL = (1 - go) * hsSs(-sw, 0.25, 0.6);
  let bob = 0, pitch = 0, nod = 0, sway = 0;
  for (let k = 0; k < 4; k++) { hsHx[k] = 0; hsHy[k] = 0; }
  // (Between two gaits the hooves' places are mixed, and a hoof is lifted by as much again as its
  // places in the two differ (`spread`), so it steps from one to the other: a hoof the two have down
  // in one place stays down, sweeping back as the ground does.)
  for (let g = 0; g < 4; g++) {
    const G = hsGAITS[g], w = hsGw[g];
    if (w <= 0) continue;
    const ph = s.odo / G.S + sp, a = Math.PI * 2 * (G.beats * ph + G.rock);
    bob += w * G.bob * (0.5 - 0.5 * Math.cos(a));
    pitch += w * G.pitch * Math.sin(a);
    nod += w * G.nod * Math.sin(a + 0.6);
    sway += w * G.sway * Math.cos(Math.PI * 2 * (hsFract(ph + G.off[2]) - G.duty / 2));   // (positive lifts the left hip)
    for (let k = 0; k < 4; k++) {
      const [x, y] = hsHoof(G, hsFract(ph + G.off[k]), hsLEGS[k].fore ? G.liftF : G.liftH);
      hsHx[k] += w * x; hsHy[k] += w * y; hsGx[g * 4 + k] = x;
    }
  }
  for (let k = 0; k < 4; k++) {
    let spread = 0;
    for (let g = 0; g < 4; g++) if (hsGw[g] > 0) spread += hsGw[g] * Math.abs(hsGx[g * 4 + k] - hsHx[k]);
    hsHy[k] += Math.min(0.12, 0.6 * spread);
  }
  bob *= go; pitch *= go; nod *= go; sway *= go;
  // (Halting, each leg steps from its place in the walk to standing square; setting off, back.)
  for (let k = 0; k < 4; k++) {
    const m = hsSs(v, hsSETTLE[k][0], hsSETTLE[k][0] + hsSETTLE[k][1]), x = hsHx[k];
    hsHx[k] = m * x; hsHy[k] = m * hsHy[k] + 4 * m * (1 - m) * THREE.MathUtils.clamp(0.3 * Math.abs(x), 0.05, 0.12);
  }
  // (The resting hoof stands tipped on its toe, a little forward.)
  hsHx[2] += restL * 0.1; hsHy[2] += restL * 0.06; hsHx[3] += restR * 0.1; hsHy[3] += restR * 0.06;
  const roll = abreast ? 0 : 0.035 * (restR - restL) + sway, lift = Math.tan(roll);
  // The head tosses now and then, and lowers a little standing; the tail swishes in bursts, and
  // lifts at the trot.
  const toss = Math.pow(Math.max(0, Math.sin((s.t / (7 + 6 * hsFract(seed * 0.71)) + seed * 1.7) * Math.PI * 2)), 14) * (1 - 0.6 * (1 - hsGw[0]) * go);
  const neckZ = nod + 0.35 * toss - 0.1 * (1 - go), neckY = abreast ? 0 : 0.15 * toss * Math.sin(s.t * Math.PI * 6);
  const burst = Math.pow(Math.max(0, Math.sin((s.t / (4.5 + 3 * hsFract(seed * 0.29)) + seed * 2.3) * Math.PI * 2)), 6);
  const tailX = abreast ? 0 : 0.5 * burst * Math.sin(s.t * Math.PI * 2 * 1.6), tailZ = -0.3 * (1 - hsGw[0]);

  // The body: bobbing, pitching a little and rolling to a rested leg. (Everything rolls with it, the
  // legs too, so the hindquarters' pieces meet the gaskins exactly: hsBr is the rolled frame.)
  hsBr.multiplyMatrices(base, hsM4.makeRotationX(roll));
  hsAt(hsL, 0, -bob - 0.02 * Math.max(restL, restR), 0, 0, 0, pitch);
  out[i].multiplyMatrices(hsBr, hsL);
  out[i + 1].multiplyMatrices(hsBr, hsM4.multiplyMatrices(hsL, hsAt(hsM4, hsNECK[0], hsNECK[1], 0, 0, neckY, neckZ)));
  out[i + 2].multiplyMatrices(hsBr, hsM4.multiplyMatrices(hsL, hsAt(hsM4, hsTAIL[0], hsTAIL[1], 0, tailX, 0, tailZ)));
  // Each leg by two-bone IK from its joint (moved with the body) to its hoof; each hind leg's
  // thigh, hamstrings and stifle's front by the lattice (hsH), from where its stifle and gaskin are
  // now, in the body's frame.
  hsLi.copy(hsL).invert();
  const R = hsRestPose();
  for (let k = 0; k < 4; k++) {
    const G = hsLEGS[k];
    hsLeg(k, hsL, G.hoof + hsHx[k], hsHy[k] + G.z * lift);   // (aimed so that rolled, the hoof is where it should be)
    hsAt(hsTm, hsLg.jx, hsLg.jy, G.z, 0, 0, hsLg.up + Math.PI / 2);
    out[i + 3 + k].multiplyMatrices(hsBr, hsTm);
    out[i + 7 + k].multiplyMatrices(hsBr, hsAt(hsM4, hsLg.kx, hsLg.ky, G.z, 0, 0, hsLg.lo + Math.PI / 2));
    if (hsLg.sy !== 1) out[i + 7 + k].multiply(hsM4.makeScale(1, hsLg.sy, 1));
    if (G.fore) continue;
    const sd = k - 2;
    hsS0[0] = G.x; hsS0[1] = G.y;
    hsSv.set(hsLg.jx, hsLg.jy, G.z).applyMatrix4(hsLi); hsS1[0] = hsSv.x; hsS1[1] = hsSv.y;
    hsSv.copy(R.k[sd]).applyMatrix4(hsTm).applyMatrix4(hsLi); hsK1[0] = hsSv.x; hsK1[1] = hsSv.y;
    hsSv.copy(R.q[sd]).applyMatrix4(hsTm).applyMatrix4(hsLi); hsQ1[0] = hsSv.x; hsQ1[1] = hsSv.y;
    out[i + 11 + sd].multiplyMatrices(hsBr, hsM4.multiplyMatrices(hsL, hsAffine(hsD, hsH, hsB, hsS0, hsH, hsB, hsS1)));
    out[i + 13 + sd].multiplyMatrices(hsBr, hsM4.multiplyMatrices(hsL, hsAffine(hsD, hsB, hsS0, hsK, hsB, hsS1, hsK1)));
    // (hsM turns by the mean of the turns of the stifle's lines to hsH and hsQ.)
    const tH = hsTurn(Math.atan2(hsH[1] - hsS1[1], hsH[0] - hsS1[0]) - Math.atan2(hsH[1] - hsS0[1], hsH[0] - hsS0[0]));
    const tQ = hsTurn(Math.atan2(hsQ1[1] - hsS1[1], hsQ1[0] - hsS1[0]) - Math.atan2(hsQ[1] - hsS0[1], hsQ[0] - hsS0[0]));
    const tm = (tH + tQ) / 2, mx = hsM[0] - hsS0[0], my = hsM[1] - hsS0[1];
    hsM1[0] = hsS1[0] + mx * Math.cos(tm) - my * Math.sin(tm); hsM1[1] = hsS1[1] + mx * Math.sin(tm) + my * Math.cos(tm);
    out[i + 15 + sd].multiplyMatrices(hsBr, hsM4.multiplyMatrices(hsL, hsAffine(hsD, hsH, hsS0, hsM, hsH, hsS1, hsM1)));
    out[i + 17 + sd].multiplyMatrices(hsBr, hsM4.multiplyMatrices(hsL, hsAffine(hsD, hsM, hsS0, hsQ, hsM1, hsS1, hsQ1)));
  }
}
