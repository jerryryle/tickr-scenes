// The smoke over a city's landmark stacks: round puffs that rise from each, swell and lean off with
// the wind. A puff's place is a function of the time, so a scrubbed frame shows the same smoke. One
// instanced mesh holds every puff, in the exhaust puffs' material (puffs.ts), so it costs one draw
// call, and none where no stack is near. A puff is one plain ball, a quarter of an exhaust puff's
// triangles.
import * as THREE from "three@0.187.0";
import type { CityPlan } from "./cityplan.ts";
import { hash2 } from "./rng.ts";
import { markInstances } from "./geom.ts";
import { FURNACE_SMOKE } from "./city-brick/steelton-landmark-blast-furnace.ts";

const SMOKE_PUFFS = 22, SMOKE_LIFE = 13, SMOKE_RISE = 1.9, SMOKE_WIND = 1.7;   // puffs a stack, s, m/s up, m/s along +x
const SMOKE_REACH = 330;   // m from the truck within which it is drawn

export class StackSmoke {
  private mesh: THREE.InstancedMesh;
  private plan: CityPlan | null = null;
  private from: [number, number, number, number, number][] = [];   // (world x, y, z, a puff's size, its colour)
  private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private v = new THREE.Vector3(); private s = new THREE.Vector3(); private up = new THREE.Vector3(0, 1, 0);
  constructor(world: THREE.Object3D, like: THREE.InstancedMesh) {
    this.mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.42, 1), like.material, SMOKE_PUFFS * 4);
    this.mesh.setColorAt(0, new THREE.Color(1, 1, 1));
    this.mesh.count = 0; this.mesh.visible = false; this.mesh.frustumCulled = false;
    world.add(this.mesh);
  }
  update(time: number, plan: CityPlan, x: number, z: number) {
    if (plan !== this.plan) {
      this.plan = plan; this.from = [];
      if (plan.contents) for (const rs of plan.contents.blocks.values()) for (const r of rs) if (r.k === "blastFurnace" && r.at) for (const [fx, y, fz, size, c] of FURNACE_SMOKE) this.from.push([r.at[0] + fx, y, r.at[1] + fz, size, c]);
      const c = new THREE.Color();
      this.from.forEach((f, k) => { for (let i = 0; i < SMOKE_PUFFS; i++) this.mesh.setColorAt(k * SMOKE_PUFFS + i, c.setHex(f[4]).multiplyScalar(0.86 + 0.14 * hash2(i, k, 0x5e, 1))); });
      if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    }
    const near = this.from.length > 0 && Math.hypot(this.from[0][0] - x, this.from[0][2] - z) < SMOKE_REACH;
    this.mesh.visible = near; this.mesh.count = near ? this.from.length * SMOKE_PUFFS : 0;
    if (!near) return;
    this.from.forEach(([sx, sy, sz, size], k) => {
      for (let i = 0; i < SMOKE_PUFFS; i++) {
        const n = time / SMOKE_LIFE + i / SMOKE_PUFFS, u = n - Math.floor(n), age = u * SMOKE_LIFE, h = hash2(i, Math.floor(n), 0x5e, k) - 0.5;
        const edge = size * (1.2 + 5 * u) * (u < 0.65 ? 1 : 1 - (u - 0.65) / 0.35);
        this.v.set(sx + SMOKE_WIND * age * (0.4 + 0.6 * u) + h * 2 * u, sy + SMOKE_RISE * age * (1 - 0.35 * u), sz + h * 5 * u);
        this.mesh.setMatrixAt(k * SMOKE_PUFFS + i, this.m.compose(this.v, this.q.setFromAxisAngle(this.up, h * 6 + age * 0.1), this.s.setScalar(Math.max(0.001, edge))));
      }
    });
    markInstances(this.mesh);
  }
}
