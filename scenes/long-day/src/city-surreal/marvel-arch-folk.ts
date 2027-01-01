// Everyone and everything that moves in the arch's busy street (marvel-arch.ts), in the set's own metres and by its own clock (marvel-arch-way.ts): the people who cross the road
// before and behind the small truck, the dog on its leash, the cat beside the little arch, the vehicles, and the crowd on the pavements. Each is where the truck lets it by, so
// none of them can be moved without the check of the gaps (tools/archcheck.ts).
import * as THREE from "three@0.187.0";
import type { MarvelMats } from "./marvel-show.ts";
import { vicRigs } from "../city-victorian/victorian-vehicles.ts";
import { shade } from "../colour.ts";
import { Batch } from "../geom.ts";
import { CURB_H } from "../grid.ts";
import { HORSE_PARTS } from "../horse.ts";
import { ARCH_CAST, ARCH_SHADE, archBox, archShadow } from "./marvel-arch-set.ts";
import { ARCH_AX, ARCH_BEND, ARCH_BR, ARCH_DOOR, ARCH_FRONT, ARCH_NOSE, ARCH_RAMP0, ARCH_ROAD, ARCH_TAIL, ARCH_WAY, archAt, archClamp, archEase, archLane, archMix, archPlace, archS, archWayY, archWhen } from "./marvel-arch-way.ts";

const ARCH_BODY_PELVIS = 0.86, ARCH_BODY_THIGH = 0.42, ARCH_BODY_SHIN = 0.4, ARCH_BODY_ANKLE = 0.08;   // m, for a person of size 1: the hips' height, the leg's bones, the ankle's height
const ARCH_BODY_UPPER = 0.29, ARCH_BODY_FORE = 0.29;                                        // m: the arm's bones, the second one to the middle of the hand
const ARCH_BODY_STEP = 0.66, ARCH_BODY_HOLD = 0.58;   // how much larger than life everyone is, so that they are made out from the follow camera
const ARCH_BODY_CLOTH = 0xe0d9c8, ARCH_BODY_CLOUD = 0xffffff;
const archBodyClamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const archBodyEase = (v: number) => { const c = archBodyClamp(v); return c * c * (3 - 2 * c); };
const archBodyMix = (a: number, b: number, u: number) => a + (b - a) * u;
// ---- the shapes ---------------------------------------------------------------------------------
// A tapering block between two levels, each [height, depth along x, width along z, x of its middle].
type ArchBodyLevel = readonly [number, number, number, number?];
function archBodyTaper(b: Batch, lo: ArchBodyLevel, hi: ArchBodyLevel, color: number, foot = false, top = false) {
  const at = ([y, d, w, x = 0]: ArchBodyLevel, sx: number, sz: number): [number, number, number] => [x + sx * d / 2, y, sz * w / 2];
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
type ArchBodyHead = "man" | "woman" | "cloth" | "none" | "straw";
interface ArchBodyLook { coat: number; legs: number; hat: number; band: number; skin: number; hair: number; woman?: boolean; head: ArchBodyHead; apron?: number; scarf?: number }
// The body from the hem of the coat to the collar, its origin between the hips.
function archBodyTorso(b: Batch, L: ArchBodyLook) {
  b.dy = 0;
  const y = (v: number) => v - ARCH_BODY_PELVIS, c = L.coat;
  if (L.apron !== undefined) {
    // (Shirtsleeves, a waistcoat and a long apron.)
    archBodyTaper(b, [y(0.78), 0.26, 0.38], [y(1.0), 0.24, 0.36], L.legs, true);
    archBodyTaper(b, [y(1.0), 0.25, 0.37], [y(1.34), 0.27, 0.44], c); archBodyTaper(b, [y(1.34), 0.27, 0.44], [y(1.48), 0.2, 0.38], c, false, true);
    archBodyTaper(b, [y(0.5), 0.05, 0.42, 0.15], [y(1.02), 0.05, 0.38, 0.13], L.apron, true); archBodyTaper(b, [y(1.02), 0.04, 0.27, 0.135], [y(1.34), 0.04, 0.24, 0.145], L.apron, false, true);
    b.box(-0.13, y(1.03), 0, 0.03, 0.05, 0.36, L.apron);
  } else if (L.woman) {
    archBodyTaper(b, [y(0.33), 0.54, 0.64], [y(1.04), 0.28, 0.38], c, true); archBodyTaper(b, [y(1.04), 0.28, 0.38], [y(1.32), 0.3, 0.47], c); archBodyTaper(b, [y(1.32), 0.3, 0.47], [y(1.48), 0.21, 0.4], c, false, true); b.cyl(0, y(1.5), 0, 0.15, 0.08, 0xe0d9c8, 8);
    b.box(0, y(1.04), 0, 0.3, 0.07, 0.4, L.band);
  } else {
    archBodyTaper(b, [y(0.42), 0.46, 0.6], [y(1.02), 0.32, 0.47], c, true); archBodyTaper(b, [y(1.02), 0.32, 0.47], [y(1.33), 0.32, 0.56], c); archBodyTaper(b, [y(1.33), 0.32, 0.56], [y(1.49), 0.22, 0.46], c, false, true);
    b.cyl(0, y(1.5), 0, 0.13, 0.07, 0xe0d9c8, 8); b.box(0.145, y(1.36), 0, 0.045, 0.24, 0.17, 0xe0d9c8); b.box(0.165, y(1.33), 0, 0.02, 0.2, 0.05, L.band);
  }
  if (L.scarf !== undefined) b.box(0.01, y(1.5), 0, 0.24, 0.09, 0.25, L.scarf);
  if (L.head === "none") {
    // (A stiff collar standing open, dark inside.)
    b.cyl(0, y(1.52), 0, 0.11, 0.13, 0xf0eadc, 10); b.cyl(0, y(1.587), 0, 0.088, 0.008, 0x08080a, 10);
  }
}
// The head and its hat, the origin at the neck (1.48 m up). `lift` raises the hat.
function archBodyBowler(b: Batch, y: number, hat: number, band: number) {
  b.cyl(0, y, 0, 0.27, 0.04, hat, 12);
  b.lathe("archBodyBowler", [[1, 0], [1.02, 0.42], [0.86, 0.76], [0.5, 0.96], [0, 1]], 0, y + 0.01, 0, 0.19, 0.24, hat, 12); b.cyl(0, y + 0.05, 0, 0.198, 0.05, band, 12);
}
function archBodyHead(b: Batch, L: ArchBodyLook) {
  if (L.head === "none") { archBodyBowler(b, 0.62, L.hat, L.band); return; }
  if (L.head === "cloth") {
    // (A cloth over the whole head, drawn in at the neck and lying in folds on the shoulders.)
    b.lathe("archBodyWrap", [[0.5, 0], [0.62, 0.16], [0.94, 0.42], [1, 0.62], [0.86, 0.84], [0.5, 0.97], [0, 1]], 0.005, 0.0, 0, 0.15, 0.37, ARCH_BODY_CLOTH, 9);
    b.lathe("archBodyFall", [[1, 0], [0.8, 0.35], [0.36, 1]], 0, -0.13, 0, 0.225, 0.19, ARCH_BODY_CLOTH, 9);
    for (const [x, z, r] of [[0.1, 0.09, 0.4], [0.12, -0.05, -0.2], [-0.12, 0.05, 0.3], [-0.1, -0.1, -0.4]]) b.box(x, 0.09, z, 0.03, 0.22, 0.03, 0xc3bba9, r);
    return;
  }
  b.box(0, 0.05, 0, 0.12, 0.12, 0.12, L.skin); b.box(0.005, 0.185, 0, 0.2, 0.23, 0.19, L.skin); b.box(0.115, 0.17, 0, 0.035, 0.055, 0.035, L.skin);
  if (L.head === "man") { b.box(-0.045, 0.2, 0, 0.165, 0.17, 0.205, L.hair); archBodyBowler(b, 0.305, L.hat, L.band); }
  else if (L.head === "straw") { b.box(-0.045, 0.2, 0, 0.165, 0.17, 0.205, L.hair); b.cyl(0, 0.3, 0, 0.29, 0.03, L.hat, 12); b.cyl(0, 0.37, 0, 0.145, 0.13, L.hat, 12); b.cyl(0, 0.335, 0, 0.152, 0.045, L.band, 12); }
  else {
    b.box(-0.05, 0.18, 0, 0.18, 0.23, 0.225, L.hair); b.box(-0.15, 0.13, 0, 0.09, 0.12, 0.14, L.hair);
    b.cyl(0.01, 0.29, 0, 0.28, 0.035, L.hat, 12); b.lathe("archBodyCloche", [[1, 0], [0.98, 0.5], [0.75, 0.86], [0, 1]], -0.005, 0.29, 0, 0.18, 0.19, L.hat, 12); b.cyl(-0.005, 0.33, 0, 0.186, 0.055, L.band, 12);
  }
}
const archBodyThigh = (b: Batch, c: number) => archBodyTaper(b, [-ARCH_BODY_THIGH - 0.02, 0.135, 0.13], [0.03, 0.17, 0.16], c, true);
const archBodyShin = (b: Batch, c: number) => archBodyTaper(b, [-ARCH_BODY_SHIN - 0.02, 0.115, 0.11], [0.03, 0.135, 0.13], c, true);
// A shoe, the origin at the ankle.
function archBodyShoe(b: Batch, c: number) { b.box(0.05, -ARCH_BODY_ANKLE + 0.035, 0, 0.27, 0.07, 0.11, c); b.box(-0.01, -0.02, 0, 0.13, 0.07, 0.1, c); }
const archBodyUpper = (b: Batch, c: number) => archBodyTaper(b, [-ARCH_BODY_UPPER - 0.03, 0.12, 0.115], [0.05, 0.14, 0.13], c, true, true);
function archBodyFore(b: Batch, c: number, hand: number) { archBodyTaper(b, [-ARCH_BODY_FORE + 0.06, 0.11, 0.105], [0.03, 0.12, 0.115], c, true); b.box(0, -ARCH_BODY_FORE, 0, 0.085, 0.12, 0.07, hand); }
// ---- the bodies ---------------------------------------------------------------------------------
type ArchBodyV = THREE.Vector3;
interface ArchBodyFoot { at: ArchBodyV; yaw: number; pitch: number }   // the ankle, and the shoe's turn and tilt (its toe up is positive)
// A person's pose: the hips, the turn, and where the feet and hands are. A hand is in the person's own frame, for one
// of size 1: forward, up from the ground the hips stand over, and to the right.
interface ArchBodyPose { hip: ArchBodyV; base: number; yaw: number; lean: number; twist: number; turn: number; nod: number; feet: [ArchBodyFoot, ArchBodyFoot]; hands: [ArchBodyV, ArchBodyV] }
const archBodyPose = (): ArchBodyPose => ({ hip: new THREE.Vector3(), base: 0, yaw: 0, lean: 0, twist: 0, turn: 0, nod: 0, feet: [{ at: new THREE.Vector3(), yaw: 0, pitch: 0 }, { at: new THREE.Vector3(), yaw: 0, pitch: 0 }], hands: [new THREE.Vector3(), new THREE.Vector3()] });
type ArchBodyPart = "torso" | "head" | "thighL" | "thighR" | "shinL" | "shinR" | "shoeL" | "shoeR" | "upperL" | "upperR" | "foreL" | "foreR";
type ArchBodyPut = (part: ArchBodyPart, m: THREE.Matrix4) => void;
const archBodyA = new THREE.Vector3(), archBodyB = new THREE.Vector3(), archBodyC = new THREE.Vector3(), archBodyD = new THREE.Vector3(), archBodyE = new THREE.Vector3(), archBodyF = new THREE.Vector3(), archBodyS = new THREE.Vector3();
const archBodyM = new THREE.Matrix4(), archBodyN = new THREE.Matrix4(), archBodyQ = new THREE.Quaternion(), archBodyEu = new THREE.Euler();
// A bone's matrix: it hangs from `a` toward `b`, its front toward `front`.
function archBodyBone(a: ArchBodyV, b: ArchBodyV, front: ArchBodyV, s: number): THREE.Matrix4 {
  const y = archBodyC.subVectors(a, b).normalize(), x = archBodyD.copy(front).addScaledVector(y, -front.dot(y)).normalize(), z = archBodyE.crossVectors(x, y);
  return archBodyM.makeBasis(x, y, z).scale(archBodyS.setScalar(s)).setPosition(a);
}
// The joint between two bones of lengths l1 and l2 from `a` to `b`, bent toward `pole`. When `b` is out of reach it is brought in to where they reach.
function archBodyJoint(a: ArchBodyV, b: ArchBodyV, l1: number, l2: number, pole: ArchBodyV, out: ArchBodyV): ArchBodyV {
  const u = archBodyC.subVectors(b, a), far = u.length(), c = Math.min(far, l1 + l2 - 1e-3); u.divideScalar(far || 1);
  if (c < far) b.copy(a).addScaledVector(u, c);
  const along = (l1 * l1 - l2 * l2 + c * c) / (2 * c), off = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  archBodyD.copy(pole).addScaledVector(u, -pole.dot(u)).normalize();
  return out.copy(a).addScaledVector(u, along).addScaledVector(archBodyD, off);
}
// Every part of a person of size s in pose p.
function archBodyDraw(p: ArchBodyPose, s: number, put: ArchBodyPut) {
  const fwd = archBodyA.set(Math.cos(p.yaw), 0, -Math.sin(p.yaw)), rx = Math.sin(p.yaw), rz = Math.cos(p.yaw);
  const T = archBodyN.makeRotationFromEuler(archBodyEu.set(0, p.yaw + p.twist, -p.lean, "YXZ")).scale(archBodyS.setScalar(s)).setPosition(p.hip);
  put("torso", T);
  const neck = archBodyB.set(0, 1.48 - ARCH_BODY_PELVIS, 0).applyMatrix4(T);
  put("head", archBodyM.makeRotationFromEuler(archBodyEu.set(0, p.yaw + p.turn, -p.lean * 0.4 - p.nod, "YXZ")).scale(archBodyS.setScalar(s)).setPosition(neck));
  for (const i of [0, 1] as const) {
    const k = i ? 1 : -1, S = i ? "R" : "L", f = p.feet[i];
    const hip = archBodyB.set(p.hip.x + rx * k * 0.095 * s, p.hip.y, p.hip.z + rz * k * 0.095 * s);
    const knee = archBodyJoint(hip, f.at, ARCH_BODY_THIGH * s, ARCH_BODY_SHIN * s, fwd, archBodyF);
    put(`thigh${S}`, archBodyBone(hip, knee, fwd, s)); put(`shin${S}`, archBodyBone(knee, f.at, fwd, s));
    put(`shoe${S}`, archBodyM.makeRotationFromEuler(archBodyEu.set(0, f.yaw, f.pitch, "YXZ")).scale(archBodyS.setScalar(s)).setPosition(f.at));
    const sh = archBodyB.set(0, 1.4 - ARCH_BODY_PELVIS, k * 0.255).applyMatrix4(T), h = p.hands[i];
    const hand = archBodyHand(p, h, s, new THREE.Vector3()), pole = new THREE.Vector3(-fwd.x + rx * k * 0.5, -0.7, -fwd.z + rz * k * 0.5);
    const elbow = archBodyJoint(sh, hand, ARCH_BODY_UPPER * s, ARCH_BODY_FORE * s, pole, archBodyF);
    put(`upper${S}`, archBodyBone(sh, elbow, fwd, s)); put(`fore${S}`, archBodyBone(elbow, hand, fwd, s));
  }
}
// A point in a person's own frame, in the town.
function archBodyHand(p: ArchBodyPose, h: ArchBodyV, s: number, out: ArchBodyV): ArchBodyV {
  const c = Math.cos(p.yaw), n = Math.sin(p.yaw);
  return out.set(p.hip.x + (c * h.x + n * h.z) * s, p.base + h.y * s, p.hip.z + (-n * h.x + c * h.z) * s);
}
// ---- the walk -----------------------------------------------------------------------------------
// A line to walk along: the place and direction `d` metres on, and the ground's height there.
interface ArchBodyLine { at(d: number, out: { x: number; z: number; yaw: number }): void; ground(x: number, z: number): number }
const archBodySpot = { x: 0, z: 0, yaw: 0 };
// The pose of someone d metres along a line, `off` to the right of it. A walk of `total` metres starts and ends with
// the feet together. Foot n is planted n steps along, and moves while the body is over the other one.
function archBodyWalk(p: ArchBodyPose, line: ArchBodyLine, d: number, s: number, off = 0, total = Infinity, swing = 0.42) {
  const S = ARCH_BODY_STEP * s, h = ARCH_BODY_HOLD * S, ends = total < Infinity, hold = (v: number) => ends ? archBodyClamp(v, 0, total) : v;
  const go = ends ? archBodyEase(Math.min(d, total - d) / (0.5 * S)) : 1;
  const put = (f: ArchBodyFoot, at: number, side: number, pitch: number, lift: number): number => {
    line.at(at, archBodySpot);
    const c = Math.cos(archBodySpot.yaw), n = Math.sin(archBodySpot.yaw), y = line.ground(archBodySpot.x, archBodySpot.z);
    // (Turned about the ball of the foot with the heel up, or about the heel with the toe up.)
    const px = (pitch < 0 ? 0.13 : -0.07) * s, ax = -px, ay = ARCH_BODY_ANKLE * s, cp = Math.cos(pitch), sp = Math.sin(pitch), fx = px + ax * cp - ay * sp;
    f.yaw = archBodySpot.yaw; f.pitch = pitch;
    f.at.set(archBodySpot.x + c * fx + n * (off + side), y + ax * sp + ay * cp + lift, archBodySpot.z - n * fx + c * (off + side)); return y;
  };
  for (const i of [0, 1] as const) {
    const n = 2 * Math.floor((d + h - i * S) / (2 * S)) + i, f = p.feet[i], side = (i ? 1 : -1) * 0.085 * s;
    const from = hold(n * S), to = hold((n + 2) * S), a = hold(n * S + h), b = hold((n + 2) * S - h);
    if (d <= a || b <= a || to <= from) {
      const q = (d - n * S) / h;   // -1 as the heel lands, 1 as the toe leaves
      put(f, d > a ? to : from, side, go * (q < 0 ? 0.28 * archBodyEase((-q - 0.72) / 0.28) : -0.62 * archBodyEase((q - 0.4) / 0.6)), 0);
    } else {
      const u = (d - a) / (b - a), g0 = put(f, from, side, -0.62 * go, 0), x0 = f.at.x, y0 = f.at.y, z0 = f.at.z, r0 = f.yaw;
      const g1 = put(f, to, side, 0.28 * go, 0), e = archBodyEase(u), up = g1 > g0 ? archBodyEase(u * 1.7) : archBodyEase((u - 0.4) / 0.6);
      f.at.set(archBodyMix(x0, f.at.x, e), archBodyMix(y0, f.at.y, up) + Math.sin(Math.PI * u) * 0.05 * s, archBodyMix(z0, f.at.z, e));
      f.yaw = r0 + Math.atan2(Math.sin(f.yaw - r0), Math.cos(f.yaw - r0)) * e; f.pitch = go * archBodyMix(-0.62, 0.28, archBodyEase(u * 1.15));
    }
  }
  let base = 0; for (const o of [-0.45, -0.15, 0.15, 0.45]) { line.at(d + o * S, archBodySpot); base += line.ground(archBodySpot.x, archBodySpot.z) / 4; }
  line.at(d, archBodySpot); const c = Math.cos(archBodySpot.yaw), n = Math.sin(archBodySpot.yaw), beat = Math.PI * d / S;
  p.base = base; p.yaw = archBodySpot.yaw; p.hip.set(archBodySpot.x + n * off, base + (0.866 - go * (0.012 - 0.024 * Math.cos(2 * beat))) * s, archBodySpot.z + c * off);
  p.lean = 0.03 * go; p.twist = go * 0.07 * Math.sin(beat); p.turn = 0; p.nod = 0;
  for (const i of [0, 1] as const) archBodySwing(p.hands[i], i, go * swing * Math.sin(beat) * (i ? -1 : 1));
}
// A hand hanging at its side, the arm swung forward by `a`, a little bent.
function archBodySwing(h: ArchBodyV, i: number, a: number) {
  const k = i ? 1 : -1, b = a + 0.22 + 0.25 * Math.max(0, a);
  h.set(ARCH_BODY_UPPER * Math.sin(a) + ARCH_BODY_FORE * Math.sin(b), 1.4 - ARCH_BODY_UPPER * Math.cos(a) - ARCH_BODY_FORE * Math.cos(b), k * 0.31);
}
// A pavement route: straight runs between corners, each corner rounded. Past its ends it goes on straight.
function archBodyRoute(pts: [number, number][], round = 1.1): ArchBodyLine & { length: number; where(x: number): number } {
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
  return { length, at, ground: archBodyGround, where: (x) => { const i = P.findIndex((p, k) => k > 0 && Math.abs(P[k - 1][0] - p[0]) > 20), [x0, , d0] = P[i - 1]; return d0 + Math.abs(x - x0); } };
}
// The pavements' height, and the roadway's where the crossing street cuts them.
const archBodyGround = (x: number, _z: number) => x > 3 && x < 15 ? 0 : CURB_H;
// ---- the cast -----------------------------------------------------------------------------------
const archBodyMan = (coat: number, o: Partial<ArchBodyLook> = {}): ArchBodyLook => ({ coat, legs: 0x2b2c31, hat: 0x131417, band: 0x3c3e46, skin: 0xe0ac86, hair: 0x3a2c22, head: "man", ...o });
const archBodyWoman = (coat: number, hat: number, o: Partial<ArchBodyLook> = {}): ArchBodyLook => ({ coat, legs: 0x3a3330, hat, band: 0x2b2624, skin: 0xe3b795, hair: 0x4a3322, woman: true, head: "woman", ...o });
// ---- the shadows ---------------------------------------------------------------------------------
// The shadows of n people in one mesh. The sun's direction is fixed, so a shadow is one flat shape: a figure's outline laid along
// the ground, and under the feet three discs, one on another, that darken towards the middle.
function archBodyShade(n: number): { mesh: THREE.BatchedMesh; put(i: number, x: number, y: number, z: number, s: number): void } {
  const flat = (tris: number[]) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(tris, 3)); return g; };
  const l = Math.hypot(ARCH_CAST[0], ARCH_CAST[1]), ax = -ARCH_CAST[1] / l / 2, az = ARCH_CAST[0] / l / 2, prof = [[0, 0.3], [0.4, 0.44], [0.45, 0.62], [1.35, 0.6], [1.5, 0.26], [1.72, 0.24], [1.74, 0.54], [1.8, 0.54], [1.82, 0.36], [2.0, 0.26]];
  const cast: number[] = [], foot: number[] = [], at = ([y, w]: number[], k: number) => [ARCH_CAST[0] * y + k * ax * w, 0, ARCH_CAST[1] * y + k * az * w];
  for (let i = 0; i + 1 < prof.length; i++) { const a = at(prof[i], -1), b = at(prof[i], 1), c = at(prof[i + 1], 1), d = at(prof[i + 1], -1); cast.push(...a, ...b, ...c, ...a, ...c, ...d); }
  for (const [r, h] of [[0.52, 0], [0.4, 0.002], [0.28, 0.004]]) for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, b = (i + 1) / 12 * Math.PI * 2; foot.push(0, h, 0, Math.cos(b) * r, h, Math.sin(b) * r, Math.cos(a) * r, h, Math.sin(a) * r); }
  const mesh = new THREE.BatchedMesh(n * 2, (cast.length + foot.length) / 3, 0, ARCH_SHADE), g = [mesh.addGeometry(flat(cast)), mesh.addGeometry(flat(foot))], M = new THREE.Matrix4();
  for (let i = 0; i < n; i++) for (const k of g) mesh.addInstance(k);
  mesh.sortObjects = false; mesh.frustumCulled = false; mesh.renderOrder = 1;
  // (Beside block A and block B the right pavement is in the shade of its houses from z = 7 on, but for the hall's plot.)
  return { mesh, put(i, x, y, z, s) { M.makeScale(s, 1, s).setPosition(x, y + 0.02, z); mesh.setMatrixAt(i * 2 + 1, M); const lit = z < 7 || x > 0 && x < 34; if (!lit) M.makeScale(0, 0, 0); mesh.setMatrixAt(i * 2, M); } };
}
// ---- the block's people ---------------------------------------------------------------------------
function archBodyShape(draw: (b: Batch) => void, mat: THREE.Material): THREE.BufferGeometry {
  const b = new Batch(); draw(b); const g = b.build(mat)!.geometry;
  if (!g.getAttribute("aAux")) { const a = new Float32Array(g.getAttribute("position").count * 3); for (let i = 2; i < a.length; i += 3) a[i] = -1; g.setAttribute("aAux", new THREE.BufferAttribute(a, 3)); }
  return g;
}
// A person's shapes, by the part's name.
function archBodyShapes(L: ArchBodyLook, mat: THREE.Material): Record<ArchBodyPart, THREE.BufferGeometry> {
  const g = (f: (b: Batch) => void) => archBodyShape(f, mat), sleeve = L.apron !== undefined ? 0xe0d9c8 : L.coat, hand = L.apron !== undefined ? L.skin : L.head === "none" ? 0xded6c4 : L.woman ? 0x2b2624 : L.skin;
  const thigh = g((b) => archBodyThigh(b, L.legs)), shin = g((b) => archBodyShin(b, L.legs)), shoe = g((b) => archBodyShoe(b, 0x141416)), upper = g((b) => archBodyUpper(b, sleeve)), fore = g((b) => archBodyFore(b, sleeve, hand));
  return { torso: g((b) => archBodyTorso(b, L)), head: g((b) => archBodyHead(b, L)), thighL: thigh, thighR: thigh, shinL: shin, shinR: shin, shoeL: shoe, shoeR: shoe, upperL: upper, upperR: upper, foreL: fore, foreR: fore };
}   // m: from the small truck's rear axle to its front and to its back

// ---- Vehicles ----
// One of the Victorian city's vehicles, all its parts in one draw, ARCH_BIG times as large as life like the people. `spread` sets the two horses of a pair that much farther from each other.
// The omnibus stands ARCH_BUS_UP m higher on wheels as much larger, so that the tallest truck passes under its front axle. ARCH_BUS_WHEELS has its wheels' parts, with their places and radii.
const ARCH_BUS_UP = 0.1, ARCH_BUS_WHEELS = [[1, 0.2, 0.55], [2, -2.7, 0.78]];
function* archRig(paint: MarvelMats, id: string, tint: number, scale = ARCH_BIG, spread = 0) {
  const rig = vicRigs().find((r) => r.id === id)!, geo: THREE.BufferGeometry[] = []; for (const f of rig.parts) { if (geo.length % 4 === 3) yield; geo.push(archBodyShape(f, paint.solid)); }
  const col = geo[0].getAttribute("color"), ink = new THREE.Color(rig.colors[tint % rig.colors.length]); for (let v = 0; v < col.count; v++) if (col.getX(v) > 0.99 && col.getY(v) > 0.99 && col.getZ(v) > 0.99) col.setXYZ(v, ink.r, ink.g, ink.b);
  if (spread) for (const g of geo.slice(-HORSE_PARTS)) { const p = g.getAttribute("position") as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + spread * archClamp(p.getZ(i) / 0.05, -1, 1)); }
  if (id === "omnibus") for (const [i, , r] of ARCH_BUS_WHEELS) geo[i].scale(1 + ARCH_BUS_UP / r, 1 + ARCH_BUS_UP / r, 1);
  const mesh = new THREE.BatchedMesh(geo.length, geo.reduce((n, g) => n + g.getAttribute("position").count, 0), 0, paint.solid); mesh.sortObjects = false; mesh.frustumCulled = false; for (const g of geo) mesh.addInstance(mesh.addGeometry(g));
  const parts = Array.from({ length: Math.max(24, geo.length) }, () => new THREE.Matrix4()), base = new THREE.Matrix4(), M = geo.map(() => new THREE.Matrix4()), big = new THREE.Vector3(scale, scale, scale);
  return { id, mesh, solids: geo.map((g, i) => ({ geo: g, at: M[i] })), pose(x: number, z: number, yaw: number, odo: number, v: number, t: number, y = 0) { rig.pose({ odo: odo / scale, v: v / scale, t, seed: tint }, parts); if (id === "omnibus") { parts[0].elements[13] += ARCH_BUS_UP; for (const [i, at, r] of ARCH_BUS_WHEELS) parts[i].makeRotationZ(-odo / scale / (r + ARCH_BUS_UP)).setPosition(at, r + ARCH_BUS_UP, 0); } base.makeRotationY(yaw).scale(big).setPosition(x, y, z); geo.forEach((_, i) => mesh.setMatrixAt(i, M[i].multiplyMatrices(base, parts[i]))); } };
}
// ---- People ----
// `go`: how far along its way each is at time t. `face`: what they turn to (their way otherwise), and how much. `total`: the way's length, at whose ends they stand still.
interface ArchOne { look: ArchBodyLook; way: [number, number][]; go(t: number): number; size?: number; total?: number; base?(x: number, z: number): number; face?(t: number): [number, number, number] | null; point?(t: number): number }
const ARCH_BIG = 1.17;
const ARCH_LOOKS: ArchBodyLook[] = [archBodyMan(0x4a4038, { legs: 0x33302c, band: 0x5a2a28 }), archBodyWoman(0x5a2a28, 0x3a2e30), archBodyMan(0x3d4a55), archBodyWoman(0x44593f, 0x2c3a2a), archBodyMan(0x1c1e24), archBodyWoman(0x6a5a78, 0x3a3244), archBodyMan(0x5b4a34, { legs: 0x3a3228 }), archBodyWoman(0x9a7a3a, 0x4a3a22), archBodyMan(0x6b3a30, { hat: 0x3a3228 }), archBodyWoman(0x3a5560, 0x26343c)];
const archGround = (x: number, z: number) => Math.abs(z) < ARCH_ROAD || z > ARCH_BR * 2 - ARCH_ROAD ? (z < -ARCH_RAMP0 && Math.abs(x - ARCH_AX) < 0.62 ? archWayY(x, z) : 0) : CURB_H;
const archV = new THREE.Vector3(), archU = new THREE.Vector3(), archW = new THREE.Vector3();
const archTurnTo = (p: ArchBodyPose, x: number, z: number) => { const a = Math.atan2(-(z - p.hip.z), x - p.hip.x); return Math.atan2(Math.sin(a - p.yaw), Math.cos(a - p.yaw)); };
function archFolk(paint: MarvelMats, list: ArchOne[]) {
  const mat = paint.solid, shapes: THREE.BufferGeometry[] = [], uses: number[] = [], add = (g: THREE.BufferGeometry) => { let i = shapes.indexOf(g); if (i < 0) i = shapes.push(g) - 1; return uses.push(i) - 1; }, made = new Map<ArchBodyLook, Record<ArchBodyPart, THREE.BufferGeometry>>();
  const all = list.map((w) => { let own = made.get(w.look); if (!own) made.set(w.look, own = archBodyShapes(w.look, mat)); const g = { ...own }, ids = {} as Record<ArchBodyPart, number>; for (const k of Object.keys(g) as ArchBodyPart[]) ids[k] = add(g[k]); return { w, ids, line: archBodyRoute(w.way), pose: archBodyPose() }; });
  const mesh = new THREE.BatchedMesh(uses.length, shapes.reduce((n, g) => n + g.getAttribute("position").count, 0), 0, mat); mesh.sortObjects = false; mesh.frustumCulled = false; const id = shapes.map((g) => mesh.addGeometry(g)); for (const i of uses) mesh.addInstance(id[i]);
  const dark = archBodyShade(list.length);
  return { mesh, shade: dark.mesh, all, frame(t: number, eye?: THREE.Vector3) {
    all.forEach(({ w, ids, line, pose: p }, i) => {
      const s = (w.size ?? 1) * ARCH_BIG, ground = w.base ?? archGround; archBodyWalk(p, { at: (d, o) => line.at(d, o), ground }, w.go(t), s, 0, w.total ?? Infinity);
      // (Nobody is drawn who is far off, or behind the camera.)
      const on = !eye || Math.hypot(p.hip.x - eye.x, p.hip.z - eye.z) < 46; for (const k of Object.values(ids)) mesh.setVisibleAt(k, on); dark.put(i, on ? p.hip.x : 0, on ? ground(p.hip.x, p.hip.z) : -60, p.hip.z, s); if (!on) return;
      const look = w.face?.(t); if (look && look[2] > 0) { const q = archTurnTo(p, look[0], look[1]), a = p.yaw + q; if (w.total === 0) { p.yaw = a; for (const [k, f] of p.feet.entries()) { f.yaw = a; f.at.set(p.hip.x + Math.sin(a) * (k ? 0.1 : -0.1) * s, f.at.y, p.hip.z + Math.cos(a) * (k ? 0.1 : -0.1) * s); } } else p.turn = archClamp(q, -1.2, 1.2) * look[2]; p.nod = 0.4 * look[2]; p.lean += 0.08 * look[2]; }
      const pt = w.point?.(t) ?? 0; if (pt > 0) p.hands[0].lerp(archV.set(0.5, 1.12, -0.12), pt);
      archBodyDraw(p, s, (k, m) => mesh.setMatrixAt(ids[k], m));
    });
  } };
}
// ---- The people in the road ----
// Each goes their own way at their own pace, and their feet are planted where they step (archBodyWalk). Nobody waits for the truck or steps aside for it: a walk's one tie to the truck is when it crosses the truck's way.
// The dog's owner is hauled along, and her steps are planned. A **plant** puts foot k (0 the left, 1 the right) down at a place: it leaves the ground at time a and lands at b. Between its plants a foot stays where it is.
interface ArchPlant { k: 0 | 1; x: number; z: number; yaw: number; a: number; b: number }
interface ArchStep { start: [ArchPlant, ArchPlant]; plants: ArchPlant[]; yaw(t: number): number; drop(t: number): number; hip(t: number): [number, number] }
interface ArchWalk { way: [number, number][]; go(t: number): number; total?: number }
const ARCH_BALL = 0.13, ARCH_ANKLE = 0.08, ARCH_LEG_LONG = 0.815;
const archFoot = (S: ArchStep, k: 0 | 1, t: number) => { let c = S.start[k]; for (const p of S.plants) if (p.k === k) { if (t >= p.b) c = p; else { if (t > p.a) return { from: c, to: p, u: (t - p.a) / (p.b - p.a) }; break; } } return { from: c, to: c, u: 0 }; };
function archStand(p: ArchBodyPose, S: ArchStep, t: number, s: number) {
  const yaw = S.yaw(t), fx = Math.cos(yaw), fz = -Math.sin(yaw), F = [0, 1].map((k) => { const { from, to, u } = archFoot(S, k as 0 | 1, t), e = archEase(u), x = archMix(from.x, to.x, e), z = archMix(from.z, to.z, e); return { x, z, yaw: from.yaw + Math.atan2(Math.sin(to.yaw - from.yaw), Math.cos(to.yaw - from.yaw)) * e, up: Math.sin(Math.PI * u) * 0.06 * s, u, y: archGround(x, z) }; });
  [p.hip.x, p.hip.z] = S.hip(t); p.yaw = yaw; p.lean = 0.03; p.twist = p.turn = p.nod = 0; let y = Infinity;
  F.forEach((f, k) => {
    // (The heel comes up when the hips are well ahead of the foot, about the ball of the foot, which stays where it is; the toe comes up as the foot lands ahead.)
    const back = ((p.hip.x - f.x) * fx + (p.hip.z - f.z) * fz) / s, pitch = -0.75 * archEase((back - 0.2) / 0.36) + 0.3 * Math.sin(Math.PI * f.u) * f.u, c = Math.cos(pitch), n = Math.sin(pitch), px = ARCH_BALL * s, ax = px - px * c - ARCH_ANKLE * s * n, at = p.feet[k as 0 | 1];
    at.yaw = f.yaw; at.pitch = pitch; at.at.set(f.x + Math.cos(f.yaw) * ax, f.y - px * n + ARCH_ANKLE * s * c + f.up, f.z - Math.sin(f.yaw) * ax);
  });
  for (const [k, f] of p.feet.entries()) { const m = k ? 0.095 : -0.095, hx = p.hip.x - fz * m * s, hz = p.hip.z + fx * m * s; y = Math.min(y, f.at.y + Math.sqrt(Math.max(0.12, (ARCH_LEG_LONG * s) ** 2 - (f.at.x - hx) ** 2 - (f.at.z - hz) ** 2))); }
  p.hip.y = Math.min(y, (F[0].y + F[1].y) / 2 + 0.866 * s) - S.drop(t) * s; p.base = p.hip.y - 0.866 * s;
  const reach = ((F[0].x - F[1].x) * fx + (F[0].z - F[1].z) * fz) / s * 0.42; for (const k of [0, 1] as const) p.hands[k].set((k ? 1 : -1) * reach + 0.06, 0.84 + 0.12 * Math.abs(reach), k ? 0.33 : -0.33);
}
interface ArchPass { d: number; x: number; z: number; fx: number; fz: number; rx: number; rz: number; yaw: number; nose: number; tail: number }
// The place `d` along the way, which way the truck goes there and what is to its right, and when its nose comes and when its back has gone.
function archHere(d: number): ArchPass { const [x, z] = ARCH_WAY.at(d), [u, v] = ARCH_WAY.at(d + 0.1), l = Math.hypot(u - x, v - z), fx = (u - x) / l, fz = (v - z) / l; return { d, x, z, fx, fz, rx: -fz, rz: fx, yaw: Math.atan2(-fz, fx), nose: archWhen(d - ARCH_NOSE), tail: archWhen(d + ARCH_TAIL) }; }
type ArchDraw = (b: Batch) => void;
interface ArchThing { draw: ArchDraw; at(p: ArchBodyPose, s: number, M: THREE.Matrix4, t: number): void }
interface ArchFig { name: string; look: ArchBodyLook; step?: ArchStep; walk?: ArchWalk; size?: number; torso?: ArchDraw; props?: ArchThing[]; act?(p: ArchBodyPose, t: number, s: number): void }
const archY = (v: number) => v - 0.86;
// A jacket that ends at the hips over trousers, and a coat that ends at the knee.
const archJacket = (coat: number, legs: number, front = 0xe0d9c8, tie = 0x5a2a28): ArchDraw => (b) => { const y = archY; archBodyTaper(b, [y(0.77), 0.24, 0.32], [y(1.02), 0.28, 0.4], legs, true); archBodyTaper(b, [y(0.88), 0.34, 0.46], [y(1.33), 0.32, 0.56], coat, true); archBodyTaper(b, [y(1.33), 0.32, 0.56], [y(1.49), 0.22, 0.46], coat, false, true); b.cyl(0, y(1.5), 0, 0.13, 0.07, 0xe0d9c8, 8); b.box(0.15, y(1.36), 0, 0.045, 0.24, 0.17, front); b.box(0.17, y(1.33), 0, 0.02, 0.2, 0.05, tie); };
const archSkirt = (coat: number, belt: number, hem = 0.5): ArchDraw => (b) => { const y = archY; archBodyTaper(b, [y(hem), 0.46, 0.6], [y(1.04), 0.28, 0.38], coat, true); archBodyTaper(b, [y(1.04), 0.28, 0.38], [y(1.32), 0.3, 0.47], coat); archBodyTaper(b, [y(1.32), 0.3, 0.47], [y(1.48), 0.21, 0.4], coat, false, true); b.cyl(0, y(1.5), 0, 0.15, 0.08, 0xe0d9c8, 8); b.box(0, y(1.04), 0, 0.3, 0.07, 0.4, belt); };
// Puts a thing in a person's own frame, at a place given for one of size 1.
const archHold = (p: ArchBodyPose, s: number, x: number, y: number, z: number, M: THREE.Matrix4, tilt = 0, roll = 0, turn = 0) => { archBodyHand(p, archV.set(x, y, z), s, archU); M.makeRotationFromEuler(archE.set(roll, p.yaw + turn, tilt, "YXZ")).scale(archW.setScalar(s)).setPosition(archU); };
const archE = new THREE.Euler();
interface ArchSolid { geo: THREE.BufferGeometry; at: THREE.Matrix4 }
function archActors(paint: MarvelMats, list: ArchFig[]) {
  const mat = paint.solid, shapes: THREE.BufferGeometry[] = [], root = new THREE.Group();
  const all = list.map((f) => { const own = archBodyShapes(f.look, mat), first = shapes.length, ids = {} as Record<ArchBodyPart, number>; if (f.torso) own.torso = archBodyShape(f.torso, mat); for (const k of Object.keys(own) as ArchBodyPart[]) ids[k] = shapes.push(own[k]) - 1; const props = (f.props ?? []).map((q) => shapes.push(archBodyShape(q.draw, mat)) - 1); return { f, ids, props, first, last: shapes.length, line: f.walk ? archBodyRoute(f.walk.way) : null, pose: archBodyPose() }; });
  const mats = shapes.map(() => new THREE.Matrix4()), ink = ARCH_SHADE.clone(); ink.depthWrite = true;
  const [body, flat] = [mat, ink].map((m) => { const q = new THREE.BatchedMesh(shapes.length, shapes.reduce((n, g) => n + g.getAttribute("position").count, 0), 0, m); q.sortObjects = false; q.frustumCulled = false; for (const g of shapes) q.addInstance(q.addGeometry(g)); root.add(q); return q; }); flat.renderOrder = 1;
  const F = new THREE.Matrix4(), N = new THREE.Matrix4();
  return { root, solids: all.map((a) => ({ name: a.f.name, pose: a.pose, solids: shapes.slice(a.first, a.last).map((geo, i): ArchSolid => ({ geo, at: mats[a.first + i] })) })), frame(t: number, eye?: THREE.Vector3) {
    for (const { f, ids, props, first, last, line, pose: p } of all) {
      const s = (f.size ?? 1) * ARCH_BIG; if (f.walk && line) archBodyWalk(p, { at: (d, o) => line.at(d, o), ground: archGround }, f.walk.go(t), s, 0, f.walk.total ?? line.length); else archStand(p, f.step!, t, s);
      const on = !eye || p.hip.x - eye.x < 4 && Math.abs(p.hip.x - eye.x) < 34; for (let i = first; i < last; i++) { body.setVisibleAt(i, on); flat.setVisibleAt(i, on && p.hip.x - (eye?.x ?? 0) > -22); } if (!on) continue;
      f.act?.(p, t, s); archBodyDraw(p, s, (k, m) => { mats[ids[k]].copy(m); }); f.props?.forEach((q, i) => q.at(p, s, mats[props[i]], t));
      // (The shadow is the same shapes laid flat along the light, each a little lower than the one before, so that no place is darkened twice.)
      const g = archGround(p.hip.x, p.hip.z); for (let i = first; i < last; i++) { body.setMatrixAt(i, mats[i]); F.set(1, ARCH_CAST[0], 0, -ARCH_CAST[0] * g, 0, 0.0002, 0, g + 0.02 - (i - first) * 0.0006, 0, ARCH_CAST[1], 1, -ARCH_CAST[1] * g, 0, 0, 0, 1); flat.setMatrixAt(i, N.multiplyMatrices(F, mats[i])); }
    }
  } };
}
// ---- Who they are ----
const archPulse = (a: number, b: number, up = 0.35, down = 0.5) => (t: number) => archEase((t - a) / up) * (1 - archEase((t - b) / down));
const archHands = (p: ArchBodyPose, l: number[] | null, r: number[] | null, q = 1) => { if (l) p.hands[0].lerp(archV.set(l[0], l[1], l[2]), q); if (r) p.hands[1].lerp(archV.set(r[0], r[1], r[2]), q); };
// What they carry: in the hand k, over it, or in both arms.
const archCase = (c: number, k: 0 | 1 = 1): ArchThing => ({ draw: (b) => { b.box(0, -0.2, 0, 0.42, 0.28, 0.13, c); b.box(0, -0.2, 0, 0.05, 0.29, 0.135, shade(c, 0.6)); b.box(0, -0.04, 0, 0.12, 0.05, 0.03, 0x2a2018); }, at: (p, s, M) => archHold(p, s, p.hands[k].x * 0.5, 0.8, p.hands[k].z, M) });
const archBasket = (k: 0 | 1 = 0): ArchThing => ({ draw: (b) => { b.cyl(0, -0.16, 0, 0.17, 0.16, 0x9a7444, 10); for (const [x, z, c] of [[-0.07, 0, 0xd84a3a], [0.06, 0.05, 0x7ab040], [0.04, -0.07, 0xf0c040]]) b.ico(x, -0.07, z, 0.075, c, 0.9); b.box(0, 0.02, 0, 0.02, 0.22, 0.02, 0x7a5a34); }, at: (p, s, M) => archHold(p, s, 0.2, 0.98, k ? 0.36 : -0.36, M) });
const archCane: ArchThing = { draw: (b) => { b.cyl(0, -0.4, 0, 0.013, 0.82, 0x3a2416, 6); b.box(0.03, 0.01, 0, 0.1, 0.03, 0.03, 0x3a2416); }, at: (p, s, M) => archHold(p, s, p.hands[1].x + 0.03, p.hands[1].y, p.hands[1].z, M, 0.75 * p.hands[1].x - 0.05) };
const archBoxes = (n: number): ArchThing => ({ draw: (b) => { let y = 0; [[0.23, 0.19, 0xe8b0a8, 0xb03a48], [0.2, 0.17, 0x9ac0c8, 0xf0e8d8], [0.17, 0.15, 0xe8d8a0, 0x4a6a58]].slice(0, n).forEach(([r, h, c, e]) => { b.cyl(0, y + h / 2, 0, r, h, c, 14); b.cyl(0, y + h - 0.02, 0, r + 0.012, 0.045, e, 14); y += h; }); }, at: (p, s, M) => archHold(p, s, 0.4, 1, 0, M) });
const archParasol: ArchThing = { draw: (b) => { b.cyl(0, 0.42, 0, 0.016, 1.1, 0x6b4a2c, 6); const q = (i: number, r: number, y: number): [number, number, number] => [Math.cos(i * Math.PI / 5) * r, y, Math.sin(i * Math.PI / 5) * r]; for (let i = 0; i < 10; i++) for (const [n, c] of [[1, i % 2 ? 0xf0e4c8 : 0xd8645a], [-1, i % 2 ? 0xc8bca0 : 0xb0504a]] as const) b.tri(...q(i, 0.62, 0.8), ...q(i + 1, 0.62, 0.8), 0, 1, 0, c, [0, n, 0]); }, at: (p, s, M) => archHold(p, s, 0.26, 1.24, 0.24, M, 0.1, 0.12) };
const archPaper: ArchThing = { draw: (b) => { b.box(0, 0, 0, 0.012, 0.44, 0.68, 0xe9e4d4); for (const k of [-1, 1]) for (let i = 0; i < 6; i++) b.box(0, 0.15 - i * 0.055, k * 0.17, 0.018, 0.018, 0.26, 0x8f8a7c); }, at: (p, s, M) => archHold(p, s, 0.4, 1.34, 0, M, 0.22) };
const archTray: ArchThing = { draw: (b) => { b.box(0, 0, 0, 0.42, 0.05, 0.72, 0x8a6238); for (let i = 0; i < 8; i++) b.ico(-0.1 + (i % 2) * 0.2, 0.06, -0.26 + (i >> 1) * 0.17, 0.08, i % 3 ? 0xd09a52 : 0xb87a3a, 0.7); }, at: (p, s, M) => archHold(p, s, 0.02, 1.86, 0, M) };
const archArms = { boxes: (p: ArchBodyPose) => archHands(p, [0.36, 1, -0.2], [0.36, 1, 0.2]), paper: (p: ArchBodyPose) => { archHands(p, [0.36, 1.26, -0.3], [0.36, 1.26, 0.3]); p.nod = 0.3; }, parasol: (p: ArchBodyPose) => archHands(p, null, [0.26, 1.22, 0.24]), basket: (p: ArchBodyPose) => archHands(p, [0.2, 1.02, -0.34], null), tray: (p: ArchBodyPose) => archHands(p, [0.06, 1.78, -0.3], [0.06, 1.78, 0.3]) };
type ArchMore = Partial<Pick<ArchFig, "size" | "torso" | "props" | "act">> & { with?: number };
function archPeople(spot: (t: number) => [number, number]): ArchFig[] {
  const F: ArchFig[] = [], glance = (T: number) => { const q = archPulse(T - 0.5, T + 0.5, 0.35, 0.4); return (p: ArchBodyPose, t: number) => { const [x, z] = spot(t); p.turn = archClamp(archTurnTo(p, x, z), -1.1, 1.1) * q(t); p.nod = 0.6 * q(t); }; };
  // Someone who goes over the truck's way at the place `d` along it, in the direction (u, w) and at v m/s. `when`: how many seconds before the truck's nose is there, or (below 0) after its back has gone. `with`: walks abreast of the one before, that far to the side.
  let last = { t: 0, x: 0, z: 0 }; const goes = (name: string, look: ArchBodyLook, d: number, u: number, w: number, v: number, when: number, o: ArchMore = {}) => {
    const h = archHere(d), l = Math.hypot(u, w), a = u / l, c = w / l; let T = when > 0 ? h.nose - when : h.tail - when, X = h.x, Z = h.z; if (o.with) { T = last.t; X = last.x - c * o.with; Z = last.z + a * o.with; } else last = { t: T, x: X, z: Z };
    const end = (s: number) => Math.min(20, Math.abs(c) < 0.05 ? 6.5 : (s * c > 0 ? 6.6 - Z : Z + 7.1) / Math.abs(c)), A = end(-1), B = end(1); F.push({ name, look, ...o, walk: { way: [[X - a * A, Z - c * A], [X + a * B, Z + c * B]], go: (t) => archClamp(A + v * (t - T), 0, A + B) } });
  };
  const M = archBodyMan, W = archBodyWoman, at = archS, B = ARCH_BEND, bag = (c: number) => ({ props: [archCase(c)] });
  F.push({ name: "man of the opening", look: M(0x1c1e24), walk: { way: [[-0.9, 2.5], [-1, -5.95], [-70, -5.95]], go: (t) => Math.max(0, 1.25 * (t - 2)) } });
  goes("woman with a basket", W(0x7a4a86, 0x3a3244), at(-4.7), -0.15, 1, 1.25, 0.72, { props: [archBasket()], act: archArms.basket });
  goes("clerk in a hurry", M(0x2f3a4a, { legs: 0x2a2c34 }), at(-8.3), -0.4, 1, 1.85, 0.5, { torso: archJacket(0x2f3a4a, 0x2a2c34), ...bag(0x7a4a2a), act: glance(archHere(at(-8.3)).nose) });
  goes("woman with a parasol", W(0x3f7a78, 0x24504e), at(-18), -0.1, 1, 1.2, 0.75, { props: [archParasol], act: archArms.parasol });
  goes("mother", W(0xb0583c, 0x5a2c20), at(-19.9), 0.12, -1, 1.1, 0.95, { act: (p) => archHands(p, [0.02, 0.82, -0.36], null) });
  goes("her boy", M(0x9a3a2c, { legs: 0x4a4238, hat: 0x6a5a40 }), at(-19.9), 0.12, -1, 1.1, 0.95, { with: -0.62, size: 0.66, act: glance(archHere(at(-19.9)).nose) });
  goes("errand boy", M(0x5a6a4a, { legs: 0x4a4438, hat: 0x6a5a48 }), at(-32), -0.2, -1, 1.9, 0.48, { size: 0.84, torso: archJacket(0x5a6a4a, 0x4a4438), ...bag(0xb08a52) });
  { const h = archHere(at(-30.2)); F.push({ name: "man with a cane", look: M(0x6b5a3a, { legs: 0x4a4436, hat: 0x5a4a30 }), walk: { way: [[h.x - 20, h.z - 2.6], [h.x + 20, h.z - 2.6]], go: (t) => Math.max(0, 20 + 1.2 * (t - h.nose)) }, props: [archCane] }); }
  { const h = archHere(at(-37.2)); F.push({ name: "man with a newspaper", look: M(0x5b4a34, { legs: 0x3a3228 }), walk: { way: [[h.x - 20, h.z - 2.7], [h.x + 20, h.z - 2.7]], go: (t) => Math.max(0, 20 + t - h.nose) }, props: [archPaper], act: archArms.paper }); }
  goes("baker with a tray", M(0xe8e2d2, { legs: 0x4a4a50, hair: 0x5a3a22 }), at(-41), 0.1, -1, 1.45, 0.58, { torso: archJacket(0xe8e2d2, 0x4a4a50, 0xffffff, 0xffffff), props: [archTray], act: archArms.tray });
  goes("first of two who talk", M(0x3d4a55), at(-42.6), -0.1, 1, 1.2, 1.05, { act: (p, t) => { p.turn = -0.6; archHands(p, null, [0.34, 1.12 + 0.06 * Math.sin(t * 5), 0.2]); } });
  goes("second of two who talk", M(0x6b3a30, { hat: 0x3a3228 }), at(-42.6), -0.1, 1, 1.2, 1.05, { with: -0.66, size: 0.96, act: (p) => { p.turn = 0.6; } });
  goes("woman with hat boxes", W(0x9a7a3a, 0x4a3a22), at(-44.9), 0.05, -1, 1.2, 0.88, { props: [archBoxes(3)], act: archArms.boxes });
  // (Round the last bend, over the road and the pavement.)
  goes("man with a case", M(0x4a4038, { legs: 0x33302c }), B + 0.8, -0.1, -1, 1.4, 0.62, bag(0x5a3a24));
  goes("woman in blue", W(0x3a5a8a, 0x23344e), B + 2, -0.2, -1, 1, 1.05, { props: [archBasket()], act: archArms.basket });
  { const h = archHere(B + 3.5); F.push({ name: "man going home", look: M(0x35506a, { legs: 0x3a3a40, hat: 0x20303e }), walk: { way: [[h.x - 20, h.z + 2], [h.x + 20, h.z + 2]], go: (t) => Math.max(0, 20 + 1.3 * (t - h.nose)) }, props: [archCane] }); }
  goes("wife on his arm", W(0x5a2a28, 0x3a2e30), B + 5.2, -1, 0, 1.25, 0.8, { act: (p) => archHands(p, null, [0.2, 1.06, 0.36]) });
  goes("husband", M(0x2f4a3c, { legs: 0x2c2f2c, hat: 0x1c241f }), B + 5.2, -1, 0, 1.25, 0.8, { with: -0.62, act: (p) => archHands(p, [0.2, 1.06, -0.24], null) });
  goes("shop girl", W(0xa86a78, 0x5a3440), B + 8.6, -1, 0, 1.45, 0.62, { act: glance(archHere(B + 8.6).nose) });
  goes("old man", M(0x4a4a4e, { legs: 0x3a3a3e, hair: 0xc8c4bc }), B + 10, -1, 0, 0.95, 1.05, { props: [archCane] });
  // The postman walks along the houses to the door beside the little arch and posts a letter.
  { const X = ARCH_AX - 2.7, way: [number, number][] = [[X + 9, -6.9], [X, -6.9], [X, -8.12]], long = archBodyRoute(way).length, T = archHere(ARCH_DOOR).nose - 2.6, post = archPulse(T + 0.1, T + 5, 0.5, 0.5); F.push({ name: "postman", look: M(0x26386a, { legs: 0x26386a, hat: 0x1c2a50 }), walk: { way, go: (t) => archClamp(long + 1.3 * (t - T), 0, long) }, torso: (b) => { archJacket(0x26386a, 0x26386a, 0x26386a, 0xc03028)(b); b.box(0.02, archY(1), 0.3, 0.3, 0.26, 0.1, 0x7a5230); b.boxR(0.17, archY(1.26), 0.02, 0.02, 0.05, 0.62, 0x5a3a20, -0.75, 0, 0); }, props: [{ draw: (b) => b.box(0.06, 0, 0, 0.17, 0.02, 0.1, 0xf4ece0), at: (p, s, m) => archHold(p, s, p.hands[1].x, p.hands[1].y, p.hands[1].z, m) }], act: (p, t) => { archHands(p, null, [0.42, 1.08, 0.12], post(t)); p.nod = 0.35 * post(t); } }); }
  return F;
}
// ---- The dog on its leash ----
// The dog's owner walks it over the road. As the truck comes near the dog lunges at it, up on its hind legs, and strains after it, turning with it as it goes by, and she leans back and is hauled along behind. `T`: when it lunges.
const ARCH_LEASH = 1.65;
function archHound(paint: MarvelMats) {
  const root = new THREE.Group(), T = archHere(archS(-8.6)).nose, long = 3.4, pull = 0.75, pace = 1.15, pet = 0xa8773f, white = 0xe8e0d0, x0 = -12.7, z0 = archLane(x0) - 4.3, look = archBodyWoman(0x3a5a8a, 0x23344e, { hair: 0x8a5a2c }), taut = (t: number) => archEase((t - T) / 0.3);
  // (Which way the dog pulls, as an angle from +x towards +z: over the road at first, and then at the truck, which it turns after all the way as it comes, goes by and drives off. The owner is hauled round behind it, a step every half second.)
  const angle = (t: number) => { const q = archEase((t - T) / 0.45), P = archPlace(archAt(Math.min(t, T + long))); return archMix(Math.PI / 2, Math.atan2(P.z - z0, P.x + P.hx * 0.3 - x0), q); };
  const N = Math.floor(long / 0.5), G: number[][] = [[0, 0]]; for (let i = 0; i <= N; i++) { const a = angle(T + 0.3 + i * 0.5); G.push([G[i][0] + Math.cos(a) * pull * 0.5, G[i][1] + Math.sin(a) * pull * 0.5]); }
  const gone = (t: number): number[] => { if (t < T + 0.15) return [0, -pace * archClamp(T + 0.15 - t, 0, 4.2)]; const u = archClamp(t - T - 0.15, 0, N * 0.5), n = Math.min(N - 1, Math.floor(u / 0.5)), e = archEase((u / 0.5 - n) / 0.8); return [archMix(G[n][0], G[n + 1][0], e), archMix(G[n][1], G[n + 1][1], e)]; };
  const foot = (k: 0 | 1, gx: number, gz: number, th: number, on: number, a: number, b: number): ArchPlant => ({ k, x: x0 + gx + Math.cos(th) * on - Math.sin(th) * (k ? 0.12 : -0.12), z: z0 + gz + Math.sin(th) * on + Math.cos(th) * (k ? 0.12 : -0.12), yaw: -th, a, b }), plants: ArchPlant[] = [], step = 0.56;
  for (let i = 7; i >= 0; i--) { const b = T + 0.1 - i * step, [gx, gz] = gone(b + step / 2); plants.push(foot((i % 2) as 0 | 1, gx, gz, Math.PI / 2, 0, b - 0.42, b)); }
  for (let i = 0; i < N; i++) { const a = T + 0.12 + i * 0.5, th = angle(a + 0.4); plants.push(foot((1 - i % 2) as 0 | 1, G[i + 1][0], G[i + 1][1], th, 0.36, a, a + 0.32)); }
  const g0 = gone(-9), S: ArchStep = { start: [foot(0, g0[0], g0[1], Math.PI / 2, 0, 0, 0), foot(1, g0[0], g0[1], Math.PI / 2, 0, 0, 0)], plants, yaw: (t) => -angle(t), drop: (t) => 0.1 * taut(t), hip: (t) => { const [gx, gz] = gone(t), th = angle(t), q = 0.1 * taut(t); return [x0 + gx - Math.cos(th) * q, z0 + gz - Math.sin(th) * q]; } };
  const owner = archActors(paint, [{ name: "the dog's owner", look, step: S, torso: archSkirt(0x3a5a8a, 0x23344e), act: (p, t) => { const q = taut(t); p.lean = archMix(0.03, -0.42, q) + 0.05 * Math.sin(t * 9) * q; p.nod = -0.25 * q; archHands(p, null, [archMix(0.2, 0.52, q), archMix(0.92, 1.16, q), archMix(0.3, 0.16, q)]); archHands(p, [-0.34, 1.5 + 0.08 * Math.sin(t * 11), -0.42], null, q); } }]);
  const dog = new THREE.Group(), part = (f: ArchDraw, x = 0, y = 0, z = 0) => { const b = new Batch(); f(b); const m = b.build(paint.solid)!; m.frustumCulled = false; m.position.set(x, y, z); return m; };
  // (The body's origin is at its hips. The hind legs stay under them when it rears.)
  const body = part((b) => { b.box(0.3, 0.02, 0, 0.74, 0.28, 0.26, pet); b.box(0.62, 0.01, 0, 0.18, 0.25, 0.27, white); b.boxR(0.7, 0.18, 0, 0.18, 0.34, 0.18, pet, 0, 0, -0.4); b.box(0.74, 0.2, 0, 0.16, 0.07, 0.22, 0xc83028); b.box(0.68, 0.27, 0, 0.05, 0.05, 0.05, 0xd8c060); }), head = part((b) => { b.box(0.05, 0.08, 0, 0.26, 0.22, 0.22, pet); b.box(0.24, 0.075, 0, 0.2, 0.08, 0.13, white); b.box(0.35, 0.1, 0, 0.05, 0.06, 0.07, 0x17181b); for (const k of [-1, 1]) { b.boxR(-0.04, 0.2, k * 0.1, 0.05, 0.14, 0.08, 0x6f4a22, 0, 0, 0.5); b.box(0.185, 0.15, k * 0.07, 0.02, 0.045, 0.045, 0x17181b); } }, 0.8, 0.34, 0), jaw = part((b) => { b.box(0.1, -0.02, 0, 0.2, 0.05, 0.12, white); b.box(0.12, 0.012, 0, 0.17, 0.02, 0.08, 0xd8607a); }, 0.12, 0.03, 0), tail = part((b) => b.box(0, 0.16, 0, 0.07, 0.32, 0.07, pet), -0.06, 0.12, 0);
  const paw = (x: number, z: number) => part((b) => { b.box(0, -0.2, 0, 0.09, 0.42, 0.09, pet); b.box(0.025, -0.4, 0, 0.13, 0.08, 0.1, white); }, x, 0, z), fore = [paw(0.6, -0.09), paw(0.6, 0.09)], hind = [paw(0, -0.1), paw(0, 0.1)]; head.add(jaw); body.add(head, tail, ...fore); dog.add(body, ...hind); root.add(owner.root, dog); dog.scale.setScalar(1.12);
  const cord = part((b) => b.cyl(0, 0.5, 0, 1, 1, 0x7a2418, 5)), cord2 = part((b) => b.cyl(0, 0.5, 0, 1, 1, 0x7a2418, 5)); for (const c of [cord, cord2]) { c.matrixAutoUpdate = false; root.add(c); } const dark = archShadow(archBox(-0.2, 0.55, 0.1, 1, 0.13)); root.add(dark.mesh);
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), D = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), Q = new THREE.Quaternion(), line = (m: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3) => { D.subVectors(b, a); const l = D.length(); Q.setFromUnitVectors(up, D.divideScalar(l)); m.matrix.compose(a, Q, archW.set(0.016, l, 0.016)); };
  const pieces = [body, head, jaw, tail, ...fore, ...hind], solids = pieces.map((m): ArchSolid => ({ geo: m.geometry, at: m.matrixWorld })), pose = owner.solids[0].pose;
  return { root, T, end: T + long, solids: [...owner.solids, { name: "dog", pose, solids: [...solids, { geo: cord.geometry, at: cord.matrix }, { geo: cord2.geometry, at: cord2.matrix }] }], cord: () => ({ hand: A.clone(), collar: B.clone(), long: A.distanceTo(B) }), frame(t: number, X: number, Z: number) {
    owner.frame(t); const q = taut(t), rear = q * (0.92 + 0.09 * Math.sin((t - T) * 12.5)), s = ARCH_BIG; archBodyHand(pose, archV.copy(pose.hands[1]), s, A);
    // (Once it strains it faces the truck from where it stands itself, which turns it further than the leash as the truck goes by. Its hips are where the leash lets them be: the collar is ARCH_LEASH from the hand, in the direction in which it pulls.)
    const [gx, gz] = gone(t), th = angle(t), c = Math.cos(th), n = Math.sin(th), far = 0.55 * (1 - q) + 1.86 * q, side = 0.3 * (1 - q) + 0.12 * q, px = x0 + gx + c * far - n * side, pz = z0 + gz + n * far + c * side, want = Math.atan2(-(Z - pz), X - px), yaw2 = -th + q * Math.atan2(Math.sin(want + th), Math.cos(want + th)), trot = (1 - q) * archClamp((t - T + 4) / 0.4) * 0.45 * Math.sin(t * 13);
    const bounce = q * 0.05 * Math.abs(Math.sin((t - T) * 6.28)); dog.position.set(px, 0.44 * 1.12 + bounce, pz); dog.rotation.y = yaw2; body.rotation.z = rear; const bark = Math.max(0, Math.sin((t - T) * 14)) * q; head.rotation.set(0, archClamp(Math.atan2(Math.sin(want - yaw2), Math.cos(want - yaw2)), -0.9, 0.9) * (1 - 0.5 * q), -rear * 0.75 + 0.12 * bark); jaw.rotation.z = -0.15 - 0.45 * bark; tail.rotation.set(0.6 * Math.sin(t * 17), 0, 0.5 + 0.5 * q); fore.forEach((m, i) => { m.rotation.z = q * (0.35 + 0.5 * Math.sin((t - T) * 15 + i * Math.PI)) - trot * (i ? 1 : -1); }); hind.forEach((m, i) => { m.rotation.z = (q * 0.16 + trot) * (i ? 1 : -1); }); dark.turn(yaw2); dark.mesh.position.set(px, 0, pz); dark.mesh.rotation.y = yaw2;
    root.updateMatrixWorld(true); root.worldToLocal(body.localToWorld(B.set(0.68, 0.3, 0))); const l = A.distanceTo(B), sag = Math.sqrt(Math.max(0, ARCH_LEASH ** 2 - l * l)) / 2; C.addVectors(A, B).multiplyScalar(0.5); C.y -= sag * 0.9 + 0.004; line(cord, A, C); line(cord2, C, B);
  } };
}
// ---- The cat ----
// It sits on the pavement beside the little arch, side on to the house and facing the truck's way in, as tall as the truck, and turns its head after it. As the truck comes up to the arch and goes in, the cat leans towards it with its neck out and its head on one side.
const ARCH_CAT = { x: ARCH_AX + 1.2, y: CURB_H, z: -ARCH_FRONT + 0.5, yaw: -Math.PI / 2 - 1.1 };
function archPuss(paint: MarvelMats) {
  const fur = 0xc0602a, pale = 0xf0e6d6, dark = 0x7e3a18, b = new Batch(), c = new Batch(), l = new Batch(), h = new Batch(), root = new THREE.Group(), { x: X, y: Y, z: Z, yaw } = ARCH_CAT;
  c.lathe("archPuss", [[0.75, 0], [1, 0.14], [0.98, 0.36], [0.72, 0.68], [0.5, 0.9], [0.3, 1]], -0.03, 0, 0, 0.13, 0.36, fur, 12); for (const k of [-1, 1]) { b.ico(-0.03, 0.09, k * 0.085, 0.09, fur, 1); l.cyl(0, 0.11, k * 0.042, 0.03, 0.22, pale, 7); b.ico(0.11, 0.025, k * 0.042, 0.036, pale, 0.7); b.ico(0.07, 0.025, k * 0.12, 0.035, pale, 0.7); }
  c.ico(0.055, 0.24, 0, 0.075, pale, 1.3); b.skin([[-0.13, 0.03, 0.02], [-0.19, 0.03, 0.12], [-0.12, 0.03, 0.22], [0.02, 0.03, 0.24], [0.1, 0.035, 0.2]], (i) => i > 3 ? 0.018 : 0.028, (i) => i > 3 ? pale : i % 2 ? dark : fur, 6);
  h.ico(0, 0.04, 0, 0.085, fur, 0.92); h.ico(0.065, 0.015, 0, 0.042, pale, 0.8); h.box(0.106, 0.026, 0, 0.012, 0.014, 0.02, 0xd98a80); for (const k of [-1, 1]) { h.cone(-0.01, 0.13, k * 0.05, 0.036, 0.08, fur, 4); h.box(0.074, 0.055, k * 0.034, 0.014, 0.026, 0.024, 0xe4d65a); h.box(0.081, 0.055, k * 0.034, 0.006, 0.026, 0.008, 0x14100c); } h.box(-0.01, 0.118, 0, 0.09, 0.012, 0.016, dark);
  // (Its trunk and head lean from the haunches, and its forelegs lean with them over its paws, which stay where they are.)
  const T = archWhen(ARCH_DOOR - 3.6 * ARCH_NOSE), keen = (t: number) => archEase((t - T) / 0.9);
  const body = b.build(paint.solid)!, chest = c.build(paint.solid)!, legs = l.build(paint.solid)!, head = h.build(paint.solid)!, shadow = archShadow(archBox(-0.12, 0.08, 0, 0.42, 0.1)); legs.position.x = 0.085; root.add(body, chest, legs, head, shadow.mesh); shadow.turn(yaw); root.position.set(X, Y, Z); root.rotation.y = yaw; root.scale.setScalar(1.2); root.updateMatrixWorld(true);
  return { root, solids: [{ name: "cat", solids: [body, chest, legs, head].map((m): ArchSolid => ({ geo: m.geometry, at: m.matrixWorld })) }], frame(t: number, x: number, z: number) { const w = Math.atan2(-(z - Z), x - X) - yaw, turn = Math.atan2(Math.sin(w), Math.cos(w)), k = keen(t), lean = 0.34 * k, out = 0.02 + 0.37 * Math.sin(lean) + 0.035 * k;
    chest.rotation.z = legs.rotation.z = -lean; head.position.set(out, 0.37 * Math.cos(lean), 0); head.rotation.set(0.24 * k, archClamp(turn, -1.3, 1.3), -0.15 - 0.05 * k + 0.05 * Math.sin(t * 1.7), "YXZ"); root.updateMatrixWorld(true); } };
}
// ---- The things in the road ----
// A flower seller's barrow on tall wheels at the kerb, a carpet that two men carry over the road at their hips, and stalls, signs and ladders along the pavement.
const ARCH_BARROW = archHere(archS(-15.2)), ARCH_CARPET = archHere(archS(-34.8));
function archBarrow(paint: MarvelMats): { mesh: THREE.Mesh; solids: ArchSolid[] } {
  const b = new Batch(), W = 0.64, wood = 0x7a5230, green = 0x2f6a4a; for (const k of [-1, 1]) { b.box(0, 0.79, k * W, 1.1, 0.07, 0.06, green); b.box(0.42, 0.4, k * W, 0.06, 0.8, 0.06, wood); b.cyl(-0.2, 0.42, k * (W + 0.09), 0.42, 0.045, 0x8a2a22, 16, Math.PI / 2); b.cyl(-0.2, 0.42, k * (W + 0.115), 0.34, 0.012, 0xd8c8a0, 16, Math.PI / 2); b.cyl(-0.2, 0.42, k * (W + 0.13), 0.07, 0.05, 0x8a2a22, 8, Math.PI / 2); b.box(-0.2, 0.62, k * W, 0.08, 0.36, 0.05, wood); }
  b.box(0, 0.85, 0, 1.1, 0.06, 2 * W + 0.06, green); const C = [0xd83a4a, 0xf0c040, 0xf0ece0, 0xe87aa0, 0x8a5ab0, 0xf08a3a]; for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) { const x = -0.4 + i * 0.27, z = -0.5 + j * 0.25, c = C[(i * 2 + j) % 6]; b.cyl(x, 0.94, z, 0.085, 0.14, 0x9a8a72, 8); for (let n = 0; n < 5; n++) { const a = n * 1.257 + i + j, r = n ? 0.07 : 0; b.ico(x + Math.cos(a) * r, 1.06 + (n ? 0 : 0.05) + 0.02 * ((i + j + n) % 3), z + Math.sin(a) * r, 0.05, n % 3 === 2 ? 0x4a7a3a : c, 0.9); } }
  const mesh = b.build(paint.solid)!; mesh.position.set(ARCH_BARROW.x, 0, ARCH_BARROW.z); mesh.rotation.y = ARCH_BARROW.yaw; mesh.updateMatrixWorld(true); return { mesh, solids: [{ geo: mesh.geometry, at: mesh.matrixWorld }] };
}
function archCarpet(paint: MarvelMats): { mesh: THREE.Mesh; solids: ArchSolid[]; men: ArchFig[]; frame(t: number): void } {
  const h = ARCH_CARPET, b = new Batch(), half = 2.2, apart = 1.9, v = 1.05, T = (h.nose + h.tail) / 2 + 0.95, start = -5.4 - h.z, long = 10.6, go = (t: number) => archClamp(v * (t - T) - start, 0, long); b.cyl(0, 0, 0, 0.13, 2 * half, 0xa02c34, 12, Math.PI / 2); for (const z of [-2.05, -1.5, -0.5, 0, 0.5, 1.5, 2.05]) b.cyl(0, 0, z, 0.133, 0.09, Math.abs(z) > 2 || !z ? 0xe8d8a0 : 0x2c3a6a, 12, Math.PI / 2);
  const mesh = b.build(paint.solid)!; mesh.frustumCulled = false;
  const men = ([1, -1] as const).map((k): ArchFig => { const look = archBodyMan(k > 0 ? 0x8a6a4a : 0x5a6a4a, { legs: 0x4a4438, hat: 0x6a5a48 }), z = h.z + start + k * apart; return { name: `carpet man ${k > 0 ? 1 : 2}`, look, size: k > 0 ? 1 : 1.01, walk: { way: [[h.x, z], [h.x, z + long]], go: (t) => go(t + (k > 0 ? 0 : 0.18)) }, torso: archJacket(look.coat, 0x4a4438, 0xc8b890, k > 0 ? 0xc84a3a : 0x3a5a8a), act: (p) => { archHands(p, [0.08, 0.8, -0.38], null); } }; });
  return { mesh, solids: [{ geo: mesh.geometry, at: mesh.matrixWorld }], men, frame(t) { mesh.position.set(h.x + 0.44, 1.05, h.z + start + go(t + 0.09)); mesh.updateMatrixWorld(true); } };
}
function archStalls(paint: MarvelMats): THREE.Mesh {
  const b = new Batch(), G = CURB_H, stall = (x: number, w: number, a: number, c: number, goods: number[]) => { const z = -7.55; for (const u of [-w / 2, w / 2]) for (const q of [0, 0.95]) b.box(x + u, G + (q ? 1.05 : 1.2), z + q - 0.3, 0.06, q ? 2.1 : 2.4, 0.06, 0x6a4a30); b.box(x, G + 0.72, z + 0.2, w, 0.1, 0.85, 0x7a5a3a); b.box(x, G + 0.36, z + 0.6, w, 0.6, 0.03, shade(a, 0.8)); const n = Math.round(w / 0.34); for (let i = 0; i < n; i++) b.boxR(x - w / 2 + (i + 0.5) * w / n, G + 2.28, z + 0.25, w / n, 0.04, 1.35, i % 2 ? a : c, 0.22, 0, 0); for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { const k = goods[(i + j) % goods.length]; b.ico(x - w / 2 + (i + 0.5) * w / n, G + 0.85 + j * 0.05, z - 0.02 + j * 0.22, 0.12, k, 0.8); } };
  stall(-11.4, 2.4, 0x2f6a4a, 0xf0ece0, [0xd84a3a, 0xf0a030, 0x7ab040]); stall(-23.5, 2.7, 0xb03a34, 0xf0ece0, [0xf0c040, 0xd87a3a, 0xc8503a]); stall(-33, 2.2, 0x2c4a7a, 0xf0e4c0, [0xc8d0d4, 0xa8b4bc, 0xe0a090]); stall(-44.6, 2.4, 0x8a5a9a, 0xf0ece0, [0xe8c890, 0xc88a4a, 0xf0e0c0]);
  for (const [x, c] of [[-8.2, 0x2a3a34], [-17.4, 0x5a2a28], [-29.6, 0x2a3a5a], [-39.4, 0x3a4a2a]]) for (const k of [-1, 1]) { b.boxR(x, G + 0.5, -6.2 + k * 0.16, 0.6, 1, 0.04, c, k * 0.3, 0, 0); b.boxR(x, G + 0.62, -6.2 + k * 0.16, 0.44, 0.08, 0.06, 0xe8dcc0, k * 0.3, 0, 0); b.boxR(x, G + 0.42, -6.2 + k * 0.2, 0.36, 0.05, 0.05, 0xe8dcc0, k * 0.3, 0, 0); }
  for (const x of [-20.6, -37.2]) { for (const k of [-0.24, 0.24]) b.boxR(x + k, G + 2.1, -7.95, 0.06, 4.3, 0.06, 0xa08a62, 0.25, 0, 0); for (let i = 0; i < 12; i++) b.box(x, G + 0.3 + i * 0.33, -7.95 + 0.5 - (0.3 + i * 0.33) * 0.245, 0.46, 0.04, 0.05, 0xa08a62); }
  b.cyl(-17.8, 1.5, 5.7, 0.05, 3, 0x2a3a34, 8); b.box(-17.8, 2.8, 5.7, 0.7, 0.45, 0.06, 0xc83028); b.box(-17.8, 2.8, 5.665, 0.56, 0.16, 0.02, 0xf4ece0); b.box(-17.8, 2.8, 5.735, 0.56, 0.16, 0.02, 0xf4ece0);
  for (const [x, z, c] of [[-26.5, -5.9, 0x6a4a30], [-27.2, -6, 0x7a5a3a], [-26.8, -6.5, 0x5a3a24], [-47.6, -6, 0x6a4a30]]) { b.cyl(x, G + 0.45, z, 0.32, 0.9, c, 12); b.cyl(x, G + 0.25, z, 0.33, 0.05, 0x3a3a3c, 12); b.cyl(x, G + 0.68, z, 0.33, 0.05, 0x3a3a3c, 12); }
  return b.build(paint.solid)!;
}
// The people of the pavements: they talk, look into the shops, wait for the omnibus and walk by. Three of them see the truck.
function archCrowd(paint: MarvelMats, spot: () => [number, number]) {
  const see = (x: number, a = 1.6, b = 1.5) => { const T = archWhen(archS(x)); return (t: number): [number, number, number] => [...spot(), archEase((t - T + a) / 0.6) * (1 - archEase((t - T - b) / 0.8))]; };
  let n = 0; const look = () => ARCH_LOOKS[n++ * 3 % ARCH_LOOKS.length], still = (x: number, z: number, u: number, w: number, o: Partial<ArchOne> = {}): ArchOne => ({ look: look(), way: [[x, z], [x + 9, z]], go: () => 0, total: 0, face: () => [u, w, 0.02], ...o }), walk = (z: number, x0: number, v: number, o: Partial<ArchOne> = {}): ArchOne => ({ look: look(), way: v > 0 ? [[-130, z], [40, z]] : [[-0.6, z], [-170, z]], go: (t) => v > 0 ? 130 + x0 + v * (t - 11) : Math.max(0, -0.6 - x0 - v * (t - 11)), ...o });
  const talk = (x: number, z: number, u: number, w: number, third = false): ArchOne[] => { const a = still(x, z, x + u, z + w), b = still(x + u, z + w, x, z, { size: 0.96, point: (t) => 0.5 + 0.5 * Math.sin(t * 1.3 + x) }), m = Math.hypot(u, w); return third ? [a, b, still(x + u / 2 - w / m * 0.75, z + w / 2 + u / m * 0.75, x + u / 2, z + w / 2, { size: 1.03 })] : [a, b]; };
  const list: ArchOne[] = [
    ...talk(-4.1, -6.6, 0.85, 0.2), still(-7.1, -7.7, -7.1, -9), ...talk(-12.4, -6.5, 0.8, -0.35), still(-10.8, -6.7, -10.9, -8), ...talk(-18.8, -7.35, 0.85, 0.2), still(-20.9, -7.8, -20.7, -9), still(-23.2, -6.6, -23.4, -8), still(-24.2, -6.4, -24, -8, { size: 0.66 }), ...talk(-28.6, -6.6, 0.85, 0.1), still(-32.8, -6.4, -33, -8), still(-34, -7.7, -34, -9), ...talk(-39.2, -6.5, 0.7, 0.5, true), still(-44.3, -6.4, -44.6, -8), still(-45.2, -6.5, -44.8, -8), still(-47.2, -7.8, -47.2, -9), ...talk(-59.4, -6.4, 0.8, 0.3),
    // (The flower seller and her customer, and those who wait for the omnibus.)
    still(-15.9, ARCH_BARROW.z + 1.35, -14.7, ARCH_BARROW.z + 1.35, { look: ARCH_LOOKS[9], point: (t) => 0.6 + 0.4 * Math.sin(t * 2) }), still(-14.6, ARCH_BARROW.z + 1.4, -15.8, ARCH_BARROW.z + 1.2, { look: ARCH_LOOKS[1] }), still(-22.6, 5.9, -33, 4), still(-23.5, 6.3, -33, 5), still(-24.4, 5.8, -24.4, 0), still(-25.3, 6.2, -24.3, 5.8), ...talk(-29.4, 6.2, 0.8, 0.2), ...talk(-38.4, 6.3, 0.75, -0.3), ...talk(-52.6, 5.9, 0.8, 0.1, true),
    walk(-5.4, -26, 1.2), walk(-5.4, -43, 1.3, { face: see(-31) }), walk(-5.4, -70, 1.35), walk(-5.95, -9, -1.25), walk(-5.95, -20, -1.1), walk(7.25, -8, -1.3), walk(7.25, -14, -1.1), walk(7.8, -38, 1.2), walk(7.8, -52, 1.3, { face: see(-38) }), walk(7.8, -66, 1.2), walk(7.25, -30, -1.2), walk(7.8, -80, 1.3), walk(-5.4, -106, 1.3), walk(-5.95, -50, -0.9),
  ];
  // (These cross the road farther on than the truck goes.)
  for (const [x, d, t0, i] of [[-57.2, -1, 19, 3], [-61, 1, 26, 0], [-64.5, -1, 22, 5], [-68, 1, 27.5, 6], [-71, 1, 24, 8]]) list.push({ look: ARCH_LOOKS[i], way: d > 0 ? [[x, -7.2], [x, 7.2]] : [[x, 7.2], [x, -7.2]], go: (t) => archClamp(1.3 * (t - t0), 0, 14.4), total: 14.4 });
  return archFolk(paint, list);
}
// Where a vehicle's middle is that drives at v m/s and meets the truck's nose at x with its front, `front` m ahead of its middle.
const archMeets = (x: number, front: number, v: number) => { const T = archHere(archS(x)).nose; return (t: number) => x - front + v * (t - T); };
const archBusX = archMeets(-23.4, 4.26 * ARCH_BIG, 1.7), archFlyX = (t: number) => -60.2 + 1.9 * (t - archHere(archS(-48.6)).nose), archWheelX = archMeets(-32, 0.7, 3.4), archDrayX = (t: number) => -5.4 + 2.2 * (t - 10);
// Everything that stands or moves in the big street, posed at time t. The check (tools/archcheck.ts) reads the same shapes.
export function* archLife(paint: MarvelMats) {
  const root = new THREE.Group(); let sx = 0, sz = 0; const spotAt = (t: number): [number, number] => { const p = archPlace(archAt(t)); return [p.x + p.hx * 0.4, p.z + p.hz * 0.4]; };
  const carpet = archCarpet(paint); yield; const barrow = archBarrow(paint); yield; const near = archActors(paint, [...archPeople(spotAt), ...carpet.men]); yield; const crowd = archCrowd(paint, () => [sx, sz]); yield; const hound = archHound(paint); yield; const cat = archPuss(paint), stalls = archStalls(paint); yield; root.add(near.root, crowd.mesh, crowd.shade, hound.root, cat.root, barrow.mesh, carpet.mesh, stalls);
  const horse = archHere(archS(-47.3));
  // (The cab turns round in the road. It waits while two people walk past in front of its horse, and drives on.)
  const cabZ = (t: number) => { const u = Math.max(0, horse.nose - 2.4 - t), w = Math.max(0, t - horse.tail - 0.9); return Math.min(1.9, 0.9 * u * u / (u + 0.8)) - 0.9 * w * w / (w + 0.8); }, R = function* (id: string, tint: number, box: number[][], spread = 0) { const rig = yield* archRig(paint, id, tint, ARCH_BIG, spread), s = archShadow(box); s.mesh.scale.setScalar(ARCH_BIG); root.add(rig.mesh, s.mesh); return { rig, s, put(x: number, z: number, yaw: number, odo: number, v: number, t: number, on = true) { rig.mesh.visible = s.mesh.visible = on; if (!on) return; rig.pose(x, z, yaw, odo, v, t); s.turn(yaw); s.mesh.position.set(x, 0, z); s.mesh.rotation.y = yaw; } }; };
  const bus = yield* R("omnibus", 1, archBox(-4, 1.4, 0.7, 3.9, 1), 0.16); yield; const cab = yield* R("hansom", 0, [...archBox(-1.9, 0.4, 0.8, 2.3, 0.75), ...archBox(0.9, 2.3, 0.9, 1.6, 0.25)]); yield; const dray = yield* R("dray", 0, archBox(-3.9, 0.9, 0.8, 2.2, 1)); yield; const coal = yield* R("coalcart", 0, archBox(-2.3, 0.4, 0.8, 1.9, 0.85)); yield; const fly = yield* R("growler", 1, archBox(-2.2, 0.6, 0.6, 2.3, 0.85)); yield; const rider = yield* R("horseback", 1, archBox(-0.8, 0.8, 0.8, 2.4, 0.25)); yield; const wheel = yield* R("pennyfarthing", 2, archBox(-0.6, 0.7, 0.1, 2.2, 0.08));
  return {
    root, spotAt, hound, cat, folk: () => crowd.all.map((a) => a.pose.hip), solids: () => [...near.solids, ...hound.solids, ...cat.solids, { name: "flower barrow", solids: barrow.solids }, { name: "rolled carpet", solids: carpet.solids }, { name: "omnibus and its horses", solids: bus.rig.solids }, { name: "cab and its horse", solids: cab.rig.solids }, { name: "dray", solids: dray.rig.solids }, { name: "growler", solids: fly.rig.solids }, { name: "penny-farthing", solids: wheel.rig.solids }, { name: "coal cart", solids: coal.rig.solids }],
    frame(t: number, eye?: THREE.Vector3) {
      [sx, sz] = spotAt(t); carpet.frame(t); near.frame(t, eye); crowd.frame(t, eye); hound.root.visible = !eye || Math.abs(eye.x + 11.7) < 30; hound.frame(t, sx, sz); cat.frame(t, sx, sz); const seen = (x: number) => !eye || t > 8 && Math.abs(x - eye.x) < 44 && x < eye.x + 6;
      const bx = archBusX(t), cz = cabZ(t), fx = archFlyX(t), dx = archDrayX(t), wx = archWheelX(t), rx = -19 - 2.3 * (t - 11); bus.put(bx, 2.1, 0, bx + 200, 1.7, t, !eye || t > 8 && bx < eye.x + 7 && Math.abs(bx - eye.x) < 60); cab.put(horse.x - 0.02, horse.z + 1.36 * ARCH_BIG + cz, Math.PI / 2, 20 - cz, (cabZ(t - 0.02) - cabZ(t + 0.02)) / 0.04, t, seen(horse.x)); dray.put(dx, 3.45, 0, dx + 200, 2.2, t, !eye || t > 9.4 && dx < eye.x + 6); coal.put(-28.5, -3.75, Math.PI, 0, 0, t, seen(-28.5));
      fly.put(fx, 3.55, 0, fx + 200, 1.9, t, seen(fx)); rider.put(rx, -3.3, Math.PI, 2.3 * t, 2.3, t, seen(rx) && t > 9.4); wheel.put(wx, 4.3, 0, wx + 200, 3.4, t, seen(wx) && t > 9.4);
    },
  };
}
