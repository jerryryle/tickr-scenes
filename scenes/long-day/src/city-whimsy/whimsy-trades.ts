// What the scene keeps as code of src_world/designs/themes/whimsy-trades.ts, which says what it draws:
// what is drawn most often, what other modules use, and what the design tables have no form for.
import * as THREE from "three@0.187.0";
import type { WhP3 } from "./whimsy-buildings-town.ts";
import { WH_LENS, whCurve, whTube } from "./whimsy-buildings-town.ts";
import { WH } from "./whimsy-palette.ts";
import type { FacilityId } from "../facilities.ts";
import { Batch } from "../geom.ts";

export const EMBLEM_SCALE = 1.4;
export const T = Math.PI / 2;
// A striped ring of n pieces round the y axis at (x, y, z), radius R, tube radius r.
export function ring(s: Batch, x: number, y: number, z: number, R: number, r: number, c0: number, c1: number, n = 10, upright = false) {
  whTube(s, whCurve(n, (t) => upright ? [x + Math.cos(t * 2 * Math.PI) * R, y + Math.sin(t * 2 * Math.PI) * R, z] : [x + Math.cos(t * 2 * Math.PI) * R, y, z + Math.sin(t * 2 * Math.PI) * R]), () => r, (i) => (i % 2 ? c1 : c0), 6, x + y);
}

// ---- the moving parts -------------------------------------------------------------------------
// TRADE_SPIN_PARTS holds each kind of moving part: its trade, where its pivot is from the emblem's foot
// (before EMBLEM_SCALE), how to draw it about its pivot at (x, y, z) turned `a`, and how it moves (pose:
// its turn about its axis at time t, given the emblem's own phase). The cogs mesh: the small one has 5 teeth
// to the big one's 9 at the same pitch (0.52 m), turns 9/5 as fast the other way, and both start with a
// tooth of the big one's in a gap of the small one's on the line between them.
interface TradeSpinPart { fac: FacilityId; at: WhP3; axis: "y" | "z" | "pop"; build: (b: Batch, x: number, y: number, z: number, a: number) => void; pose: (t: number, phase: number) => number }
const COG_RATE = 0.7, COG_LINE = Math.atan2(0.85, 1.0);
function tradeCog(b: Batch, x: number, y: number, z: number, a: number, R: number, c: number, n: number, a0: number) {
  b.cyl(x, y, z, R, 0.25, c, 14, T);
  for (let k = 0; k < n; k++) { const t = a + a0 + (k / n) * Math.PI * 2; b.boxR(x + Math.cos(t) * R, y + Math.sin(t) * R, z, 0.24, 0.24, 0.23, c, 0, 0, t); }
  for (let k = 0; k < 3; k++) { const t = a + k * 2.094; b.boxR(x + Math.cos(t) * R * 0.45, y + Math.sin(t) * R * 0.45, z - 0.13, R * 0.7, 0.09, 0.04, WH.ink, 0, 0, t); }
  b.cyl(x, y, z - 0.02, R * 0.3, 0.33, WH.ink, 8, T);
}
export const TRADE_SPIN_PARTS: [number, TradeSpinPart][] = [
  [0, { fac: "whGadgetry", at: [-0.25, 1.0, 0], axis: "z", build: (b, x, y, z, a) => tradeCog(b, x, y, z, a, 0.75, WH.mustard, 9, COG_LINE), pose: (t, p) => COG_RATE * t + p }],
  [1, { fac: "whGadgetry", at: [0.75, 1.85, -0.07], axis: "z", build: (b, x, y, z, a) => tradeCog(b, x, y, z, a, 0.4, WH.teal, 5, COG_LINE + Math.PI + Math.PI / 5), pose: (t, p) => -(COG_RATE * t + p) * 9 / 5 }],
  [2, { fac: "whTippyTower", at: [0, 1.5, 0], axis: "z", pose: (t, p) => 3 * t + p, build: (b, x, y, z, a) => {
    const cols = [WH.pink, WH.sky, WH.mustard, WH.lime];
    for (let k = 0; k < 4; k++) {
      const u = a + k * T, ca = Math.cos(u), sa = Math.sin(u), cb = Math.cos(u + T), sb = Math.sin(u + T);
      for (const sz of [-1, 1]) b.tri(x, y, z + sz * 0.02, x + ca * 0.9, y + sa * 0.9, z + sz * 0.02, x + ca * 0.9 + cb * 0.5, y + sa * 0.9 + sb * 0.5, z + sz * 0.02, cols[k], [0, 0, sz]);
    }
    b.ico(x, y, z - 0.05, 0.1, WH.red);
  } }],
  [3, { fac: "whTruckRoost", at: [0, 1.8, 0], axis: "y", pose: (t, p) => 1.1 * t + p, build: (b, x, y, z, a) => {
    for (const sx of [-1, 1]) b.lathe("lens", WH_LENS, x + Math.cos(a) * sx * 0.5, y, z - Math.sin(a) * sx * 0.5, 0.55, 0.3, WH.mustard, 10, a, 0, T);
    b.cyl(x, y - 0.2, z, 0.2, 0.25, WH.red, 8, 0, 0, a);
  } }],
  // (The cuckoo pops out of its door for two seconds every twelve: pose gives how far out it is.)
  [4, { fac: "whClockery", at: [0, 1.55, -0.3], axis: "pop", pose: (t, p) => { const u = ((t + p * 2) % 12 + 12) % 12; return u < 2 ? 0.32 * Math.sin(Math.PI * u / 2) : 0; }, build: (b, x, y, z) => {
    b.ico(x, y, z - 0.15, 0.16, WH.mustard); b.cone(x, y, z - 0.36, 0.06, 0.18, WH.orange, 5, -T);
  } }],
];
// TRADE_SPIN_OUT gathers the moving parts a chunk's emblems leave (whimsyEmblem with `spin`): kind, x, y, z,
// turn and phase for each, in the tile's coordinates. registerTradeSpins takes them for the chunk's group.
export const TRADE_SPIN_OUT: number[] = [];
const TRADE_SPINS = new Map<THREE.Object3D, number[]>();
export function registerTradeSpins(group: THREE.Object3D) {
  const recs = TRADE_SPIN_OUT.splice(0);
  if (!recs.length) return;
  const u = group.userData, dispose = u.onDispose, stash = u.onStash, restore = u.onRestore;
  TRADE_SPINS.set(group, recs);
  u.onDispose = () => { dispose?.(); TRADE_SPINS.delete(group); };
  u.onStash = () => { stash?.(); TRADE_SPINS.delete(group); };
  u.onRestore = () => { restore?.(); TRADE_SPINS.set(group, recs); };
}
// TradeSpinners draws every moving part of the emblems in the loaded chunks: one instanced mesh for each
// kind, grown when a town has more of them than it holds, posed each frame from scene time alone.
export class TradeSpinners {
  private meshes: THREE.InstancedMesh[] = [];
  private m = new THREE.Matrix4(); private local = new THREE.Matrix4(); private q = new THREE.Quaternion(); private q2 = new THREE.Quaternion();
  private v = new THREE.Vector3(); private v2 = new THREE.Vector3(); private sc = new THREE.Vector3(EMBLEM_SCALE, EMBLEM_SCALE, EMBLEM_SCALE);
  constructor(private readonly scene: THREE.Object3D, private readonly mat: THREE.Material) {}
  private mesh(kind: number, need: number) {
    const old = this.meshes[kind];
    if (old && old.instanceMatrix.count >= need) return old;
    if (old) { this.scene.remove(old); old.dispose(); }
    const b = new Batch(); TRADE_SPIN_PARTS[kind][1].build(b, 0, 0, 0, 0);
    const g = b.build(this.mat)!.geometry, mesh = new THREE.InstancedMesh(g, this.mat, Math.max(16, need * 2));
    mesh.frustumCulled = false; this.scene.add(mesh);
    return (this.meshes[kind] = mesh);
  }
  update(t: number) {
    const counts = TRADE_SPIN_PARTS.map(() => 0);
    for (const [obj, recs] of TRADE_SPINS) if (obj.parent) for (let i = 0; i < recs.length; i += 6) counts[recs[i]]++;
    const meshes = counts.map((n, k) => (n || this.meshes[k] ? this.mesh(k, n) : null)), at = counts.map(() => 0);
    for (const [obj, recs] of TRADE_SPINS) {
      if (!obj.parent) continue;
      obj.updateWorldMatrix(true, false);
      for (let i = 0; i < recs.length; i += 6) {
        const kind = recs[i], P = TRADE_SPIN_PARTS[kind][1], a = P.pose(t, recs[i + 5]);
        this.v.set(recs[i + 1], recs[i + 2], recs[i + 3]);
        this.q.setFromAxisAngle(Y_AXIS, recs[i + 4]);
        if (P.axis === "pop") this.v.add(this.v2.set(0, 0, -a * EMBLEM_SCALE).applyQuaternion(this.q));
        else this.q.multiply(this.q2.setFromAxisAngle(P.axis === "y" ? Y_AXIS : Z_AXIS, a));
        this.local.compose(this.v, this.q, this.sc);
        this.m.multiplyMatrices(obj.matrixWorld, this.local);
        meshes[kind]!.setMatrixAt(at[kind]++, this.m);
      }
    }
    meshes.forEach((m, k) => { if (m) { m.count = at[k]; m.instanceMatrix.needsUpdate = true; } });
  }
}
const Y_AXIS = new THREE.Vector3(0, 1, 0), Z_AXIS = new THREE.Vector3(0, 0, 1);
