import * as THREE from "three@0.187.0";
import { BATCH, Batch } from "./geom.ts";
import type { BatchModel } from "./geom.ts";
import { ringLoft } from "./loft.ts";
import type { LoftRing } from "./loft.ts";

export type Coat = 0 | 1 | 2;   // Holstein (black and white), Hereford (red, white face), Angus (black)
const COW_HOOF = 0x2a2420;

// The cows of the country drive's farm set pieces (country.ts "cattle"): a cow of three breeds,
// walking with the herd at the cattle crossing (Cow) or standing about a field, baked into the
// land's batch (stampCow).
//
// A cow is COW_PARTS rigid parts lofted from rings (loft.ts) and flat-shaded: its body, its neck,
// its tail, two parts to each leg, and its head, hung from the neck at the poll (COW_POLL) so the
// neck and the head bend apart. Each part is built once (cowParts) and placed every frame by a
// matrix (poseCow). Its frame: +x forward, y up, z to its right, metres, the origin on the ground
// under its withers (COW_X then moves it under the middle of its barrel).
//
// The shape follows a dairy cow's: withers about 1.45 m high, a body only a little longer than
// that from the point of the shoulder to the pin bones, a level back, a deep barrel slung low
// behind the elbows, and an angular rump with hook and pin bones standing out. The neck leaves
// the shoulders nearly level, and the head hangs from it at about 66 degrees: a wedge from the
// side, flat-topped at the poll, widest across the eyes and broad and blunt at the muzzle, with its
// ears out sideways under the poll (COW_HEAD). Each leg is two bones: the upper
// swings from the shoulder or the hip joint high in the body down to the knee or the hock (the
// shoulder and thigh hide its top), and the lower runs on to the hoof. The hock stands under the
// pin bones, and the hind cannon slopes only a little forward to the hoof.
// The beef breeds are the same frame made wider (cowParts).
//
// Each breed's markings are coloured triangle by triangle from where it lies (cowCoat): a
// Holstein's black patches on white with a white blaze, belly and legs, and pink udder; a
// Hereford's red with its white face, crest, brisket, underline, socks and switch, and its horns;
// an Angus black all over and polled.
// Each leg's top joint (the shoulder before, the hip behind), its upper and lower bones' lengths,
// and where its hoof stands at rest, in part order (FL, FR, HL, HR).
interface CowLeg { fore: boolean; x: number; y: number; z: number; a: number; b: number; hoof: number }
const COW_LEGS: CowLeg[] = [
  { fore: true, x: 0.29, y: 1.12, z: -0.17, a: 0.7, b: 0.44, hoof: 0.3 },
  { fore: true, x: 0.29, y: 1.12, z: 0.17, a: 0.7, b: 0.44, hoof: 0.3 },
  { fore: false, x: -0.95, y: 1.1, z: -0.19, a: 0.66, b: 0.52, hoof: -1.13 },
  { fore: false, x: -0.95, y: 1.1, z: 0.19, a: 0.66, b: 0.52, hoof: -1.13 },
];
const COW_NECK: [number, number] = [0.4, 1.06], COW_TAIL: [number, number] = [-1.24, 1.42];   // the neck's pivot and the tail's root
// The poll, where the head hangs from the neck, and the head's line from the poll to the muzzle
// (66 degrees below level, a cow's face hanging nearly upright) with its face side square to it.
const COW_POLL: [number, number] = [0.97, 1.27];
const COW_HU: [number, number] = [Math.cos(-1.15), Math.sin(-1.15)], COW_HN: [number, number] = [-COW_HU[1], COW_HU[0]];
// The head's sections (CowSec, built by cowHead) from the poll down to the upper lip, about 0.59 m
// in all. The poll is a broad ridge, the top of the head, standing a little proud of the neck. The
// forehead below it is broad and flat, and the head is widest at the eyes, a third of the way down
// and nearly half as wide as it is long. The face dishes a little below the eyes and rises again
// over the nose. The jaw is deep behind, its angle well below the eyes. The bridge of the nose is the
// narrowest part, and the muzzle flares out from it to three quarters of the width across the
// eyes. The last band slopes back from the line of the face at about 33 degrees, so the nose pad on
// it stands upright and faces the front while the head hangs at rest.
const COW_HEAD: CowSec[] = [
  [-0.05, 0.03, 0.055, 0.0, 0.085, -0.07, 0.08, -0.1],
  [0.02, 0.052, 0.082, 0.02, 0.112, -0.12, 0.1, -0.16],
  [0.13, 0.055, 0.09, 0.02, 0.136, -0.18, 0.1, -0.25],
  [0.24, 0.042, 0.066, 0.006, 0.1, -0.185, 0.085, -0.245],
  [0.35, 0.044, 0.056, 0.008, 0.084, -0.13, 0.072, -0.155],
  [0.445, 0.062, 0.08, 0.025, 0.102, -0.085, 0.092, -0.11],
  [0.54, 0.0, 0.058, -0.028, 0.095, -0.078, 0.08, -0.092],
];
const COW_PARTS = 12;   // body, neck, tail, the upper legs then the lower (FL, FR, HL, HR), head
// The barrel's rings: x, the middle's height, half width, half height.
const COW_BODY: [number, number, number, number][] = [
  [0.6, 1.02, 0.12, 0.2], [0.5, 1.05, 0.24, 0.33], [0.3, 1.07, 0.28, 0.37], [0.0, 1.06, 0.31, 0.39], [-0.35, 1.03, 0.34, 0.41], [-0.65, 1.06, 0.33, 0.37],
  [-0.88, 1.13, 0.31, 0.3], [-1.05, 1.18, 0.27, 0.26], [-1.18, 1.22, 0.2, 0.22], [-1.25, 1.25, 0.1, 0.14], [-1.28, 1.26, 0.03, 0.05],
];
// A Holstein's black patches, in its body's frame: middle and half sizes of each.
const HOLSTEIN_PATCHES: [number, number, number, number, number, number][] = [
  [0.2, 1.25, 0.25, 0.3, 0.26, 0.25], [-0.45, 1.12, 0.33, 0.3, 0.3, 0.18], [-1.0, 1.3, 0.2, 0.22, 0.2, 0.2],
  [0.05, 1.2, -0.3, 0.36, 0.3, 0.2], [-0.72, 1.3, -0.2, 0.32, 0.22, 0.3], [-1.12, 1.08, -0.25, 0.18, 0.25, 0.2], [-0.25, 1.46, 0, 0.22, 0.1, 0.2],
];
interface CowCoat { body: (x: number, y: number, z: number) => number; neck: (x: number, y: number, z: number) => number; head: (band: number, facet: number) => number;
  upper: number; lower: number; muzzle: number; tail: number; tuft: number; ear: number; earIn: number; udder: boolean; horns: boolean; wide: number }
function cowCoat(coat: Coat): CowCoat {
  // (The neck's colours are in its own frame, from its pivot. The head's are by band and facet of
  // its loft (cowHead): band -1 is the poll's cap, band 4 the lower face and band 5 the nose
  // and upper lip, whose colour the chin shares. Facets 0 and 7 are the flat of the face.)
  if (coat === 0) {
    const W = 0xf2f0ea, K = 0x1c1c1c;
    const patch = (x: number, y: number, z: number) => HOLSTEIN_PATCHES.some(([cx, cy, cz, rx, ry, rz]) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + ((z - cz) / rz) ** 2 < 1);
    return {
      body: (x, y, z) => y > 0.8 && patch(x, y, z) ? K : W,
      neck: (_x, y) => y > -0.04 ? K : W,
      // A black head with a white blaze down the flat of the face from the eyes, opening out over a
      // white muzzle and chin.
      head: (i, j) => (j === 0 || j === 7) && i >= 1 || i === 5 || i === 4 && j !== 2 && j !== 5 ? W : K,
      upper: W, lower: W, muzzle: 0xd09a94, tail: W, tuft: K, ear: K, earIn: 0xc89088, udder: true, horns: false, wide: 1,
    };
  }
  if (coat === 1) {
    const R = 0x8b3a1c, W = 0xf2efe6;
    return {
      body: (x, y, z) => { const r = COW_BODY.find((q) => q[0] <= x) ?? COW_BODY[COW_BODY.length - 1]; return x > -0.8 && y < r[1] - r[3] * 0.6 || x > 0.45 && y < 1.12 && Math.abs(z) < 0.16 ? W : R; },
      neck: (_x, y) => y > 0.3 || y < -0.06 ? W : R,
      head: () => W,
      upper: R, lower: W, muzzle: 0xd8aa9c, tail: R, tuft: W, ear: R, earIn: 0xd8b8a8, udder: false, horns: true, wide: 1.1,
    };
  }
  const B = 0x232120;
  return { body: () => B, neck: () => B, head: () => B, upper: B, lower: B, muzzle: 0x4a4644, tail: B, tuft: B, ear: B, earIn: 0x3a3230, udder: false, horns: false, wide: 1.1 };
}
// The head is built in its own coordinates from the poll: s down its line toward the muzzle
// (COW_HU), o square to it toward the face (COW_HN) and z across. cowHeadP turns them into the head
// part's frame.
type CowP = [number, number, number];
const cowHeadP = (s: number, o: number, z: number): CowP => [COW_HU[0] * s + COW_HN[0] * o, COW_HU[1] * s + COW_HN[1] * o, z];
const cowFace: CowP = [0, 0, 0];
// A triangle faced away from the point m.
function cowTri(b: Batch, A: CowP, B: CowP, C: CowP, m: CowP, color: number) {
  cowFace[0] = (A[0] + B[0] + C[0]) / 3 - m[0]; cowFace[1] = (A[1] + B[1] + C[1]) / 3 - m[1]; cowFace[2] = (A[2] + B[2] + C[2]) / 3 - m[2];
  b.tri(A[0], A[1], A[2], B[0], B[1], B[2], C[0], C[1], C[2], color, cowFace);
}
// A section of the head, square to its line at s: the flat of the face at o = of, out to half
// width wf; the widest point of the brow or cheek (osf, wsf); the widest of the jaw (osb, wsb);
// and the back of the head, or the underside of the jaw, at o = ob on the middle line.
type CowSec = [s: number, of: number, wf: number, osf: number, wsf: number, osb: number, wsb: number, ob: number];
// cowHead lofts the sections, each an octagon of those eight points, its widths times wd, and caps
// both ends. `color` gives each facet's colour by its band (-1 for the cap at the poll) and its
// place round the section (0 and 7 are the flat of the face, 3 and 4 the underside of the jaw). The
// flat of the last band is the bare nose pad, coloured `pad`; the band's sides and the end cap are
// the upper lip, coloured as that band.
function cowHead(b: Batch, secs: CowSec[], wd: number, color: (band: number, facet: number) => number, pad: number) {
  const n = secs.length;
  const rings = secs.map(([s, of, wf, osf, wsf, osb, wsb, ob]) =>
    [[of, 0], [of, wf], [osf, wsf], [osb, wsb], [ob, 0], [osb, -wsb], [osf, -wsf], [of, -wf]].map(([o, z]) => cowHeadP(s, o, z * wd)));
  const mid = secs.map(([s, of, , , , , , ob]) => cowHeadP(s, (of + ob) / 2, 0));
  const m: CowP = [0, 0, 0];
  for (let i = 0; i + 1 < n; i++) for (let j = 0; j < 8; j++) {
    const k = (j + 1) % 8, R = rings[i], S = rings[i + 1], c = i === n - 2 && (j === 0 || j === 7) ? pad : color(i, j);
    for (let a = 0; a < 3; a++) m[a] = (mid[i][a] + mid[i + 1][a]) / 2;
    cowTri(b, R[j], S[j], S[k], m, c); cowTri(b, R[j], S[k], R[k], m, c);
  }
  // (A cap faces away from its neighbour section.)
  for (let j = 0; j < 8; j++) cowTri(b, mid[0], rings[0][j], rings[0][(j + 1) % 8], mid[1], color(-1, j));
  for (let j = 0; j < 8; j++) cowTri(b, mid[n - 1], rings[n - 1][j], rings[n - 1][(j + 1) % 8], mid[n - 2], color(n - 2, j));
}
// An ear on the side `side` (±1) of the head: a broad cupped leaf with a blunt tip, out sideways
// from just under the poll above the eye, its root at half width zb, drooping a little, its hollow
// toward the front. Each triangle is laid twice, the back of the ear coloured `out` and the hollow
// `inn`.
function cowEar(b: Batch, side: number, zb: number, out: number, inn: number) {
  // (A point z out along the ear, w above its middle line and `deep` behind its rim.)
  const P = (z: number, w: number, deep = 0) => cowHeadP(0.025 + 0.16 * z - 0.67 * w + 0.4 * deep, -0.06 - 0.12 * z + 0.74 * w - 0.9 * deep, side * (zb + z));
  const B1 = P(-0.01, 0.028), B2 = P(-0.01, -0.028), U1 = P(0.08, 0.062), L1 = P(0.08, -0.068), U2 = P(0.17, 0.045), L2 = P(0.17, -0.05);
  const M = P(0.08, 0, 0.03), N = P(0.17, 0, 0.015), T = P(0.225, -0.01);
  const fore: CowP = [0.9, -0.4, 0], aft: CowP = [-0.9, 0.4, 0];   // (the hollow faces forward and a little down)
  for (const [A, B, C] of [[B1, U1, M], [B1, M, B2], [B2, M, L1], [U1, U2, N], [U1, N, M], [M, N, L2], [M, L2, L1], [U2, T, N], [N, T, L2]]) {
    b.tri(A[0], A[1], A[2], B[0], B[1], B[2], C[0], C[1], C[2], inn, fore);
    b.tri(A[0], A[1], A[2], B[0], B[1], B[2], C[0], C[1], C[2], out, aft);
  }
}
// The lower jaw's front: a chin under the upper lip, set a little back from it and narrower. The
// back and the top, inside the head, are left open.
function cowChin(b: Batch, wd: number, color: number) {
  const m = cowHeadP(0.42, -0.1, 0), Q = (s: number, o: number, z: number) => cowHeadP(s, o, z * wd);
  const ring = (z: number) => [Q(0.33, -0.09, z * 0.07), Q(0.535, -0.075, z * 0.07), Q(0.522, -0.145, z * 0.052), Q(0.33, -0.165, z * 0.05)];
  const L = ring(-1), R = ring(1);
  for (const q of [L, R]) { cowTri(b, q[0], q[1], q[2], m, color); cowTri(b, q[0], q[2], q[3], m, color); }
  for (const i of [1, 2]) { cowTri(b, L[i], R[i], R[i + 1], m, color); cowTri(b, L[i], R[i + 1], L[i + 1], m, color); }
}
// An eye on the side `side`: a dark dome bulging from the corner of the brow, longer than it is
// high, with a glint on its upper front, coloured `glint`.
function cowEye(b: Batch, side: number, wd: number, glint: number) {
  const P = (s: number, o: number, z: number) => cowHeadP(0.145 + s, -0.004 + o, side * z * wd);
  const top = P(0, 0.002, 0.162), m = P(0, 0, 0.1);
  const rim = [P(-0.042, -0.006, 0.122), P(-0.02, 0.024, 0.13), P(0.018, 0.024, 0.125), P(0.042, -0.004, 0.114), P(0.018, -0.03, 0.116), P(-0.02, -0.03, 0.122)];
  rim.forEach((p, i) => cowTri(b, p, rim[(i + 1) % 6], top, m, i === 0 ? glint : 0x0a0808));
}
// A Hereford's horn on the side `side`: from the corner of the poll out sideways and a little up,
// then curving forward and down to its tip, square in section and tapering.
function cowHorn(b: Batch, side: number, zb: number) {
  const path: [number, number, number, number][] = [[0.0, -0.02, 0, 0.032], [-0.03, -0.005, 0.11, 0.022], [0.015, 0.065, 0.17, 0]];
  const P = path.map(([s, o, z]) => cowHeadP(s, o, side * (zb + z)));
  const ring = (i: number) => {
    const p = P[Math.max(0, i - 1)], q = P[i + 1], t = new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]).normalize();
    const u = new THREE.Vector3().crossVectors(t, new THREE.Vector3(0, 1, 0)).normalize(), v = new THREE.Vector3().crossVectors(t, u), r = path[i][3];
    return [0, 1, 2, 3].map((a): CowP => { const c = Math.cos(a * Math.PI / 2) * r, s = Math.sin(a * Math.PI / 2) * r; return [P[i][0] + u.x * c + v.x * s, P[i][1] + u.y * c + v.y * s, P[i][2] + u.z * c + v.z * s]; });
  };
  const R0 = ring(0), R1 = ring(1), m01: CowP = [(P[0][0] + P[1][0]) / 2, (P[0][1] + P[1][1]) / 2, (P[0][2] + P[1][2]) / 2];
  for (let a = 0; a < 4; a++) {
    const k = (a + 1) % 4;
    cowTri(b, R0[a], R1[a], R1[k], m01, 0xe8dcc0); cowTri(b, R0[a], R1[k], R0[k], m01, 0xe8dcc0);
    cowTri(b, R1[a], P[2], R1[k], P[1], 0xc8b48c);
  }
}
function cowParts(coat: Coat): ((b: Batch) => void)[] {
  const C = cowCoat(coat), [px, py] = COW_NECK, wd = C.wide;
  const body = (b: Batch) => {
    ringLoft(b, COW_BODY.map(([x, y, w, h]) => [x, y, 0, w * wd, h] as LoftRing), 14, C.body);
    for (const z of [-1, 1]) {
      ringLoft(b, [[0.15, 1.28, z * 0.15 * wd, 0.08, 0.1], [0.38, 1.0, z * 0.2 * wd, 0.1, 0.17], [0.3, 0.8, z * 0.17 * wd, 0.09, 0.1]], 8, C.body);   // shoulder to elbow
      ringLoft(b, [[-0.86, 1.3, z * 0.2 * wd, 0.1, 0.12], [-0.9, 1.05, z * 0.27 * wd, 0.13, 0.2], [-0.88, 0.84, z * 0.2 * wd, 0.1, 0.12]], 8, C.body);   // hook down to the stifle
      ringLoft(b, [[-1.18, 1.3, z * 0.13 * wd, 0.09, 0.1], [-1.18, 1.0, z * 0.16 * wd, 0.1, 0.14], [-1.14, 0.74, z * 0.17 * wd, 0.07, 0.09]], 8, C.body);   // the back of the thigh, down from the pin
      b.ico(-0.86, 1.37, z * 0.26 * wd, 0.06, C.body(-0.86, 1.37, z * 0.26), 0.7);   // hook bone
      b.ico(-1.21, 1.36, z * 0.1, 0.05, C.body(-1.21, 1.36, z * 0.1), 0.8);   // pin bone
    }
    b.ico(-1.22, 1.42, 0, 0.055, C.body(-1.22, 1.42, 0), 0.8);   // tailhead
    if (C.udder) {
      // The udder between the hind legs, its rear high under the pin bones, and four teats.
      ringLoft(b, [[-0.6, 0.68, 0, 0.08, 0.06], [-0.7, 0.6, 0, 0.14, 0.12], [-0.9, 0.57, 0, 0.15, 0.13], [-1.06, 0.66, 0, 0.13, 0.13], [-1.13, 0.82, 0, 0.08, 0.1]], 10, 0xe8aaa2);
      for (const x of [-0.78, -0.98]) for (const z of [-0.07, 0.07]) b.cyl(x, 0.42, z, 0.022, 0.08, 0xd88a88, 6);
    }
  };
  const neck = (b: Batch) => {
    // (Its end is shallow and lies under the poll, so the poll stands proud of the crest and the
    // jaw's angle shows below the throat.)
    const ring = (x: number, y: number, w: number, h: number): LoftRing => [x - px, y - py, 0, w * wd, h];
    ringLoft(b, [ring(0.22, 1.12, 0.2, 0.3), ring(0.45, 1.15, 0.19, 0.27), ring(0.68, 1.17, 0.16, 0.22), ring(0.86, 1.18, 0.14, 0.12), ring(0.94, 1.17, 0.12, 0.09)], 10, C.neck);
    // The beef breeds' dewlap, a fold of skin hanging from the throat back to the brisket.
    if (coat !== 0) ringLoft(b, [ring(0.86, 1.0, 0.03, 0.04), ring(0.72, 0.9, 0.035, 0.07), ring(0.55, 0.8, 0.035, 0.08), ring(0.45, 0.76, 0.03, 0.05)], 6, C.neck);
  };
  const head = (b: Batch) => {
    cowHead(b, COW_HEAD, wd, C.head, C.muzzle);
    cowChin(b, wd, C.head(5, 3));
    for (const z of [-1, 1]) {
      cowEar(b, z, 0.095 * wd, C.ear, C.earIn);
      cowEye(b, z, wd, coat === 1 ? 0x24262a : 0x6e7278);   // (A pale glint would be lost in a Hereford's white face.)
      // A nostril, wide and comma-shaped at the outer corner of the nose pad, its tail curling back
      // round the corner, and the corner of the mouth, a dark line back along the upper lip. Both
      // lie 5 mm proud.
      const N = (s: number, o: number, w: number) => cowHeadP(s, o, z * w * wd), m = cowHeadP(0.4, -0.05, 0);
      const n0 = N(0.473, 0.051, 0.034), n1 = N(0.46, 0.056, 0.078), n2 = N(0.503, 0.029, 0.068), n3 = N(0.497, 0.032, 0.042), n4 = N(0.477, 0.027, 0.1);
      cowTri(b, n0, n1, n3, m, 0x2a1e1c); cowTri(b, n1, n2, n3, m, 0x2a1e1c); cowTri(b, n1, n4, n2, m, 0x2a1e1c);
      cowTri(b, N(0.425, -0.061, 0.099), N(0.54, -0.057, 0.092), N(0.54, -0.069, 0.088), m, 0x2a1e1c);
      if (C.horns) cowHorn(b, z, 0.085 * wd);
    }
  };
  const tail = (b: Batch) => {
    ringLoft(b, [[0, 0, 0, 0.045, 0.045], [-0.05, -0.08, 0, 0.032, 0.032], [-0.065, -0.3, 0, 0.024, 0.024], [-0.065, -0.78, 0, 0.02, 0.02]], 6, C.tail);
    ringLoft(b, [[-0.065, -0.72, 0, 0.03, 0.03], [-0.065, -0.88, 0, 0.06, 0.055], [-0.065, -1.02, 0, 0.03, 0.03]], 7, C.tuft);
  };
  // (The legs hang down their own -y from the elbow or stifle, and from the knee or hock.)
  const foreUp = (b: Batch) => ringLoft(b, [[0, -0.12, 0, 0.09, 0.12], [0, -0.3, 0, 0.095, 0.125], [0, -0.38, 0, 0.08, 0.095], [0, -0.54, 0, 0.065, 0.074], [0, -0.65, 0, 0.06, 0.064], [0, -0.7, 0, 0.066, 0.07]], 8, C.upper);
  const hindUp = (b: Batch) => {
    ringLoft(b, [[0, -0.1, 0, 0.1, 0.14], [0, -0.3, 0, 0.11, 0.16], [0, -0.42, 0, 0.085, 0.12], [0, -0.55, 0, 0.06, 0.075], [0, -0.62, 0, 0.055, 0.065], [0, -0.67, 0, 0.045, 0.05]], 8, C.upper);
    b.box(-0.06, -0.63, 0, 0.06, 0.07, 0.07, C.upper);   // (the point of the hock)
  };
  const lower = (len: number) => (b: Batch) => {
    ringLoft(b, [[0, 0.02, 0, 0.065, 0.07], [0, -0.06, 0, 0.055, 0.06], [0, -(len - 0.15), 0, 0.052, 0.056], [0.01, -(len - 0.11), 0, 0.062, 0.066]], 8, C.lower);
    b.box(-0.05, -(len - 0.11), 0, 0.03, 0.03, 0.06, COW_HOOF);   // dew claws
    for (const z of [-1, 1]) ringLoft(b, [[0.02, -(len - 0.08), z * 0.03, 0.03, 0.06], [0.045, -(len - 0.005), z * 0.03, 0.034, 0.075]], 6, COW_HOOF);   // the two claws of the cloven hoof
  };
  return [body, neck, tail, foreUp, foreUp, hindUp, hindUp, lower(COW_LEGS[0].b), lower(COW_LEGS[1].b), lower(COW_LEGS[2].b), lower(COW_LEGS[3].b), head];
}
// ---- the walk --------------------------------------------------------------------------------
// A cow walks a four-beat lateral-sequence walk (left hind, left fore, right hind, right fore,
// each a quarter of a cycle after the last), its stride COW_STRIDE long, each hoof on the ground
// for COW_DUTY of the cycle. The pose follows from the distance walked alone, so scrubbing replays
// it and the cadence follows the speed. A hoof on the ground stays where it stands: it sweeps back
// under the body by exactly as far as the body goes, and in the air it swings forward low and
// eased, the forefoot peaking early as the knee folds and the hind foot lower and later. COW_LAND
// is when in the cycle each leg's hoof comes down (FL, FR, HL, HR).
const COW_STRIDE = 1.35, COW_DUTY = 0.64, COW_LIFT = [0.09, 0.07];   // m, share of the cycle, fore and hind lift (m)
const COW_LAND = [0.25, 0.75, 0, 0.5];
const cowHP = [0, 0];
// A hoof's place (x from its rest, y up) at `f` through its own cycle, from its landing.
function cowHoof(f: number, fore: boolean) {
  const D = COW_STRIDE * COW_DUTY;
  if (f < COW_DUTY) { cowHP[0] = D / 2 - D * (f / COW_DUTY); cowHP[1] = 0; return cowHP; }
  const u = (f - COW_DUTY) / (1 - COW_DUTY), e = u * u * (3 - 2 * u);
  // (Over the ground the hoof goes from rest to rest, a whole stride, while the body goes the
  // stride's share in the air.)
  cowHP[0] = -D / 2 + COW_STRIDE * e - (COW_STRIDE - D) * u;
  cowHP[1] = fore ? COW_LIFT[0] * Math.sin(Math.PI * Math.pow(u, 0.7)) : COW_LIFT[1] * Math.sin(Math.PI * u);
  return cowHP;
}

const COW_X = 0.34;   // from the cow's withers back to the middle of its barrel, where its origin is
const cowOut = Array.from({ length: COW_PARTS }, () => new THREE.Matrix4()), cowBase = new THREE.Matrix4().makeTranslation(COW_X, 0, 0);
const cowBody = new THREE.Matrix4(), cowM = new THREE.Matrix4(), cowE = new THREE.Euler(), cowQ = new THREE.Quaternion(), cowV = new THREE.Vector3(), cowOne = new THREE.Vector3(1, 1, 1);
const cowJ = new THREE.Vector3(), cowHx = [0, 0, 0, 0], cowHy = [0, 0, 0, 0];
const cowFract = (x: number) => x - Math.floor(x);
const cowSs = THREE.MathUtils.smoothstep;
// o = base times (x, y, z) turned by (rx, ry, rz), in the cow's frame.
const cowAt = (o: THREE.Matrix4, pre: THREE.Matrix4, x: number, y: number, z: number, rx: number, ry: number, rz: number) =>
  o.multiplyMatrices(pre, cowM.compose(cowV.set(x, y, z), cowQ.setFromEuler(cowE.set(rx, ry, rz)), cowOne));

// poseCow writes the cow's parts' matrices into cowOut, in its own frame: walking at its pace
// (odo m, v m/s), at time t, `graze` (0..1) lowering its head to the grass, `seed` a number of its
// own that sets its step's phase and its idle habits.
//
// Walking, the body sinks a little as its legs spread and its hips roll toward the hind leg in the air; the neck
// is carried lower than standing and the head nods once for each forefoot. Its legs fade from
// their places in the stride to standing square as it slows below about 0.35 m/s.
//
// Grazing, the neck swings down about its pivot and the head straightens toward upright at the
// poll, so the muzzle reaches the grass ahead of the forefeet; the left forefoot steps forward and
// the forequarters dip. Standing, a cow turns its head now and then, and grazing it swings it
// slowly from side to side as it crops. The tail sways with the hips at the walk and swishes at
// flies in bursts.
function poseCow(odo: number, v: number, t: number, graze: number, seed: number) {
  const go = cowSs(Math.abs(v), 0.02, 0.35), ph = odo / COW_STRIDE + cowFract(seed * 0.618), cyc = Math.PI * 2 * ph;
  for (let k = 0; k < 4; k++) {
    const [x, y] = cowHoof(cowFract(ph - COW_LAND[k]), COW_LEGS[k].fore);
    cowHx[k] = go * x; cowHy[k] = go * y;
  }
  // (Standing, some cows rest a hind foot a little forward.)
  if (cowFract(seed * 0.37) > 0.5) cowHx[3] += (1 - go) * 0.12;
  cowHx[0] += (1 - go) * 0.12 * graze;
  // The body sinks as far as its legs need to reach the hooves spread widest (bob, 3 cm at most),
  // which bobs it twice a cycle.
  let reach = 0;
  for (let k = 0; k < 4; k++) { const G = COW_LEGS[k]; reach = Math.max(reach, Math.hypot(G.hoof + cowHx[k] - G.x, cowHy[k] - G.y) - (G.a + G.b - 0.01)); }
  const bob = Math.min(0.03, reach), roll = 0.04 * go * Math.sin(cyc), pitch = 0.008 * go * Math.sin(2 * cyc) - 0.035 * graze;
  cowAt(cowBody, cowBase, 0, -bob - 0.02 * graze, 0, roll, 0, pitch);
  cowOut[0].copy(cowBody);
  // The head turns about the neck and the poll together.
  const look = Math.sin((t / (11 + 4 * cowFract(seed * 0.43)) + seed * 0.9) * Math.PI * 2);
  const yaw = (1 - go) * ((1 - graze) * 0.45 * cowSs(Math.abs(look), 0.3, 0.8) * Math.sign(look) + graze * 0.12 * Math.sin(t * 0.7 + seed * 2.1));
  const nod = go * 0.09 * Math.sin(2 * cyc + 1.2);
  cowAt(cowOut[1], cowBody, COW_NECK[0], COW_NECK[1], 0, 0, yaw * 0.5, -0.14 * go + 0.3 * nod - 1.2 * graze);
  cowAt(cowOut[11], cowOut[1], COW_POLL[0] - COW_NECK[0], COW_POLL[1] - COW_NECK[1], 0, 0, yaw * 0.5, nod + 0.08 * go + 0.38 * graze);
  // The tail hangs from its root, swaying a step behind the hips and swishing in bursts (lifted
  // back off the hocks as it does).
  const burst = Math.pow(Math.max(0, Math.sin((t / (5 + 3 * cowFract(seed * 0.29)) + seed * 2.3) * Math.PI * 2)), 6);
  cowAt(cowOut[2], cowBody, COW_TAIL[0], COW_TAIL[1], 0, 0.12 * go * Math.sin(cyc - 1.2) + 0.5 * burst * Math.sin(t * Math.PI * 2 * 1.3), 0, -0.04 - 0.25 * burst);
  // Each leg by two-bone IK from its top joint (moved with the body) to its hoof: the knee folds
  // forward of the line from the elbow to the hoof, the hock back of the line from the stifle.
  for (let k = 0; k < 4; k++) {
    const G = COW_LEGS[k];
    cowJ.set(G.x, G.y, G.z).applyMatrix4(cowM.compose(cowV.set(0, -bob - 0.02 * graze, 0), cowQ.setFromEuler(cowE.set(roll, 0, pitch)), cowOne));
    let dx = G.hoof + cowHx[k] - cowJ.x, dy = cowHy[k] - cowJ.y, d = Math.hypot(dx, dy);
    const dMax = G.a + G.b - 0.004, dMin = Math.abs(G.a - G.b) + 0.05;
    if (d > dMax) { dx *= dMax / d; dy *= dMax / d; d = dMax; } else if (d < dMin) { dx *= dMin / d; dy *= dMin / d; d = dMin; }
    const al = Math.atan2(dy, dx), A = Math.acos(THREE.MathUtils.clamp((G.a * G.a + d * d - G.b * G.b) / (2 * G.a * d), -1, 1));
    const up = al + (G.fore ? A : -A), kx = cowJ.x + G.a * Math.cos(up), ky = cowJ.y + G.a * Math.sin(up);
    const lo = Math.atan2(cowJ.y + dy - ky, cowJ.x + dx - kx);
    cowAt(cowOut[3 + k], cowBase, cowJ.x, cowJ.y, G.z, 0, 0, up + Math.PI / 2);
    cowAt(cowOut[7 + k], cowBase, kx, ky, G.z, 0, 0, lo + Math.PI / 2);
  }
}

// ---- the cow ---------------------------------------------------------------------------------
// A cow walking or standing, its parts meshes under `root`; each breed's parts' geometry is built
// once and shared.
const cowGeo = new Map<Coat, THREE.BufferGeometry[]>();
export class Cow {
  readonly root = new THREE.Group();
  private meshes: THREE.Mesh[];
  constructor(mat: THREE.Material, coat: Coat) {
    let g = cowGeo.get(coat);
    if (!g) { g = cowParts(coat).map((f) => { const b = new Batch(); f(b); const geo = b.build(mat)!.geometry; geo.userData.shared = true; return geo; }); cowGeo.set(coat, g); }
    this.meshes = g.map((geo) => { const m = new THREE.Mesh(geo, mat); m.matrixAutoUpdate = false; this.root.add(m); return m; });
  }
  // Walking at its pace (odo: how far it has come, v its speed) at time t, its head lowered
  // `graze` (0..1) to the grass; seed is a number of its own (poseCow).
  pose(odo: number, v: number, t: number, graze: number, seed: number) {
    poseCow(odo, v, t, graze, seed);
    for (let p = 0; p < COW_PARTS; p++) this.meshes[p].matrix.copy(cowOut[p]);
  }
}
// A cow standing in a field, baked into a batch: its coat, how far its head is lowered and a
// number of its own pick one of a few poses, each built once.
const cowModels = new Map<string, BatchModel>();
const cowBakeN = new THREE.Matrix3(), cowBakeV = new THREE.Vector3();
export function stampCow(b: Batch, x: number, z: number, yaw: number, coat: Coat, graze: boolean, seed: number, y = 0) {
  const key = `${coat}/${graze ? 1 : 0}/${seed % 3}`;
  let m = cowModels.get(key);
  if (!m) {
    poseCow(0, 0, 2.3 + (seed % 3) * 3.1, graze ? 1 : 0.1, seed % 3);
    const pos: number[] = [], nrm: number[] = [], col: number[] = [];
    // (Built for real even in a dry run, as parkedCar's: cars.ts.)
    const dry = BATCH.dry; BATCH.dry = false;
    cowParts(coat).forEach((f, p) => {
      const t = new Batch(); f(t); const q = t.take();
      cowBakeN.getNormalMatrix(cowOut[p]);
      for (let i = 0; i < q.count * 3; i += 3) {
        cowBakeV.set(q.pos[i], q.pos[i + 1], q.pos[i + 2]).applyMatrix4(cowOut[p]); pos.push(cowBakeV.x, cowBakeV.y, cowBakeV.z);
        cowBakeV.set(q.nrm[i], q.nrm[i + 1], q.nrm[i + 2]).applyMatrix3(cowBakeN).normalize(); nrm.push(cowBakeV.x, cowBakeV.y, cowBakeV.z);
        col.push(q.col[i], q.col[i + 1], q.col[i + 2]);
      }
    });
    BATCH.dry = dry;
    m = { pos: new Float32Array(pos), nrm: new Float32Array(nrm), col: new Float32Array(col), aux: null, count: pos.length / 3 };
    cowModels.set(key, m);
  }
  b.stamp(m, x, y, z, yaw, 0xffffff, false);
}
