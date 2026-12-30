// The elephants of the surreal town's plain (tools/view/svwlife.ts): their shapes and their walk, taken from the approved
// prototype on origin/claude/funny-cray-l0ael8 (tools/view/stilts.ts, commit 8dc8e465). Two things are changed: a stride is 28 m
// where it was 20, so that each foot lands 7 m from the road's middle and clear of a town street, and the shapes have fewer sides.
//
// An elephant's pose is a pure function of how far it has walked, so nothing has to time the traffic.
import * as THREE from "three@0.187.0";
import { Batch } from "../../src/geom.ts";

// ---- the elephants ----------------------------------------------------------------------------------
export const SVWL_PACE = 2.6;   // m/s: an elephant
const SVWL_STRIDE = 28, SVWL_DUTY = 0.62;   // m, the share of a stride a foot stands
const SVWL_HIP = 28, SVWL_HX = 3.2, SVWL_HZ = 1.45, SVWL_LIFT = 5.8;   // m: the hips' height, their places on the body, a foot's lift
export const SVWL_LEG = [7.6, 6.4, 5.9, 5.2, 3.9];                   // m: a leg's five pieces, hip to ankle
const SVWL_ANKLE = 0.8;   // m: the foot's height
// How far each piece leans forward for one unit of folding. A leg bends one way in a long curve: the thigh swings
// forward, the knee leads, and the shank and foot trail under it. A hind leg bends a little higher up than a fore leg.
const SVWL_FOLD = [[0.92, 0.72, -0.02, -0.72, -0.88], [0.78, 0.9, 0.3, -0.66, -0.98]];
// Each foot: hind or fore, its side, and its phase, so that it lands 7 m from the road's middle. The hind foot
// lands first and the fore foot of the same side 0.18 of a stride after it.
const SVWL_FEET = [[-1, -1, 0], [1, -1, 0.5], [-1, 1, 0.5], [1, 1, 0]].map(([fore, side, half]) => ({ fore, side, phase: (fore * SVWL_HX + SVWL_DUTY * SVWL_STRIDE / 2 - SVWL_STRIDE / 4) / SVWL_STRIDE + half }));
export const SVWL_TRUNK = 8;

const SVWL_SKIN = 0x7d7770, SVWL_SHANK = 0x6a645e, SVWL_KNUCKLE = 0x57514c, SVWL_STRAP = 0xb9842c, SVWL_QUILT = 0x2f4a63;
const svwlBarrel = [[0, 0], [0.42, 0.02], [0.74, 0.1], [0.93, 0.24], [1, 0.42], [0.99, 0.6], [0.9, 0.78], [0.66, 0.92], [0.34, 0.985], [0, 1]] as const;
const svwlRound = [[0, 0], [0.76, 0.17], [1, 0.5], [0.76, 0.83], [0, 1]] as const;

// A flat strap round the body at x, `w` wide, over an ellipse about height `cy`.
function svwlGirth(b: Batch, x: number, w: number, cy: number, ry: number, rz: number, color: number) {
  const N = 14, at = (i: number, s: number) => { const a = i / N * Math.PI * 2; return [x + s * w / 2, cy + Math.cos(a) * ry, Math.sin(a) * rz]; };
  for (let i = 0; i < N; i++) b.poly([at(i, 1), at(i, -1), at(i + 1, -1), at(i + 1, 1)], null, color);
}
// A lit window or a door on a house's wall: `face` 0 +x, 1 -x, 2 +z, 3 -z.
function svwlPane(b: Batch, face: number, along: number, y: number, out: number, w: number, h: number, color: number, lit = false) {
  if (lit) b.aux.z = -2;
  if (face < 2) b.box((face ? -1 : 1) * out, y, along, 0.12, h, w, color); else b.box(along, y, (face === 3 ? -1 : 1) * out, w, h, 0.12, color);
  b.aux.z = -1;
}
// The three small buildings the elephants carry, standing on y 0: a gabled cottage, a signal cabin, a town house.
function svwlLoad(b: Batch, kind: number) {
  const GLASS = 0x39424a;
  if (kind === 0) {
    b.box(0, 1.5, 0, 4.4, 3, 3.4, 0xe6dcc6); b.prism(0, 3.75, 0, 4.9, 1.7, 4.1, 0x8c4534); b.box(-1.4, 4.6, 0.5, 0.6, 1.6, 0.6, 0x9a5a44);
    for (const f of [2, 3]) { svwlPane(b, f, -1.3, 1.7, 1.7, 0.9, 1.1, GLASS, true); svwlPane(b, f, 1.3, 1.7, 1.7, 0.9, 1.1, GLASS); svwlPane(b, f, 0, 1.05, 1.7, 0.9, 2.1, 0x3d5a48); }
    for (const f of [0, 1]) svwlPane(b, f, 0, 1.8, 2.2, 1, 1.1, GLASS, f === 0);
  } else if (kind === 1) {
    b.box(0, 1.1, 0, 3.6, 2.2, 3, 0x96584a); b.box(0, 2.95, 0, 4.4, 1.5, 3.6, 0xe9e2cf); b.box(0, 3.05, 0, 4.46, 0.85, 3.66, GLASS);
    for (const x of [-2.2, -0.75, 0.75, 2.2]) for (const z of [-1.82, 1.82]) b.box(x, 3.05, z, 0.16, 0.9, 0.12, 0xe9e2cf);
    b.prism(0, 4.15, 0, 5.1, 0.9, 4.4, 0x46505a); svwlPane(b, 2, 0.9, 1, 1.5, 0.8, 1.8, 0x2c3f52); svwlPane(b, 3, -0.9, 1, 1.5, 0.8, 1.8, 0x2c3f52);
    b.aux.z = -2; b.box(0.75, 3.05, 1.85, 1.2, 0.7, 0.05, GLASS); b.box(-1.5, 3.05, -1.85, 1.2, 0.7, 0.05, GLASS); b.aux.z = -1;
  } else {
    b.box(0, 2.5, 0, 3.3, 5, 3, 0xc3c9c2); b.box(0, 5.1, 0, 3.7, 0.35, 3.4, 0x6c7470); b.box(0.9, 5.7, -0.8, 0.5, 1, 0.5, 0x7a5a4c);
    for (const f of [0, 1, 2, 3]) for (const y of [1.6, 3.8]) for (const s of [-0.75, 0.75]) svwlPane(b, f, s, y, f < 2 ? 1.65 : 1.5, 0.7, 1.15, GLASS, (f + (y > 2 ? 1 : 0) + (s > 0 ? 1 : 0)) % 3 === 0);
  }
}
// The body with its harness and load, about the middle of its four hips.
function svwlBody(b: Batch, kind: number) {
  b.pod("svwlBarrel", svwlBarrel, -5, 1.5, 0, 9.8, 2.55, 2.2, SVWL_SKIN, 12);
  b.pod("svwlRound", svwlRound, -3.6, 0.35, 0, 6.6, 1.75, 1.75, 0x6f6963, 8);          // (the belly's sag)
  for (const x of [-SVWL_HX, SVWL_HX]) for (const z of [-1, 1]) b.lathe("svwlRound", svwlRound, x, -1.6, z * 1.25, 1.15, 4.4, SVWL_SKIN, 7);
  b.pod("svwlRound", svwlRound, 2.7, 2.1, 0, 3, 1.6, 1.35, SVWL_SKIN, 8);                // (the neck)
  // The harness: two girths, a breast strap, and a quilted removal blanket under a timber pallet.
  svwlGirth(b, -1.5, 0.45, 1.4, 2.72, 2.33, SVWL_STRAP); svwlGirth(b, 1.7, 0.45, 1.4, 2.72, 2.33, SVWL_STRAP);
  for (const z of [-1, 1]) { b.box(0.1, 2.6, z * 2.0, 5.4, 1.9, 0.5, SVWL_QUILT); b.box(0.1, 1.62, z * 2.02, 5.45, 0.22, 0.54, 0xd9cfb8); b.box(3, 1.9, z * 1.9, 2.8, 0.35, 0.3, SVWL_STRAP); }
  b.box(0.1, 3.75, 0, 5.4, 0.5, 4.2, SVWL_QUILT);
  for (const z of [-1.7, 0, 1.7]) b.box(0.1, 4.15, z, 5.6, 0.35, 0.4, 0x6e5238);
  b.box(0.1, 4.42, 0, 5.8, 0.2, 4.3, 0xa07a50);
  b.dy = 4.52; svwlLoad(b, kind); b.dy = 0;
}
// The head about the neck's pivot, its tusks short and its brow high.
function svwlHead(b: Batch) {
  b.pod("svwlRound", svwlRound, -0.7, 0.5, 0, 3.4, 1.75, 1.4, SVWL_SKIN, 9);
  b.lathe("svwlRound", svwlRound, 0.75, 0.6, 0, 1.15, 2.1, SVWL_SKIN, 7);
  b.lathe("svwlRound", svwlRound, 1.7, -1.7, 0, 0.75, 2.6, SVWL_SKIN, 7);
  for (const z of [-1, 1]) {
    b.box(1.75, 0.75, z * 1.02, 0.28, 0.28, 0.16, 0x15120f);
    b.skin([[1.7, -0.9, z * 0.6], [2.4, -1.7, z * 0.75], [3.3, -2.0, z * 0.8]], (i) => [0.2, 0.17, 0.03][i], () => 0xf1ead6, 6);
  }
}
// One ear, hung from its root at the origin, reaching back (-x) and down; both faces are drawn.
function svwlEar(b: Batch) {
  const E = [[0, 1.1], [-0.9, 1.5], [-2.1, 1.0], [-2.5, -0.2], [-2.0, -1.5], [-1.0, -2.3], [-0.3, -1.3]];
  b.poly(E.map(([x, y]) => [x, y, 0.09]), null, 0x68625c); b.poly([...E].reverse().map(([x, y]) => [x, y, -0.09]), null, 0x8d7c73);
}
// Piece k of a leg, from its joint at the origin down -y, with the knuckle at its top.
function svwlPiece(b: Batch, k: number) {
  const L = SVWL_LEG[k];
  if (k === 0) b.skin([[0, 1, 0], [0, -0.6, 0], [0, -2.2, 0], [0, -L, 0]], (i) => [1.0, 0.95, 0.5, 0.31][i], () => SVWL_SKIN, 8);
  else { b.skin([[0, 0, 0], [0, -L * 0.25, 0], [0, -L, 0]], (i) => [0.4, 0.27, 0.36][i], () => SVWL_SHANK, 5); b.lathe("svwlRound", svwlRound, 0, -0.75, 0, 0.47, 1.5, SVWL_KNUCKLE, 6); }
}
function svwlFoot(b: Batch) {
  b.lathe("svwlRound", svwlRound, 0, -0.5, 0, 0.45, 1, SVWL_KNUCKLE, 6);
  b.lathe("svwlFoot", [[1, 0], [0.98, 0.25], [0.7, 0.7], [0.42, 1]], 0, -SVWL_ANKLE, 0, 0.85, SVWL_ANKLE, SVWL_SKIN, 9);
  for (const a of [-0.6, 0, 0.6]) b.box(Math.cos(a) * 0.8, -SVWL_ANKLE + 0.16, Math.sin(a) * 0.8, 0.16, 0.26, 0.3, 0xd8cfbc, -a);
}
function svwlTrunkPiece(b: Batch) { b.skin([[0, 0.12, 0], [0, -1.08, 0]], (i) => [0.5, 0.43][i], () => SVWL_SKIN, 6); }
function svwlTail(b: Batch) { b.skin([[0, 0, 0], [-0.35, -1.6, 0], [-0.3, -3.2, 0]], (i) => [0.2, 0.12, 0.08][i], () => SVWL_SKIN, 5); b.lathe("svwlRound", svwlRound, -0.3, -4.1, 0, 0.24, 1.1, 0x2c2825, 6); }

export const svwlMod = (a: number, n: number) => ((a % n) + n) % n;
// Where foot k stands or swings when the body has walked `s` m from the road's middle: its place along the
// walk, its height and how far it is through its swing (0 while it stands).
export function svwlFootAt(s: number, k: number): [number, number, number] {
  const F = SVWL_FEET[k], u = s / SVWL_STRIDE + F.phase, n = Math.floor(u), w = u - n, stand = (n - F.phase) * SVWL_STRIDE + F.fore * SVWL_HX + SVWL_DUTY * SVWL_STRIDE / 2;
  if (w < SVWL_DUTY) return [stand, 0, 0];
  const q = (w - SVWL_DUTY) / (1 - SVWL_DUTY), r = (1 - Math.cos(Math.PI * 2 * q)) / 2;
  // (It is over the height of a truck by the time it reaches one, and stays level from there, so the leg folds slowly.)
  return [stand + SVWL_STRIDE * q * q * (3 - 2 * q), SVWL_LIFT * (1 - (1 - r) ** 2.5), q];
}
// Parts of one elephant in the order svwlPose gives their matrices, by the name of their shape.
export const SVWL_PARTS: string[] = ["body", "head", "ear", "ear", "tail", ...Array(SVWL_TRUNK).fill("trunk"), ...[0, 1, 2, 3].flatMap(() => ["leg0", "leg1", "leg2", "leg3", "leg4", "foot"])];
const svwlhQ = new THREE.Quaternion(), svwlhE = new THREE.Euler(), svwlhA = new THREE.Vector3(), svwlhB = new THREE.Vector3(), svwlhC = new THREE.Vector3(), svwlOne = new THREE.Vector3(1, 1, 1);
const svwlBodyM = new THREE.Matrix4(), svwlHeadM = new THREE.Matrix4(), svwlTmp = new THREE.Matrix4(), svwlHipP = new THREE.Vector3(), svwlDn = new THREE.Vector3(), svwlFw = new THREE.Vector3(), svwlSd = new THREE.Vector3(), svwlhJ = new THREE.Vector3();
// An elephant's pose in its walk's own frame (+x the way it walks, the road's middle at x 0), from how far it
// has walked (`s`) and its own number (`seed`): a matrix for each of SVWL_PARTS.
export function svwlPose(s: number, seed: number, out: THREE.Matrix4[]) {
  const g = s / SVWL_STRIDE * Math.PI * 2, slow = g * 0.5 + seed * 2.1;
  // The body sways over the side that stands, dips a little at each of the two landings of a side, and nods.
  svwlBodyM.compose(svwlhA.set(s, SVWL_HIP + 0.22 * Math.sin(2 * g + 0.4), 0.55 * Math.sin(g + 0.9)), svwlhQ.setFromEuler(svwlhE.set(0.045 * Math.sin(g + 0.5), 0.02 * Math.sin(g), 0.018 * Math.sin(2 * g), "YXZ")), svwlOne);
  out[0].copy(svwlBodyM);
  const at = (parent: THREE.Matrix4, to: THREE.Matrix4, x: number, y: number, z: number, rx: number, ry: number, rz: number) => to.compose(svwlhA.set(x, y, z), svwlhQ.setFromEuler(svwlhE.set(rx, ry, rz, "YXZ")), svwlOne).premultiply(parent);
  at(svwlBodyM, svwlHeadM, 5.1, 2.5, 0, 0, 0.1 * Math.sin(slow), -0.05 + 0.06 * Math.sin(2 * g - 0.7)); out[1].copy(svwlHeadM);
  for (const [i, k] of [[2, -1], [3, 1]] as const) at(svwlHeadM, out[i], 0.35, 0.5, k * 1.2, 0, k * (0.5 + 0.16 * Math.sin(2 * g + seed + k * 0.3)), 0);
  at(svwlBodyM, out[4], -4.75, 2.2, 0, 0.22 * Math.sin(g + 1), 0, 0);
  // The trunk hangs from the brow as a chain, and each piece swings a little behind the one over it.
  svwlTmp.copy(svwlHeadM).multiply(svwlBodyM.clone().makeTranslation(2.0, -1.0, 0));
  for (let k = 0; k < SVWL_TRUNK; k++) {
    const c = 1 - k * 0.075, r = k === 0 ? 0.25 : -0.055 + 0.035 * Math.sin(2 * g - k * 0.45) + (k > 5 ? 0.3 : 0);
    svwlhQ.setFromEuler(svwlhE.set(0.03 * Math.sin(g - k * 0.4), 0, r));
    svwlTmp.multiply(out[5 + k].makeRotationFromQuaternion(svwlhQ)); out[5 + k].copy(svwlTmp).scale(svwlhC.set(c, 1, c));
    svwlTmp.multiply(svwlHeadM.clone().makeTranslation(0, -1, 0));
  }
  // The legs: five stiff pieces from the hip to the ankle, folded as much as the way between them asks.
  for (let k = 0; k < 4; k++) {
    const F = SVWL_FEET[k], [fx, fy, q] = svwlFootAt(s, k), p = SVWL_FOLD[F.fore > 0 ? 1 : 0], o = 5 + SVWL_TRUNK + k * 6;
    svwlHipP.set(F.fore * SVWL_HX, 0, F.side * SVWL_HZ).applyMatrix4(svwlBodyM); svwlhB.set(fx, fy + SVWL_ANKLE, F.side * SVWL_HZ);
    svwlDn.copy(svwlhB).sub(svwlHipP); const D = svwlDn.length(); svwlDn.divideScalar(D);
    svwlSd.set(1, 0, 0).cross(svwlDn).normalize(); svwlFw.copy(svwlDn).cross(svwlSd).normalize();
    let lo = 0, hi = 1.8, X = 0, Y = 0;
    for (let n = 0; n < 22; n++) { const a = (lo + hi) / 2; X = 0; Y = 0; for (let j = 0; j < 5; j++) { X += SVWL_LEG[j] * Math.sin(p[j] * a); Y += SVWL_LEG[j] * Math.cos(p[j] * a); } if (Math.hypot(X, Y) > D) lo = a; else hi = a; }
    const turn = Math.atan2(X, Y), fold = (lo + hi) / 2; svwlhJ.copy(svwlHipP);
    for (let j = 0; j < 5; j++) {
      const b = p[j] * fold - turn; svwlhA.copy(svwlDn).multiplyScalar(Math.cos(b)).addScaledVector(svwlFw, Math.sin(b));   // (the piece's way down)
      svwlhB.copy(svwlhA).negate(); svwlhC.crossVectors(svwlhB, svwlSd).normalize();
      out[o + j].makeBasis(svwlhC, svwlhB, svwlhA.crossVectors(svwlhC, svwlhB)).setPosition(svwlhJ); svwlhJ.addScaledVector(svwlhB, -SVWL_LEG[j]);
    }
    out[o + 5].makeRotationZ(-0.75 * Math.sin(Math.PI * q) * (1 - 0.55 * q) * (q > 0 ? 1 : 0)).setPosition(fx, fy + SVWL_ANKLE, F.side * SVWL_HZ);
  }
}
// The shapes by name: `body0`, `body1` and `body2` carry a cottage, a signal cabin and a town house.
export const SVWL_ELEPHANT: Record<string, (b: Batch) => void> = {
  body0: (b) => svwlBody(b, 0), body1: (b) => svwlBody(b, 1), body2: (b) => svwlBody(b, 2), head: svwlHead, ear: svwlEar, tail: svwlTail, trunk: svwlTrunkPiece, foot: svwlFoot,
  leg0: (b) => svwlPiece(b, 0), leg1: (b) => svwlPiece(b, 1), leg2: (b) => svwlPiece(b, 2), leg3: (b) => svwlPiece(b, 3), leg4: (b) => svwlPiece(b, 4),
};
