// Smoke, steam and spray that hang about a city's landmarks: round puffs that rise from each source,
// swell and lean off with the wind. Steelton's blast furnace smokes, and a city with a dressing of its
// own gives its sources (citydress.ts CityDress.smoke). A puff's place is a function of the time, so a
// scrubbed frame shows the same smoke. One instanced mesh holds every puff, in the exhaust puffs'
// material (puffs.ts), so it costs one draw call, and none where no source is near. A puff is one
// plain ball, a quarter of an exhaust puff's triangles.
import * as THREE from "three@0.187.0";
import type { CityPlan } from "./cityplan.ts";
import { hash2 } from "./rng.ts";
import { markInstances } from "./geom.ts";
import { CITY_DRESS } from "./citydress.ts";
import { FURNACE_SMOKE } from "./city-brick/steelton-landmark-blast-furnace.ts";

// A source: where it rises from in the world, a puff's size (m, as it leaves) and colour, and how it
// moves. Smoke climbs and leans off along +x for 13 s. Steam is gone in 5 s, close over its vent.
// Spray is thrown up and falls back within 2 s, as under a mill wheel or a fountain.
export interface SmokeSource { x: number; y: number; z: number; size: number; c: number; kind?: "smoke" | "steam" | "spray" }
const SMOKE_KINDS = {   // s a puff lasts, m/s up, m/s along +x, how far it swells
  smoke: { life: 13, rise: 1.9, wind: 1.7, swell: 5 },
  steam: { life: 5, rise: 1.5, wind: 0.8, swell: 3 },
  spray: { life: 1.8, rise: 0, wind: 0, swell: 1.2 },
};
const SMOKE_PUFFS = 22, SMOKE_SOURCES = 8;   // puffs a source, and how many sources are drawn at once, the nearest
const SMOKE_REACH = 330;   // m from the truck within which it is drawn

export class StackSmoke {
  private mesh: THREE.InstancedMesh;
  private plan: CityPlan | null = null;
  private from: SmokeSource[] = [];
  private shown: number[] = [];   // (the sources drawn this frame, as places in `from`)
  private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private v = new THREE.Vector3(); private s = new THREE.Vector3(); private up = new THREE.Vector3(0, 1, 0);
  constructor(world: THREE.Object3D, like: THREE.InstancedMesh) {
    this.mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.42, 1), like.material, SMOKE_PUFFS * SMOKE_SOURCES);
    this.mesh.setColorAt(0, new THREE.Color(1, 1, 1));
    this.mesh.count = 0; this.mesh.visible = false; this.mesh.frustumCulled = false;
    world.add(this.mesh);
  }
  update(time: number, plan: CityPlan, x: number, z: number) {
    if (plan !== this.plan) {
      this.plan = plan; this.from = CITY_DRESS[plan.style.city ?? ""]?.smoke?.(plan) ?? [];
      if (plan.contents) for (const rs of plan.contents.blocks.values()) for (const r of rs) if (r.k === "blastFurnace" && r.at) for (const [fx, y, fz, size, c] of FURNACE_SMOKE) this.from.push({ x: r.at[0] + fx, y, z: r.at[1] + fz, size, c });
      this.shown = [];
    }
    const d = (k: number) => Math.hypot(this.from[k].x - x, this.from[k].z - z);
    let near = this.from.map((_, k) => k).filter((k) => d(k) < SMOKE_REACH);
    if (near.length > SMOKE_SOURCES) near = near.sort((a, b) => d(a) - d(b)).slice(0, SMOKE_SOURCES).sort((a, b) => a - b);
    this.mesh.visible = near.length > 0; this.mesh.count = near.length * SMOKE_PUFFS;
    if (near.length && near.join() !== this.shown.join()) {
      const c = new THREE.Color();
      near.forEach((f, k) => { for (let i = 0; i < SMOKE_PUFFS; i++) this.mesh.setColorAt(k * SMOKE_PUFFS + i, c.setHex(this.from[f].c).multiplyScalar(0.86 + 0.14 * hash2(i, f, 0x5e, 1))); });
    }
    this.shown = near;
    near.forEach((f, k) => {
      const { x: sx, y: sy, z: sz, size, kind } = this.from[f], K = SMOKE_KINDS[kind ?? "smoke"];
      for (let i = 0; i < SMOKE_PUFFS; i++) {
        const n = time / K.life + i / SMOKE_PUFFS, u = n - Math.floor(n), age = u * K.life, h = hash2(i, Math.floor(n), 0x5e, f) - 0.5;
        const edge = size * (1.2 + K.swell * u) * (u < 0.65 ? 1 : 1 - (u - 0.65) / 0.35);
        if (kind === "spray") { const a = hash2(i, Math.floor(n), 0x5f, f) * 6.283, r = size * 3 * u * (h + 0.5); this.v.set(sx + Math.cos(a) * r, sy + size * 5 * u * (1 - u), sz + Math.sin(a) * r); }
        else this.v.set(sx + K.wind * age * (0.4 + 0.6 * u) + h * 2 * u, sy + K.rise * age * (1 - 0.35 * u), sz + h * 5 * u);
        this.mesh.setMatrixAt(k * SMOKE_PUFFS + i, this.m.compose(this.v, this.q.setFromAxisAngle(this.up, h * 6 + age * 0.1), this.s.setScalar(Math.max(0.001, edge))));
      }
    });
    markInstances(this.mesh);
  }
}
