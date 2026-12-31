// Exhaust and air-brake puffs: small cubes that rise, swell, then shrink away (a hard-edged
// "fade" that suits the LED wall better than alpha). In the whimsy town a puff is a little round
// cloud instead, which wobbles as it goes, and in the clay town it is a lump of clay (PuffLook). One
// instanced mesh for each kind holds every puff in the world, so each costs one draw call. Puffs live in world space, so they stay behind a
// moving truck. After dark the streetlights and headlights light a puff as they light the truck
// and everything else in the street (atmosphere.ts applyLampLight).
import * as THREE from "three@0.187.0";
import { markInstances } from "./geom.ts";
import { applyLampLight } from "./atmosphere.ts";

export type PuffLook = "cube" | "cloud" | "clay";
export interface Puff { x: number; y: number; z: number; vx: number; vy: number; vz: number; age: number; life: number; size: number; color: THREE.Color; look: PuffLook; turn: number }

function copyPuffs(from: Puff[], to: Puff[]): Puff[] {
  to.length = from.length;
  for (let i = 0; i < from.length; i++) {
    const p = from[i]; let q = to[i];
    if (!q) q = to[i] = { ...p, color: p.color.clone() };
    else { q.x = p.x; q.y = p.y; q.z = p.z; q.vx = p.vx; q.vy = p.vy; q.vz = p.vz; q.age = p.age; q.life = p.life; q.size = p.size; q.color.copy(p.color); q.look = p.look; q.turn = p.turn; }
  }
  return to;
}

// A puff's edge at `age`: it swells to 2.32 times its size over the first 60% of its life, then
// shrinks away.
export function puffScale(age: number, life: number, size: number) {
  const k = age / life;
  return size * (k < 0.6 ? 1 + k * 2.2 : (1 + 0.6 * 2.2) * (1 - (k - 0.6) / 0.4));
}

// A cloud a unit across, four round lumps, within the cube a plain puff fills.
function cloudGeometry() {
  const lumps: [number, number, number, number][] = [[0, -0.02, 0, 0.3], [-0.24, -0.12, 0.06, 0.2], [0.24, -0.1, -0.05, 0.22], [0.04, 0.2, 0.02, 0.22]];
  const pos: number[] = [], nrm: number[] = [];
  for (const [x, y, z, r] of lumps) {
    const g = new THREE.IcosahedronGeometry(r, 1), P = g.getAttribute("position"), N = g.getAttribute("normal");
    for (let i = 0; i < P.count; i++) { pos.push(P.getX(i) + x, P.getY(i) + y, P.getZ(i) + z); nrm.push(N.getX(i), N.getY(i), N.getZ(i)); }
    g.dispose();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3));
  return g;
}

// A lump of clay about as big as a cloud: a ball with smaller ones pressed onto it and two thumb dents. Each row is a
// direction, how far the surface stands out there (less than 0 for a dent) and how narrow that is. It has the colours and
// the tag (aAux) that the material it is drawn with in Kneadham asks for (longday.ts).
const CLAY_LUMPS = [[0.9, 0.35, 0.2, 0.17, 7], [-0.7, 0.5, 0.5, 0.15, 8], [-0.2, 0.1, -1, 0.16, 7], [0.1, 1, -0.2, 0.12, 9], [-0.5, -0.7, -0.4, 0.1, 9], [0.35, 0.25, 0.9, -0.12, 14], [-0.85, -0.1, -0.35, -0.1, 14]];
function clayPuffGeometry() {
  const g = new THREE.IcosahedronGeometry(1, 3), P = g.getAttribute("position"), N = g.getAttribute("normal"), d = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const lumps = CLAY_LUMPS.map(([x, y, z, out, narrow]) => ({ at: new THREE.Vector3(x, y, z).normalize(), out, narrow }));
  const press = (v: THREE.Vector3) => { v.normalize(); let r = 0.36; for (const l of lumps) r += l.out * Math.exp(l.narrow * (v.dot(l.at) - 1)); return v.multiplyScalar(r); };
  for (let i = 0; i < P.count; i++) {
    d.fromBufferAttribute(P, i).normalize();
    a.set(-d.y, d.x, 0); if (a.lengthSq() < 0.01) a.set(0, -d.z, d.y);
    a.normalize(); b.crossVectors(d, a).multiplyScalar(0.02).add(d); a.multiplyScalar(0.02).add(d);
    c.copy(d); press(c); press(a).sub(c); press(b).sub(c); a.cross(b).normalize();
    P.setXYZ(i, c.x, c.y, c.z); N.setXYZ(i, a.x, a.y, a.z);
  }
  g.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(P.count * 3).fill(1), 3));
  g.setAttribute("aAux", new THREE.Float32BufferAttribute(new Float32Array(P.count * 3), 3));
  return g;
}
const CLAY_POSES = 10;   // a second: a lump of clay is posed anew this often, as if by hand between two pictures

export class PuffSystem {
  readonly mesh: THREE.InstancedMesh;
  readonly clouds: THREE.InstancedMesh;
  readonly clay: THREE.InstancedMesh;
  private puffs: Puff[] = [];
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private v = new THREE.Vector3();
  private s = new THREE.Vector3();
  constructor(parent: THREE.Object3D, private max = 64) {
    const mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    applyLampLight(mat);
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, max);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false; // instances move freely; the bounding sphere would go stale
    this.mesh.setColorAt(0, new THREE.Color(1, 1, 1));
    this.clouds = new THREE.InstancedMesh(cloudGeometry(), mat, max);
    this.clouds.count = 0;
    this.clouds.frustumCulled = false;
    this.clouds.setColorAt(0, new THREE.Color(1, 1, 1));
    this.clay = new THREE.InstancedMesh(clayPuffGeometry(), mat, max);
    this.clay.count = 0;
    this.clay.frustumCulled = false;
    this.clay.setColorAt(0, new THREE.Color(1, 1, 1));
    parent.add(this.mesh, this.clouds, this.clay);
  }
  from: THREE.Matrix4 | null = null;   // what moves each puff as it leaves, where a marvel draws the truck elsewhere than it stands (marvel-runner.ts)
  emit(at: THREE.Vector3, vel: THREE.Vector3, color: number, size = 0.35, life = 1.6, look: PuffLook = "cube", turn = 0) {
    if (this.from) { const k = this.from.getMaxScaleOnAxis(), v = vel.length(); at.applyMatrix4(this.from); vel.transformDirection(this.from).multiplyScalar(k * v); size *= k; }
    if (this.puffs.length >= this.max) this.puffs.shift();
    this.puffs.push({ x: at.x, y: at.y, z: at.z, vx: vel.x, vy: vel.y, vz: vel.z, age: 0, life, size, color: new THREE.Color(color), look, turn });
  }
  // Saved puffs (`into`: an earlier save, its records filled again in place), and back: into the
  // puffs' own records where there are enough.
  save(into?: Puff[]): Puff[] { return copyPuffs(this.puffs, into ?? []); }
  load(s: Puff[]) { copyPuffs(s, this.puffs); this.update(0); }
  clear() { this.puffs.length = 0; this.mesh.count = this.clouds.count = this.clay.count = 0; }
  rebase(dx: number, dz: number) { for (const p of this.puffs) { p.x += dx; p.z += dz; } }
  update(dt: number) {
    let n = 0;
    for (let i = this.puffs.length - 1; i >= 0; i--) {
      const p = this.puffs[i];
      p.age += dt;
      if (p.age >= p.life) { this.puffs.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      const drag = Math.pow(0.96, dt * 60); p.vx *= drag; p.vz *= drag;
    }
    let c = 0, l = 0;
    for (const p of this.puffs) {
      const k = Math.max(puffScale(p.age, p.life, p.size), 0.001), clay = p.look === "clay", M = clay ? this.clay : p.look === "cloud" ? this.clouds : this.mesh, i = clay ? l++ : p.look === "cloud" ? c++ : n++;
      // (A cloud squashes and stretches as it goes, and turns a little. A lump of clay does both by poses.)
      const at = clay ? Math.floor(p.age * CLAY_POSES) / CLAY_POSES : p.age, w = p.look === "cube" ? 0 : (clay ? 0.09 : 0.12) * Math.sin(at * 13);
      if (p.look === "cube") this.q.identity(); else this.q.setFromAxisAngle(clay ? this.v.set(0.48, 0.8, 0.36) : this.v.set(0, 1, 0), p.turn + at * 1.5);
      this.m.compose(this.v.set(p.x, p.y, p.z), this.q, this.s.set(k * (1 + w), k * (1 - w), k * (1 + w)));
      M.setMatrixAt(i, this.m);
      M.setColorAt(i, p.color);
    }
    for (const [M, count] of [[this.mesh, n], [this.clouds, c], [this.clay, l]] as const) {
      M.count = count; markInstances(M);
    }
  }
}
