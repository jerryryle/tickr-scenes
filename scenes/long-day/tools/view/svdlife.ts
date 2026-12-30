// What happens on the pavements, on the crossing and in the air of the surreal town's downtown block (tools/view.ts), with the
// block's street under it. `svdfLife` builds it all for the block, and the subject `svdlife` shows it between grey boxes.
//   make view VIEW='svdlife cam=low t=4; svdlife cam=follow t=4 night=1'
//
// Every pose is a function of the time alone. A walker follows a **path**, which gives a place, a way forward and an up for each
// metre along it, so the same walk goes over a floor, a wall or the underside of a stair. The feet are planted a step apart
// along the path and lie on its surface. All the people and the moving things are the parts of one BatchedMesh, one draw;
// their shadows are a second, the birds a third, the still things a fourth.
import * as THREE from "three@0.187.0";
import { Batch } from "../../src/geom.ts";
import { CURB_H } from "../../src/grid.ts";
import { LAMP_SITES } from "../../src/atmosphere.ts";
import { Truck, TruckKit } from "../../src/truck.ts";
import { truckExtents } from "../../src/truckspec.ts";
import { num } from "./subject.ts";
import type { Built, Subject, ViewCtx } from "./subject.ts";
import { SVGR_SKY, svgrLight, svgrStreet, svgrTrees } from "./svground.ts";
import type { SvgrPlace } from "./svground.ts";
import { svskMaterial } from "./svsky.ts";

type SvdfV = THREE.Vector3;
const svdfVec = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const svdfClamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const svdfEase = (v: number) => { const c = svdfClamp(v); return c * c * (3 - 2 * c); };
const svdfMod = (a: number, n: number) => ((a % n) + n) % n;
const svdfMix = (a: number, b: number, u: number) => a + (b - a) * u;

const SVDF_INK = { stone: 0xbdb49e, chalk: 0xe0d9c8, bronze: 0x4a4234, iron: 0x2b3034, green: 0x26362f, ox: 0x5a2a28, navy: 0x24324a, dark: 0x17181b, gloom: 0x2a2724, slab: 0xa8a294, kerb: 0xcac2ae, riser: 0x6f675a, wood: 0x6b4a2c, glass: 0xd8d2bc, brass: 0xb59a68 };

// ---- the paths ------------------------------------------------------------------------------------
interface SvdfSpot { p: SvdfV; f: SvdfV; u: SvdfV }   // a place on a surface, the way forward and the way up
const svdfSpot = (): SvdfSpot => ({ p: svdfVec(), f: svdfVec(1), u: svdfVec(0, 1) });
// `foot` asks for the surface itself (a stair's tread), and otherwise the even line that the body follows over it.
interface SvdfPath { length: number; at(d: number, o: SvdfSpot, foot: boolean): void }
type SvdfRise = (x: number, foot: boolean, z: number) => number;   // the ground's height at x and z
const svdfFlat: SvdfRise = () => CURB_H;
// A route over level ground through `pts`, [x, z] each, its corners rounded. A closed one goes round, and an open one goes straight on past its ends.
function svdfRoute(pts: number[][], round: number, closed = false, rise = svdfFlat): SvdfPath & { where(x: number, z: number): number } {
  const P: number[][] = [], n = pts.length, add = (x: number, z: number) => { const q = P[P.length - 1], l = q ? Math.hypot(x - q[0], z - q[1]) : 0; if (!q || l > 1e-3) P.push([x, z, q ? q[2] + l : 0]); };
  pts.forEach(([x, z], i) => {
    if (!closed && (!i || i === n - 1)) { add(x, z); return; }
    const leg = ([a, c]: number[]) => { const l = Math.hypot(a - x, c - z); return [(a - x) / l, (c - z) / l]; }, u = leg(pts[(i + n - 1) % n]), v = leg(pts[(i + 1) % n]);
    for (let k = 0; k <= 8; k++) { const w = k / 8, a = (1 - w) ** 2 * round, c = w * w * round; add(x + u[0] * a + v[0] * c, z + u[1] * a + v[1] * c); }
  });
  if (closed) add(P[0][0], P[0][1]);
  const length = P[P.length - 1][2];
  return {
    length,
    at(d0, o, foot) {
      const d = closed ? svdfMod(d0, length) : d0; let i = 0; while (i < P.length - 2 && P[i + 1][2] <= d) i++;
      const a = P[i], b = P[i + 1], l = b[2] - a[2], u = (d - a[2]) / l, x = svdfMix(a[0], b[0], u), z = svdfMix(a[1], b[1], u);
      o.p.set(x, rise(x, foot, z), z); o.f.set((b[0] - a[0]) / l, 0, (b[1] - a[1]) / l); o.u.set(0, 1, 0);
    },
    where(x, z) { let best = 0, far = 1e9; for (let d = 0; d <= length; d += 0.01) { let i = 0; while (i < P.length - 2 && P[i + 1][2] <= d) i++; const u = (d - P[i][2]) / (P[i + 1][2] - P[i][2]), e = Math.hypot(svdfMix(P[i][0], P[i + 1][0], u) - x, svdfMix(P[i][1], P[i + 1][1], u) - z); if (e < far - 1e-6) { far = e; best = d; } } return best; },
  };
}

// ---- the figures ----------------------------------------------------------------------------------
const SVDF_HIP = 0.86, SVDF_THIGH = 0.42, SVDF_SHIN = 0.4, SVDF_ANKLE = 0.08;   // m, for a figure of size 1: its hips' height, the leg's bones and the ankle's height
interface SvdfLook { coat: number; legs: number; hat: number; band: number; skin: number; hair: number; woman?: boolean }
const svdfMan = (coat: number, o: Partial<SvdfLook> = {}): SvdfLook => ({ coat, legs: 0x26272c, hat: 0x131417, band: 0x4a4c54, skin: 0xe0ac86, hair: 0x3a2c22, ...o });
const svdfWoman = (coat: number, hat: number): SvdfLook => ({ coat, legs: 0x3a3330, hat, band: 0x2b2624, skin: 0xe3b795, hair: 0x4a3322, woman: true });
const SVDF_LOOKS: SvdfLook[] = [
  svdfMan(0x22242a), svdfWoman(0x6a3a36, 0x3a2422), svdfMan(0x3a3d44), svdfMan(0x9a8a6e, { hat: 0x4a3a2c }), svdfWoman(0x3f4d63, 0x24324a), svdfMan(0x4a3c36, { hat: 0x2a2320 }), svdfWoman(0xa39a88, 0x57483a),
];
// A tapering block between two levels, each [height, depth along x, width along z].
function svdfTaper(b: Batch, lo: number[], hi: number[], c: number) {
  const at = (l: number[], i: number): [number, number, number] => [(i === 0 || i === 3 ? -1 : 1) * l[1] / 2, l[0], (i < 2 ? -1 : 1) * l[2] / 2], up: [number, number, number] = [0, 1, 0], down: [number, number, number] = [0, -1, 0];
  for (let i = 0; i < 4; i++) { const n = (i + 1) % 4, f = ([[0, 0, -1], [1, 0, 0], [0, 0, 1], [-1, 0, 0]] as [number, number, number][])[i]; b.tri(...at(lo, i), ...at(lo, n), ...at(hi, n), c, f); b.tri(...at(lo, i), ...at(hi, n), ...at(hi, i), c, f); }
  b.tri(...at(lo, 0), ...at(lo, 1), ...at(lo, 2), c, down); b.tri(...at(lo, 0), ...at(lo, 2), ...at(lo, 3), c, down); b.tri(...at(hi, 0), ...at(hi, 1), ...at(hi, 2), c, up); b.tri(...at(hi, 0), ...at(hi, 2), ...at(hi, 3), c, up);
}
// The body from the coat's hem to the hat, the origin between the hips.
function svdfBody(b: Batch, L: SvdfLook) {
  const y = (v: number) => v - SVDF_HIP, c = L.coat;
  if (L.woman) { svdfTaper(b, [y(0.36), 0.5, 0.6], [y(1.05), 0.27, 0.38], c); svdfTaper(b, [y(1.05), 0.27, 0.38], [y(1.47), 0.25, 0.44], c); b.box(0, y(1.05), 0, 0.3, 0.07, 0.41, L.band); }
  else { svdfTaper(b, [y(0.46), 0.44, 0.56], [y(1.04), 0.3, 0.46], c); svdfTaper(b, [y(1.04), 0.3, 0.46], [y(1.48), 0.27, 0.54], c); b.box(0.15, y(1.34), 0, 0.04, 0.26, 0.17, 0xe0d9c8); b.box(0.172, y(1.31), 0, 0.02, 0.22, 0.06, SVDF_INK.ox); }
  b.box(0.01, y(1.64), 0, 0.21, 0.32, 0.2, L.skin); b.box(-0.05, y(1.69), 0, 0.17, 0.2, 0.23, L.hair);
  if (L.woman) { b.cyl(0.01, y(1.77), 0, 0.25, 0.035, L.hat, 8); b.lathe("svdfCloche", [[1, 0], [0.9, 0.6], [0, 1]], 0, y(1.77), 0, 0.17, 0.19, L.hat, 8); }
  else { b.cyl(0, y(1.79), 0, 0.26, 0.04, L.hat, 8); b.lathe("svdfBowler", [[1, 0], [0.95, 0.6], [0, 1]], 0, y(1.79), 0, 0.18, 0.21, L.hat, 8); }
}
// One puff of the cloud.
function svdfPuff(b: Batch, x: number, y: number, z: number, r: number) { b.lathe("svdfPuff", [[0, 0], [0.6, 0.1], [0.94, 0.33], [1, 0.52], [0.86, 0.76], [0.5, 0.94], [0, 1]], x, y - r * 0.85, z, r, 1.7 * r, 0xffffff, 10); }

// What is moved each frame: the shapes, each once, in one BatchedMesh, and the instances that show them.
class SvdfParts {
  private shapes: THREE.BufferGeometry[] = []; private uses: number[] = []; private made = new Map<string, number>(); mesh!: THREE.BatchedMesh;
  // An instance of the shape called `key`, drawn by `draw` the first time it is asked for.
  add(key: string, draw: (b: Batch) => void): number {
    let i = this.made.get(key);
    if (i === undefined) {
      const b = new Batch(); draw(b); const g = b.build(new THREE.MeshBasicMaterial())!.geometry;
      if (!g.getAttribute("aAux")) { const a = new Float32Array(g.getAttribute("position").count * 3); for (let k = 2; k < a.length; k += 3) a[k] = -1; g.setAttribute("aAux", new THREE.BufferAttribute(a, 3)); }
      i = this.shapes.push(g) - 1; this.made.set(key, i);
    }
    return this.uses.push(i) - 1;
  }
  build(mat: THREE.Material): THREE.BatchedMesh {
    const m = this.mesh = new THREE.BatchedMesh(this.uses.length, this.shapes.reduce((a, g) => a + g.getAttribute("position").count, 0), 0, mat);
    m.sortObjects = false; m.frustumCulled = false; const ids = this.shapes.map((g) => m.addGeometry(g)); for (const i of this.uses) m.addInstance(ids[i]);
    return m;
  }
  get triangles() { return this.uses.reduce((a, i) => a + this.shapes[i].getAttribute("position").count / 3, 0); }
}
interface SvdfFig { body: number; arms: number[]; thighs: number[]; shins: number[]; shoes: number[]; blob: number; cast: number; castLegs: number[]; prop: number }
interface SvdfPose { p: SvdfV; f: SvdfV; u: SvdfV; hip: number; lean: number; feet: { p: SvdfV; f: SvdfV; u: SvdfV; pitch: number }[]; hands: SvdfV[]; blob: SvdfSpot }   // a hand is forward, up and to the right in the figure's own frame, for one of size 1
const svdfPose = (): SvdfPose => ({ p: svdfVec(), f: svdfVec(), u: svdfVec(), hip: 0, lean: 0, feet: [0, 1].map(() => ({ ...svdfSpot(), pitch: 0 })), hands: [svdfVec(), svdfVec()], blob: svdfSpot() });

// The sun's shadow: a point y over the ground throws it this far along x and z for each metre (svground.ts SVGR_CAST).
const SVDF_CAST = [1.3, -0.27];
const svdfM = new THREE.Matrix4(), svdfHide = new THREE.Matrix4().makeScale(0, 0, 0);
class SvdfCrew {
  parts = new SvdfParts(); shade = new SvdfParts(); private A = svdfVec(); private B = svdfVec(); private C = svdfVec(); private R = svdfVec(); private K = svdfVec(); private H = svdfVec(); private F = svdfVec(); private U = svdfVec();
  private a = svdfSpot(); private b = svdfSpot(); private c = svdfSpot();
  figure(look: number | SvdfLook, o: { cast?: boolean; prop?: "case" | "cane" | "paper" } = {}): SvdfFig {
    const L = typeof look === "number" ? SVDF_LOOKS[look % SVDF_LOOKS.length] : look, P = this.parts, two = (key: string, d: (b: Batch) => void) => [P.add(key, d), P.add(key, d)];
    const flat = (key: string, pts: number[][]) => this.shade.add(key, (b) => { for (let i = 1; i + 1 < pts.length; i++) b.tri(pts[0][0], pts[0][1], 0, pts[i][0], pts[i][1], 0, pts[i + 1][0], pts[i + 1][1], 0, 0, [0, 0, 1]); });
    const props = {
      case: (b: Batch) => { b.box(0.02, -0.24, 0, 0.52, 0.36, 0.14, 0x7a4f30); b.box(0.02, -0.17, 0, 0.54, 0.05, 0.15, 0x3f2919); },
      cane: (b: Batch) => { b.cyl(0, -0.36, 0, 0.045, 0.62, SVDF_INK.dark, 5); b.box(0, 0.02, 0, 0.12, 0.05, 0.05, SVDF_INK.wood); },
      paper: (b: Batch) => { b.boxR(0.04, 0.12, -0.24, 0.03, 0.5, 0.42, 0xe0d9c8, 0, 0.3, 0); b.boxR(0.04, 0.12, 0.2, 0.03, 0.5, 0.42, 0xd4ccba, 0, -0.3, 0); },
    };
    return {
      body: P.add(`body${L.coat}`, (b) => svdfBody(b, L)),
      // (An arm is 1 m long, and is drawn to the length from the shoulder to the hand.)
      arms: two(`arm${L.coat}`, (b) => { svdfTaper(b, [-0.86, 0.12, 0.12], [0.06, 0.17, 0.16], L.coat); b.box(0, -0.93, 0, 0.11, 0.16, 0.1, L.skin); }),
      thighs: two(`thigh${L.legs}`, (b) => b.box(0, -SVDF_THIGH / 2, 0, 0.18, SVDF_THIGH + 0.06, 0.18, L.legs)), shins: two(`shin${L.legs}`, (b) => b.box(0, -SVDF_SHIN / 2, 0, 0.15, SVDF_SHIN + 0.04, 0.15, L.legs)),
      shoes: two("shoe", (b) => b.box(0.06, -SVDF_ANKLE + 0.045, 0, 0.32, 0.09, 0.14, 0x101012)),
      blob: this.shade.add("disc", (b) => { for (let i = 0; i < 10; i++) { const p = (k: number) => [Math.cos(k * Math.PI / 5), Math.sin(k * Math.PI / 5)]; const [c, s] = p(i), [d, t] = p(i + 1); b.tri(0, 0, 0, c, 0, s, d, 0, t, 0); } }),
      cast: o.cast ? flat("man", [[-0.28, 0.46], [0.28, 0.46], [0.27, 1.46], [0.12, 1.5], [0.12, 1.78], [0.26, 1.8], [0.17, 1.88], [0, 2.0], [-0.17, 1.88], [-0.26, 1.8], [-0.12, 1.78], [-0.12, 1.5], [-0.27, 1.46]]) : -1,
      castLegs: o.cast ? [0, 1].map(() => flat("leg", [[-0.08, 0], [0.08, 0], [0.08, 1], [-0.08, 1]])) : [],
      prop: o.prop ? P.add(o.prop, props[o.prop]) : -1,
    };
  }
  place(id: number, p: SvdfV, f: SvdfV, u: SvdfV, sx = 1, sy = sx, sz = sx) { this.K.crossVectors(f, u); svdfM.makeBasis(f, u, this.K).scale(this.H.set(sx, sy, sz)).setPosition(p); this.parts.mesh.setMatrixAt(id, svdfM); }
  hide(id: number) { this.parts.mesh.setMatrixAt(id, svdfHide); }
  // Something that hangs from `a` to `b`, its front toward `front`, `w` wide and `l` long (its own length when not given).
  hang(id: number, a: SvdfV, b: SvdfV, front: SvdfV, w: number, l = w) {
    const y = this.U.subVectors(a, b).normalize(), x = this.F.copy(front).addScaledVector(y, -front.dot(y)).normalize(); this.place(id, a, x, y, w, l, w);
  }
  dot(id: number, s: SvdfSpot, rx: number, rz: number) { this.K.crossVectors(s.f, s.u); svdfM.makeBasis(s.f, s.u, this.K).scale(this.H.set(rx, 1, rz)).setPosition(this.B.copy(s.p).addScaledVector(s.u, 0.025)); this.shade.mesh.setMatrixAt(id, svdfM); }
  // The pose of a walker d metres along a path. The steps are S long, one of them planted at `phase`.
  walk(o: SvdfPose, path: SvdfPath, d: number, s: number, { S = 0.66 * s, phase = 0, off = 0, swing = 0.5, drop = 0 } = {}) {
    const h = 0.57 * S, e = d - phase, { a, b, c } = this, R = this.R; path.at(d, c, false);
    const beat = Math.PI * e / S; o.p.copy(c.p); o.f.copy(c.f); o.u.copy(c.u); R.crossVectors(c.f, c.u); o.p.addScaledVector(R, off);
    o.hip = SVDF_HIP - 0.01 + 0.012 * Math.cos(2 * beat) - drop; o.lean = 0.05;
    for (const i of [0, 1]) {
      const n = 2 * Math.floor((e + h - i * S) / (2 * S)) + i, f = o.feet[i], side = off + (i ? 1 : -1) * 0.1 * s;
      const at = (k: number, q: SvdfSpot) => { path.at(phase + k * S, q, true); this.A.crossVectors(q.f, q.u); q.p.addScaledVector(this.A, side); };
      at(n, a); const u = (e - n * S - h) / (2 * S - 2 * h);
      if (u <= 0) { const q = (e - n * S) / h, up = svdfEase((q - 0.4) / 0.6); f.p.copy(a.p).addScaledVector(a.u, 0.07 * up * s); f.f.copy(a.f); f.u.copy(a.u); f.pitch = -0.6 * up; }
      else {
        at(n + 2, b); const g = svdfEase(u), D = this.B.subVectors(b.p, a.p), rise = D.dot(c.u), k = rise > 0 ? svdfEase(u * 1.7) : svdfEase((u - 0.4) / 0.6);
        f.p.copy(a.p).addScaledVector(D, g).addScaledVector(c.u, rise * (k - g) + (0.07 * (1 - g) + 0.08 * Math.sin(Math.PI * u)) * s);
        f.f.copy(a.f).lerp(b.f, g).normalize(); f.u.copy(a.u).lerp(b.u, g).normalize(); f.pitch = svdfMix(-0.6, 0.2, svdfEase(u * 1.2)) * (1 - svdfEase((u - 0.8) / 0.2));
      }
      const w = swing * Math.sin(beat) * (i ? -1 : 1); o.hands[i].set(0.62 * Math.sin(w) + 0.05, 1.42 - 0.6 * Math.cos(w), (i ? 1 : -1) * 0.36);
    }
    // (On a stair the contact shadow lies on the nearest tread.)
    path.at(phase + Math.round(e / S) * S, a, true); o.blob.p.copy(a.p).addScaledVector(R, off); o.blob.f.copy(a.f); o.blob.u.copy(a.u);
    if (S === 0.66 * s) { o.blob.p.copy(o.p); o.blob.f.copy(o.f); o.blob.u.copy(o.u); }
  }
  // Somebody who stands at p, or sits there with the hips `seat` high.
  stand(o: SvdfPose, p: SvdfV, f: SvdfV, u: SvdfV, s: number, seat = 0) {
    o.p.copy(p); o.f.copy(f).normalize(); o.u.copy(u); o.hip = seat || SVDF_HIP - 0.01; o.lean = 0; const R = this.R.crossVectors(o.f, u);
    for (const i of [0, 1]) { const k = i ? 1 : -1, q = o.feet[i]; q.p.copy(p).addScaledVector(R, k * 0.12 * s).addScaledVector(o.f, seat ? 0.44 * s : 0); q.f.copy(o.f); q.u.copy(u); q.pitch = 0; o.hands[i].set(0.05, 0.84, k * 0.36); }
    o.blob.p.copy(p); o.blob.f.copy(o.f); o.blob.u.copy(u);
  }
  // Draws a pose at size s. `torso` moves the body and the arms away from the legs, along the way forward (m).
  draw(g: SvdfFig, o: SvdfPose, s: number, torso = 0) {
    const R = svdfVec().crossVectors(o.f, o.u), hip = svdfVec().copy(o.p).addScaledVector(o.u, o.hip * s), top = svdfVec().copy(hip).addScaledVector(o.f, torso);
    const f = svdfVec().copy(o.f).multiplyScalar(Math.cos(o.lean)).addScaledVector(o.u, -Math.sin(o.lean)), u = svdfVec().copy(o.u).multiplyScalar(Math.cos(o.lean)).addScaledVector(o.f, Math.sin(o.lean));
    this.place(g.body, top, f, u, s);
    for (const i of [0, 1]) {
      const k = i ? 1 : -1, q = o.feet[i], sh = this.A.copy(top).addScaledVector(u, (1.42 - SVDF_HIP) * s).addScaledVector(R, k * 0.31 * s), h = o.hands[i];
      const hand = this.B.copy(o.p).addScaledVector(o.f, h.x * s + torso).addScaledVector(o.u, h.y * s).addScaledVector(R, h.z * s);
      if (i === 1 && g.prop >= 0) this.place(g.prop, hand, o.f, o.u, s);
      this.hang(g.arms[i], sh, hand, o.f, s, sh.distanceTo(hand));
      const a = this.A.copy(hip).addScaledVector(R, k * 0.11 * s), b = this.B.copy(q.p).addScaledVector(q.u, SVDF_ANKLE * s), to = this.C.subVectors(b, a), far = to.length(), l1 = SVDF_THIGH * s, l2 = SVDF_SHIN * s, c = Math.min(far, l1 + l2 - 1e-3); to.divideScalar(far);
      b.copy(a).addScaledVector(to, c); const along = (l1 * l1 - l2 * l2 + c * c) / (2 * c), out = Math.sqrt(Math.max(0, l1 * l1 - along * along));
      const pole = svdfVec().copy(o.f).addScaledVector(o.u, 0.3); pole.addScaledVector(to, -pole.dot(to)).normalize(); const knee = svdfVec().copy(a).addScaledVector(to, along).addScaledVector(pole, out);
      this.hang(g.thighs[i], a, knee, o.f, s); this.hang(g.shins[i], knee, b, o.f, s);
      const cp = Math.cos(q.pitch), sp = Math.sin(q.pitch); this.place(g.shoes[i], b, a.copy(q.f).multiplyScalar(cp).addScaledVector(q.u, sp), svdfVec().copy(q.u).multiplyScalar(cp).addScaledVector(q.f, -sp), s);
      // (The shadow of a leg, from the shoe to the coat's hem.)
      if (g.cast >= 0) { const [cx, cz] = SVDF_CAST, y = o.p.y + 0.02, hx = o.p.x + cx * 0.5 * s, hz = o.p.z + cz * 0.5 * s, dx = hx - q.p.x, dz = hz - q.p.z, l = Math.hypot(dx, dz); svdfM.makeBasis(this.A.set(-dz / l * s, 0, dx / l * s), this.C.set(dx, 0, dz), this.H.set(0, 1, 0)).setPosition(q.p.x, y, q.p.z); this.shade.mesh.setMatrixAt(g.castLegs[i], svdfM); }
    }
    this.dot(g.blob, o.blob, 0.42 * s, 0.36 * s);
    if (g.cast >= 0) { const [cx, cz] = SVDF_CAST, l = Math.hypot(cx, cz); svdfM.makeBasis(this.A.set(-cz / l * s, 0, cx / l * s), this.C.set(cx * s, 0, cz * s), this.H.set(0, 1, 0)).setPosition(o.p.x + torso * o.f.x, o.p.y + 0.02, o.p.z + torso * o.f.z); this.shade.mesh.setMatrixAt(g.cast, svdfM); }
  }
}

// ---- the still things -----------------------------------------------------------------------------
// Flat shadows on the street, cut at the kerbs so that they step up them.
class SvdfShade {
  private pos: number[] = [];
  cast(P: number[][]) {   // a flat convex shape's shadow, its corners [x, y, z] with y over the ground
    const flat = P.map(([x, y, z]) => [x + SVDF_CAST[0] * y, z + SVDF_CAST[1] * y]);
    for (const [lo, hi, y] of [[-40, -6, CURB_H], [-6, 6, 0], [6, 40, CURB_H]]) {
      let Q = flat;
      for (const [at, sign] of [[lo, 1], [hi, -1]]) { const out: number[][] = [], d = (p: number[]) => (p[1] - at) * sign; Q.forEach((a, i) => { const b = Q[(i + 1) % Q.length], da = d(a), db = d(b); if (da >= 0) out.push(a); if (da >= 0 !== db >= 0) { const t = da / (da - db); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } }); Q = out; }
      for (let k = 1; k + 1 < Q.length; k++) for (const q of [Q[0], Q[k], Q[k + 1]]) this.pos.push(q[0], y + 0.018, q[1]);
    }
  }
  post(x: number, z: number, prof: number[][]) { const l = Math.hypot(...SVDF_CAST), ax = -SVDF_CAST[1] / l / 2, az = SVDF_CAST[0] / l / 2; for (let i = 0; i + 1 < prof.length; i++) { const [[y0, w0], [y1, w1]] = [prof[i], prof[i + 1]]; this.cast([[x - ax * w0, y0, z - az * w0], [x + ax * w0, y0, z + az * w0], [x + ax * w1, y1, z + az * w1], [x - ax * w1, y1, z - az * w1]]); } }
  // An upright block's: its two sides' that the sun is behind, and its top's.
  block(x0: number, x1: number, z0: number, z1: number, h: number) { this.cast([[x0, 0, z0], [x0, h, z0], [x1, h, z0], [x1, h, z1], [x1, 0, z1], [x0, 0, z1]]); }
  build(mat: THREE.Material) { const m = new THREE.Mesh(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3)), mat); m.renderOrder = 1; return m; }
}
const svdfLit = (b: Batch, f: () => void) => { b.aux.set(0, 0, -2); f(); b.aux.set(0, 0, -1); };
// A street lamp with a plain square post, `h` m to its lantern's foot.
function svdfLamp(b: Batch, x: number, z: number, h: number) {
  const I = SVDF_INK, y = CURB_H; b.box(x, y + 0.2, z, 0.62, 0.4, 0.62, I.iron); b.box(x, y + h / 2, z, 0.3, h, 0.3, I.iron); b.box(x, y + h, z, 0.7, 0.1, 0.7, I.iron);
  svdfLit(b, () => b.box(x, y + h + 0.42, z, 0.56, 0.76, 0.56, I.glass)); for (const i of [-1, 1]) for (const k of [-1, 1]) b.box(x + i * 0.28, y + h + 0.42, z + k * 0.28, 0.07, 0.76, 0.07, I.iron);
  b.box(x, y + h + 0.84, z, 0.8, 0.09, 0.8, I.iron); b.cone(x, y + h + 1.05, z, 0.5, 0.34, I.iron, 4, 0, Math.PI / 4);
}
// A flight of steps in thin stone, whose underside is stepped as its top is: `h` gives each cell's height, x0 its start, `g` a cell's length.
const SVDF_SLAB = 0.16;   // m through a tread
function svdfSteps(b: Batch, x0: number, g: number, z0: number, z1: number, h: number[]) {
  const I = SVDF_INK;
  h.forEach((y, k) => {
    const x = x0 + k * g, d = (z0 + z1) / 2, w = Math.abs(z1 - z0); b.box(x + g / 2, CURB_H + y - SVDF_SLAB / 2, d, g, SVDF_SLAB, w, I.stone); b.box(x + 0.03, CURB_H + y - 0.02, d, 0.08, 0.05, w + 0.02, I.chalk);
    const n = k + 1 < h.length ? h[k + 1] : y; if (Math.abs(n - y) > 0.01) b.box(x + g + (n > y ? 0.05 : -0.05), CURB_H + (n + y - SVDF_SLAB) / 2, d, 0.1, Math.abs(n - y) - SVDF_SLAB + 0.02, w, I.riser);
  });
}

// ---- where everything is --------------------------------------------------------------------------
// The stair to the underground, which goes up: its foot, its steps and the middle line's z. It stands at the block's end, where only sky is behind it.
const SVDF_TUBE = { x0: 75, n: 22, g: 0.5, r: 0.44, z: 7.75, w: 1.5 };
const svdfTubeRise: SvdfRise = (x, foot) => { const T = SVDF_TUBE, c = (x - T.x0) / T.g; return CURB_H + T.r * (foot ? svdfClamp(Math.floor(c) + 1, 0, T.n) : svdfClamp(c + 0.5, 0, T.n)); };
// The footbridge over the crossing street: a flight of N steps along the west pavement, a level deck and a flight down the east one. The deck is
// high enough for those who hang from its underside to clear the traffic, and stands beyond the gateway's post. `end` is where the flights leave the deck.
const SVDF_BRIDGE = { xW: 1.5, xE: 16.5, N: 16, g: 0.55, r: 0.44, z: -18.7, w: 1.6, end: -19.5, far: -44 };
const svdfBridgeWay = () => { const B = SVDF_BRIDGE; return [[B.xW, B.far], [B.xW, B.z], [B.xE, B.z], [B.xE, B.far]]; };
// (The east flight starts a little further on, so that a walk in steps of one tread meets the treads of both.)
const svdfBridgeShift = (() => { let v = -1; return () => { if (v >= 0) return v; const B = SVDF_BRIDGE, way = svdfRoute(svdfBridgeWay(), 0.5), z = B.end - B.g / 2; return v = B.g - svdfMod(way.where(B.xE, z) - way.where(B.xW, z), B.g); }; })();
const svdfBridgeRise: SvdfRise = (x, foot, z) => { const B = SVDF_BRIDGE, c = (B.end - (x > 9 ? svdfBridgeShift() : 0) - z) / B.g; return CURB_H + B.r * svdfClamp(foot ? B.N - Math.floor(c) - 1 : B.N - c - 0.5, 0, B.N); };
const SVDF_WALL = { x: -26.5, R: 1.5, z0: 6.35, z1: 9.24, top: 11.6, w: 3.2 };   // the pavement that goes up a wall
const SVDF_FLOOR = { x: -35.5, y: 7.6, z: -9.18, s: 1.45 };   // the floor on the wall and its chess players' size
const SVDF_QUEUE = { x: -10.5, z: -7.25, s: 2.55, r: 1.36, gap: 0.92, n: 8 };   // the queue: its head's place and size, the ratio from one to the next, the room each takes per size
const SVDF_CLOCK = { x: 16, y: 5.25, z: 14.4 };
const SVDF_PUDDLE = { x: -42.5, z: 7.25, rx: 2.3, rz: 1.05, deep: 2.6 };
const SVDF_DOORS = { a: 24.5, b: 30.5, z: 7.2 };   // the two door frames
const SVDF_POSTS = [[-52, 6.8], [43, 6.8]];         // the lamp posts that are walked on
const SVDF_FALSE = [54, 70];                  // the lamp posts with a tree's shadow
const SVDF_KIOSK = { x: 48, z: 7.3 };
const SVDF_FLIGHT = { x0: 20, z: -7.55, a: 1.45, b: 0.73, lift: 13, all: 54, pace: 1.7 };   // the birds: where the tiles begin, a tile's half length and half width, the metres of paving, of the whole flight, m/s

function svdfStill(b: Batch, sh: SvdfShade, lamps: number[]) {
  const I = SVDF_INK, C = CURB_H;
  // 1. The stair to the underground, with a sign that points down and a cloud at its top.
  {
    const T = SVDF_TUBE, a = T.z - T.w / 2, c = T.z + T.w / 2; svdfSteps(b, T.x0, T.g, a, c, Array.from({ length: T.n }, (_, k) => T.r * (k + 1)));
    for (const z of [a + 0.05, c - 0.05]) { for (const k of [6, 11]) { const y = T.r * k + C; b.box(T.x0 + k * T.g - 0.25, y / 2 - 0.1, z, 0.16, y - 0.1, 0.16, I.iron); } b.box(T.x0 + 0.1, C + 1.75, z, 0.22, 3.5, 0.22, I.green); svdfLit(b, () => b.ico(T.x0 + 0.1, C + 3.72, z, 0.3, I.glass)); }
    b.box(T.x0 + 0.1, C + 2.95, T.z, 0.2, 1.0, T.w - 0.1, I.navy); b.box(T.x0 - 0.02, C + 3.1, T.z, 0.06, 0.5, 0.2, I.chalk); const tip = (z: number, y: number): [number, number, number] => [T.x0 - 0.06, C + y, T.z + z]; svdfLit(b, () => b.tri(...tip(-0.36, 2.92), ...tip(0.36, 2.92), ...tip(0, 2.52), I.chalk, [-1, 0, 0], true));
    sh.cast([[T.x0, 0, a], [T.x0, 0, c], [T.x0 + T.n * T.g, T.n * T.r, c], [T.x0 + T.n * T.g, T.n * T.r, a]]);
  }
  // 2. The footbridge. A door hangs upside down in the pier under each flight's foot, for those who use the underside.
  {
    const B = SVDF_BRIDGE, h = B.w / 2, top = C + B.N * B.r;
    b.span(B.xW - h, top - SVDF_SLAB, B.end, B.xE + h, top, B.z + h, I.stone); b.span(B.xW - h, top - 0.3, B.z + h - 0.02, B.xE + h, top + 0.04, B.z + h + 0.06, I.chalk);
    for (const x of [B.xW, B.xE]) {
      // (Step k is k risers up, and its middle is at(k).)
      const e = B.end - (x > 9 ? svdfBridgeShift() : 0), at = (k: number) => e - (B.N - k - 0.5) * B.g; if (e < B.end) b.span(x - h, top - SVDF_SLAB, e, x + h, top, B.end + 0.01, I.stone);
      for (let k = 1; k < B.N; k++) { const y = C + k * B.r, z = at(k); b.box(x, y - SVDF_SLAB / 2, z, B.w, SVDF_SLAB, B.g, I.stone); b.box(x, y - 0.02, z - B.g / 2 + 0.03, B.w + 0.02, 0.05, 0.08, I.chalk); b.box(x, y + (B.r - SVDF_SLAB) / 2, z + B.g / 2 + 0.05, B.w, B.r - SVDF_SLAB + 0.02, 0.1, I.riser); if (k < 6) b.span(x - h + 0.05, 0, z - B.g / 2, x + h - 0.05, y - SVDF_SLAB, z + B.g / 2, 0x8f897c); }
      const z = at(5) + B.g / 2 + 0.02, y = C + 5 * B.r - SVDF_SLAB; b.box(x, y - 0.95, z, 1.0, 1.9, 0.06, I.gloom); for (const k of [-0.56, 0.56]) b.box(x + k, y - 0.98, z + 0.02, 0.13, 2, 0.12, I.chalk); b.box(x, y - 1.95, z + 0.02, 1.25, 0.14, 0.12, I.chalk);
      // (A rail on the houses' side, and a column at the deck's end.)
      const s = x > 9 ? 1 : -1, rx = x + s * (h - 0.05); b.skin([[rx, C + B.r + 1, at(1)], [rx, top + 1, e], [rx, top + 1, B.z + h - 0.05]], () => 0.06, () => I.iron, 4); for (let k = 2; k < B.N; k += 4) b.box(rx, C + k * B.r + 0.5, at(k), 0.06, 1, 0.06, I.iron);
      b.box(rx, top / 2 - 0.1, B.z + h - 0.15, 0.2, top - 0.2, 0.2, I.iron);
      sh.cast([[x - h, 0, at(1)], [x + h, 0, at(1)], [x + h, top, e], [x - h, top, e]]);
    }
    sh.cast([[B.xW, top, B.end], [B.xE, top, B.end], [B.xE, top, B.z + h], [B.xW, top, B.z + h]]);
  }
  // 3. The pavement that goes up the wall, with its kerbs and a lamp.
  {
    const W = SVDF_WALL, o = svdfSpot(), q = svdfSpot(), h = W.w / 2, L = svdfWallLength(), n = 26, R = (s: SvdfSpot, x: number, y: number): [number, number, number] => [W.x + x, s.p.y + s.u.y * y, s.p.z + s.u.z * y];
    for (let i = 0; i < n; i++) {
      svdfWallAt(i / n * L, 0, o); svdfWallAt((i + 1) / n * L, 0, q); const face: [number, number, number] = [0, o.u.y + q.u.y, o.u.z + q.u.z];
      for (let k = 0; k < 4; k++) { const x0 = -h + 0.18 + k * (W.w - 0.36) / 4, x1 = x0 + (W.w - 0.36) / 4, c = (i + k) % 2 ? I.slab : 0x928c7e; b.tri(...R(o, x0, 0), ...R(o, x1, 0), ...R(q, x1, 0), c, face); b.tri(...R(o, x0, 0), ...R(q, x1, 0), ...R(q, x0, 0), c, face); }
      for (const s of [-1, 1]) { const x0 = s * h, x1 = s * (h - 0.2), side: [number, number, number] = [s, 0, 0]; const four = (A: number[], B: number[], c2: number[], D: number[], f: [number, number, number]) => { const v = [A, B, c2, D] as [number, number, number][]; b.tri(...v[0], ...v[1], ...v[2], I.kerb, f); b.tri(...v[0], ...v[2], ...v[3], I.kerb, f); };
        four(R(o, x0, 0.1), R(o, x1, 0.1), R(q, x1, 0.1), R(q, x0, 0.1), face); four(R(o, x0, 0.1), R(o, x0, -0.16), R(q, x0, -0.16), R(q, x0, 0.1), side); four(R(o, x1, 0.1), R(o, x1, 0), R(q, x1, 0), R(q, x1, 0.1), [-s, 0, 0]); }
    }
    b.box(W.x, W.top + 0.06, W.z1 + 0.02, W.w, 0.2, 0.36, I.kerb);
    b.box(W.x, 7.6, W.z1 - 0.12, 0.4, 0.4, 0.2, I.iron); b.box(W.x, 7.6, W.z1 - 1.35, 0.12, 0.12, 2.5, I.iron); svdfLit(b, () => b.box(W.x, 7.6, W.z1 - 2.7, 0.44, 0.44, 0.56, I.glass)); lamps.push(W.x, 13, W.z1 - 2.7); b.box(W.x, 7.6, W.z1 - 3.02, 0.6, 0.6, 0.1, I.iron);
  }
  // 4. A room's floor on the wall, with a table, two stools and a lamp.
  {
    const F = SVDF_FLOOR, s = F.s, put = (x: number, y: number, out: number, w: number, h: number, d: number, c: number) => b.box(F.x + x, F.y + y, F.z + out + d / 2, w, h, d, c);   // (`out` from the floor)
    put(0, 0, -0.2, 6.4, 5.6, 0.2, 0xa88f68); for (let i = -3; i <= 3; i++) put(i * 0.9, 0, 0, 0.05, 5.6, 0.01, 0x8a7350); for (const k of [-1, 1]) { put(0, k * 2.8, -0.2, 6.6, 0.14, 0.34, I.chalk); put(k * 3.2, 0, -0.2, 0.14, 5.7, 0.34, I.chalk); }
    put(0, 0, 0, 0.2 * s, 0.2 * s, 0.66 * s, I.wood); put(0, 0, 0.66 * s, 1.0 * s, 0.94 * s, 0.06 * s, I.wood);
    for (let i = 0; i < 6; i++) for (let k = 0; k < 6; k++) put((i - 2.5) * 0.14 * s, (k - 2.5) * 0.14 * s, 0.72 * s, 0.14 * s, 0.14 * s, 0.02, (i + k) % 2 ? 0xe0d9c8 : 0x22242a);
    for (const [i, k, c] of [[0, 0, 0], [2, 0, 0], [4, 1, 0], [1, 5, 1], [3, 4, 1], [5, 5, 1]]) put((i - 2.5) * 0.14 * s, (k - 2.5) * 0.14 * s, 0.73 * s, 0.075 * s, 0.075 * s, 0.17 * s, c ? 0x17181b : 0xf0eadc);
    for (const k of [-1, 1]) { put(0, k * 0.86 * s, 0, 0.12 * s, 0.12 * s, 0.4 * s, I.wood); put(0, k * 0.86 * s, 0.4 * s, 0.5 * s, 0.46 * s, 0.07 * s, I.wood); }
    put(2.5, -2.0, 0, 0.5, 0.5, 0.08, I.brass); put(2.5, -2.0, 0, 0.09, 0.09, 1.9, I.brass); lamps.push(F.x + 2.5, F.y + 2, F.z + 1.9); svdfLit(b, () => put(2.5, -2.0, 1.6, 0.76, 0.76, 0.6, I.glass));
  }
  // 5. The office that the queue goes in at.
  {
    const Q = SVDF_QUEUE, x0 = Q.x + 1.35, x1 = x0 + 2.5, z = Q.z, h = 6.4, dw = 1.04; b.span(x0, C, z - 1.2, x1, h, z - dw, I.stone); b.span(x0, C, z + dw, x1, h, z + 1.2, I.stone); b.span(x1 - 0.15, C, z - dw, x1, h, z + dw, I.gloom); b.span(x0, 5.62, z - dw, x1, h, z + dw, I.stone);
    b.span(x0 - 0.16, h, z - 1.3, x1 + 0.16, h + 0.25, z + 1.3, I.chalk); b.span(x0 - 0.08, 5.55, z - 1.1, x0, 5.7, z + 1.1, I.chalk); for (const s of [-1, 1]) b.box(x0 - 0.05, 2.9, z + s * 1.12, 0.12, 5.4, 0.16, I.chalk);
    svdfLit(b, () => { b.span(x0 + 0.6, 5.5, z - 0.5, x0 + 1.6, 5.6, z + 0.5, I.glass); b.span(x1 - 0.2, 1.2, z - 0.5, x1 - 0.16, 5.0, z + 0.5, 0x6a6048); }); sh.block(x0, x1, z - 1.2, z + 1.2, h);
  }
  // 6. The clock's two hands, which stand still, and the pin that they share.
  {
    const K = SVDF_CLOCK, hand = (a: number, l: number, w: number) => b.boxR(K.x - 0.36, K.y + Math.cos(a) * l * 0.42, K.z + Math.sin(a) * l * 0.42, 0.06, l, w, I.dark, a, 0, 0);
    hand(-0.95, 0.95, 0.2); hand(0.95, 1.4, 0.14); b.cyl(K.x - 0.36, K.y, K.z, 0.16, 0.16, I.ox, 10, 0, Math.PI / 2);
  }
  // 7. The kiosk with a kiosk in it, and one in that.
  const kiosk = (x: number, y: number, z: number, s: number, deep: number) => {
    const B = (dx: number, dy: number, dz: number, w: number, h: number, d: number, c: number) => b.box(x + dx * s, y + dy * s, z + dz * s, w * s, h * s, d * s, c), green = I.green;
    B(1.1, 0.1, 0, 2.3, 0.2, 2.3, I.iron); for (const k of [-1, 1]) { B(1.1, 1.6, k * 1.06, 2.2, 2.9, 0.14, green); B(0.03, 1.55, k * 0.94, 0.08, 2.7, 0.2, 0x3d5047); }
    svdfLit(b, () => B(2.12, 1.6, 0, 0.08, 2.7, 2.0, 0x9a8a62)); B(1.1, 3.08, 0, 2.6, 0.2, 2.6, I.chalk); B(1.1, 3.3, 0, 2.2, 0.26, 2.2, green); b.cone(x + 1.1 * s, y + 3.8 * s, z, 1.5 * s, 0.8 * s, green, 4, 0, Math.PI / 4); b.ico(x + 1.1 * s, y + 4.3 * s, z, 0.16 * s, I.brass);
    B(-0.02, 2.78, 0, 0.1, 0.4, 1.9, I.ox); for (const k of [-1, 1]) for (let i = 0; i < 3; i++) B(-0.03, 0.75 + i * 0.62, k * 0.94, 0.06, 0.46, 0.24, 0xe0d9c8);
    if (deep) kiosk(x + 0.55 * s, y + 0.2 * s, z, s * 0.6, deep - 1);
  };
  kiosk(SVDF_KIOSK.x, C, SVDF_KIOSK.z, 1, 3); sh.block(SVDF_KIOSK.x, SVDF_KIOSK.x + 2.2, SVDF_KIOSK.z - 1.1, SVDF_KIOSK.z + 1.1, 3.4);
  // 8. The two door frames, each with its door open.
  for (const x of [SVDF_DOORS.a, SVDF_DOORS.b]) {
    const z = SVDF_DOORS.z, c = x === SVDF_DOORS.a ? 0x7a302c : I.navy; for (const k of [-1, 1]) b.box(x, C + 1.4, z + k * 0.72, 0.28, 2.8, 0.18, I.chalk); b.box(x, C + 2.86, z, 0.32, 0.22, 1.7, I.chalk); b.box(x, C + 0.03, z, 0.3, 0.06, 1.3, I.kerb); svdfLit(b, () => b.box(x, C + 3.2, z, 0.34, 0.42, 0.34, I.glass)); lamps.push(x, C + 3.6, z);
    b.box(x + (x === SVDF_DOORS.a ? -0.62 : 0.62), C + 1.38, z + 0.76, 1.2, 2.6, 0.08, c); sh.cast([[x, 0, z - 0.8], [x, 0, z + 0.8], [x, 2.95, z + 0.8], [x, 2.95, z - 0.8]]);
  }
  // 9. The lamp posts that are walked on, and the two whose shadow is a tree's.
  for (const [x, z] of SVDF_POSTS) { svdfLamp(b, x, z, 6.6); lamps.push(x, C + 7, z); sh.post(x, z, [[0, 0.6], [0.4, 0.6], [0.4, 0.3], [6.6, 0.3]]); sh.post(x, z, [[6.6, 0.7], [7.4, 0.8], [7.8, 0.1]]); }
  for (const x of SVDF_FALSE) {
    const z = 6.75; svdfLamp(b, x, z, 4.6); lamps.push(x, C + 5, z); sh.post(x, z, [[0, 1.1], [2.6, 0.95]]);
    // (The trunk runs from the post's foot into a pointed crown, the shape of the town's own trees.)
    sh.post(x, z, [[2.6, 0.95], [2.75, 2.6], [3.3, 4.2], [4.2, 4.9], [5.4, 4.3], [6.8, 2.8], [8.2, 1.2], [9.4, 0.05]]);
  }
}

// ---- the pavement up the wall ---------------------------------------------------------------------
const svdfWallFlat = () => SVDF_WALL.z1 - SVDF_WALL.R - SVDF_WALL.z0, svdfWallLength = () => svdfWallFlat() + SVDF_WALL.R * Math.PI / 2 + SVDF_WALL.top - SVDF_WALL.R - CURB_H;
// The place s metres up it from its foot by the kerb and x to one side; f is the way up it.
function svdfWallAt(s: number, x: number, o: SvdfSpot) {
  const W = SVDF_WALL, a = svdfWallFlat(), base = CURB_H + 0.03, th = svdfClamp((s - a) / W.R, 0, Math.PI / 2), up = Math.max(0, s - a - W.R * Math.PI / 2), S = Math.sin(th), K = Math.cos(th);
  o.p.set(W.x + x, base + W.R * (1 - K) + up, W.z0 + Math.min(s, a) + W.R * S); o.f.set(0, S, K); o.u.set(0, K, -S);
}
// The way round it: up on one side and down on the other.
function svdfWallPath(): SvdfPath {
  const r = 0.72, s0 = r + 0.25, s1 = svdfWallLength() - r - 0.3, run = s1 - s0, turn = Math.PI * r, length = 2 * (run + turn);
  return { length, at(d0, o) {
    const d = svdfMod(d0, length); let s: number, x: number, a: number;
    if (d < run) { s = s0 + d; x = -r; a = 0; } else if (d < run + turn) { a = (d - run) / r; s = s1 + r * Math.sin(a); x = -r * Math.cos(a); }
    else if (d < 2 * run + turn) { s = s1 - (d - run - turn); x = r; a = Math.PI; } else { a = Math.PI + (d - 2 * run - turn) / r; s = s0 + r * Math.sin(a); x = -r * Math.cos(a); }
    svdfWallAt(s, x, o); o.f.multiplyScalar(Math.cos(a)).add(svdfTurn.set(Math.sin(a), 0, 0));
  } };
}
const svdfTurn = svdfVec();

// ---- the tiles that turn into birds ---------------------------------------------------------------
// One edge of a tile, from its head to its wing's tip, in half lengths and half widths. The bird's opposite edge is the same line moved, so the birds fill the ground with no gap.
const SVDF_EDGE = [[1, 0], [0.96, 0.08], [0.68, 0.11], [0.5, 0.2], [0.56, 0.46], [0.46, 0.76], [0.24, 0.88], [0.06, 0.89], [0, 1]];
function svdfBirds(mat: THREE.Material): THREE.InstancedMesh {
  const F = SVDF_FLIGHT, n = SVDF_EDGE.length, rim: number[][] = [], flat: number[][] = [];
  SVDF_EDGE.forEach(([x, z], i) => { const u = i / (n - 1); rim.push([x, z]); flat.push([1 - u, u]); });
  SVDF_EDGE.slice(1).forEach(([x, z], k) => { const u = (k + 1) / (n - 1); rim.push([x - 1, 1 - z]); flat.push([-u, 1 - u]); });
  // (Mirrored over the body, the edge that runs from the tip to the tail is the other wing's leading edge moved back and across.)
  const tris = THREE.ShapeUtils.triangulateShape(rim.map(([x, z]) => new THREE.Vector2(x, z)), []), pos: number[] = [], own: number[] = [];
  for (const s of [-1, 1]) for (const t of tris) for (const i of s > 0 ? t : [t[0], t[2], t[1]]) { pos.push(rim[i][0] * F.a, 0, s * rim[i][1] * F.b); own.push(flat[i][0] * F.a, 0, s * flat[i][1] * F.b); }
  const N = pos.length / 3, count = Math.ceil(F.all / F.a) * 2, g = new THREE.BufferGeometry(), up = new Float32Array(N * 3).map((_, i) => i % 3 === 1 ? 1 : 0), aux = new Float32Array(N * 3).map((_, i) => i % 3 === 2 ? -1 : 0);
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("aTile", new THREE.Float32BufferAttribute(own, 3)); g.setAttribute("normal", new THREE.BufferAttribute(up, 3)); g.setAttribute("aAux", new THREE.BufferAttribute(aux, 3)); g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(N * 3).fill(1), 3));
  g.setAttribute("aBird", new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage));
  const m = new THREE.InstancedMesh(g, mat, count); m.frustumCulled = false; return m;
}
const svdfTone = new THREE.Color(), svdfTone2 = new THREE.Color(), svdfQ = new THREE.Quaternion(), svdfE = new THREE.Euler(), svdfS = svdfVec(), svdfP = svdfVec();
function svdfFly(m: THREE.InstancedMesh, t: number, night: number) {
  const F = SVDF_FLIGHT, A = m.geometry.getAttribute("aBird") as THREE.InstancedBufferAttribute, first = Math.floor(F.pace * t / F.a); let n = 0;
  for (let c = 0; c < Math.ceil(F.all / F.a); c++) {
    const col = first - c, w = F.pace * t - col * F.a, q = Math.max(0, w - F.lift), k = svdfEase(q / 6), odd = svdfMod(col, 2);
    for (const r of odd ? [0] : [-1, 1]) {
      // (Below 5 m the rows close up over the pavement, one above another, and the wings stay over it. The climb is steep at first, then slight.)
      const wob = Math.sin(col * 2.4 + r * 1.9), high = svdfEase(q / 10), x = F.x0 + w + 1.4 * (q - 4 * (1 - Math.exp(-q / 4))), y = CURB_H + 0.02 + 0.004 * odd + 8.4 * high + 0.17 * Math.max(0, q - 6) + k * (wob * 0.5 + r * 0.9), z = F.z + r * F.b * (1 - 0.7 * k) + 0.1 * k + 0.5 * svdfEase((y - 6) / 2), s = (1 + 0.5 * k) * svdfEase((F.all - w) / 5);
      const beat = t * 6.5 + col * 1.3 + r, flap = svdfEase(q / 5) * (0.25 + 0.75 * Math.sin(beat)) + 0.25 * svdfEase((w - F.lift + 4) / 4) * (q > 0 ? 0 : 1);
      m.setMatrixAt(n, svdfM.compose(svdfP.set(x, y, z), svdfQ.setFromEuler(svdfE.set(k * 0.35 * wob, 0, 0.62 * svdfEase(q / 3) * (1 - 0.75 * svdfEase((q - 5) / 5)), "YXZ")), svdfS.set(s * (1 - 0.25 * k), s, s)));
      // (The two tones part from the paving's own over the first metres.)
      const tone = svdfEase(w / 7); svdfTone.setHex(0x9d998b).lerp(svdfTone2.setHex(odd ? 0xffffff : night > 0.5 ? 0x5f70a0 : 0x1e2229), tone).multiplyScalar(1 + tone * (odd ? 0.3 + 4 * night : 1.6 * night)); m.setColorAt(n, svdfTone);
      A.setXYZ(n, svdfEase((w - 3) / 10), flap, k); n++;
    }
  }
  m.count = n; A.needsUpdate = m.instanceMatrix.needsUpdate = m.instanceColor!.needsUpdate = true;
}

// ---- the block's street and its life --------------------------------------------------------------
// The street's ordinary trees and lamps, few of them, in place of the quiet street's.
const SVDF_PLACES: SvgrPlace[] = [
  ...[-43.5, -26, -6, 18.8, 58, 76].map((x) => [x, -1]).concat([[-60.5, 1], [-34.5, 1], [-18, 1], [-8.4, 1], [16.7, 1]]).map(([x, s]) => ({ kind: "lamp" as const, x, z: s * 6.75, r: 0.4 })),
  ...[88, 108].flatMap((x) => [-1, 1].map((s) => ({ kind: "lamp" as const, x, z: s * 6.75, r: 0.4 }))), ...[-80].flatMap((x) => [-1, 1].map((s) => ({ kind: "lamp" as const, x, z: s * 6.75, r: 0.4 }))),
  { kind: "bench", x: 38.5, z: 6.75, r: 1.2 }, { kind: "letterbox", x: -57, z: 6.75, r: 0.5 },
];
interface SvdfFile { path: SvdfPath; n: number; pace: number; size: number; o: { S?: number; phase?: number; off?: number; drop?: number }; from: number; looks: number; flat?: boolean; blob?: number }
export function svdfLife(ctx: ViewCtx): { root: THREE.Group; frame(t: number): void } {
  // The street is the quiet one's ground, light and lamps, given this block's furniture.
  const quiet = svgrTrees.splice(0); svgrTrees.push(...SVDF_PLACES); const street = svgrStreet(ctx); svgrTrees.splice(0, svgrTrees.length, ...quiet);
  const root = new THREE.Group(), b = new Batch(), sh = new SvdfShade(), crew = new SvdfCrew(), P = crew.parts, lamps = LAMP_SITES.get(street.root)!; root.add(street.root);
  b.span(18, -0.1, 9, 36, 0.13, 27, 0x6d6b5a);   // (the plot that the quiet street leaves open for its hall)
  svdfStill(b, sh, lamps);

  // The files of walkers. The crowd comes out of the side streets and goes away down them.
  const T = SVDF_TUBE, B = SVDF_BRIDGE, far = 34, files: SvdfFile[] = [];
  const crowd = (pts: number[][], n: number, pace: number, from: number, looks: number) => files.push({ path: svdfRoute(pts, 0.9), n, pace, size: 1.12, o: {}, from, looks, flat: true });
  crowd([[-61.4, far], [-61.4, 8.6], [-46, 8.8], [-7.2, 8.8], [-5, 6.55], [-0.6, 6.55], [1.4, 8.4], [1.4, far]], 8, 1.35, 0, 0); crowd([[2.72, -far], [2.72, -8.93], [-62.4, -8.93], [-62.4, -far]], 8, 1.25, 3, 2);
  crowd([[16.95, far], [16.95, 8.9], [79.4, 8.9], [79.4, far]], 9, 1.4, 5, 4);;
  const up = svdfRoute([[73.4, far], [73.4, T.z], [86.4, T.z]], 0.9, false, svdfTubeRise), down = svdfRoute([[86.4, T.z], [72.4, T.z], [72.4, far]], 0.9, false, svdfTubeRise);
  for (const [path, from, looks] of [[up, 0, 3], [down, 1, 0]] as [typeof up, number, number][]) files.push({ path, n: 8, pace: 0.95, size: 1.08, o: { S: T.g, phase: path.where(T.x0 + T.g / 2, T.z), off: 0.36, drop: 0.1 }, from, looks, blob: 0.24 });
  const over = svdfRoute(svdfBridgeWay(), 0.5, false, svdfBridgeRise), tread = over.where(B.xW, B.end - B.g / 2);
  files.push({ path: over, n: 14, pace: 0.95, size: 1.12, o: { S: B.g, phase: tread, drop: 0.1 }, from: 0, looks: 0, blob: 0.26 });
  // (Under it the same way is walked backwards, from inside one pier to inside the other.)
  const d0 = tread - (B.N - 4) * B.g, d1 = tread + Math.round((over.where(B.xE, B.end - svdfBridgeShift() - (B.N - 3.5) * B.g) - tread) / B.g) * B.g;
  const under: SvdfPath = { length: d1 - d0, at(d, o, foot) { over.at(d1 - d, o, foot); o.p.y -= SVDF_SLAB; o.f.negate(); o.u.negate(); } };
  files.push({ path: under, n: 8, pace: 0.95, size: 1.12, o: { S: B.g, drop: 0.1 }, from: 0.6, looks: 1, blob: 0.26 });
  // The puddle: down into it and up out of it, and round by the pavement.
  // They come out going away down the street and go back in facing it, so nobody stands before the puddle.
  // The two are half the way round apart, so while one climbs out the other is beyond the climber.
  const U = SVDF_PUDDLE, wet: SvdfRise = (x) => CURB_H - U.deep * svdfClamp((U.x + 1.9 - x) / 2.6);
  files.push({ path: svdfRoute([[U.x - 1.4, 6.85], [U.x + 5.4, 6.85], [U.x + 5.4, 7.75], [U.x - 1.4, 7.75]], 0.4, true, wet), n: 2, pace: 0.9, size: 1.12, o: {}, from: 1.2, looks: 3 });
  const walkers = files.flatMap((f, j) => Array.from({ length: f.n }, (_, i) => ({ f, i, fig: crew.figure(i * 3 + f.looks + (i >> 2), { cast: f.flat, prop: [undefined, "case", undefined, "cane"][(i + j) % 4] as "case" }), prop: (i + j) % 2 === 1 })));
  const wallPath = svdfWallPath(), climbers = [0, 1, 2, 3, 4].map((i) => crew.figure(i * 2 + 1, { prop: i === 3 ? "case" : undefined }));
  const pet = 0x9a7a52, dog = { body: P.add("dog", (g) => { g.box(0, 0.55, 0, 0.86, 0.32, 0.3, pet); g.box(0.52, 0.8, 0, 0.26, 0.42, 0.22, pet); g.box(0.66, 0.98, 0, 0.42, 0.22, 0.22, pet); g.box(0.88, 0.96, 0, 0.1, 0.12, 0.14, 0x17181b); for (const k of [-1, 1]) g.box(0.5, 1.12, k * 0.1, 0.1, 0.16, 0.06, 0x5f472e); g.boxR(-0.52, 0.82, 0, 0.09, 0.44, 0.09, pet, 0, 0, 0.5); g.box(0.5, 0.74, 0, 0.3, 0.08, 0.27, SVDF_INK.ox); }), legs: [0, 1, 2, 3].map(() => P.add("dogleg", (g) => g.box(0, -0.23, 0, 0.11, 0.46, 0.11, pet))), lead: P.add("lead", (g) => g.box(0, -0.5, 0, 0.06, 1, 0.06, 0x1a1412)), dot: crew.shade.add("disc", () => {}) };
  const posts = SVDF_POSTS.map((_, i) => crew.figure(i ? 3 : 0, { prop: "cane" })), players = [crew.figure(0), crew.figure(1)], queue = Array.from({ length: SVDF_QUEUE.n + 1 }, (_, i) => crew.figure([0, 1, 5, 2, 4, 3, 6][i % 7], { cast: true, prop: "case" }));
  const D = SVDF_DOORS, halves = crew.figure(svdfMan(0xd8ccb0, { hat: 0x2a2320 }), { cast: true });
  const waiting = [crew.figure(5, { prop: "cane" }), crew.figure(3, { cast: true, prop: "paper" }), crew.figure(0, { cast: true, prop: "paper" })];
  // The clock, whose post, dial and all turn; its front is to -x and the origin is the dial's middle.
  const clock = P.add("clock", (g) => {
    const I = SVDF_INK, R = 1.72, h = SVDF_CLOCK.y - CURB_H; g.cyl(0, 0, 0, R, 0.5, I.green, 24, 0, Math.PI / 2); svdfLit(g, () => g.cyl(-0.03, 0, 0, R - 0.2, 0.5, 0xe8e2d2, 24, 0, Math.PI / 2));
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, r = R - 0.42; g.boxR(-0.3, Math.cos(a) * r, Math.sin(a) * r, 0.05, i % 3 ? 0.22 : 0.4, i % 3 ? 0.09 : 0.17, i ? I.dark : 0xa03028, a, 0, 0); }
    g.box(0, -(R + h - 0.3) / 2, 0, 0.34, h - 0.3 - R, 0.34, I.green); g.box(0, -R - 0.2, 0, 0.6, 0.3, 0.8, I.green); g.box(0, -h + 0.75, 0, 0.6, 0.5, 0.6, I.green); g.box(0, -h + 0.26, 0, 0.9, 0.5, 0.9, I.iron); g.cone(0, R + 0.28, 0, 0.22, 0.6, I.green, 6);
  });
  const cloud = P.add("cloud", (g) => { for (const [x, y, z, r] of [[-1.3, -0.2, 0, 1.25], [0, 0.1, -0.35, 1.6], [1.3, -0.1, 0, 1.3], [-0.5, 0.8, 0.1, 1.15], [0.7, 0.95, 0, 1.05], [0, -0.3, 0.7, 1.2], [2.2, -0.35, 0, 0.8], [-2.1, -0.45, 0, 0.7]]) svdfPuff(g, x, y, z, r); });

  // One material for the figures and one for the birds, the viewer's own with a little added.
  const solid = ctx.mats.solid, like = (key: string, more: (sh: THREE.WebGLProgramParametersWithUniforms) => void) => { const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: key === "svdfbird" ? THREE.DoubleSide : THREE.FrontSide }); m.onBeforeCompile = (s, r) => { solid.onBeforeCompile(s, r); more(s); }; m.customProgramCacheKey = () => solid.customProgramCacheKey() + key; return m; };
  // (Between the two door frames nobody on the doors' line is drawn.)
  const people = like("svdf", (s) => {
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vGone;").replace("#include <project_vertex>", "#include <project_vertex>\nvec4 gone = vec4(transformed, 1.0);\n#ifdef USE_BATCHING\ngone = batchingMatrix * gone;\n#endif\nvGone = (modelMatrix * gone).xyz;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vGone;").replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>\nif (vGone.x > ${D.a.toFixed(2)} && vGone.x < ${D.b.toFixed(2)} && abs(vGone.z - ${D.z.toFixed(2)}) < 0.72) discard;`);
    // (The scene's lamplight takes a vertex's place without a batched part's own matrix, so it is given here.)
    s.vertexShader = s.vertexShader.replace("#include <fog_vertex>", "#include <fog_vertex>\n#ifdef USE_BATCHING\nvLampWP = vGone; vLampWN = normalize(mat3(modelMatrix) * mat3(batchingMatrix) * objectNormal);\n#endif");
  });
  const birdMat = like("svdfbird", (s) => {
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 aTile;\nattribute vec3 aBird;").replace("#include <beginnormal_vertex>", "vec3 objectNormal = vec3(0.0, cos(aBird.y), -sin(aBird.y) * sign(position.z));")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed = mix(aTile, position, aBird.x);\n{ float u = smoothstep(0.12, 0.4, abs(transformed.z)) * aBird.z; transformed.x = transformed.x * (1.0 - 0.42 * u) - 0.45 * aBird.z * max(abs(transformed.z) - 0.3, 0.0); transformed.z *= 1.0 + 0.45 * u; float w = max(abs(transformed.z) - 0.1, 0.0), e = w * w * 0.25; transformed.z = sign(transformed.z) * (min(abs(transformed.z), 0.1) + w * cos(aBird.y)); transformed.y += w * sin(aBird.y) - e * sin(aBird.y); }");
    // (After dark the pale birds give a little light, since no lamp stands beside them.)
    s.fragmentShader = s.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += uNight * 0.13 * diffuseColor.rgb;");
  });
  const shadeMat = new THREE.MeshBasicMaterial({ color: 0x161c26, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const birds = svdfBirds(birdMat), shades = crew.shade.build(shadeMat); shades.renderOrder = 2;
  root.add(b.build(solid)!, sh.build(shadeMat), P.build(people), shades, birds);
  // The puddle's face, filled with the noon sky.
  const rim = Array.from({ length: 28 }, (_, i) => { const a = i / 28 * Math.PI * 2, k = 1 + 0.07 * Math.sin(a * 3 + 1) + 0.05 * Math.sin(a * 5); return [U.x + Math.cos(a) * U.rx * k, U.z + Math.sin(a) * U.rz * k]; }), pool: number[] = [];
  rim.forEach((p, i) => { const q = rim[(i + 1) % rim.length]; pool.push(U.x, CURB_H + 0.012, U.z, q[0], CURB_H + 0.012, q[1], p[0], CURB_H + 0.012, p[1]); });
  root.add(new THREE.Mesh(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(pool, 3)), svskMaterial()));
  root.userData.parts = { crew, birds };

  const pose = svdfPose(), Y = svdfVec(0, 1, 0), at = svdfVec(), fw = svdfVec(), s1 = svdfSpot();
  const file = (t: number) => { for (const w of walkers) {
    const { f, i } = w, d = svdfMod(f.from + f.pace * t + i * f.path.length / f.n + (f.flat ? 1.3 * Math.sin(i * 2.7) : 0), f.path.length), s = f.size * (f.flat ? 1 + 0.05 * Math.sin(i * 5.1) : 1);
    crew.walk(pose, f.path, d, s, f.o); if (w.prop) pose.hands[1].set(pose.hands[1].x * 0.35 + 0.04, 0.84, 0.38); crew.draw(w.fig, pose, s); if (f.blob) crew.dot(w.fig.blob, pose.blob, f.blob, 0.42);
  } };
  // The people on the pavement that goes up the wall. The first is pulled along by a dog.
  const climb = (t: number) => climbers.forEach((g, i) => {
    const L = wallPath.length, d = t * 1.15 + i * L / climbers.length, s = 1.12; crew.walk(pose, wallPath, d, s); if (i === 3) pose.hands[1].set(0.05, 0.84, 0.38);
    if (!i) {
      pose.lean = -0.3; pose.hands[1].set(0.56, 1.22, 0.12); crew.draw(g, pose, s); const R = svdfVec().crossVectors(pose.f, pose.u), hand = svdfVec().copy(pose.p).addScaledVector(pose.f, 0.56 * s).addScaledVector(pose.u, 1.22 * s).addScaledVector(R, 0.12 * s), k = 1.15;
      wallPath.at(d + 2.1, s1, false); crew.place(dog.body, s1.p, s1.f, s1.u, k); const neck = svdfVec().copy(s1.p).addScaledVector(s1.f, 0.5 * k).addScaledVector(s1.u, 0.82 * k); crew.hang(dog.lead, hand, neck, pose.u, 1, hand.distanceTo(neck)); crew.dot(dog.dot, s1, 0.6, 0.28);
      R.crossVectors(s1.f, s1.u); dog.legs.forEach((id, j) => { const a = 0.55 * Math.sin(t * 9 + (j === 0 || j === 3 ? 0 : Math.PI)), hip = svdfVec().copy(s1.p).addScaledVector(s1.f, (j < 2 ? 0.34 : -0.34) * k).addScaledVector(s1.u, 0.46 * k).addScaledVector(R, (j % 2 ? 0.1 : -0.1) * k); crew.hang(id, hip, svdfVec().copy(hip).addScaledVector(s1.u, -1).addScaledVector(s1.f, a), s1.f, k, k * Math.cos(a) * 1.0); });
    } else crew.draw(g, pose, s);
  });
  // Up a lamp post, round at its top, down it, and round again.
  const post = (t: number) => posts.forEach((g, i) => {
    const [x, z] = SVDF_POSTS[i], s = 1.12, y0 = 1.05, run = 4.6, go = run / 0.9, turn = 0.9, u = svdfMod(t + i * 3.1, 2 * (go + turn)), back = u >= go + turn, v = back ? u - go - turn : u, d = Math.min(v, go) * 0.9, way = back ? -1 : 1, spin = svdfEase((v - go) / turn) * Math.PI;
    const line: SvdfPath = { length: run, at(e, o) { o.p.set(x, y0 + (back ? run - e : e), z + 0.15); o.f.set(0, way, 0); o.u.set(0, 0, 1); } };
    crew.walk(pose, line, d, s); if (spin > 0) { fw.set(Math.sin(spin), way * Math.cos(spin), 0); crew.stand(pose, at.copy(pose.p), fw, svdfVec(0, 0, 1), s); }
    pose.hands[1].set(0.1, 0.86, 0.36); crew.draw(g, pose, s); crew.dot(g.blob, pose.blob, 0.3, 0.14);
  });
  const chess = (t: number) => players.forEach((g, i) => {
    const F = SVDF_FLOOR, k = i ? 1 : -1; crew.stand(pose, at.set(F.x, F.y + k * 0.86 * F.s, F.z), fw.set(0, -k, 0), svdfVec(0, 0, 1), F.s, 0.52);
    const u = svdfMod(t + i * 2.5, 5), r = svdfEase(u / 0.7) * (1 - svdfEase((u - 1.7) / 0.7)); pose.lean = 0.1 + 0.2 * r; pose.hands[0].set(0.42, 0.74, -0.2); pose.hands[1].set(0.44 + 0.34 * r, 0.8 + 0.2 * Math.sin(Math.PI * svdfClamp(u / 2.4)), 0.2 - 0.12 * r); crew.draw(g, pose, F.s); crew.dot(g.blob, pose.blob, 0.7, 0.6);
  });
  // The queue: w places from its head, everybody is a ratio smaller than the one ahead and takes that much less room. All move up one place every 2.4 s, and grow.
  const Q = SVDF_QUEUE, size = (w: number) => Q.s * Math.pow(Q.r, -Math.max(0, w)), room = Q.s * Q.gap / (1 - 1 / Q.r), placeOf = (w: number) => w < 0 ? Q.x - w * 2.5 : Q.x - room * (1 - Math.pow(Q.r, -w));
  const line = (t: number) => {
    const beat = t / 2.4, n = Math.floor(beat), u = svdfEase((beat - n) / 0.55), path: SvdfPath = { length: 0, at(d, o) { o.p.set(placeOf(-d), CURB_H, Q.z); o.f.set(1, 0, 0); o.u.set(0, 1, 0); } };
    for (let k = 0; k <= Q.n; k++) { const g = queue[svdfMod(k + n, Q.n + 1)], w = k - u, s = size(w) * (k === Q.n ? 0.2 + 0.8 * u : 1); crew.walk(pose, path, -w, s, { S: 0.5, swing: 0.5 * Math.sin(Math.PI * u) }); pose.hip -= 0.05 * Math.sin(Math.PI * u); pose.blob.p.copy(pose.p); pose.hands[1].set(0.04, 0.84, 0.32); crew.draw(g, pose, s); }
  };
  // One man goes in whole at either door and out at the other in two halves, his legs well ahead. They join, and he turns and goes back.
  const doors = (t: number) => {
    const pace = 1.4, s = 1.25, run = 4.6, gap = D.b - D.a, quick = 2, turn = 0.9, go = (2 * run + quick) / pace, u = svdfMod(t + 6.3, 2 * (go + turn)), back = u >= go + turn, v = back ? u - go - turn : u, e = Math.min(v, go) * pace, way = back ? -1 : 1;
    // (He is between the doors for `quick` metres' walk only.)
    const d = e < run ? e : e < run + quick ? run + (e - run) / quick * gap : e + gap - quick, all = 2 * run + gap, lag = -2.3 * svdfEase((d - run - 0.6) / gap * 2) * (1 - svdfEase((d - all + 1.5) / 1.4)), spin = svdfEase((v - go) / turn) * Math.PI;
    crew.walk(pose, { length: all, at(q, o) { o.p.set(back ? D.b + run - q : D.a - run + q, CURB_H, D.z); o.f.set(way, 0, 0); o.u.set(0, 1, 0); } }, d, s);
    if (spin > 0) crew.stand(pose, at.copy(pose.p), fw.set(way * Math.cos(spin), 0, Math.sin(spin)), Y, s);
    crew.draw(halves, pose, s, lag); const gone = (x: number) => x > D.a && x < D.b, x = pose.p.x;
    if (gone(x)) for (const id of [halves.blob, ...halves.castLegs]) shades.setMatrixAt(id, svdfHide);
    if (gone(x + way * lag)) shades.setMatrixAt(halves.cast, svdfHide);
  };
  const still = (t: number) => {
    const K = SVDF_CLOCK, tick = Math.floor(t), a = (tick + svdfEase((t - tick) / 0.45)) * Math.PI / 6;
    svdfM.makeRotationX(a).setPosition(K.x, K.y, K.z); P.mesh.setMatrixAt(clock, svdfM);
    crew.stand(pose, at.set(15.7, CURB_H, 8.0), fw.set(0.1, 0, 1), Y, 1.12); pose.lean = -0.12; pose.hands[0].set(0.3, 1.2, -0.1); crew.draw(waiting[0], pose, 1.12);
    crew.stand(pose, at.set(SVDF_KIOSK.x - 0.8, CURB_H, 9.0), fw.set(-1, 0, -0.6), Y, 1.12); pose.hands[0].set(0.34, 1.14, -0.16); pose.hands[1].set(0.36, 1.1, 0.02); crew.draw(waiting[1], pose, 1.12);
    crew.stand(pose, at.set(-29.5, CURB_H, -7.0), fw.set(-0.7, 0, 0.5), Y, 1.12); pose.hands[0].set(0.34, 1.14, -0.16); pose.hands[1].set(0.36, 1.1, 0.02); crew.draw(waiting[2], pose, 1.12);
    svdfM.makeRotationY(0.05 * Math.sin(t * 0.4)).setPosition(T.x0 + T.n * T.g + 0.6, CURB_H + T.n * T.r + 0.9 + 0.08 * Math.sin(t * 0.6), T.z + 0.1); P.mesh.setMatrixAt(cloud, svdfM);
  };
  let dark = -1; const tint = new THREE.Color();
  return { root, frame(t) {
    const night = ctx.night.value;
    if (night !== dark) { dark = night; shadeMat.opacity = svdfMix(0.5, 0.3, night); for (let i = 0; i < P.mesh.instanceCount; i++) P.mesh.setColorAt(i, tint.setScalar(1 + 0.3 * night)); P.mesh.setColorAt(cloud, tint.setRGB(1.25 + 11 * night, 1.25 + 7 * night, 1.25 + 2.6 * night)); P.mesh.setColorAt(clock, tint.setScalar(1 + 0.3 * night)); }
    file(t); climb(t); post(t); chess(t); line(t); doors(t); still(t); svdfFly(birds, t, night);
  } };
}

// ---- the subject ----------------------------------------------------------------------------------
const svdfSubject: Subject = {
  about: "the surreal downtown's pavements and air between grey boxes: from= the truck's rear axle at the start (m), v= its speed (m/s), cam=follow|low as svblock's, or cam=near (lx=, ly=, lz= the point looked at; h=, d=, az= the eye from there along x, y and z)",
  make(ctx, p): Built {
    const root = new THREE.Group(), life = svdfLife(ctx), b = new Batch(); root.add(life.root);
    if (p.bare !== "1") for (const [from, to] of [[-60, 0], [18, 78]]) for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
      const w = (to - from) / 4, x = from + (i + 0.5) * w, h = 15 + (i * 5 + (s > 0 ? 2 : 0)) % 4 * 2.5; b.box(x, h / 2, s * 18, w - 0.1, h, 17.2, [0x9c9484, 0x8a8a86, 0xa79e8a][(i + (s > 0 ? 1 : 0)) % 3]);
      for (let fy = 2.4; fy < h - 2; fy += 3.6) for (let u = -5; u <= 5; u += 2.5) { b.aux.set(0, 0, svdfMod(i * 3 + u * 2 + fy * 7, 3) < 1.1 ? -2 : -1); b.box(x + u, fy, s * 9.4, 1.2, 2, 0.05, 0x4a4e52); b.aux.set(0, 0, -1); }
    }
    const boxes = b.build(ctx.mats.solid); if (boxes) root.add(boxes);
    const kit = new TruckKit(), truck = new Truck(kit, "box16"), E = truckExtents("box16"), under = new Batch(); under.boxTop((E.front + E.rear) / 2, 0.03, 0, E.front - E.rear, 0.02, 2.4, 0x2e3033); truck.root.add(under.build(ctx.mats.solid)!); root.add(truck.root);
    const from = num(p, "from", -52), v = num(p, "v", 9); let x = from, told = false;
    return {
      root, focus: svdfVec(9, 5, 0), size: 60, ground: false, sky: SVGR_SKY.day,
      frame(t, shot) {
        const night = num(shot.params, "night", 0); x = from + v * t; kit.paintLiveries(); truck.setPose(x, 3, 0); truck.distance = v * t; truck.speed = v; truck.headlights = night > 0; truck.update(0, t);
        const a = performance.now(); life.frame(t); const ms = performance.now() - a; svgrLight(ctx, night, ctx.scene);
        if (!told) { told = true; const { crew, birds } = life.root.userData.parts as { crew: SvdfCrew; birds: THREE.InstancedMesh }; let tris = crew.parts.triangles + crew.shade.triangles + birds.count * birds.geometry.getAttribute("position").count / 3, draws = 3; const all = tris; life.root.traverse((o) => { if (o instanceof THREE.Mesh && !(o instanceof THREE.BatchedMesh) && o !== birds) { draws++; const g = o.geometry as THREE.BufferGeometry; tris += (g.index ?? g.attributes.position).count / 3; } }); ctx.sys.log(`svdlife: ${tris} triangles in ${draws} draws, ${all} of them moving; posed in ${ms.toFixed(2)} ms`); }
      },
      camera(cam, shot) {
        const q = shot.params; cam.up.set(0, 1, 0); if (q.fov === undefined) cam.fov = q.cam === "low" ? 48 : q.cam === "near" ? 40 : 50;
        if (q.cam === "low") { cam.position.set(x - 14, 3, 1.8); cam.lookAt(x + 20, 4.4, 0.4); }
        else if (q.cam === "near") { const X = num(q, "lx", 0), Y = num(q, "ly", 2), Z = num(q, "lz", 0); cam.position.set(X + num(q, "h", -9), Y + num(q, "d", 2), Z + num(q, "az", 9)); cam.lookAt(X, Y, Z); }
        else { cam.position.set(x + E.rear - 11, 13, 3); cam.lookAt(x + 24, 0, 1.5); }
        return true;
      },
    };
  },
};
export const SUBJECTS_SVDLIFE: Record<string, Subject> = { svdlife: svdfSubject };
