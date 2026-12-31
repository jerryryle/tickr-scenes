// The people of the marvels of strange geometry: how they look, walk and stand. All of a marvel's people are parts of one BatchedMesh, and a pose is a pure
// function of time. A walker's feet are planted a step apart along their way, and each leg is bent to reach from the hip to its foot. A person's frame has +x
// forward and +z to their right.
import * as THREE from "three@0.187.0";
import { Batch } from "../geom.ts";
import { CURB_H } from "../grid.ts";
import type { MgPoint } from "./marvel-geometry.ts";
import { MG_CAST, MgSoft } from "./marvel-geometry.ts";
import { mgClamp } from "./marvel-geometry-path.ts";

type MgfV = THREE.Vector3;
const mgfV = () => new THREE.Vector3();
const mgfEase = (v: number) => { const c = mgClamp(v); return c * c * (3 - 2 * c); };

// ---- the parts ----
class MgfParts {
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
}
const mgfP = new THREE.Vector3(), mgfS = new THREE.Vector3(), mgfQt = new THREE.Quaternion(), mgfEu = new THREE.Euler();
// A thing's matrix: its place, its turn about y, its tilt (nose up) and its roll, and its size.
function mgfSet(m: THREE.Matrix4, x: number, y: number, z: number, yaw = 0, tilt = 0, roll = 0, sx = 1, sy = sx, sz = sx): THREE.Matrix4 {
  return m.compose(mgfP.set(x, y, z), mgfQt.setFromEuler(mgfEu.set(roll, yaw, tilt, "YXZ")), mgfS.set(sx, sy, sz));
}
const mgfX = new THREE.Vector3(), mgfY = new THREE.Vector3(), mgfZ = new THREE.Vector3();
// The matrix of a part that hangs from `a` down toward `b`, its front toward `front`; `long` stretches it along its length.
function mgfBone(m: THREE.Matrix4, a: MgfV, b: MgfV, front: MgfV, s: number, long = s): THREE.Matrix4 {
  mgfY.subVectors(a, b).normalize(); mgfX.copy(front).addScaledVector(mgfY, -front.dot(mgfY)); if (mgfX.lengthSq() < 1e-6) mgfX.set(mgfY.y, -mgfY.x, 0.01); mgfX.normalize(); mgfZ.crossVectors(mgfX, mgfY);
  return m.makeBasis(mgfX, mgfY, mgfZ).scale(mgfS.set(s, long, s)).setPosition(a);
}

// ---- the people's shapes ----
type MgfLevel = readonly [number, number, number, number?];   // [height, depth along x, width along z, x of its middle]
function mgfTaper(b: Batch, lo: MgfLevel, hi: MgfLevel, color: number, foot = false, top = false) {
  const at = ([y, d, w, x = 0]: MgfLevel, sx: number, sz: number): [number, number, number] => [x + sx * d / 2, y, sz * w / 2];
  const face = (p: number[], q: number[], r: number[], s: number[], n: [number, number, number]) => { b.tri(p[0], p[1], p[2], q[0], q[1], q[2], r[0], r[1], r[2], color, n); b.tri(p[0], p[1], p[2], r[0], r[1], r[2], s[0], s[1], s[2], color, n); };
  for (const s of [-1, 1]) { face(at(lo, s, -1), at(lo, s, 1), at(hi, s, 1), at(hi, s, -1), [s, 0, 0]); face(at(lo, -1, s), at(lo, 1, s), at(hi, 1, s), at(hi, -1, s), [0, 0, s]); }
  if (foot) face(at(lo, -1, -1), at(lo, 1, -1), at(lo, 1, 1), at(lo, -1, 1), [0, -1, 0]);
  if (top) face(at(hi, -1, -1), at(hi, 1, -1), at(hi, 1, 1), at(hi, -1, 1), [0, 1, 0]);
}
const MGF_PELVIS = 0.86, MGF_THIGH = 0.42, MGF_SHIN = 0.4, MGF_HEEL = 0.08, MGF_ARM = 0.29;
interface MgfLook { name: string; coat: number; legs: number; hat: "bowler" | "cloche"; hatInk: number; band: number; woman?: boolean }
function mgfBowler(b: Batch, y: number, hat: number, band: number) {
  b.cyl(0, y, 0, 0.23, 0.035, hat, 8); b.lathe("mgfBowler", [[1, 0], [1.02, 0.42], [0.8, 0.82], [0, 1]], 0, y + 0.01, 0, 0.16, 0.2, hat, 8); b.tubeSeg(0, y + 0.045, 0, 0.17, 0.045, band, 8);
}
const mgfTorso = (L: MgfLook) => (b: Batch) => {
  const y = (v: number) => v - MGF_PELVIS;
  if (L.woman) { mgfTaper(b, [y(0.3), 0.46, 0.54], [y(1.04), 0.26, 0.36], L.coat, true); mgfTaper(b, [y(1.04), 0.26, 0.36], [y(1.47), 0.2, 0.4], L.coat, false, true); }
  else { mgfTaper(b, [y(0.42), 0.4, 0.5], [y(1.02), 0.28, 0.42], L.coat, true); mgfTaper(b, [y(1.02), 0.28, 0.42], [y(1.33), 0.28, 0.48], L.coat); mgfTaper(b, [y(1.33), 0.28, 0.48], [y(1.48), 0.2, 0.42], L.coat, false, true); b.box(0.13, y(1.36), 0, 0.035, 0.22, 0.13, 0xe0d9c8); }
};
const mgfHeadOf = (L: MgfLook) => (b: Batch) => {
  b.box(0, 0.05, 0, 0.12, 0.12, 0.12, 0xe0ac86); b.box(0.005, 0.185, 0, 0.2, 0.23, 0.19, 0xe0ac86); b.box(-0.045, 0.19, 0, 0.165, L.woman ? 0.24 : 0.18, 0.21, 0x3a2c22);
  if (L.hat === "bowler") mgfBowler(b, 0.305, L.hatInk, L.band); else { b.cyl(0.01, 0.29, 0, 0.24, 0.03, L.hatInk, 10); b.lathe("mgfCloche", [[1, 0], [0.98, 0.5], [0.75, 0.86], [0, 1]], 0, 0.29, 0, 0.155, 0.17, L.hatInk, 10); b.tubeSeg(0, 0.33, 0, 0.16, 0.05, L.band, 10); }
};
const MGF_BODY = ["torso", "head", "thigh", "thigh", "shin", "shin", "shoe", "shoe", "upper", "upper", "fore", "fore"] as const;
// The parts of one person, in the order of MGF_BODY (left before right).
function mgfPerson(cast: MgfParts, L: MgfLook): number[] {
  const draw: Record<string, (b: Batch) => void> = {
    torso: mgfTorso(L), head: mgfHeadOf(L), thigh: (b) => mgfTaper(b, [-MGF_THIGH - 0.02, 0.135, 0.13], [0.03, 0.17, 0.16], L.legs), shin: (b) => mgfTaper(b, [-MGF_SHIN - 0.02, 0.115, 0.11], [0.03, 0.135, 0.13], L.legs),
    shoe: (b) => b.box(0.05, -0.04, 0, 0.27, 0.08, 0.11, 0x141416), upper: (b) => mgfTaper(b, [-MGF_ARM - 0.03, 0.12, 0.115], [0.05, 0.14, 0.13], L.coat, true, true),
    fore: (b) => { mgfTaper(b, [-MGF_ARM + 0.06, 0.11, 0.105], [0.03, 0.12, 0.115], L.coat, true); b.boxOpen(2, 0, -MGF_ARM, 0, 0.085, 0.12, 0.07, 0xe0ac86); } };
  return MGF_BODY.map((k) => cast.add(`${L.name}-${k}`, draw[k]));
}


// ---- the poses ----
// Where a person is: the hips, the ground under them, the turn, the lean, the ankles, and the hands' places in the town.
interface MgfPose { s: number; base: number; hip: MgfV; yaw: number; lean: number; nod: number; feet: [MgfV, MgfV]; pitch: [number, number]; hands: [MgfV, MgfV] }
const mgfPoseNew = (): MgfPose => ({ s: 1, base: 0, hip: mgfV(), yaw: 0, lean: 0, nod: 0, feet: [mgfV(), mgfV()], pitch: [0, 0], hands: [mgfV(), mgfV()] });
// A point in a person's own frame, for one of size 1: forward, up from their ground, and to the right.
function mgfLocal(p: MgfPose, f: number, y: number, r: number, out: MgfV): MgfV {
  const c = Math.cos(p.yaw), n = Math.sin(p.yaw); return out.set(p.hip.x + (c * f + n * r) * p.s, p.base + y * p.s, p.hip.z + (c * r - n * f) * p.s);
}
type MgfPath = (d: number) => [number, number, number];   // the place x, z and the turn `d` metres on
const MGF_STEP = 0.68;
// Somebody d metres along a path. `floor` gives the ground's height.
function mgfWalk(p: MgfPose, path: MgfPath, d: number, s: number, floor: (x: number, z: number) => number) {
  const S = MGF_STEP * s, hold = 0.58, beat = Math.PI * d / S; let [x, z, yaw] = path(d);
  p.s = s; p.yaw = yaw; p.lean = 0.04; p.nod = 0; p.base = (floor(...(path(d - 0.3 * s).slice(0, 2) as [number, number])) + floor(...(path(d + 0.3 * s).slice(0, 2) as [number, number]))) / 2;
  p.hip.set(x, p.base + (0.854 + 0.012 * Math.cos(2 * beat)) * s, z);
  for (const i of [0, 1] as const) {
    // (Foot i stands at the places i, i + 2, ... steps on, from `hold` of a step before the body reaches it to as much after.)
    const u = (d / S - i + hold) / 2, n = Math.floor(u), w = (u - n) * 2, from = (2 * n + i) * S, side = (i ? 1 : -1) * 0.09 * s;
    const q = w < 2 * hold ? 0 : (w - 2 * hold) / (2 - 2 * hold), at = from + 2 * S * mgfEase(q); [x, z, yaw] = path(at);
    const roll = q ? 0.5 * Math.sin(Math.PI * q) : 0; p.pitch[i] = q ? -0.7 * (1 - q) + 0.25 * q : -0.7 * mgfEase((w / (2 * hold) - 0.8) / 0.2) + 0.25 * mgfEase(1 - w / 0.2);
    p.feet[i].set(x + Math.sin(yaw) * side, floor(x, z) + (MGF_HEEL + 0.14 * roll + 0.1 * Math.max(0, -p.pitch[i])) * s, z + Math.cos(yaw) * side);
    const a = 0.42 * Math.sin(beat + (i ? Math.PI : 0)), b = a + 0.25 + 0.2 * Math.max(0, a); mgfLocal(p, MGF_ARM * (Math.sin(a) + Math.sin(b)), 1.4 - MGF_ARM * (Math.cos(a) + Math.cos(b)), (i ? 1 : -1) * 0.3, p.hands[i]);
  }
}
// Somebody who stands, their hands at their sides.
function mgfStand(p: MgfPose, x: number, z: number, base: number, yaw: number, s: number) {
  p.s = s; p.base = base; p.yaw = yaw; p.lean = p.nod = 0; p.hip.set(x, base + 0.866 * s, z);
  for (const i of [0, 1] as const) { const k = i ? 1 : -1; p.pitch[i] = 0; mgfLocal(p, 0, MGF_HEEL, k * 0.12, p.feet[i]); mgfLocal(p, 0.06, 0.84, k * 0.32, p.hands[i]); }
}
const mgfJointV = new THREE.Vector3(), mgfFwd = new THREE.Vector3(), mgfH = new THREE.Vector3(), mgfK = new THREE.Vector3(), mgfT = new THREE.Vector3(), mgfM = new THREE.Matrix4(), mgfTorsoM = new THREE.Matrix4(), mgfTip = new THREE.Vector3(), mgfPoleV = new THREE.Vector3();
// The joint between two bones of length l1 and l2 from a to b, bent toward `pole`. When b is out of reach it is brought in.
function mgfJoint(a: MgfV, b: MgfV, l1: number, l2: number, pole: MgfV, out: MgfV): MgfV {
  const u = mgfJointV.subVectors(b, a), far = u.length(), c = mgClamp(far, Math.abs(l1 - l2) + 0.01, l1 + l2 - 1e-3); u.divideScalar(far || 1); if (c < far) b.copy(a).addScaledVector(u, c);
  const along = (l1 * l1 - l2 * l2 + c * c) / (2 * c), off = Math.sqrt(Math.max(0, l1 * l1 - along * along)); mgfT.copy(pole).addScaledVector(u, -pole.dot(u)).normalize();
  return out.copy(a).addScaledVector(u, along).addScaledVector(mgfT, off);
}
// Places a person's parts, `ids`.
function mgfShow(p: MgfPose, ids: number[], cast: MgfParts) {
  const s = p.s, put = (k: number, m: THREE.Matrix4) => { cast.put(ids[k], m); }; mgfFwd.set(Math.cos(p.yaw), 0, -Math.sin(p.yaw));
  const T = mgfSet(mgfTorsoM, p.hip.x, p.hip.y, p.hip.z, p.yaw, -p.lean, 0, s); put(0, T);
  const neck = mgfTip.set(0, 1.48 - MGF_PELVIS, 0).applyMatrix4(T), nx = neck.x, ny = neck.y, nz = neck.z; put(1, mgfSet(mgfM, nx, ny, nz, p.yaw, -p.lean * 0.4 - p.nod, 0, s));
  for (const i of [0, 1] as const) {
    const k = i ? 1 : -1, hip = mgfH.set(p.hip.x + Math.sin(p.yaw) * k * 0.095 * s, p.hip.y, p.hip.z + Math.cos(p.yaw) * k * 0.095 * s), knee = mgfJoint(hip, p.feet[i], MGF_THIGH * s, MGF_SHIN * s, mgfFwd, mgfK);
    put(2 + i, mgfBone(mgfM, hip, knee, mgfFwd, s)); put(4 + i, mgfBone(mgfM, knee, p.feet[i], mgfFwd, s)); put(6 + i, mgfSet(mgfM, p.feet[i].x, p.feet[i].y, p.feet[i].z, p.yaw, p.pitch[i], 0, s));
    const sh = mgfH.set(0, 1.4 - MGF_PELVIS, k * 0.25).applyMatrix4(T), pole = mgfPoleV.set(-mgfFwd.x + Math.sin(p.yaw) * k * 0.5, -0.7, -mgfFwd.z + Math.cos(p.yaw) * k * 0.5), el = mgfJoint(sh, p.hands[i], MGF_ARM * s, MGF_ARM * s, pole, mgfK);
    put(8 + i, mgfBone(mgfM, sh, el, mgfFwd, s)); put(10 + i, mgfBone(mgfM, el, p.hands[i], mgfFwd, s));
  }
}

// ---- the crowd ----
const MGF_LOOKS: Record<string, MgfLook> = {
  black: { name: "black", coat: 0x2a2c33, legs: 0x2b2c31, hat: "bowler", hatInk: 0x131417, band: 0x3c3e46 }, grey: { name: "grey", coat: 0x4a4038, legs: 0x33302c, hat: "bowler", hatInk: 0x1c1a18, band: 0x5a2a28 }, tan: { name: "tan", coat: 0x8a7455, legs: 0x3a3330, hat: "bowler", hatInk: 0x4a3a2c, band: 0x2b2624 },
  wine: { name: "wine", coat: 0x5a2a28, legs: 0x3a3330, hat: "cloche", hatInk: 0x3a2e30, band: 0x2b2624, woman: true }, rose: { name: "rose", coat: 0xa06a62, legs: 0x3a3330, hat: "cloche", hatInk: 0x5a2a28, band: 0xe0d9c8, woman: true }, slate: { name: "slate", coat: 0x26303a, legs: 0x2c3238, hat: "cloche", hatInk: 0x2c3238, band: 0x8a7455, woman: true },
};
export type MgLook = "black" | "grey" | "tan" | "wine" | "rose" | "slate";
const MGF_SIZE = 1.17;
// Someone who walks along the points `way` at `pace` m/s, is `from` m along it at time 0 and is gone at its end, which lies out of sight, and someone who stands, whose arm goes up and down in a wave with `wave`. `size` is against the others' size.
export interface MgWalker { look: MgLook; way: MgPoint[]; from: number; pace: number }
export interface MgStander { look: MgLook; x: number; y: number; z: number; yaw: number; size?: number; wave?: boolean }
export class MgFolk {
  readonly root = new THREE.Group();
  private cast: MgfParts; private pose = mgfPoseNew(); private walk: { ids: number[]; at: MgfPath }[]; private stand: number[][]; private soft: MgSoft; private readonly long: number[];
  constructor(mat: THREE.Material, private walkers: MgWalker[], private standers: MgStander[] = [], private floor: (x: number, z: number) => number = (_x, z) => Math.abs(z) < 6 ? 0 : CURB_H) {
    this.cast = new MgfParts(mat); this.soft = new MgSoft(walkers.length + standers.length);
    this.long = walkers.map(({ way }) => way.slice(1).reduce((d, [x, z], i) => d + Math.hypot(x - way[i][0], z - way[i][1]), 0));
    this.walk = walkers.map((w) => ({ ids: mgfPerson(this.cast, MGF_LOOKS[w.look]), at: (d) => { let i = 0, q = Math.max(0, d); for (;;) { const a = w.way[i], b = w.way[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (q <= l || i + 2 >= w.way.length) return [a[0] + (b[0] - a[0]) * q / l, a[1] + (b[1] - a[1]) * q / l, Math.atan2(a[1] - b[1], b[0] - a[0])]; q -= l; i++; } } }));
    this.stand = standers.map((w) => mgfPerson(this.cast, MGF_LOOKS[w.look])); this.root.add(this.cast.build(), this.soft.mesh); standers.forEach((w) => this.place(w, 0));
  }
  private shade(i: number) { const p = this.pose, h = 1.1 * p.s, [cx, cz] = MG_CAST; this.soft.put(i, p.hip.x + cx * h, p.base + 0.03, p.hip.z + cz * h, [cx * h, cz * h], [0.05, 0.27 * p.s / MGF_SIZE], 0.12, 0.45); }
  private place(w: MgStander, t: number) {
    const i = this.standers.indexOf(w), p = this.pose, s = MGF_SIZE * (w.size ?? 1); mgfStand(p, w.x, w.z, w.y, w.yaw, s);
    if (w.wave) { const lift = 0.5 + 0.5 * Math.sin(t * 1.7 + i * 2), k = w.size ?? 1; p.nod = 0.12 * lift; p.hands[1].y += (0.5 + 0.12 * lift) * k; p.hands[1].x += Math.cos(w.yaw) * 0.32 * k; p.hands[1].z -= Math.sin(w.yaw) * 0.32 * k; } else this.shade(this.walkers.length + i);
    mgfShow(p, this.stand[i], this.cast);
  }
  // Poses everyone at time t.
  frame(t: number) {
    this.walkers.forEach((w, i) => {
      const on = w.from + w.pace * t < this.long[i]; for (const id of this.walk[i].ids) this.cast.mesh!.setVisibleAt(id, on); if (!on) { this.soft.put(i, 0, -9, 0, [0, 0], [0, 0], 0, 0); return; }
      mgfWalk(this.pose, this.walk[i].at, w.from + w.pace * t, MGF_SIZE, this.floor); mgfShow(this.pose, this.walk[i].ids, this.cast); this.shade(i); });
    for (const w of this.standers) if (w.wave) this.place(w, t);
  }
}
// Someone in a coat and a bowler who sits at the origin and faces +z, their seat 0.46 m up.
export function mgSitter(b: Batch, coat: number) {
  const skin = 0xc9a58a, y = 0.46, legs = 0x3b3a3d, hat = 0x22242a;
  for (const k of [-0.11, 0.11]) { b.box(k, y + 0.08, 0.24, 0.17, 0.17, 0.52, legs); b.box(k, y - 0.2, 0.46, 0.14, 0.52, 0.15, legs); b.box(k, 0.05, 0.54, 0.13, 0.1, 0.28, 0x1d1c1e); }
  b.box(0, y + 0.34, 0, 0.46, 0.62, 0.28, coat); b.box(0, y + 0.5, 0.145, 0.12, 0.28, 0.02, 0xe8e2d4); for (const k of [-1, 1]) { b.box(k * 0.29, y + 0.36, 0, 0.13, 0.56, 0.17, coat); b.box(k * 0.24, y + 0.16, 0.2, 0.12, 0.12, 0.38, coat); }
  b.cyl(0, y + 0.7, 0, 0.07, 0.12, skin, 8); b.ico(0, y + 0.86, 0, 0.15, skin, 1.15); b.cyl(0, y + 0.97, 0, 0.24, 0.03, hat, 14); b.cyl(0, y + 1.05, 0, 0.15, 0.16, hat, 14);
}
