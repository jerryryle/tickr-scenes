// A city's own large moving things (docs/long-day-cities.md, "A city's own dressing"): trains on a
// trestle, a Ferris wheel, boats, gulls, a mill wheel, and beams of light after dark. A city lists
// them (citydress.ts CityDress.movers), each a shape and a pose that is a pure function of journey
// time, so a scrubbed frame shows the same thing.
//
// They cost two draw calls at most. One BatchedMesh holds every solid mover in one short material,
// and a second holds the beams, drawn in the backdrop's pass (backdrop.ts) as Futura's searchlights
// are, so that a beam shows over the roofs. A copy beyond its reach, or that its pose hides, or out of
// the frame is not drawn, and a batch with nothing near makes no call. The city's landmark that shows
// from all over town (CityDress.far) is here too, a third call in a city that has one.
import * as THREE from "three@0.187.0";
import { applyLampGlow } from "./atmosphere.ts";
import { CITY_DRESS } from "./citydress.ts";
import type { CityPlan } from "./cityplan.ts";
import { applyExactFog } from "./engine.ts";
import { Batch } from "./geom.ts";
import { NIGHT_GLOW } from "./nightlight.ts";

// Where a copy is: its origin in the world, turned by `roll` about its own x, then `pitch` about z,
// then `yaw` about y (a heading, as a vehicle's: +x goes to (cos yaw, -sin yaw)), and its scale.
// A pose starts each frame at 0, scale 1 and shown.
export interface MoverPose { x: number; y: number; z: number; yaw: number; pitch: number; roll: number; scale: number; show: boolean }
export interface CityMover {
  // Its shape about its own origin, facing +x. The tags that work on it are aux.z -1 (plain), -2 (a
  // warm lamp after dark), -3 and -4 (head and tail lamps) and -6 (its own colour after dark). A beam's
  // colours are light added to the sky, so black is nothing.
  draw(b: Batch): void;
  n?: number;                                        // copies (1 when not given)
  pose(t: number, i: number, p: MoverPose): void;    // copy i at journey time t (s)
  reach?: number;                                    // m from the camera to its origin within which it is drawn (MOVER_REACH; a beam's, anywhere)
  beam?: boolean;                                    // drawn as light, only after dark
}
export const MOVER_REACH = 230;   // m: past the streamed city's fogged edge

// The solid movers' material: the plain shading of vehicles, without the streetlight that falls on
// them, which keeps it short (a program's first draw costs by its length: docs/board-performance.md).
function moverMaterial() {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  applyLampGlow(m);
  const prev = m.onBeforeCompile.bind(m), prevKey = m.customProgramCacheKey.bind(m);
  m.onBeforeCompile = (shader, renderer) => {
    prev(shader, renderer);
    shader.uniforms.uNight = NIGHT_GLOW;
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uNight;")
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
  if (vLampTag < -5.5) totalEmissiveRadiance += uNight * diffuseColor.rgb;
  else if (vLampTag < -1.5 && vLampTag > -2.5) totalEmissiveRadiance += uNight * vec3(1.0, 0.86, 0.55) * 1.3;`);
  };
  m.customProgramCacheKey = () => prevKey() + "|mover-v1";
  applyExactFog(m);
  return m;
}

// One batch of movers: each one's shape once, and an instance for each copy.
interface MoverBatch { mesh: THREE.BatchedMesh; items: { m: CityMover; ids: number[] }[] }

export class CityMovers {
  private readonly solid = moverMaterial();
  private readonly light = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide, forceSinglePass: true });
  private plan: CityPlan | null = null;
  private queue: CityMover[] = [];        // (shapes still to be drawn, one a frame)
  private shapes = new Map<CityMover, THREE.BufferGeometry>();
  private batches: MoverBatch[] = [];
  private far: THREE.Mesh | null = null; private farDue = false;
  private readonly pose: MoverPose = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, scale: 1, show: true };
  private readonly mat = new THREE.Matrix4(); private readonly q = new THREE.Quaternion(); private readonly e = new THREE.Euler(0, 0, 0, "YZX"); private readonly v = new THREE.Vector3(); private readonly s = new THREE.Vector3();
  exact = false;   // (a scrubbed frame shows the movers the played one does: every shape drawn at once)

  // `farMat`: the backdrop's material, which the atmosphere tints.
  constructor(private readonly world: THREE.Object3D, private readonly back: THREE.Object3D, private readonly farMat: THREE.Material) {}

  // Both materials' programs, made on a speck at the start, so the first city with movers stalls no
  // frame (geom.ts keepWarm).
  warm(parent: THREE.Object3D) {
    for (const [mat, to] of [[this.solid, parent], [this.light, this.back]] as const) {
      const b = new Batch(); b.aux.set(0, 0, -6); b.box(0, 0, 0, 1, 1, 1, 0x000000);
      const m = this.batchOf([b.build(mat)!.geometry], mat);
      m.setMatrixAt(m.addInstance(0), this.mat.makeScale(1e-3, 1e-3, 1e-3).setPosition(0, -60, 0));
      m.onAfterRender = () => { m.visible = false; };
      to.add(m);
    }
  }
  private batchOf(shapes: THREE.BufferGeometry[], mat: THREE.Material, copies = shapes.length) {
    const m = new THREE.BatchedMesh(copies, shapes.reduce((a, g) => a + g.getAttribute("position").count, 0), 0, mat);
    m.sortObjects = false; m.frustumCulled = false;   // (each copy is culled on its own)
    for (const g of shapes) m.addGeometry(g);
    return m;
  }
  // A mover's shape. (Every shape of a batch holds the same attributes, so a shape with no tag is
  // given plain ones.)
  private shapeOf(m: CityMover): THREE.BufferGeometry {
    const b = new Batch(); m.draw(b);
    const g = b.build(this.solid)?.geometry;
    if (!g) throw new Error("a mover draws nothing");
    if (!g.getAttribute("aAux")) { const a = new Float32Array(g.getAttribute("position").count * 3); for (let i = 2; i < a.length; i += 3) a[i] = -1; g.setAttribute("aAux", new THREE.BufferAttribute(a, 3)); }
    return g;
  }
  private clear() {
    for (const b of this.batches) { b.mesh.removeFromParent(); b.mesh.dispose(); }
    for (const g of this.shapes.values()) g.dispose();
    if (this.far) { this.far.removeFromParent(); this.far.geometry.dispose(); this.far = null; }
    this.batches = []; this.shapes.clear();
  }
  // The city's batches, once every shape is drawn.
  private gather(all: CityMover[]) {
    for (const beam of [false, true]) {
      const ms = all.filter((m) => !!m.beam === beam);
      if (!ms.length) continue;
      const mesh = this.batchOf(ms.map((m) => this.shapes.get(m)!), beam ? this.light : this.solid, ms.reduce((a, m) => a + (m.n ?? 1), 0));
      this.batches.push({ mesh, items: ms.map((m, k) => ({ m, ids: Array.from({ length: m.n ?? 1 }, () => mesh.addInstance(k)) })) });
      (beam ? this.back : this.world).add(mesh);
    }
    for (const g of this.shapes.values()) g.dispose();
    this.shapes.clear();
  }
  private movers: CityMover[] = [];

  // The plan's movers at journey time t, seen from `cam`. `presence` is how far the town's skyline
  // stands (Backdrop.setPresence), by which its far landmark rises.
  update(t: number, plan: CityPlan, cam: THREE.Vector3, presence: number) {
    const D = CITY_DRESS[plan.style.city ?? ""];
    if (plan !== this.plan) {
      this.plan = plan; this.clear();
      this.movers = D?.movers?.(plan) ?? []; this.queue = [...this.movers]; this.farDue = !!D?.far;
    }
    if (this.queue.length) {
      do { const m = this.queue.shift()!; this.shapes.set(m, this.shapeOf(m)); } while (this.exact && this.queue.length);
      if (!this.queue.length) this.gather(this.movers);
    } else if (this.farDue) {
      this.farDue = false;
      const b = new Batch(); D!.far!(b, plan); this.far = b.build(this.farMat);
      if (this.far) { this.far.frustumCulled = false; this.back.add(this.far); }
    }
    this.world.localToWorld(this.v.set(0, 0, 0));
    const ox = this.v.x, oz = this.v.z;
    if (this.far) { this.far.position.set(ox - cam.x, 0, oz - cam.z); this.far.scale.y = Math.max(0.001, presence); this.far.visible = presence > 0.01; }
    const night = NIGHT_GLOW.value, p = this.pose;
    this.light.opacity = night;
    for (const { mesh, items } of this.batches) {
      const beams = mesh.material === this.light;
      let any = false;
      if (!beams || night > 0.02) for (const { m, ids } of items) {
        const reach = m.reach ?? (beams ? Infinity : MOVER_REACH);
        for (let i = 0; i < ids.length; i++) {
          p.x = p.y = p.z = p.yaw = p.pitch = p.roll = 0; p.scale = 1; p.show = true;
          m.pose(t, i, p);
          const on = p.show && Math.hypot(p.x + ox - cam.x, p.z + oz - cam.z) < reach;
          mesh.setVisibleAt(ids[i], on);
          if (!on) continue;
          any = true;
          this.q.setFromEuler(this.e.set(p.roll, p.yaw, p.pitch));
          mesh.setMatrixAt(ids[i], this.mat.compose(beams ? this.v.set(p.x + ox - cam.x, p.y, p.z + oz - cam.z) : this.v.set(p.x, p.y, p.z), this.q, this.s.setScalar(p.scale)));
        }
      }
      mesh.visible = any;
    }
  }

  // The middle and radius of each copy drawn this frame, seen from `cam`, for tools/glance.ts.
  drawn(cam: THREE.Vector3, each: (x: number, y: number, z: number, r: number) => void) {
    const sp = new THREE.Sphere();
    for (const { mesh, items } of this.batches) if (mesh.visible) items.forEach(({ ids }, k) => {
      for (const id of ids) if (mesh.getVisibleAt(id)) { mesh.getMatrixAt(id, this.mat); mesh.getBoundingSphereAt(k, sp); sp.applyMatrix4(this.mat); const o = mesh.material === this.light ? 1 : 0; each(sp.center.x + o * cam.x, sp.center.y, sp.center.z + o * cam.z, sp.radius); }
    });
  }
}

// A point going along a path of straight legs at `v` m/s, for a pose: where it is at distance s from
// its start, the path joined back to its start when `loop` (else it stops at either end).
export class MoverPath {
  private readonly cum = [0];
  constructor(private readonly pts: [number, number][], readonly loop = false) {
    if (loop) this.pts = [...pts, pts[0]];
    for (let i = 1; i < this.pts.length; i++) this.cum.push(this.cum[i - 1] + Math.hypot(this.pts[i][0] - this.pts[i - 1][0], this.pts[i][1] - this.pts[i - 1][1]));
  }
  get length() { return this.cum[this.cum.length - 1]; }
  at(s: number, p: MoverPose) {
    const L = this.length;
    s = this.loop ? ((s % L) + L) % L : Math.min(L, Math.max(0, s));
    let i = 1; while (i < this.cum.length - 1 && this.cum[i] < s) i++;
    const [ax, az] = this.pts[i - 1], [bx, bz] = this.pts[i], l = this.cum[i] - this.cum[i - 1] || 1, u = (s - this.cum[i - 1]) / l;
    p.x = ax + (bx - ax) * u; p.z = az + (bz - az) * u; p.yaw = Math.atan2(-(bz - az), bx - ax);
  }
}
// A beam of light from its lamp at the origin up +y, fading along its length: a CityMover's draw.
export function moverBeam(b: Batch, len: number, r0: number, r1: number, c: number, seg = 14) {
  const dim = (k: number) => new THREE.Color(c).multiplyScalar(k);
  const near = dim(0.45).getHex(), far = dim(0.01).getHex();
  for (let i = 0; i < seg; i++) {
    const a = i / seg * Math.PI * 2, d = (i + 1) / seg * Math.PI * 2, P = (an: number, r: number, y: number) => [Math.cos(an) * r, y, Math.sin(an) * r] as const;
    b.fade(P(a, r0, 0), P(d, r0, 0), P(d, r1, len), P(a, r1, len), near, far);
  }
}
