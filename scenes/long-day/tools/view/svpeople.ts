// The people of the surreal town's quiet street (tools/view.ts), a prototype: townspeople in dark coats who walk the
// pavements, a few impossible people among them, and three small scenes (a gardener who clips a cloud, a man whose
// umbrella rains on its inside, a man who carries his front door). `svpePeople` builds them all for the block, and the
// subject `svpeople` shows them on a plain street of grey walls.
//   make view VIDEO=1 VIEW='svpeople cam=chase x=-40 secs=12; svpeople cam=near x=-22 z=7.8 secs=12'
//
// Every pose is a function of the time alone. A walker's feet are planted at fixed places a step apart along the
// route, and each leg is bent to reach from the hip to its foot, so a foot on the ground stays where it is whatever
// the walker's pace. All the people and their things are the parts of one BatchedMesh, which is one draw. The man who
// is a hole into the sky and the rain under the umbrella are a second draw, since their material is the sky's (svsky.ts).
// The town's axes: +x along the street, y up. A person's frame: +x forward, +z their right, yaw as in figure.ts.
import * as THREE from "three@0.187.0";
import { Batch } from "../../src/geom.ts";
import { CURB_H } from "../../src/grid.ts";
import { num } from "./subject.ts";
import type { Built, Subject, ViewCtx } from "./subject.ts";
import { SVGR_CAST, SVGR_SHADE } from "./svground.ts";
import { svskMaterial } from "./svsky.ts";

const SVPE_PELVIS = 0.86, SVPE_THIGH = 0.42, SVPE_SHIN = 0.4, SVPE_ANKLE = 0.08;   // m, for a person of size 1: the hips' height, the leg's bones, the ankle's height
const SVPE_UPPER = 0.29, SVPE_FORE = 0.29;                                        // m: the arm's bones, the second one to the middle of the hand
const SVPE_STEP = 0.66, SVPE_HOLD = 0.58;   // m: a step; the share of a step's length on each side of a planted foot for which it stays planted
const SVPE_BIG = 1.17;   // how much larger than life everyone is, so that they are made out from the follow camera
const SVPE_CLOTH = 0xe0d9c8, SVPE_CLOUD = 0xffffff;

const svpeClamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const svpeEase = (v: number) => { const c = svpeClamp(v); return c * c * (3 - 2 * c); };
const svpeMix = (a: number, b: number, u: number) => a + (b - a) * u;
const svpeMod = (a: number, n: number) => ((a % n) + n) % n;

// ---- the shapes ---------------------------------------------------------------------------------
// A tapering block between two levels, each [height, depth along x, width along z, x of its middle].
type SvpeLevel = readonly [number, number, number, number?];
export function svpeTaper(b: Batch, lo: SvpeLevel, hi: SvpeLevel, color: number, foot = false, top = false) {
  const at = ([y, d, w, x = 0]: SvpeLevel, sx: number, sz: number): [number, number, number] => [x + sx * d / 2, y, sz * w / 2];
  const face = (p: number[], q: number[], r: number[], s: number[], n: [number, number, number]) => {
    b.tri(p[0], p[1], p[2], q[0], q[1], q[2], r[0], r[1], r[2], color, n); b.tri(p[0], p[1], p[2], r[0], r[1], r[2], s[0], s[1], s[2], color, n);
  };
  for (const s of [-1, 1]) {
    face(at(lo, s, -1), at(lo, s, 1), at(hi, s, 1), at(hi, s, -1), [s, 0, 0]);
    face(at(lo, -1, s), at(lo, 1, s), at(hi, 1, s), at(hi, -1, s), [0, 0, s]);
  }
  if (foot) face(at(lo, -1, -1), at(lo, 1, -1), at(lo, 1, 1), at(lo, -1, 1), [0, -1, 0]);
  if (top) face(at(hi, -1, -1), at(hi, 1, -1), at(hi, 1, 1), at(hi, -1, 1), [0, 1, 0]);
}
type SvpeHead = "man" | "woman" | "cloth" | "none" | "straw";
export interface SvpeLook { coat: number; legs: number; hat: number; band: number; skin: number; hair: number; woman?: boolean; head: SvpeHead; apron?: number; scarf?: number }
// The body from the hem of the coat to the collar, its origin between the hips.
function svpeTorso(b: Batch, L: SvpeLook) {
  b.dy = 0;
  const y = (v: number) => v - SVPE_PELVIS, c = L.coat;
  if (L.apron !== undefined) {
    // (Shirtsleeves, a waistcoat and a long apron.)
    svpeTaper(b, [y(0.78), 0.26, 0.38], [y(1.0), 0.24, 0.36], L.legs, true);
    svpeTaper(b, [y(1.0), 0.25, 0.37], [y(1.34), 0.27, 0.44], c); svpeTaper(b, [y(1.34), 0.27, 0.44], [y(1.48), 0.2, 0.38], c, false, true);
    svpeTaper(b, [y(0.5), 0.05, 0.42, 0.15], [y(1.02), 0.05, 0.38, 0.13], L.apron, true); svpeTaper(b, [y(1.02), 0.04, 0.27, 0.135], [y(1.34), 0.04, 0.24, 0.145], L.apron, false, true);
    b.box(-0.13, y(1.03), 0, 0.03, 0.05, 0.36, L.apron);
  } else if (L.woman) {
    svpeTaper(b, [y(0.33), 0.54, 0.64], [y(1.04), 0.28, 0.38], c, true); svpeTaper(b, [y(1.04), 0.28, 0.38], [y(1.32), 0.3, 0.47], c); svpeTaper(b, [y(1.32), 0.3, 0.47], [y(1.48), 0.21, 0.4], c, false, true); b.cyl(0, y(1.5), 0, 0.15, 0.08, 0xe0d9c8, 8);
    b.box(0, y(1.04), 0, 0.3, 0.07, 0.4, L.band);
  } else {
    svpeTaper(b, [y(0.42), 0.46, 0.6], [y(1.02), 0.32, 0.47], c, true); svpeTaper(b, [y(1.02), 0.32, 0.47], [y(1.33), 0.32, 0.56], c); svpeTaper(b, [y(1.33), 0.32, 0.56], [y(1.49), 0.22, 0.46], c, false, true);
    b.cyl(0, y(1.5), 0, 0.13, 0.07, 0xe0d9c8, 8); b.box(0.145, y(1.36), 0, 0.045, 0.24, 0.17, 0xe0d9c8); b.box(0.165, y(1.33), 0, 0.02, 0.2, 0.05, L.band);
  }
  if (L.scarf !== undefined) b.box(0.01, y(1.5), 0, 0.24, 0.09, 0.25, L.scarf);
  if (L.head === "none") {
    // (A stiff collar standing open, dark inside.)
    b.cyl(0, y(1.52), 0, 0.11, 0.13, 0xf0eadc, 10); b.cyl(0, y(1.587), 0, 0.088, 0.008, 0x08080a, 10);
  }
}
// The head and its hat, the origin at the neck (1.48 m up). `lift` raises the hat.
export function svpeBowler(b: Batch, y: number, hat: number, band: number) {
  b.cyl(0, y, 0, 0.27, 0.04, hat, 12);
  b.lathe("svpeBowler", [[1, 0], [1.02, 0.42], [0.86, 0.76], [0.5, 0.96], [0, 1]], 0, y + 0.01, 0, 0.19, 0.24, hat, 12); b.cyl(0, y + 0.05, 0, 0.198, 0.05, band, 12);
}
function svpeHead(b: Batch, L: SvpeLook) {
  if (L.head === "none") { svpeBowler(b, 0.62, L.hat, L.band); return; }
  if (L.head === "cloth") {
    // (A cloth over the whole head, drawn in at the neck and lying in folds on the shoulders.)
    b.lathe("svpeWrap", [[0.5, 0], [0.62, 0.16], [0.94, 0.42], [1, 0.62], [0.86, 0.84], [0.5, 0.97], [0, 1]], 0.005, 0.0, 0, 0.15, 0.37, SVPE_CLOTH, 9);
    b.lathe("svpeFall", [[1, 0], [0.8, 0.35], [0.36, 1]], 0, -0.13, 0, 0.225, 0.19, SVPE_CLOTH, 9);
    for (const [x, z, r] of [[0.1, 0.09, 0.4], [0.12, -0.05, -0.2], [-0.12, 0.05, 0.3], [-0.1, -0.1, -0.4]]) b.box(x, 0.09, z, 0.03, 0.22, 0.03, 0xc3bba9, r);
    return;
  }
  b.box(0, 0.05, 0, 0.12, 0.12, 0.12, L.skin); b.box(0.005, 0.185, 0, 0.2, 0.23, 0.19, L.skin); b.box(0.115, 0.17, 0, 0.035, 0.055, 0.035, L.skin);
  if (L.head === "man") { b.box(-0.045, 0.2, 0, 0.165, 0.17, 0.205, L.hair); svpeBowler(b, 0.305, L.hat, L.band); }
  else if (L.head === "straw") { b.box(-0.045, 0.2, 0, 0.165, 0.17, 0.205, L.hair); b.cyl(0, 0.3, 0, 0.29, 0.03, L.hat, 12); b.cyl(0, 0.37, 0, 0.145, 0.13, L.hat, 12); b.cyl(0, 0.335, 0, 0.152, 0.045, L.band, 12); }
  else {
    b.box(-0.05, 0.18, 0, 0.18, 0.23, 0.225, L.hair); b.box(-0.15, 0.13, 0, 0.09, 0.12, 0.14, L.hair);
    b.cyl(0.01, 0.29, 0, 0.28, 0.035, L.hat, 12); b.lathe("svpeCloche", [[1, 0], [0.98, 0.5], [0.75, 0.86], [0, 1]], -0.005, 0.29, 0, 0.18, 0.19, L.hat, 12); b.cyl(-0.005, 0.33, 0, 0.186, 0.055, L.band, 12);
  }
}
const svpeThigh = (b: Batch, c: number) => svpeTaper(b, [-SVPE_THIGH - 0.02, 0.135, 0.13], [0.03, 0.17, 0.16], c, true);
const svpeShin = (b: Batch, c: number) => svpeTaper(b, [-SVPE_SHIN - 0.02, 0.115, 0.11], [0.03, 0.135, 0.13], c, true);
// A shoe, the origin at the ankle.
function svpeShoe(b: Batch, c: number) { b.box(0.05, -SVPE_ANKLE + 0.035, 0, 0.27, 0.07, 0.11, c); b.box(-0.01, -0.02, 0, 0.13, 0.07, 0.1, c); }
const svpeUpper = (b: Batch, c: number) => svpeTaper(b, [-SVPE_UPPER - 0.03, 0.12, 0.115], [0.05, 0.14, 0.13], c, true, true);
function svpeFore(b: Batch, c: number, hand: number) { svpeTaper(b, [-SVPE_FORE + 0.06, 0.11, 0.105], [0.03, 0.12, 0.115], c, true); b.box(0, -SVPE_FORE, 0, 0.085, 0.12, 0.07, hand); }

function svpePuff(b: Batch, x: number, y: number, z: number, r: number, sy = 1, c = SVPE_CLOUD) {
  b.lathe("svpePuff", [[0, 0], [0.6, 0.1], [0.94, 0.33], [1, 0.52], [0.86, 0.76], [0.5, 0.94], [0, 1]], x, y - r * sy, z, r, 2 * r * sy, c, 10);
}
const SVPE_CANOPY = 0.94;   // m: the rain umbrella's radius
const SVPE_THINGS: Record<string, (b: Batch) => void> = {
  // An umbrella rolled up, hung by its crook from the hand; a briefcase; both with the hand at the origin.
  cane(b) { b.cyl(0, -0.34, 0, 0.034, 0.52, 0x17181b, 6); b.cyl(0, -0.36, 0, 0.012, 0.76, 0x17181b, 5); b.box(0.03, 0.03, 0, 0.1, 0.035, 0.03, 0x6b4a2c); },
  case(b) { b.box(0, -0.2, 0, 0.44, 0.29, 0.11, 0x5a3b26); b.box(0, -0.13, 0, 0.45, 0.04, 0.12, 0x3f2919); b.box(0, -0.03, 0, 0.13, 0.05, 0.03, 0x3f2919); },
  // An umbrella held up: its canopy has an upper and an under side.
  brolly(b) {
    b.cyl(0, 0.5, 0, 0.016, 1.3, 0x3a2a1e, 6); b.box(0.03, -0.14, 0, 0.09, 0.035, 0.03, 0x6b4a2c);
    const p = (i: number, r: number, y: number): [number, number, number] => [Math.cos(i * Math.PI / 4) * r, y, Math.sin(i * Math.PI / 4) * r];
    for (let i = 0; i < 8; i++) for (const [up, c] of [[1, i % 2 ? 0x24262c : 0x2c2f36], [-1, 0x43474f]] as const) {
      const a = p(i, SVPE_CANOPY, 0.86), d = p(i + 1, SVPE_CANOPY, 0.86), e = p(i, 0.56, 1.07), f = p(i + 1, 0.56, 1.07), n: [number, number, number] = [0, up, 0];
      b.tri(...a, ...d, ...f, c, n); b.tri(...a, ...f, ...e, c, n); b.tri(...e, ...f, 0, 1.17, 0, c, n);
    }
    b.cyl(0, 1.21, 0, 0.014, 0.1, 0x17181b, 5);
  },
  wet(b) { b.cyl(0, 0.006, 0, 0.98, 0.012, 0x59646e, 18); },
  // The cloud that is a hedge: a long bank of puffs, rounder at the top, level below.
  cloud(b) {
    for (const [x, y, z, r, s] of [[-0.62, -0.08, 0.03, 0.4, 0.82], [-0.18, -0.06, -0.08, 0.46, 0.8], [0.32, -0.08, 0.04, 0.44, 0.8], [0.74, -0.14, 0, 0.3, 0.85], [-0.98, -0.16, 0, 0.26, 0.85], [-0.38, 0.22, 0, 0.36, 1], [0.12, 0.28, 0.02, 0.4, 1], [0.52, 0.12, -0.04, 0.28, 1], [-0.1, -0.12, 0.26, 0.32, 0.8]]) svpePuff(b, x, y, z, r, s);
  },
  bit(b) { svpePuff(b, 0, 0, 0, 1, 0.8); svpePuff(b, 0.8, -0.1, 0.2, 0.65, 0.85); },
  // The stepladder, seen by whoever stands on it facing +x.
  ladder(b) {
    const W = 0xa08a62, D = 0x7d6a4a;
    for (const z of [-0.26, 0.26]) { const rail = (x0: number, x1: number, c: number) => { const L = Math.hypot(x1 - x0, 1.32); b.boxR((x0 + x1) / 2, 0.66, z, 0.07, L, 0.045, c, 0, 0, -Math.atan2(x1 - x0, 1.32)); }; rail(-0.42, 0.14, W); rail(0.66, 0.2, D); }
    for (const y of [0.25, 0.5, 0.75, 1.0]) b.box(-0.42 + 0.56 * y / 1.32, y - 0.02, 0, 0.17, 0.04, 0.5, W);
    b.box(0.17, 1.33, 0, 0.26, 0.05, 0.6, W); b.box(0.5, 0.45, 0, 0.03, 0.05, 0.5, D);
  },
  // One half of the shears, its pivot at the origin, its blade forward and its handle back.
  blade(b) { b.box(0.3, 0, 0.015, 0.62, 0.03, 0.1, 0xd6dadc); b.box(-0.15, 0, -0.02, 0.32, 0.05, 0.05, 0x8a6238); },
  // The front door's frame, standing across +x with its sill at y 0, and its leaf, hung at z 0 and reaching to +z.
  frame(b) { for (const z of [-0.51, 0.51]) b.box(0, 1.1, z, 0.16, 2.2, 0.1, 0xe0d9c8); b.box(0, 2.2, 0, 0.2, 0.14, 1.2, 0xe0d9c8); b.box(0, 0.02, 0, 0.18, 0.04, 0.94, 0x9a948a); },
  leaf(b) {
    const C = 0x7a302c, D = 0x561f1d; b.box(0, 1.08, 0.46, 0.055, 2.08, 0.91, C);
    for (const y of [0.52, 1.5]) for (const z of [0.26, 0.66]) b.box(0, y, z, 0.075, y > 1 ? 0.86 : 0.66, 0.28, D);
    b.box(0, 1.0, 0.84, 0.15, 0.07, 0.07, 0xc49a4a); b.box(0, 1.0, 0.46, 0.085, 0.05, 0.24, 0xc49a4a);
  },
};

// ---- the bodies ---------------------------------------------------------------------------------
type SvpeV = THREE.Vector3;
export interface SvpeFoot { at: SvpeV; yaw: number; pitch: number }   // the ankle, and the shoe's turn and tilt (its toe up is positive)
// A person's pose: the hips, the turn, and where the feet and hands are. A hand is in the person's own frame, for one
// of size 1: forward, up from the ground the hips stand over, and to the right.
export interface SvpePose { hip: SvpeV; base: number; yaw: number; lean: number; twist: number; turn: number; nod: number; feet: [SvpeFoot, SvpeFoot]; hands: [SvpeV, SvpeV] }
export const svpePose = (): SvpePose => ({ hip: new THREE.Vector3(), base: 0, yaw: 0, lean: 0, twist: 0, turn: 0, nod: 0, feet: [{ at: new THREE.Vector3(), yaw: 0, pitch: 0 }, { at: new THREE.Vector3(), yaw: 0, pitch: 0 }], hands: [new THREE.Vector3(), new THREE.Vector3()] });
export type SvpePart = "torso" | "head" | "thighL" | "thighR" | "shinL" | "shinR" | "shoeL" | "shoeR" | "upperL" | "upperR" | "foreL" | "foreR";
export type SvpePut = (part: SvpePart, m: THREE.Matrix4) => void;

const svpeA = new THREE.Vector3(), svpeB = new THREE.Vector3(), svpeC = new THREE.Vector3(), svpeD = new THREE.Vector3(), svpeE = new THREE.Vector3(), svpeF = new THREE.Vector3(), svpeS = new THREE.Vector3();
const svpeM = new THREE.Matrix4(), svpeN = new THREE.Matrix4(), svpeQ = new THREE.Quaternion(), svpeEu = new THREE.Euler();
// A bone's matrix: it hangs from `a` toward `b`, its front toward `front`.
function svpeBone(a: SvpeV, b: SvpeV, front: SvpeV, s: number): THREE.Matrix4 {
  const y = svpeC.subVectors(a, b).normalize(), x = svpeD.copy(front).addScaledVector(y, -front.dot(y)).normalize(), z = svpeE.crossVectors(x, y);
  return svpeM.makeBasis(x, y, z).scale(svpeS.setScalar(s)).setPosition(a);
}
// The joint between two bones of lengths l1 and l2 from `a` to `b`, bent toward `pole`. When `b` is out of reach it is brought in to where they reach.
function svpeJoint(a: SvpeV, b: SvpeV, l1: number, l2: number, pole: SvpeV, out: SvpeV): SvpeV {
  const u = svpeC.subVectors(b, a), far = u.length(), c = Math.min(far, l1 + l2 - 1e-3); u.divideScalar(far || 1);
  if (c < far) b.copy(a).addScaledVector(u, c);
  const along = (l1 * l1 - l2 * l2 + c * c) / (2 * c), off = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  svpeD.copy(pole).addScaledVector(u, -pole.dot(u)).normalize();
  return out.copy(a).addScaledVector(u, along).addScaledVector(svpeD, off);
}
// Every part of a person of size s in pose p.
export function svpeDraw(p: SvpePose, s: number, put: SvpePut) {
  const fwd = svpeA.set(Math.cos(p.yaw), 0, -Math.sin(p.yaw)), rx = Math.sin(p.yaw), rz = Math.cos(p.yaw);
  const T = svpeN.makeRotationFromEuler(svpeEu.set(0, p.yaw + p.twist, -p.lean, "YXZ")).scale(svpeS.setScalar(s)).setPosition(p.hip);
  put("torso", T);
  const neck = svpeB.set(0, 1.48 - SVPE_PELVIS, 0).applyMatrix4(T);
  put("head", svpeM.makeRotationFromEuler(svpeEu.set(0, p.yaw + p.turn, -p.lean * 0.4 - p.nod, "YXZ")).scale(svpeS.setScalar(s)).setPosition(neck));
  for (const i of [0, 1] as const) {
    const k = i ? 1 : -1, S = i ? "R" : "L", f = p.feet[i];
    const hip = svpeB.set(p.hip.x + rx * k * 0.095 * s, p.hip.y, p.hip.z + rz * k * 0.095 * s);
    const knee = svpeJoint(hip, f.at, SVPE_THIGH * s, SVPE_SHIN * s, fwd, svpeF);
    put(`thigh${S}`, svpeBone(hip, knee, fwd, s)); put(`shin${S}`, svpeBone(knee, f.at, fwd, s));
    put(`shoe${S}`, svpeM.makeRotationFromEuler(svpeEu.set(0, f.yaw, f.pitch, "YXZ")).scale(svpeS.setScalar(s)).setPosition(f.at));
    const sh = svpeB.set(0, 1.4 - SVPE_PELVIS, k * 0.255).applyMatrix4(T), h = p.hands[i];
    const hand = svpeHand(p, h, s, new THREE.Vector3()), pole = new THREE.Vector3(-fwd.x + rx * k * 0.5, -0.7, -fwd.z + rz * k * 0.5);
    const elbow = svpeJoint(sh, hand, SVPE_UPPER * s, SVPE_FORE * s, pole, svpeF);
    put(`upper${S}`, svpeBone(sh, elbow, fwd, s)); put(`fore${S}`, svpeBone(elbow, hand, fwd, s));
  }
}
// A point in a person's own frame, in the town.
export function svpeHand(p: SvpePose, h: SvpeV, s: number, out: SvpeV): SvpeV {
  const c = Math.cos(p.yaw), n = Math.sin(p.yaw);
  return out.set(p.hip.x + (c * h.x + n * h.z) * s, p.base + h.y * s, p.hip.z + (-n * h.x + c * h.z) * s);
}

// ---- the walk -----------------------------------------------------------------------------------
// A line to walk along: the place and direction `d` metres on, and the ground's height there.
export interface SvpeLine { at(d: number, out: { x: number; z: number; yaw: number }): void; ground(x: number, z: number): number }
const svpeSpot = { x: 0, z: 0, yaw: 0 };
// The pose of someone d metres along a line, `off` to the right of it. A walk of `total` metres starts and ends with
// the feet together. Foot n is planted n steps along, and moves while the body is over the other one.
export function svpeWalk(p: SvpePose, line: SvpeLine, d: number, s: number, off = 0, total = Infinity, swing = 0.42) {
  const S = SVPE_STEP * s, h = SVPE_HOLD * S, ends = total < Infinity, hold = (v: number) => ends ? svpeClamp(v, 0, total) : v;
  const go = ends ? svpeEase(Math.min(d, total - d) / (0.5 * S)) : 1;
  const put = (f: SvpeFoot, at: number, side: number, pitch: number, lift: number): number => {
    line.at(at, svpeSpot);
    const c = Math.cos(svpeSpot.yaw), n = Math.sin(svpeSpot.yaw), y = line.ground(svpeSpot.x, svpeSpot.z);
    // (Turned about the ball of the foot with the heel up, or about the heel with the toe up.)
    const px = (pitch < 0 ? 0.13 : -0.07) * s, ax = -px, ay = SVPE_ANKLE * s, cp = Math.cos(pitch), sp = Math.sin(pitch), fx = px + ax * cp - ay * sp;
    f.yaw = svpeSpot.yaw; f.pitch = pitch;
    f.at.set(svpeSpot.x + c * fx + n * (off + side), y + ax * sp + ay * cp + lift, svpeSpot.z - n * fx + c * (off + side)); return y;
  };
  for (const i of [0, 1] as const) {
    const n = 2 * Math.floor((d + h - i * S) / (2 * S)) + i, f = p.feet[i], side = (i ? 1 : -1) * 0.085 * s;
    const from = hold(n * S), to = hold((n + 2) * S), a = hold(n * S + h), b = hold((n + 2) * S - h);
    if (d <= a || b <= a || to <= from) {
      const q = (d - n * S) / h;   // -1 as the heel lands, 1 as the toe leaves
      put(f, d > a ? to : from, side, go * (q < 0 ? 0.28 * svpeEase((-q - 0.72) / 0.28) : -0.62 * svpeEase((q - 0.4) / 0.6)), 0);
    } else {
      const u = (d - a) / (b - a), g0 = put(f, from, side, -0.62 * go, 0), x0 = f.at.x, y0 = f.at.y, z0 = f.at.z, r0 = f.yaw;
      const g1 = put(f, to, side, 0.28 * go, 0), e = svpeEase(u), up = g1 > g0 ? svpeEase(u * 1.7) : svpeEase((u - 0.4) / 0.6);
      f.at.set(svpeMix(x0, f.at.x, e), svpeMix(y0, f.at.y, up) + Math.sin(Math.PI * u) * 0.05 * s, svpeMix(z0, f.at.z, e));
      f.yaw = r0 + Math.atan2(Math.sin(f.yaw - r0), Math.cos(f.yaw - r0)) * e; f.pitch = go * svpeMix(-0.62, 0.28, svpeEase(u * 1.15));
    }
  }
  let base = 0; for (const o of [-0.45, -0.15, 0.15, 0.45]) { line.at(d + o * S, svpeSpot); base += line.ground(svpeSpot.x, svpeSpot.z) / 4; }
  line.at(d, svpeSpot); const c = Math.cos(svpeSpot.yaw), n = Math.sin(svpeSpot.yaw), beat = Math.PI * d / S;
  p.base = base; p.yaw = svpeSpot.yaw; p.hip.set(svpeSpot.x + n * off, base + (0.866 - go * (0.012 - 0.024 * Math.cos(2 * beat))) * s, svpeSpot.z + c * off);
  p.lean = 0.03 * go; p.twist = go * 0.07 * Math.sin(beat); p.turn = 0; p.nod = 0;
  for (const i of [0, 1] as const) svpeSwing(p.hands[i], i, go * swing * Math.sin(beat) * (i ? -1 : 1));
}
// A hand hanging at its side, the arm swung forward by `a`, a little bent.
function svpeSwing(h: SvpeV, i: number, a: number) {
  const k = i ? 1 : -1, b = a + 0.22 + 0.25 * Math.max(0, a);
  h.set(SVPE_UPPER * Math.sin(a) + SVPE_FORE * Math.sin(b), 1.4 - SVPE_UPPER * Math.cos(a) - SVPE_FORE * Math.cos(b), k * 0.31);
}
// A pavement route: straight runs between corners, each corner rounded. Past its ends it goes on straight.
export function svpeRoute(pts: [number, number][], round = 1.1): SvpeLine & { length: number; where(x: number): number } {
  const P: number[][] = [], add = (x: number, z: number) => { const q = P[P.length - 1]; if (!q || Math.hypot(x - q[0], z - q[1]) > 1e-3) P.push([x, z, q ? q[2] + Math.hypot(x - q[0], z - q[1]) : 0]); };
  pts.forEach(([x, z], i) => {
    if (!i || i === pts.length - 1) { add(x, z); return; }
    const leg = ([a, c]: [number, number]) => { const l = Math.hypot(a - x, c - z); return [(a - x) / l, (c - z) / l]; }, u = leg(pts[i - 1]), v = leg(pts[i + 1]);
    for (let k = 0; k <= 10; k++) { const w = k / 10, a = (1 - w) ** 2 * round, c = w * w * round; add(x + u[0] * a + v[0] * c, z + u[1] * a + v[1] * c); }
  });
  const length = P[P.length - 1][2], way = (i: number) => Math.atan2(-(P[i + 1][1] - P[i][1]), P[i + 1][0] - P[i][0]);
  const at = (d: number, out: { x: number; z: number; yaw: number }) => {
    let i = 0; while (i < P.length - 2 && P[i + 1][2] <= d) i++;
    const u = (d - P[i][2]) / (P[i + 1][2] - P[i][2]);
    out.x = P[i][0] + (P[i + 1][0] - P[i][0]) * u; out.z = P[i][1] + (P[i + 1][1] - P[i][1]) * u; out.yaw = way(i);
  };
  // (`where`: how far along its run beside the street reaches x.)
  return { length, at, ground: svpeGround, where: (x) => { const i = P.findIndex((p, k) => k > 0 && Math.abs(P[k - 1][0] - p[0]) > 20), [x0, , d0] = P[i - 1]; return d0 + Math.abs(x - x0); } };
}
// The pavements' height, and the roadway's where the crossing street cuts them.
const svpeGround = (x: number, _z: number) => x > 3 && x < 15 ? 0 : CURB_H;

// ---- the cast -----------------------------------------------------------------------------------
export const svpeMan = (coat: number, o: Partial<SvpeLook> = {}): SvpeLook => ({ coat, legs: 0x2b2c31, hat: 0x131417, band: 0x3c3e46, skin: 0xe0ac86, hair: 0x3a2c22, head: "man", ...o });
export const svpeWoman = (coat: number, hat: number, o: Partial<SvpeLook> = {}): SvpeLook => ({ coat, legs: 0x3a3330, hat, band: 0x2b2624, skin: 0xe3b795, hair: 0x4a3322, woman: true, head: "woman", ...o });
interface SvpeWalker { look: SvpeLook; route: number; x: number; size: number; off?: number; carry?: "cane" | "case"; arm?: -1 | 1; sky?: boolean }
// The routes: along the near pavement (z > 0) with the traffic, back along block B's half of it, and along the far
// pavement against the traffic. Each comes out of a crossing street and goes away down another, so nobody appears
// or vanishes on the street itself.
const SVPE_ROUTES: { pts: [number, number][]; pace: number }[] = [
  { pts: [[-61.4, 36], [-61.4, 7.4], [79.4, 7.4], [79.4, 36]], pace: 1.24 },
  { pts: [[80.4, 36], [80.4, 8.25], [16.5, 8.25], [16.5, 46]], pace: 1.02 },
  { pts: [[79.4, -36], [79.4, -8.45], [-61.4, -8.45], [-61.4, -36]], pace: 1.16 },
];
// Each walker's place at time 0 is x on the route's run beside the street. (From 15 to 32 s nobody passes x 50 to 62 on the right, where the drive's
// delivery is filmed: svstops.ts.)
const SVPE_WALKERS: SvpeWalker[] = [
  { look: svpeMan(0x1c1e24), route: 0, x: -41, size: 1.04, carry: "cane" },
  { look: svpeMan(0x2a2c32, { head: "none", band: 0x4a3a34 }), route: 0, x: -9, size: 1.05 },
  { look: svpeWoman(0x5a2a28, 0x3a2e30), route: 0, x: 8, size: 0.97 },
  { look: svpeMan(0x24221f, { hat: 0x2a2320 }), route: 0, x: 55, size: 1.0, carry: "case" },
  { look: svpeMan(0x1c1e24, { head: "cloth" }), route: 1, x: 51, size: 1.03, off: 0.29, arm: -1 },
  { look: svpeWoman(0x4a2a28, 0, { head: "cloth" }), route: 1, x: 51, size: 0.96, off: -0.29, arm: 1 },
  { look: svpeWoman(0x26303a, 0x2c3238), route: 1, x: 62, size: 0.98, carry: "cane" },
  { look: svpeMan(0x2a2c32), route: 2, x: 7, size: 1.02, carry: "case" },
  { look: svpeMan(0x1c1e24), route: 2, x: 62, size: 1.06, sky: true },
  { look: svpeWoman(0x2e2622, 0x57483a), route: 2, x: -12, size: 0.96 },
];
const SVPE_GARDENER = svpeMan(0xd8d0be, { legs: 0x4a4238, hat: 0xb59a68, band: 0x5a2a28, head: "straw", apron: 0x3f4a5a });
const SVPE_RAINED = svpeMan(0x2a2c32), SVPE_DOORMAN = svpeMan(0x33353c, { band: 0x5a2a28 });

// ---- the man with the door ------------------------------------------------------------------------
// He goes from x0 to x1 and back. A stage of SVPE_STAGE metres is a walk with the door at his side, on the houses'
// side of him, then the door set down before him, opened, walked through, shut and taken up from behind him. At the
// end of the street he turns round and takes the door up from in front.
const SVPE_DOOR = { x0: -53, z: -7.35, stages: 5, walk: 4.76, through: 1.32, reach: 0.62, pace: 1.1 };
const SVPE_STAGE = SVPE_DOOR.walk + SVPE_DOOR.through, SVPE_SIDE = 1.25;   // SVPE_SIDE: how far round to his side the door is carried (rad from straight ahead)
// The metres walked `t` seconds into a walk of `total` that gathers and loses pace over 0.6 s, and the time it takes.
const svpeTime = (total: number, v: number) => total / v + 0.6;
function svpeGone(t: number, total: number, v: number): number {
  const T = svpeTime(total, v), u = svpeClamp(t, 0, T), r = 0.6;
  return u < r ? v * u * u / (2 * r) : u > T - r ? total - v * (T - u) ** 2 / (2 * r) : v * (u - r / 2);
}
const SVPE_BEATS = [svpeTime(SVPE_DOOR.walk, SVPE_DOOR.pace), 1.2, 0.9, svpeTime(SVPE_DOOR.through, 0.85), 0.5, 1.2];   // s: walk, set down, open, go through, shut, take up
const SVPE_ROUND = SVPE_BEATS.reduce((a, v) => a + v, 0), SVPE_TURN = 1.7, SVPE_LEG = SVPE_ROUND * SVPE_DOOR.stages + SVPE_TURN;
interface SvpeDoor { x: number; z: number; y: number; yaw: number; open: number }
function svpeDoorman(p: SvpePose, t: number, s: number, door: SvpeDoor) {
  const D = SVPE_DOOR, w = svpeMod(t + 4,   // (the first door is set down just after the start)
    2 * SVPE_LEG), back = w >= SVPE_LEG, way = back ? -1 : 1, side = back ? 1 : -1;
  let u = back ? w - SVPE_LEG : w; const stage = Math.min(D.stages - 1, Math.floor(u / SVPE_ROUND)), last = stage === D.stages - 1; u -= stage * SVPE_ROUND;
  const from = back ? D.x0 + D.stages * SVPE_STAGE : D.x0, start = from + way * stage * SVPE_STAGE;
  const line = (x0: number): SvpeLine => ({ at: (d, o) => { o.x = x0 + way * d; o.z = D.z; o.yaw = back ? Math.PI : 0; }, ground: () => CURB_H });
  // The beat he is in, and how far through it.
  let k = 0; const turning = last && u >= SVPE_ROUND - SVPE_BEATS[5] ? u - (SVPE_ROUND - SVPE_BEATS[5]) : -1;
  while (k < 5 && u >= SVPE_BEATS[k]) u -= SVPE_BEATS[k++];
  const e = svpeEase(u / SVPE_BEATS[k]);
  if (k === 0) svpeWalk(p, line(start), svpeGone(u, D.walk, D.pace), s, 0, D.walk, 0);
  else svpeWalk(p, line(start + way * D.walk), k < 3 ? 0 : k > 3 ? D.through : svpeGone(u, D.through, 0.85), s, 0, D.through, 0.25);
  const swing = [p.hands[0].clone(), p.hands[1].clone()] as const;
  // The door turns about him: `round` is its bearing from straight ahead, and `held` how firmly he has it.
  let round = 0, held = 0, high = 0, own = false; door.open = 0;
  if (k === 0) { round = SVPE_SIDE * side; held = high = 1; own = true; }
  else if (k === 1) { round = SVPE_SIDE * side * (1 - svpeEase(u / 0.95)); high = 1 - svpeEase((u - 0.45) / 0.6); held = 1 - svpeEase((u - 0.95) / 0.25); own = true; }
  else if (k === 5 && turning < 0) { const v = svpeEase((u - 0.15) / 0.9); round = side * svpeMix(Math.PI, SVPE_SIDE, v); high = svpeEase(u / 0.5); held = svpeEase((u - 0.3) / 0.5); own = true; }
  const ahead = start + way * (D.walk + D.reach + 0.04);
  if (k === 2) door.open = e; else if (k === 3) door.open = 1; else if (k === 4) door.open = 1 - e;
  if (turning >= 0) {
    // Round on the spot in three steps, and then the door from the front to his side, which is now the other hand.
    const v = turning, T = SVPE_TURN, S2 = -side, yaw0 = p.yaw, half = (a: number, b: number) => svpeEase((v - a) / (b - a)), q = [half(0.05, 0.4) * 0.5 + half(0.85, 1.2) * 0.5, half(0.45, 0.8)];
    p.yaw = yaw0 + Math.PI * svpeEase(v / 1.25);
    for (const i of [0, 1] as const) {
      const f = p.feet[i], a = yaw0 + Math.PI * q[i], z = (i ? 1 : -1) * 0.085 * s, up = i ? Math.sin(Math.PI * svpeClamp((v - 0.45) / 0.35)) : Math.sin(Math.PI * svpeClamp((v - 0.05) / 0.35)) + Math.sin(Math.PI * svpeClamp((v - 0.85) / 0.35));
      f.yaw = a; f.pitch = 0; f.at.set(p.hip.x + Math.sin(a) * z, CURB_H + SVPE_ANKLE * s + 0.05 * up, p.hip.z + Math.cos(a) * z);
    }
    const g = svpeEase((v - 1.25) / (T + SVPE_BEATS[5] - 1.25)); round = S2 * SVPE_SIDE * g; high = svpeEase((v - 1.2) / 0.5); held = svpeEase((v - 0.85) / 0.4); own = v > 1.25;
  }
  // (It stands with its hinges toward the houses both ways, so on the way back its other face is to him, and it opens the other way.)
  if (own) {
    const a = p.yaw - round, r = (D.reach + 0.04) - 0.2 * svpeEase(Math.abs(round) / SVPE_SIDE) * svpeEase((Math.PI - Math.abs(round)) / (Math.PI - SVPE_SIDE));
    door.x = p.hip.x + Math.cos(a) * r; door.z = p.hip.z - Math.sin(a) * r; door.yaw = a + (back !== turning >= 0 ? Math.PI : 0); door.y = CURB_H + 0.13 * high + (p.hip.y - CURB_H - 0.866 * s) * high;
  } else { door.x = ahead; door.z = D.z; door.yaw = 0; door.y = CURB_H; }
  // His hands: on the frame's two sides while he has it, and on the leaf as it opens.
  if (held > 0) {
    const r = (D.reach - 0.12 - 0.2 * svpeEase(Math.abs(round) / SVPE_SIDE)) / s;
    for (const i of [0, 1] as const) {
      const a = round + (i ? 1 : -1) * 0.62, h = p.hands[i], far = svpeEase((2.6 - Math.abs(a)) / 0.8) * held;
      h.lerpVectors(swing[i], svpeA.set(Math.cos(a) * r, 1.02, Math.sin(a) * r), far);
    }
  }
  if (back) door.open *= -1;
  const push = k === 2 ? svpeEase(u / 0.35) : k === 3 ? 1 - svpeEase(u / 0.6) : 0;
  if (push > 0) p.hands[1].lerpVectors(swing[1], svpeA.set(0.46, 1.08, 0.2), push);
}

// ---- the shadows ---------------------------------------------------------------------------------
// The shadows of n people in one mesh. The sun's direction is fixed, so a shadow is one flat shape: a figure's outline laid along
// the ground, and under the feet three discs, one on another, that darken towards the middle.
export function svpeShade(n: number): { mesh: THREE.BatchedMesh; put(i: number, x: number, y: number, z: number, s: number): void } {
  const flat = (tris: number[]) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(tris, 3)); return g; };
  const l = Math.hypot(SVGR_CAST[0], SVGR_CAST[1]), ax = -SVGR_CAST[1] / l / 2, az = SVGR_CAST[0] / l / 2, prof = [[0, 0.3], [0.4, 0.44], [0.45, 0.62], [1.35, 0.6], [1.5, 0.26], [1.72, 0.24], [1.74, 0.54], [1.8, 0.54], [1.82, 0.36], [2.0, 0.26]];
  const cast: number[] = [], foot: number[] = [], at = ([y, w]: number[], k: number) => [SVGR_CAST[0] * y + k * ax * w, 0, SVGR_CAST[1] * y + k * az * w];
  for (let i = 0; i + 1 < prof.length; i++) { const a = at(prof[i], -1), b = at(prof[i], 1), c = at(prof[i + 1], 1), d = at(prof[i + 1], -1); cast.push(...a, ...b, ...c, ...a, ...c, ...d); }
  for (const [r, h] of [[0.52, 0], [0.4, 0.002], [0.28, 0.004]]) for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, b = (i + 1) / 12 * Math.PI * 2; foot.push(0, h, 0, Math.cos(b) * r, h, Math.sin(b) * r, Math.cos(a) * r, h, Math.sin(a) * r); }
  const mesh = new THREE.BatchedMesh(n * 2, (cast.length + foot.length) / 3, 0, SVGR_SHADE), g = [mesh.addGeometry(flat(cast)), mesh.addGeometry(flat(foot))], M = new THREE.Matrix4();
  for (let i = 0; i < n; i++) for (const k of g) mesh.addInstance(k);
  mesh.sortObjects = false; mesh.frustumCulled = false; mesh.renderOrder = 1;
  // (Beside block A and block B the right pavement is in the shade of its houses from z = 7 on, but for the hall's plot.)
  return { mesh, put(i, x, y, z, s) { M.makeScale(s, 1, s).setPosition(x, y + 0.02, z); mesh.setMatrixAt(i * 2 + 1, M); const lit = z < 7 || x > 0 && x < 34; if (!lit) M.makeScale(0, 0, 0); mesh.setMatrixAt(i * 2, M); } };
}

// ---- the block's people ---------------------------------------------------------------------------
export function svpeShape(draw: (b: Batch) => void, mat: THREE.Material): THREE.BufferGeometry {
  const b = new Batch(); draw(b); const g = b.build(mat)!.geometry;
  if (!g.getAttribute("aAux")) { const a = new Float32Array(g.getAttribute("position").count * 3); for (let i = 2; i < a.length; i += 3) a[i] = -1; g.setAttribute("aAux", new THREE.BufferAttribute(a, 3)); }
  return g;
}
// A person's shapes, by the part's name.
export function svpeShapes(L: SvpeLook, mat: THREE.Material): Record<SvpePart, THREE.BufferGeometry> {
  const g = (f: (b: Batch) => void) => svpeShape(f, mat), sleeve = L.apron !== undefined ? 0xe0d9c8 : L.coat, hand = L.apron !== undefined ? L.skin : L.head === "none" ? 0xded6c4 : L.woman ? 0x2b2624 : L.skin;
  const thigh = g((b) => svpeThigh(b, L.legs)), shin = g((b) => svpeShin(b, L.legs)), shoe = g((b) => svpeShoe(b, 0x141416)), upper = g((b) => svpeUpper(b, sleeve)), fore = g((b) => svpeFore(b, sleeve, hand));
  return { torso: g((b) => svpeTorso(b, L)), head: g((b) => svpeHead(b, L)), thighL: thigh, thighR: thigh, shinL: shin, shinR: shin, shoeL: shoe, shoeR: shoe, upperL: upper, upperR: upper, foreL: fore, foreR: fore };
}
const SVPE_DROPS = 30, SVPE_BITS = 9, SVPE_CLIP = 12;   // the drops and the clippings in the air; s: the gardener's round
export function svpePeople(ctx: ViewCtx): { root: THREE.Group; frame(t: number): void } {
  const mat = ctx.mats.solid, root = new THREE.Group(), M = new THREE.Matrix4(), pose = svpePose(), at = new THREE.Vector3(), scale = new THREE.Vector3();
  // The shapes, each once, and the instances that show them.
  const shapes: THREE.BufferGeometry[] = [], uses: number[] = [], add = (g: THREE.BufferGeometry) => { let i = shapes.indexOf(g); if (i < 0) i = shapes.push(g) - 1; return uses.push(i) - 1; };
  const thing: Record<string, THREE.BufferGeometry> = {}; for (const [k, f] of Object.entries(SVPE_THINGS)) thing[k] = svpeShape(f, mat);
  const body = (L: SvpeLook) => { const g = svpeShapes(L, mat), ids = {} as Record<SvpePart, number>; for (const k of Object.keys(g) as SvpePart[]) ids[k] = add(g[k]); return ids; };
  const routes = SVPE_ROUTES.map((r) => ({ line: svpeRoute(r.pts), pace: r.pace }));
  const walkers = SVPE_WALKERS.map((w) => ({ ...w, ids: w.sky ? null : body(w.look), prop: w.carry ? add(thing[w.carry]) : -1, d0: routes[w.route].line.where(w.x) }));
  const clip = { ids: body(SVPE_GARDENER), ladder: add(thing.ladder), cloud: add(thing.cloud), blades: [add(thing.blade), add(thing.blade)], bits: Array.from({ length: SVPE_BITS }, () => add(thing.bit)) };
  const rain = { ids: body(SVPE_RAINED), brolly: add(thing.brolly), wet: add(thing.wet) };
  const door = { ids: body(SVPE_DOORMAN), frame: add(thing.frame), leaf: add(thing.leaf), at: { x: 0, y: 0, z: 0, yaw: 0, open: 0 } as SvpeDoor };
  const all = new THREE.BatchedMesh(uses.length, shapes.reduce((a, g) => a + g.getAttribute("position").count, 0), 0, mat);
  all.sortObjects = false; all.frustumCulled = false;   // (each part is culled on its own)
  const ids = shapes.map((g) => all.addGeometry(g)); for (const i of uses) all.addInstance(ids[i]);
  root.add(all);
  // The small scenes are posed at life size and then enlarged about a point on the pavement, `big`, so that hands stay on the things they hold.
  const big = new THREE.Matrix4(), about = (x: number, z: number) => { big.makeScale(SVPE_BIG, SVPE_BIG, SVPE_BIG).setPosition(x * (1 - SVPE_BIG), CURB_H * (1 - SVPE_BIG), z * (1 - SVPE_BIG)); }, bigger = new THREE.Matrix4();
  const put = (own: Record<SvpePart, number>, m2 = false): SvpePut => (k, m) => { all.setMatrixAt(own[k], m2 ? bigger.multiplyMatrices(big, m) : m); };
  const place = (id: number, x: number, y: number, z: number, yaw: number, tilt = 0, roll = 0, s = 1, m2 = true) => { const m = setAt(x, y, z, yaw, tilt, roll, s); all.setMatrixAt(id, m2 ? bigger.multiplyMatrices(big, m) : m); };
  // Everyone's shadow is a flat shape on the ground, thrown the way the houses' are, over a darker patch at their feet
  // that is there in the shade of the houses too.
  const shade = svpeShade(walkers.length + 3); root.add(shade.mesh); const under = (i: number, x: number, z: number, s: number) => shade.put(i, x, svpeGround(x, z), z, s);

  // What is filled with the sky, the man who is a hole and the rain under the umbrella, is written into one geometry each
  // frame. It has no shading, so the man shows as an outline.
  const hole = SVPE_WALKERS.find((w) => w.sky)!, own = svpeShapes(hole.look, mat), starts = {} as Record<SvpePart, number>; let count = 0;
  for (const k of Object.keys(own) as SvpePart[]) { starts[k] = count; count += own[k].getAttribute("position").count; }
  const drop = svpeShape((b) => b.box(0, 0, 0, 1, 1, 1), mat), rainAt = count; count += SVPE_DROPS * drop.getAttribute("position").count;
  const spots = new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage), skyGeo = new THREE.BufferGeometry().setAttribute("position", spots);
  const sky = new THREE.Mesh(skyGeo, svskMaterial()); sky.frustumCulled = false; root.add(sky);
  const write = (g: THREE.BufferGeometry, from: number, m: THREE.Matrix4) => {
    const P = g.getAttribute("position").array, e = m.elements, out = spots.array; let o = from * 3;
    for (let i = 0; i < P.length; i += 3) { const x = P[i], y = P[i + 1], z = P[i + 2]; out[o++] = e[0] * x + e[4] * y + e[8] * z + e[12]; out[o++] = e[1] * x + e[5] * y + e[9] * z + e[13]; out[o++] = e[2] * x + e[6] * y + e[10] * z + e[14]; }
  };
  const putSky: SvpePut = (k, m) => write(own[k], starts[k], m);
  const setAt = (x: number, y: number, z: number, yaw: number, tilt = 0, roll = 0, sx = 1, sy = sx, sz = sx) => M.compose(at.set(x, y, z), svpeQ.setFromEuler(svpeEu.set(roll, yaw, tilt, "YXZ")), scale.set(sx, sy, sz));

  const walk = (t: number) => walkers.forEach((w, i) => {
    const R = routes[w.route], L = R.line.length, gone = w.d0 + R.pace * t + 0.25 * Math.sin(t * 0.37 + w.route * 2 + (w.arm ? 0 : i)), lap = Math.floor(gone / L) * L;
    // (A step is counted on from lap to lap, and the line goes on straight past its ends for a foot that is there.)
    const size = (w.arm ? 1 : w.size) * SVPE_BIG;
    svpeWalk(pose, { at: (d, o) => R.line.at(d - lap, o), ground: R.line.ground }, gone, size, (w.off ?? 0) * SVPE_BIG, Infinity, w.arm ? 0.3 : 0.42);
    if (w.arm) {
      // (Arm in arm: his forearm across him, her hand on it. They step together, so both walk at size 1.)
      const j = w.arm > 0 ? 1 : 0; pose.hands[j].set(0.24, 1.06, w.arm * (w.look.woman ? 0.4 : 0.16)); pose.twist = 0;
    }
    if (w.carry) { const h = pose.hands[1]; h.x = h.x * 0.45 + 0.03; h.y = w.carry === "case" ? 0.83 : 0.86; }
    svpeDraw(pose, size, w.ids ? put(w.ids) : putSky); under(i, pose.hip.x, pose.hip.z, size);
    if (w.prop >= 0) { svpeHand(pose, pose.hands[1], size, svpeA); place(w.prop, svpeA.x, svpeA.y, svpeA.z, pose.yaw, w.carry === "cane" ? -0.32 : 0, 0, size, false); }
  });
  // Somebody standing with their feet apart.
  const stand = (x: number, y: number, z: number, yaw: number, s: number) => {
    pose.base = y; pose.yaw = yaw; pose.hip.set(x, y + 0.866 * s, z); pose.lean = pose.twist = pose.turn = pose.nod = 0;
    for (const i of [0, 1] as const) { const k = (i ? 1 : -1) * 0.12 * s, f = pose.feet[i]; f.yaw = yaw - (i ? 0.2 : -0.2); f.pitch = 0; f.at.set(x + Math.sin(yaw) * k, y + SVPE_ANKLE * s, z + Math.cos(yaw) * k); svpeSwing(pose.hands[i], i, 0); }
  };
  const gardener = (t: number) => {
    const X = -13.6, Z = 8.3, s = 1.02, w = (Math.PI * 2 / SVPE_CLIP) * t, side = (v: number) => 0.34 * Math.sin((Math.PI * 2 / SVPE_CLIP) * v), yaw = Math.PI + side(t); about(X, Z); under(walkers.length, X + 0.1, Z, 1.3);
    place(clip.ladder, X, CURB_H, Z, Math.PI);
    place(clip.cloud, X - 1.5, CURB_H + 1.44 + 0.03 * Math.sin(w), Z + 0.05, 0);
    stand(X + 0.1, CURB_H + 0.75, Z, Math.PI, s); pose.lean = 0.24; pose.twist = side(t) * 0.8; pose.turn = side(t); pose.nod = 0.22;
    // (Four snips, then a look at the work, three times a round.)
    const beat = svpeMod(t, 4) / 0.75, snip = beat < 4 ? 0.5 - 0.5 * Math.cos(beat * Math.PI * 2) : 0, gap = 0.1 + 0.42 * snip;
    const tip = (v: number, o: SvpeV) => { const a = Math.PI + side(v); return o.set(X + 0.1 + Math.cos(a) * 0.62, CURB_H + 2.06, Z - Math.sin(a) * 0.62); }, V = tip(t, new THREE.Vector3());
    clip.blades.forEach((id, i) => {
      const k = i ? 1 : -1, a = yaw + k * gap; place(id, V.x, V.y + k * 0.012, V.z, a, -0.1, 0, 1.15);
      // (A handle ends 0.3 m behind the pivot, on the other side from its blade.)
      const hx = V.x - Math.cos(a) * 0.32 - pose.hip.x, hz = V.z + Math.sin(a) * 0.32 - pose.hip.z; pose.hands[i].set(-hx / s, (V.y + 0.03 - pose.base) / s, -hz / s);
    });
    svpeDraw(pose, s, put(clip.ids, true));
    clip.bits.forEach((id, i) => {
      const life = 6, u = svpeMod(t / life + i / SVPE_BITS, 1), born = t - u * life; tip(born, V);
      const r = 0.12 * (0.75 + 0.35 * Math.sin(i * 2.4)) * svpeEase(u * 9) * svpeEase((1 - u) * 2.2);
      place(id, V.x - 0.45 + 0.16 * Math.sin(u * 5 + i * 1.7), V.y + 0.1 + 2.3 * u, V.z + 0.28 * Math.sin(i * 2.1) + 0.14 * Math.sin(u * 4 + i), i + u * 2, 0, 0, Math.max(1e-3, r));
    });
  };
  const rained = (t: number) => {
    const X = 40, Z = -7.55, s = 1.04, yaw = -Math.PI / 2 - 0.35, u = svpeMod(t, 12); about(X, Z); under(walkers.length + 1, X, Z, 1.25);
    stand(X, CURB_H, Z, yaw, s);
    // (Every 12 s he puts a hand out past the umbrella's edge into the dry air, and takes it in again.)
    const feel = svpeEase((u - 4) / 0.9) * (1 - svpeEase((u - 8.2) / 0.9)), cx = 0.1, cz = 0.13;
    pose.hands[1].set(cx, 1.26, cz); pose.hands[0].lerp(svpeA.set(0.42, 1.28, -0.62), feel); pose.turn = 0.75 * feel; pose.nod = -0.12 * feel; pose.lean = 0.03;
    const C = svpeHand(pose, svpeA.set(cx, 1.26, cz), s, new THREE.Vector3());
    svpeDraw(pose, s, put(rain.ids, true)); place(rain.brolly, C.x, C.y, C.z, 0.2); place(rain.wet, C.x, CURB_H, C.z, 0);
    for (let i = 0; i < SVPE_DROPS; i++) {
      const r = 0.8 * Math.sqrt(0.3 + 0.7 * (i + 0.5) / SVPE_DROPS), a = i * 2.39996, top = C.y + 0.8 + Math.min(0.2, (SVPE_CANOPY - r) * 0.5), len = 0.2, f = svpeMod(t * 1.55 + svpeMod(Math.sin(i * 12.99) * 437.58, 1), 1), y = svpeMix(top, CURB_H, f);
      const hi = Math.min(top, y + len / 2), lo = Math.max(CURB_H + 0.01, y - len / 2);
      write(drop, rainAt + i * 36, bigger.multiplyMatrices(big, setAt(C.x + Math.cos(a) * r, (hi + lo) / 2, C.z + Math.sin(a) * r, a, 0, 0, 0.035, Math.max(1e-3, hi - lo), 0.035)));
    }
  };
  const carrier = (t: number) => {
    const s = 1.0, D = door.at; svpeDoorman(pose, t, s, D); about(SVPE_DOOR.x0, SVPE_DOOR.z); svpeDraw(pose, s, put(door.ids, true)); under(walkers.length + 2, svpeMix(SVPE_DOOR.x0, pose.hip.x, SVPE_BIG), SVPE_DOOR.z, 1.2);
    place(door.frame, D.x, D.y, D.z, D.yaw);
    const h = svpeA.set(0, 0, -0.46).applyAxisAngle(svpeB.set(0, 1, 0), D.yaw); place(door.leaf, D.x + h.x, D.y, D.z + h.z, D.yaw + 1.75 * D.open);
  };
  // (The cloud is a little brighter than white by day and far brighter after dark, so that its shaded side stays white.)
  let dark = -1; const tint = new THREE.Color();
  return { root, frame(t) { if (ctx.night.value !== dark) { dark = ctx.night.value; for (const id of [clip.cloud, ...clip.bits]) all.setColorAt(id, tint.setScalar(1.25 + 2.75 * dark)); }
    walk(t); gardener(t); rained(t); carrier(t); spots.needsUpdate = true; } };
}

// ---- the subject ----------------------------------------------------------------------------------
// A plain street to see them on: a road, pavements, and grey walls at the houses' fronts.
function svpeStage(b: Batch) {
  const lay = (x0: number, x1: number, z0: number, z1: number, y: number, c: number) => b.box((x0 + x1) / 2, y - 0.1, (z0 + z1) / 2, x1 - x0, 0.2, z1 - z0, c);
  lay(-90, 110, -6, 6, 0, 0x55575b); for (const k of [-1, 1]) lay(3, 15, k > 0 ? 6 : -60, k > 0 ? 60 : -6, 0, 0x55575b); lay(-90, 110, -60, 60, -0.12, 0x7d7f78);
  for (const s of [-1, 1]) for (const [x0, x1] of [[-63, 3], [15, 81]]) {
    lay(x0, x1, Math.min(s * 6, s * 9), Math.max(s * 6, s * 9), CURB_H, 0x9c9a94); for (const x of [x0 + 1.5, x1 - 1.5]) lay(x - 1.5, x + 1.5, Math.min(s * 9, s * 50), Math.max(s * 9, s * 50), CURB_H, 0x9c9a94);
    for (let x = x0 + 3, i = 0; x < x1 - 4; x += 10, i++) b.box(x + 5, 3.6, s * 14, 10, 7.2, 9.2, [0xb0a898, 0x7f8a94, 0x8d6a5e, 0xcfc4ac][i % 4]);
  }
}
const svpeSubject: Subject = {
  about: "the surreal street's people on a plain street: from= the time it begins (s), cam=chase|low (x= the truck's rear axle, v= its speed) or cam=near (x=, z=, ex=, ey=, ez= the eye from there)",
  make(ctx, p): Built {
    const root = new THREE.Group(), b = new Batch(); svpeStage(b); const stage = b.build(ctx.mats.solid)!; stage.frustumCulled = false; root.add(stage);
    const people = svpePeople(ctx); root.add(people.root);
    const box = new Batch(); box.box(1.5, 1.9, 0, 7, 2.8, 2.4, 0xc8c4ba); const truck = box.build(ctx.mats.solid)!; root.add(truck);
    const from = num(p, "from", 0); let said = false;
    return {
      root, focus: new THREE.Vector3(0, 1, 0), size: 4, ground: false, sky: 0xc9d0d2,
      frame(t, shot) {
        const P = shot.params, a = performance.now(); people.frame(t + from); const ms = performance.now() - a; truck.position.set(num(P, "x", 0) + num(P, "v", 0) * t, 0, 3); truck.visible = P.cam === "chase" || P.cam === "low";
        const I = ctx.renderer.info; if (!said && t > 0.5 && I.render.triangles) {
          said = true; let calls = 0, tris = 0; people.root.traverse((o) => { if (!(o instanceof THREE.Mesh)) return; calls++; if (o instanceof THREE.BatchedMesh) for (let i = 0; i < o.instanceCount; i++) tris += o.getGeometryRangeAt(o.getGeometryIdAt(i))!.count / 3; else tris += o.geometry.getAttribute("position").count / 3; });
          ctx.sys.log(`svpeople: ${tris} triangles in ${calls} draws, posed in ${ms.toFixed(2)} ms; the frame ${I.render.triangles} in ${I.render.calls}`);
        }
      },
      camera(cam, shot, t) {
        const P = shot.params, x = num(P, "x", 0) + num(P, "v", 0) * t; if (P.cam === undefined) return false;
        cam.up.set(0, 1, 0); if (P.fov === undefined) cam.fov = P.cam === "near" ? 40 : 50;
        if (P.cam === "chase") { cam.position.set(x - 12.8, 13, 3); cam.lookAt(x + 24, 0, 1.5); }
        else if (P.cam === "low") { cam.position.set(x - 12.8, 3.2, 3); cam.lookAt(x + 24, 1.5, 1.5); }
        else { const z = num(P, "z", 0); cam.position.set(x + num(P, "ex", -9), num(P, "ey", 4), z + num(P, "ez", z > 0 ? -10 : 10)); cam.lookAt(x + num(P, "ax", 0), num(P, "ay", 1.1), z); }
        return true;
      },
    };
  },
};
export const SUBJECTS_SVPEOPLE: Record<string, Subject> = { svpeople: svpeSubject };
