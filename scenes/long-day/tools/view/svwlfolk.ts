// The moving things of the surreal town's works district (tools/view/svwlife.ts) as parts of one BatchedMesh, and the rig of its people.
// A person's pose is a pure function of time. A walker's feet are planted at fixed places a step apart along the path, and each leg
// is bent to reach from the hip to its foot. A person's frame has +x forward and +z to their right, as in svpeople.ts.
import * as THREE from "three@0.187.0";
import { Batch } from "../../src/geom.ts";
import { SvwlMoving, svwlFloor } from "./svwlground.ts";

type SvwlV = THREE.Vector3;
export const svwlV = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const svwlClamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const svwlEase = (v: number) => { const c = svwlClamp(v); return c * c * (3 - 2 * c); };

// ---- the parts ------------------------------------------------------------------------------------------
export class SvwlCast {
  private readonly shapes = new Map<string, THREE.BufferGeometry>(); private readonly uses: string[] = []; mesh: THREE.BatchedMesh | null = null;
  constructor(private readonly mat: THREE.Material) {}
  // One more thing of the shape `name`, which `draw` draws the first time it is asked for.
  add(name: string, draw: (b: Batch) => void): number {
    if (!this.shapes.has(name)) {
      const b = new Batch(); draw(b); const g = b.build(this.mat)!.geometry;
      if (!g.getAttribute("aAux")) { const a = new Float32Array(g.getAttribute("position").count * 3); for (let i = 2; i < a.length; i += 3) a[i] = -1; g.setAttribute("aAux", new THREE.BufferAttribute(a, 3)); }
      this.shapes.set(name, g);
    }
    return this.uses.push(name) - 1;
  }
  build(): THREE.BatchedMesh {
    let n = 0; for (const g of this.shapes.values()) n += g.getAttribute("position").count;
    const m = this.mesh = new THREE.BatchedMesh(this.uses.length, n, 0, this.mat), ids = new Map<string, number>();
    m.sortObjects = false; m.frustumCulled = false; for (const [k, g] of this.shapes) ids.set(k, m.addGeometry(g));
    for (const k of this.uses) m.addInstance(ids.get(k)!); return m;
  }
  put(id: number, m: THREE.Matrix4) { this.mesh!.setMatrixAt(id, m); }
  get tally() { const n: Record<string, number> = {}; for (const k of this.uses) { const g = k.split("-")[0]; n[g] = (n[g] ?? 0) + this.shapes.get(k)!.getAttribute("position").count / 3; } return JSON.stringify(n); }
  get triangles() { let n = 0; for (const k of this.uses) n += this.shapes.get(k)!.getAttribute("position").count / 3; return n; }
}
const svwlP = new THREE.Vector3(), svwlS = new THREE.Vector3(), svwlQt = new THREE.Quaternion(), svwlEu = new THREE.Euler();
// A thing's matrix: its place, its turn about y, its tilt (nose up) and its roll, and its size.
export function svwlSet(m: THREE.Matrix4, x: number, y: number, z: number, yaw = 0, tilt = 0, roll = 0, sx = 1, sy = sx, sz = sx): THREE.Matrix4 {
  return m.compose(svwlP.set(x, y, z), svwlQt.setFromEuler(svwlEu.set(roll, yaw, tilt, "YXZ")), svwlS.set(sx, sy, sz));
}
const svwlX = new THREE.Vector3(), svwlY = new THREE.Vector3(), svwlZ = new THREE.Vector3();
// The matrix of a part that hangs from `a` down toward `b`, its front toward `front`; `long` stretches it along its length.
export function svwlBone(m: THREE.Matrix4, a: SvwlV, b: SvwlV, front: SvwlV, s: number, long = s): THREE.Matrix4 {
  svwlY.subVectors(a, b).normalize(); svwlX.copy(front).addScaledVector(svwlY, -front.dot(svwlY)); if (svwlX.lengthSq() < 1e-6) svwlX.set(svwlY.y, -svwlY.x, 0.01); svwlX.normalize(); svwlZ.crossVectors(svwlX, svwlY);
  return m.makeBasis(svwlX, svwlY, svwlZ).scale(svwlS.set(s, long, s)).setPosition(a);
}
const svwlN = new THREE.Matrix4(), SVWL_FRONT = new THREE.Vector3(1, 0, 0.3);
// A rope or a rod between two points, from the shape svwlRod (1 m long, hanging from its top), `r` its half width.
export const svwlRod = (color: number, seg = 4) => (b: Batch) => b.tubeSeg(0, -0.5, 0, 1, 1, color, seg);
export function svwlSpan(m: THREE.Matrix4, a: SvwlV, b: SvwlV, r: number): THREE.Matrix4 { return svwlBone(m, a, b, SVWL_FRONT, r, a.distanceTo(b)); }

// ---- the people's shapes ----------------------------------------------------------------------------------
type SvwlLevel = readonly [number, number, number, number?];   // [height, depth along x, width along z, x of its middle]
export function svwlTaper(b: Batch, lo: SvwlLevel, hi: SvwlLevel, color: number, foot = false, top = false) {
  const at = ([y, d, w, x = 0]: SvwlLevel, sx: number, sz: number): [number, number, number] => [x + sx * d / 2, y, sz * w / 2];
  const face = (p: number[], q: number[], r: number[], s: number[], n: [number, number, number]) => { b.tri(p[0], p[1], p[2], q[0], q[1], q[2], r[0], r[1], r[2], color, n); b.tri(p[0], p[1], p[2], r[0], r[1], r[2], s[0], s[1], s[2], color, n); };
  for (const s of [-1, 1]) { face(at(lo, s, -1), at(lo, s, 1), at(hi, s, 1), at(hi, s, -1), [s, 0, 0]); face(at(lo, -1, s), at(lo, 1, s), at(hi, 1, s), at(hi, -1, s), [0, 0, s]); }
  if (foot) face(at(lo, -1, -1), at(lo, 1, -1), at(lo, 1, 1), at(lo, -1, 1), [0, -1, 0]);
  if (top) face(at(hi, -1, -1), at(hi, 1, -1), at(hi, 1, 1), at(hi, -1, 1), [0, 1, 0]);
}
const SVWL_PELVIS = 0.86, SVWL_THIGH = 0.42, SVWL_SHIN = 0.4, SVWL_HEEL = 0.08, SVWL_ARM = 0.29;
export interface SvwlLook { name: string; coat: number; legs: number; hat: "bowler" | "cloche"; hatInk: number; band: number; woman?: boolean }
export const SVWL_MAN: SvwlLook = { name: "man", coat: 0x2a2c33, legs: 0x2b2c31, hat: "bowler", hatInk: 0x131417, band: 0x3c3e46 };
export const SVWL_GREY: SvwlLook = { name: "grey", coat: 0x4a4038, legs: 0x33302c, hat: "bowler", hatInk: 0x1c1a18, band: 0x5a2a28 };
function svwlBowler(b: Batch, y: number, hat: number, band: number) {
  b.cyl(0, y, 0, 0.23, 0.035, hat, 8); b.lathe("svwlBowler", [[1, 0], [1.02, 0.42], [0.8, 0.82], [0, 1]], 0, y + 0.01, 0, 0.16, 0.2, hat, 8); b.tubeSeg(0, y + 0.045, 0, 0.17, 0.045, band, 8);
}
const svwlTorso = (L: SvwlLook) => (b: Batch) => {
  const y = (v: number) => v - SVWL_PELVIS;
  if (L.woman) { svwlTaper(b, [y(0.3), 0.46, 0.54], [y(1.04), 0.26, 0.36], L.coat, true); svwlTaper(b, [y(1.04), 0.26, 0.36], [y(1.47), 0.2, 0.4], L.coat, false, true); }
  else { svwlTaper(b, [y(0.42), 0.4, 0.5], [y(1.02), 0.28, 0.42], L.coat, true); svwlTaper(b, [y(1.02), 0.28, 0.42], [y(1.33), 0.28, 0.48], L.coat); svwlTaper(b, [y(1.33), 0.28, 0.48], [y(1.48), 0.2, 0.42], L.coat, false, true); b.box(0.13, y(1.36), 0, 0.035, 0.22, 0.13, 0xe0d9c8); }
};
const svwlHeadOf = (L: SvwlLook) => (b: Batch) => {
  b.box(0, 0.05, 0, 0.12, 0.12, 0.12, 0xe0ac86); b.box(0.005, 0.185, 0, 0.2, 0.23, 0.19, 0xe0ac86); b.box(-0.045, 0.19, 0, 0.165, L.woman ? 0.24 : 0.18, 0.21, 0x3a2c22);
  if (L.hat === "bowler") svwlBowler(b, 0.305, L.hatInk, L.band); else { b.cyl(0.01, 0.29, 0, 0.24, 0.03, L.hatInk, 10); b.lathe("svwlCloche", [[1, 0], [0.98, 0.5], [0.75, 0.86], [0, 1]], 0, 0.29, 0, 0.155, 0.17, L.hatInk, 10); b.tubeSeg(0, 0.33, 0, 0.16, 0.05, L.band, 10); }
};
const SVWL_BODY = ["torso", "head", "thigh", "thigh", "shin", "shin", "shoe", "shoe", "upper", "upper", "fore", "fore"] as const;
// The parts of one person, in the order of SVWL_BODY (left before right).
export function svwlPerson(cast: SvwlCast, L: SvwlLook): number[] {
  const draw: Record<string, (b: Batch) => void> = {
    torso: svwlTorso(L), head: svwlHeadOf(L), thigh: (b) => svwlTaper(b, [-SVWL_THIGH - 0.02, 0.135, 0.13], [0.03, 0.17, 0.16], L.legs), shin: (b) => svwlTaper(b, [-SVWL_SHIN - 0.02, 0.115, 0.11], [0.03, 0.135, 0.13], L.legs),
    shoe: (b) => b.box(0.05, -0.04, 0, 0.27, 0.08, 0.11, 0x141416), upper: (b) => svwlTaper(b, [-SVWL_ARM - 0.03, 0.12, 0.115], [0.05, 0.14, 0.13], L.coat, true, true),
    fore: (b) => { svwlTaper(b, [-SVWL_ARM + 0.06, 0.11, 0.105], [0.03, 0.12, 0.115], L.coat, true); b.boxOpen(2, 0, -SVWL_ARM, 0, 0.085, 0.12, 0.07, 0xe0ac86); } };
  return SVWL_BODY.map((k) => cast.add(`${L.name}-${k}`, draw[k]));
}

// ---- the poses -----------------------------------------------------------------------------------------------
// Where a person is: the hips, the ground under them, the turn, the lean, the ankles, and the hands' places in the town.
export interface SvwlPose { s: number; base: number; hip: SvwlV; yaw: number; lean: number; nod: number; feet: [SvwlV, SvwlV]; pitch: [number, number]; hands: [SvwlV, SvwlV] }
export const svwlPoseNew = (): SvwlPose => ({ s: 1, base: 0, hip: svwlV(), yaw: 0, lean: 0, nod: 0, feet: [svwlV(), svwlV()], pitch: [0, 0], hands: [svwlV(), svwlV()] });
// A point in a person's own frame, for one of size 1: forward, up from their ground, and to the right.
export function svwlLocal(p: SvwlPose, f: number, y: number, r: number, out: SvwlV): SvwlV {
  const c = Math.cos(p.yaw), n = Math.sin(p.yaw); return out.set(p.hip.x + (c * f + n * r) * p.s, p.base + y * p.s, p.hip.z + (c * r - n * f) * p.s);
}
export type SvwlPath = (d: number) => [number, number, number];   // the place x, z and the turn `d` metres on
const SVWL_STEP = 0.68;
// Somebody d metres along a path. `floor` gives the ground's height.
export function svwlWalk(p: SvwlPose, path: SvwlPath, d: number, s: number, floor: (x: number, z: number) => number = svwlFloor, swing = 0.42) {
  const S = SVWL_STEP * s, hold = 0.58, beat = Math.PI * d / S; let [x, z, yaw] = path(d);
  p.s = s; p.yaw = yaw; p.lean = 0.04; p.nod = 0; p.base = (floor(...(path(d - 0.3 * s).slice(0, 2) as [number, number])) + floor(...(path(d + 0.3 * s).slice(0, 2) as [number, number]))) / 2;
  p.hip.set(x, p.base + (0.854 + 0.012 * Math.cos(2 * beat)) * s, z);
  for (const i of [0, 1] as const) {
    // (Foot i stands at the places i, i + 2, ... steps on, from `hold` of a step before the body reaches it to as much after.)
    const u = (d / S - i + hold) / 2, n = Math.floor(u), w = (u - n) * 2, from = (2 * n + i) * S, side = (i ? 1 : -1) * 0.09 * s;
    const q = w < 2 * hold ? 0 : (w - 2 * hold) / (2 - 2 * hold), at = from + 2 * S * svwlEase(q); [x, z, yaw] = path(at);
    const roll = q ? 0.5 * Math.sin(Math.PI * q) : 0; p.pitch[i] = q ? -0.7 * (1 - q) + 0.25 * q : -0.7 * svwlEase((w / (2 * hold) - 0.8) / 0.2) + 0.25 * svwlEase(1 - w / 0.2);
    p.feet[i].set(x + Math.sin(yaw) * side, floor(x, z) + (SVWL_HEEL + 0.14 * roll + 0.1 * Math.max(0, -p.pitch[i])) * s, z + Math.cos(yaw) * side);
    const a = swing * Math.sin(beat + (i ? Math.PI : 0)), b = a + 0.25 + 0.2 * Math.max(0, a); svwlLocal(p, SVWL_ARM * (Math.sin(a) + Math.sin(b)), 1.4 - SVWL_ARM * (Math.cos(a) + Math.cos(b)), (i ? 1 : -1) * 0.3, p.hands[i]);
  }
}
// Somebody who stands, their hands at their sides.
export function svwlStand(p: SvwlPose, x: number, z: number, base: number, yaw: number, s: number) {
  p.s = s; p.base = base; p.yaw = yaw; p.lean = p.nod = 0; p.hip.set(x, base + 0.866 * s, z);
  for (const i of [0, 1] as const) { const k = i ? 1 : -1; p.pitch[i] = 0; svwlLocal(p, 0, SVWL_HEEL, k * 0.12, p.feet[i]); svwlLocal(p, 0.06, 0.84, k * 0.32, p.hands[i]); }
}
const svwlJointV = new THREE.Vector3(), svwlFwd = new THREE.Vector3(), svwlH = new THREE.Vector3(), svwlK = new THREE.Vector3(), svwlT = new THREE.Vector3(), svwlM = new THREE.Matrix4(), svwlTorsoM = new THREE.Matrix4(), svwlTip = new THREE.Vector3(), svwlPoleV = new THREE.Vector3();
// The joint between two bones of length l1 and l2 from a to b, bent toward `pole`. When b is out of reach it is brought in.
function svwlJoint(a: SvwlV, b: SvwlV, l1: number, l2: number, pole: SvwlV, out: SvwlV): SvwlV {
  const u = svwlJointV.subVectors(b, a), far = u.length(), c = svwlClamp(far, Math.abs(l1 - l2) + 0.01, l1 + l2 - 1e-3); u.divideScalar(far || 1); if (c < far) b.copy(a).addScaledVector(u, c);
  const along = (l1 * l1 - l2 * l2 + c * c) / (2 * c), off = Math.sqrt(Math.max(0, l1 * l1 - along * along)); svwlT.copy(pole).addScaledVector(u, -pole.dot(u)).normalize();
  return out.copy(a).addScaledVector(u, along).addScaledVector(svwlT, off);
}
// Places a person's parts (`ids`, or null for one who is only a shadow) and lays their shadow. Gives the matrix of the torso.
export function svwlShow(p: SvwlPose, ids: number[] | null, cast: SvwlCast, shade: SvwlMoving | null, deep = 1): THREE.Matrix4 {
  const s = p.s, put = (k: number, m: THREE.Matrix4) => { if (ids) cast.put(ids[k], m); }; svwlFwd.set(Math.cos(p.yaw), 0, -Math.sin(p.yaw));
  const T = svwlTorsoM.copy(svwlSet(svwlN, p.hip.x, p.hip.y, p.hip.z, p.yaw, -p.lean, 0, s)); put(0, T);
  const neck = svwlTip.set(0, 1.48 - SVWL_PELVIS, 0).applyMatrix4(T), nx = neck.x, ny = neck.y, nz = neck.z; put(1, svwlSet(svwlM, nx, ny, nz, p.yaw, -p.lean * 0.4 - p.nod, 0, s));
  const line = (a: SvwlV, b: SvwlV, ra: number, rb: number) => shade?.line(a, b, ra * s, rb * s, deep);
  line(svwlK.set(0, -0.36, 0).applyMatrix4(T), svwlH.set(0, 0.5, 0).applyMatrix4(T), 0.24, 0.2); line(svwlK.set(nx, ny + 0.05 * s, nz), svwlH.set(nx, ny + 0.4 * s, nz), 0.1, 0.13);
  line(svwlK.set(nx + svwlFwd.x * 0.14 * s, ny + 0.3 * s, nz + svwlFwd.z * 0.14 * s), svwlH.set(nx - svwlFwd.x * 0.14 * s, ny + 0.3 * s, nz - svwlFwd.z * 0.14 * s), 0.07, 0.07);
  for (const i of [0, 1] as const) {
    const k = i ? 1 : -1, hip = svwlH.set(p.hip.x + Math.sin(p.yaw) * k * 0.095 * s, p.hip.y, p.hip.z + Math.cos(p.yaw) * k * 0.095 * s), knee = svwlJoint(hip, p.feet[i], SVWL_THIGH * s, SVWL_SHIN * s, svwlFwd, svwlK);
    put(2 + i, svwlBone(svwlM, hip, knee, svwlFwd, s)); put(4 + i, svwlBone(svwlM, knee, p.feet[i], svwlFwd, s)); put(6 + i, svwlSet(svwlM, p.feet[i].x, p.feet[i].y, p.feet[i].z, p.yaw, p.pitch[i], 0, s));
    line(hip, knee, 0.08, 0.07); line(knee, p.feet[i], 0.07, 0.06);
    const sh = svwlH.set(0, 1.4 - SVWL_PELVIS, k * 0.25).applyMatrix4(T), pole = svwlPoleV.set(-svwlFwd.x + Math.sin(p.yaw) * k * 0.5, -0.7, -svwlFwd.z + Math.cos(p.yaw) * k * 0.5), el = svwlJoint(sh, p.hands[i], SVWL_ARM * s, SVWL_ARM * s, pole, svwlK);
    put(8 + i, svwlBone(svwlM, sh, el, svwlFwd, s)); put(10 + i, svwlBone(svwlM, el, p.hands[i], svwlFwd, s)); line(sh, el, 0.06, 0.055); line(el, p.hands[i], 0.055, 0.05);
  }
  return T;
}
// The plain man who hangs in the air, in few triangles, his feet at y 0 and his front to +x.
export function svwlAirman(b: Batch) {
  b.boxFaces(0b111011, 0, 0.28, 0, 0.16, 0.56, 0.26, 0x2b2c31); b.box(0.06, 0.04, 0, 0.3, 0.08, 0.26, 0x101013); svwlTaper(b, [0.46, 0.36, 0.56], [1.48, 0.24, 0.5], SVWL_MAN.coat, true, true);
  b.boxFaces(0b110011, 0, 1.62, 0, 0.21, 0.28, 0.2, 0xe0ac86); b.boxFaces(0b1, 0.15, 1.33, 0, 0.03, 0.26, 0.14, 0xe0d9c8);
  b.cyl(0, 1.78, 0, 0.24, 0.04, SVWL_MAN.hatInk, 6); b.lathe("svwlAirHat", [[1, 0], [0.88, 0.75], [0, 1]], 0, 1.79, 0, 0.165, 0.2, SVWL_MAN.hatInk, 6);
}
