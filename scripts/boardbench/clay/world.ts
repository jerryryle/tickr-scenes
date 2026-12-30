// The city every version draws: a street of 16 blocks that closes into a ring round the camera, so
// the truck can drive for ever. What is static is merged by block, side and row, in a near and a
// far model; cars, people, trees and lamps are instances, chosen near or far one by one. All of it
// is a function of the pose's time, so any moment draws the same in every version.
import * as THREE from "three";
import { domeBox, HEAD_LIGHTS, HEAD_Y, LAMP_SITES, LAMPS_ON, M, updateHeadDirs, updateLampLights } from "./lamps.ts";
import { lodGeometry, merge, type Lod, type Model, type Placed } from "./pack.ts";

export const PITCH = 13, BLOCKS = 16, LENGTH = PITCH * BLOCKS;   // clay units: 1 is 5 m
const HALF = 5.1;                       // half the length of a block's pavement; the cross street is the rest
const ROAD = 1.25, WALK = 2.15, FRONT = 2.2, KERB = 0.09;
const KINDS = 4;                        // different blocks, repeated round the ring
const TRUCK_SPEED = 1.7;
const TRUCK_LANE = 0.6;
const LAMP_HEAD = [0.34, 1.24];          // a lamp's head from its foot: out and up
export const VIEW = 75;                 // how far a block is drawn; the fog is full before it

export type View = { pos: THREE.Vector3; at: THREE.Vector3; fov: number };
export type CameraName = "wide" | "close" | "crossing" | "travel";

const rng = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const mod = (a: number, b: number) => ((a % b) + b) % b;
const place = (x: number, y: number, z: number, yaw = 0, s = 1) => new THREE.Matrix4().makeRotationY(yaw).scale(new THREE.Vector3(s, s, s)).setPosition(x, y, z);
function bumps(x: number, y: number, z = 0) {   // (a cheap smooth lump field for what is built here, -1 to 1)
  return (Math.sin(x * 3.1 + Math.sin(z * 2.3 + 1) * 1.7) * Math.sin(z * 2.7 + y * 3.3 + Math.sin(x * 1.9) * 1.3) + 0.6 * Math.sin(x * 7.3 + z * 5.1) * Math.sin(z * 8.3 - x * 2.2 + y * 6)) / 1.6;
}

// A sheet of clay over x0..x1 by the lines of z: heights and colours from functions, normals from the heights.
function sheet(xs: number[], zs: number[], height: (x: number, z: number) => number, colour: (x: number, z: number) => number[]): Lod {
  const nx = xs.length, nz = zs.length, p = new Float32Array(nx * nz * 3), n = new Int8Array(nx * nz * 4), c = new Uint8Array(nx * nz * 4), idx: number[] = [];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const o = j * nx + i, x = xs[i], z = zs[j], e = 0.05;
    p.set([x, height(x, z), z], o * 3);
    const v = new THREE.Vector3(height(x - e, z) - height(x + e, z), 2 * e, height(x, z - e) - height(x, z + e)).normalize();
    n.set([v.x * 127, v.y * 127, v.z * 127, 0], o * 4);
    c.set([...colour(x, z).map((k) => Math.min(255, k * 255)), 0], o * 4);
    if (i && j) { const a = o - nx - 1; idx.push(a, o - 1, a + 1, a + 1, o - 1, o); }
  }
  return { verts: nx * nz, tris: idx.length / 3, p, n, c, i: new Uint32Array(idx) };
}
const steps = (a: number, b: number, d: number) => { const k = Math.max(1, Math.round((b - a) / d)); return Array.from({ length: k + 1 }, (_, i) => a + ((b - a) * i) / k); };

// A lump: a ball pressed to a size, for the road's markings, the kerbs and the clouds.
function lump(sx: number, sy: number, sz: number, col: number[], detail: number, square = 1): Lod {
  const g = new THREE.SphereGeometry(1, detail * 2, detail), sp = g.attributes.position.array, nv = sp.length / 3;
  const p = new Float32Array(nv * 3), n = new Int8Array(nv * 4), c = new Uint8Array(nv * 4);
  for (let k = 0; k < nv; k++) {
    const q = [sp[k * 3], sp[k * 3 + 1], sp[k * 3 + 2]].map((v) => Math.sign(v) * Math.abs(v) ** (1 / square));
    p.set([q[0] * sx, q[1] * sy, q[2] * sz], k * 3);
    const v = new THREE.Vector3(q[0] / sx, q[1] / sy, q[2] / sz).normalize();
    n.set([v.x * 127, v.y * 127, v.z * 127, 0], k * 4);
    c.set([col[0] * 255, col[1] * 255, col[2] * 255, 0], k * 4);
  }
  return { verts: nv, tris: g.index!.count / 3, p, n, c, i: new Uint32Array(g.index!.array) };
}

// How far trees, lamps and the like, and cars and people, are drawn with their near models, in clay units. Nearer than
// this the change to the far models can be seen.
const NEAR_ITEMS = 16, NEAR_MOVERS = 12;
type Chunk = { near: THREE.Mesh; far: THREE.Mesh; block: number; tris: [number, number]; r: number; c: THREE.Vector3 };
type Item = { model: Model; x: number; z: number; yaw: number; s: number; y: number };

// One model at one level of detail, drawn as instances: refilled at each pose with what is in view.
class Batch {
  mesh: THREE.InstancedMesh; tris: number;
  constructor(lod: Lod, mat: THREE.Material, readonly cap: number) {
    this.mesh = new THREE.InstancedMesh(lodGeometry(lod), mat, cap);
    this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.count = 0; this.tris = lod.tris;
    this.mesh.castShadow = this.mesh.receiveShadow = true;
  }
  push(m: THREE.Matrix4) { if (this.mesh.count < this.cap) this.mesh.setMatrixAt(this.mesh.count++, m); }
  done() {
    const a = this.mesh.instanceMatrix; this.mesh.visible = this.mesh.count > 0;
    if (this.mesh.count) { a.clearUpdateRanges(); a.addUpdateRange(0, this.mesh.count * 16); a.needsUpdate = true; }
  }
}

export class World {
  group = new THREE.Group();
  statics: THREE.Mesh[] = [];
  lodDist = 15;                 // a block's side nearer than this is drawn with its near models
  reach = VIEW;
  crowd = 14;                   // people on the pavements round the truck
  tris = 0;                     // what the last pose put in view
  private chunks: Chunk[] = [];
  private batches = new Map<string, [Batch, Batch]>();   // (by model; parts of one geometry share their batches)
  private pools = new Set<Batch>();
  private items: Item[][] = [];             // the standing instances of each kind of block
  private frustum = new THREE.Frustum();
  private tmp = new THREE.Matrix4();
  sun: THREE.Vector3 | null = null;         // towards the sun, when it casts shadows
  private fall = new THREE.Sphere();
  private people: Model[]; private cars: Model[]; private truck: Model;
  private truckMeshes: { mesh: THREE.Mesh; at: number[]; name: string; size: number[] }[] = [];
  private clouds: THREE.Mesh[] = [];
  private landmark: Chunk | null = null;
  private heads: number[][] = [];           // the lamp heads of each kind of block
  private lampRoot = new THREE.Object3D();  // the blocks as Long Day's lamps know them, in metres
  private drawn: number[] = [];             // the cars of the last pose: x, z, heading and half length
  private truckAt = new THREE.Vector3();

  // `sideLamps` stands four more lamps a block along the cross streets, so that 32 are near the truck.
  constructor(private pack: Map<string, Model>, stat: THREE.Material, inst: THREE.Material, sideLamps = false) {
    const all = [...pack.values()].filter((m) => !m.name.includes("."));
    const tag = (t: string) => all.filter((m) => m.tags.includes(t));
    this.people = tag("person");
    const vehicles = tag("vehicle");
    this.truck = vehicles.find((m) => /truck|van/.test(m.name)) ?? vehicles[0];
    this.cars = vehicles.filter((m) => m !== this.truck);
    const buildings = tag("building").sort((a, b) => a.size[1] - b.size[1]), street = tag("street").filter((m) => !/^(road|pavement|kerb|cloud)$/.test(m.name));
    const lampModel = street.find((m) => /lamp|light/.test(m.name)), trees = street.filter((m) => /tree|bush|shrub/.test(m.name));
    const small = street.filter((m) => m !== lampModel && !trees.includes(m));

    const kinds: THREE.BufferGeometry[][][] = [];     // kind -> chunk -> [near, far]
    for (let k = 0; k < KINDS; k++) {
      const r = rng(1234 + k * 977), chunks: THREE.BufferGeometry[][] = [], items: Item[] = [];
      const lamps: number[][] = [];
      for (const side of [-1, 1]) for (const x of [-4.2, 0, 4.2]) {
        lamps.push([x, 1.2, side * (ROAD + 0.35)]);
        if (lampModel) items.push({ model: lampModel, x, z: side * (ROAD + 0.2), yaw: side < 0 ? 0 : Math.PI, s: 1, y: KERB });
      }
      if (sideLamps) for (const side of [-1, 1]) for (const [x, z] of [[-HALF - 0.1, 3.6], [HALF + 0.1, 5.2]]) {
        lamps.push([x + Math.sign(x) * 0.34, 1.2, side * z]);
        if (lampModel) items.push({ model: lampModel, x, z: side * z, yaw: x > 0 ? 0 : Math.PI, s: 1, y: 0 });
      }
      for (const side of [-1, 1]) {
        for (const x of [-3, -1.5, 1.4, 2.8]) {
          if (trees.length && r() < 0.72) items.push({ model: trees[Math.floor(r() * trees.length)], x: x + (r() - 0.5) * 0.3, z: side * (ROAD + 0.28), yaw: r() * 6.28, s: 0.85 + r() * 0.3, y: KERB });
          else if (small.length) items.push({ model: small[Math.floor(r() * small.length)], x, z: side * (ROAD + 0.25), yaw: side < 0 ? 0 : Math.PI, s: 1, y: KERB });
        }
        // the front row, then a taller row behind it
        let depth = 0;
        for (const row of [0, 1]) {
          const pool = row ? buildings.slice(Math.floor(buildings.length * 0.4)) : buildings, line: { m: Model; w: number }[] = [];
          let used = 0, last: Model | null = null;
          for (let tries = 0; tries < 40; tries++) {
            const m = pool[Math.floor(r() * pool.length)], w = m.size[0];
            if (m === last || used + w > HALF * 2) continue;
            line.push({ m, w }); used += w; last = m;
          }
          const gap = (HALF * 2 - used) / Math.max(1, line.length);
          const near: Placed[] = [], far: Placed[] = [];
          let x = -HALF + gap / 2, deep = 0;
          for (const { m, w } of line) {
            const z = side * (FRONT + (row ? depth + 0.5 : 0) + m.size[2] / 2);
            const mat = place(x + w / 2, KERB * 0.8, z, (side < 0 ? 0 : Math.PI) + (r() - 0.5) * 0.03);
            const tint = [0.92 + r() * 0.16, 0.92 + r() * 0.16, 0.92 + r() * 0.16];
            near.push({ lod: m.lods[0], m: mat, tint }); far.push({ lod: m.lods[1] ?? m.lods[0], m: mat, tint });
            x += w + gap; deep = Math.max(deep, m.size[2]);
          }
          depth = Math.max(depth, deep);
          // a row is two chunks, so that a block beside the camera is not drawn whole
          const cut = Math.ceil(near.length / 2);
          for (const [a, b] of [[0, cut], [cut, near.length]]) if (b > a)
            chunks.push([merge(near.slice(a, b), row ? [] : lamps), merge(far.slice(a, b), row ? [] : lamps)]);
        }
      }
      chunks.push([this.ground(k, 0.26, lamps), this.ground(k, 0.65, lamps)]);
      kinds.push(chunks); this.items.push(items);
      // (a lamp's head hangs LAMP_HEAD out from its post)
      this.heads.push(items.filter((it) => it.model === lampModel).flatMap((it) => [it.x + Math.cos(it.yaw) * LAMP_HEAD[0], it.y + LAMP_HEAD[1], it.z - Math.sin(it.yaw) * LAMP_HEAD[0]]));
    }
    for (let b = 0; b < BLOCKS; b++) for (const [near, far] of kinds[(b * 3 + (b >> 2)) % KINDS]) this.chunks.push(this.chunk(near, far, b, stat));
    this.lampRoot.scale.setScalar(M); LAMP_SITES.clear();
    for (let b = 0; b < BLOCKS; b++) { const o = new THREE.Object3D(); this.lampRoot.add(o); LAMP_SITES.set(o, this.heads[(b * 3 + (b >> 2)) % KINDS]); }
    const lm = tag("landmark")[0];
    if (lm) {
      const m = place(1.5, 0, -(FRONT + 11), 0);
      this.landmark = this.chunk(merge([{ lod: lm.lods[0], m }]), merge([{ lod: lm.lods[1] ?? lm.lods[0], m }]), 2, stat);
      this.chunks.push(this.landmark);
    }

    // instances
    const shared = new Map<number, [Batch, Batch]>();
    const batch = (m: Model, cap: number) => {
      const key = m.lods[0].id!; let pair = shared.get(key);
      if (!pair) { shared.set(key, pair = [new Batch(m.lods[0], inst, cap), new Batch(m.lods[1], inst, cap)]); for (const q of pair) { this.pools.add(q); this.group.add(q.mesh); } }
      this.batches.set(m.name, pair);
    };
    for (const m of [...street, ...this.cars, ...this.people]) {
      batch(m, 128);
      for (const part of Object.keys(m.parts)) batch(this.part(m, part), 192);
    }
    // the truck, a mesh for each part
    const truckGeo = new Map<number, THREE.BufferGeometry>();
    const add = (m: Model, at: number[], name: string) => {
      const id = m.lods[0].id!; if (!truckGeo.has(id)) truckGeo.set(id, lodGeometry(m.lods[0]));
      const mesh = this.solid(new THREE.Mesh(truckGeo.get(id)!, stat)); mesh.rotation.order = "YXZ";
      this.truckMeshes.push({ mesh, at, name, size: m.size }); this.group.add(mesh);
    };
    add(this.truck, [0, 0, 0], "");
    for (const [n, at] of Object.entries(this.truck.parts)) add(this.part(this.truck, n), at, n);
    // clouds
    const cr = rng(77), puff = pack.get("cloud")?.lods[0] ?? lump(1.1, 0.5, 0.4, [0.93, 0.93, 0.96], 9);
    for (let i = 0; i < 8; i++) {
      const g = merge([{ lod: puff, m: place(0, 0, 0) }, { lod: puff, m: place(1.1, -0.1 - cr() * 0.2, 0.3, 0.5 + cr(), 0.6 + cr() * 0.3) }]);
      const mesh = new THREE.Mesh(g, stat); this.clouds.push(mesh); this.group.add(mesh);
    }
  }

  private part(m: Model, part: string) {
    const p = this.pack.get(`${m.name}.${part}`);
    if (!p) throw new Error(`the pack has no ${m.name}.${part}`);
    return p;
  }
  private solid(m: THREE.Mesh) { m.castShadow = m.receiveShadow = true; return m; }
  private chunk(near: THREE.BufferGeometry, far: THREE.BufferGeometry, block: number, mat: THREE.Material): Chunk {
    const make = (g: THREE.BufferGeometry) => { const m = this.solid(new THREE.Mesh(g, mat)); m.matrixAutoUpdate = false; m.frustumCulled = false; this.group.add(m); return m; };
    const s = near.boundingSphere!;
    return { near: make(near), far: make(far), block, tris: [near.index!.count / 3, far.index!.count / 3], r: s.radius, c: s.center };
  }

  // The ground of a block: the road, the kerbed pavement and the grass behind, as slabs of clay.
  private ground(kind: number, d: number, lamps: number[][]) {
    const e = 0.03, half = PITCH / 2, end = half + 0.06, W = WALK + 0.1;   // (blocks overlap a little, so the boil opens no gap between them)
    const xs = [...steps(-end, -HALF - e, d), ...steps(-HALF + e, HALF - e, d), ...steps(HALF + e, end, d)];
    const zs = [...steps(-W, -ROAD - e, d), ...steps(-ROAD + e, ROAD - e, d), ...steps(ROAD + e, W, d)];
    const onWalk = (x: number, z: number) => Math.abs(x) < HALF && Math.abs(z) > ROAD;
    const lift = (x: number, z: number) => bumps(x + kind * 5, 0, z) * 0.018 * Math.max(0, Math.min(1, (half - Math.abs(x)) * 3));   // (level where blocks meet)
    const road = [0.045, 0.05, 0.085], walk = [0.52, 0.42, 0.33], grass = [0.10, 0.33, 0.05];
    const shade = (c: number[], x: number, z: number, k = 0.12) => { const v = 1 + k * bumps(x * 0.7 + kind * 3, 1, z * 0.7); return c.map((q) => q * v); };
    const tiles = ["road", "pavement", "kerb"].map((n) => this.pack.get(n)?.lods[d < 0.4 ? 0 : 1]), low = tiles[0] ? 0.13 : 0;   // (the tiles lie on the sheet)
    const lods = [sheet(xs, zs, (x, z) => (onWalk(x, z) ? (low ? 0 : KERB) : 0) - (Math.abs(x) < HALF ? low : 0) + lift(x, z), (x, z) => onWalk(x, z) ? shade(walk, x, z) : shade(road, x, z, 0.2))];
    for (const s of [-1, 1]) lods.push(sheet(steps(-end, end, d * 2.5), steps(Math.min(s * (W - 0.35), s * 26), Math.max(s * (W - 0.35), s * 26), 1.4),
      (x, z) => lift(x, z) * 0.5 - 0.045, (x, z) => Math.abs(x) > HALF + 0.1 ? shade(road, x, z) : shade(grass, x, z, 0.3)));
    const id = new THREE.Matrix4(), parts: Placed[] = lods.map((lod) => ({ lod, m: id }));
    if (tiles[0]) for (let i = 0; i < 3; i++) {
      const L = (HALF * 2) / 3, x = -HALF + L * (i + 0.5), fit = (sx: number, sz: number, z: number, y = 0) => new THREE.Matrix4().makeScale(sx, 1, sz).setPosition(x, y, z);
      parts.push({ lod: tiles[0], m: fit(L / 4, (ROAD * 2) / 2.4, 0) });
      for (const s of [-1, 1]) {
        parts.push({ lod: tiles[1]!, m: fit(L / 4, W - ROAD - 0.1, s * (ROAD + W + 0.1) / 2) });
        parts.push({ lod: tiles[2]!, m: fit(L / 4, 1, s * (ROAD + 0.06)).multiply(new THREE.Matrix4().makeRotationY(s < 0 ? 0 : Math.PI)) });
      }
    }
    const dots = d < 0.4 ? 8 : 4, paint = [0.85, 0.78, 0.6], yellow = [0.9, 0.5, 0.03];
    // the markings are rolled strips pressed onto the road
    for (let x = -4.4; x <= 4.41; x += 1.1) parts.push({ lod: lump(0.3, 0.03, 0.05, yellow, dots, 2), m: place(x, 0.02, 0, (kind + x) * 0.03 % 0.05) });
    for (const x of [-HALF - 0.35, HALF + 0.35]) for (let z = -1; z <= 1.01; z += 0.33) parts.push({ lod: lump(0.26, 0.03, 0.085, paint, dots, 2), m: place(x, 0.02, z, Math.sin(z * 9 + x) * 0.04) });
    return merge(parts, lamps);
  }

  setMaterials(stat: THREE.Material, inst: THREE.Material) {
    this.group.traverse((o: any) => { if (o.isInstancedMesh) o.material = inst; else if (o.isMesh) o.material = stat; });
  }

  truckX = (t: number) => t * TRUCK_SPEED + 2;

  // Where each camera is at a time. `travel` drives along beside the truck, swinging slowly round it.
  view(name: CameraName, t: number): View {
    const x = this.truckX(t), v = (px: number, py: number, pz: number, ax: number, ay: number, az: number, fov = 38) => ({ pos: new THREE.Vector3(px, py, pz), at: new THREE.Vector3(ax, ay, az), fov });
    switch (name) {
      case "wide": return v(x - 5.2, 2.4, 0.75, x + 3, 0.75, -0.55);
      case "close": { const c = PITCH * 1 + 0.25 * Math.sin(t * 0.3); return v(c + 3.0, 0.55, -0.75, c + 3.0, 1.3, -2.2, 34); }
      case "crossing": { const c = PITCH * 2.5; return v(c - 2.15 + 0.15 * Math.sin(t * 0.25), 1.3, 0.95, c + 1.2, 0.3, -0.45); }
      default: { const a = Math.sin(t * 0.35); return v(x - 4.0 + a * 1.2, 1.7 + a * 0.5, 0.3 - a * 0.25, x + 2.2, 0.75, -0.7 - a * 0.3); }
    }
  }

  // Whether a thing is in the picture, or stands outside it and may throw its shadow in.
  private shows(s: THREE.Sphere): boolean {
    if (this.frustum.intersectsSphere(s)) return true;
    if (!this.sun) return false;
    const f = this.fall.copy(s); f.center.addScaledVector(this.sun, -Math.max(0, s.center.y + s.radius) / this.sun.y);   // (where the shadow of its top meets the ground)
    return this.frustum.planes.every((p) => Math.max(p.distanceToPoint(s.center), p.distanceToPoint(f.center)) > -s.radius);
  }

  // Pose everything for time t (already stepped on twos) as seen by a camera.
  pose(t: number, cam: THREE.PerspectiveCamera, camera: CameraName) {
    const cx = cam.position.x, near = (x: number) => mod(x - cx + LENGTH / 2, LENGTH) - LENGTH / 2 + cx;
    this.frustum.setFromProjectionMatrix(this.tmp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const sphere = new THREE.Sphere(), planes = this.frustum;
    let tris = 0;
    for (const c of this.chunks) {
      const x = near(c.block * PITCH);
      sphere.center.copy(c.c); sphere.center.x += x; sphere.radius = c.r;
      const d = sphere.center.distanceTo(cam.position) - c.r * 0.5, seen = d < this.reach && this.shows(sphere), close = d < this.lodDist * (c === this.landmark ? 1.6 : 1);
      c.near.visible = seen && close; c.far.visible = seen && !close;
      if (seen) { tris += c.tris[close ? 0 : 1]; for (const m of [c.near, c.far]) if (m.matrix.elements[12] !== x) { m.matrix.elements[12] = x; m.matrixWorldNeedsUpdate = true; } }
    }
    for (const q of this.pools) q.mesh.count = 0;
    const m = new THREE.Matrix4(), pm = new THREE.Matrix4(), rot = new THREE.Matrix4();
    const put = (model: Model, pose: ((name: string) => THREE.Matrix4 | null) | null, lodAt: number) => {
      const e = m.elements; sphere.center.set(e[12], e[13] + model.size[1] / 2, e[14]); sphere.radius = Math.hypot(...model.size) / 2 + 0.6;
      const d = sphere.center.distanceTo(cam.position);
      if (d > 48 || !this.shows(sphere)) return;
      const lod = d < lodAt ? 0 : 1, b = this.batches.get(model.name)![lod];
      b.push(m); tris += b.tris;
      for (const [n, at] of Object.entries(model.parts)) {
        const pb = this.batches.get(`${model.name}.${n}`)![lod];
        pm.makeTranslation(at[0], at[1], at[2]); const r = pose?.(n); if (r) pm.multiply(r);
        pb.push(pm.premultiply(m)); tris += pb.tris;
      }
    };
    const k = this.lodDist / 15;
    for (let b = 0; b < BLOCKS; b++) {
      const x = near(b * PITCH); if (Math.abs(x - cx) > 48 + PITCH) continue;
      for (const it of this.items[(b * 3 + (b >> 2)) % KINDS]) {
        if (camera === "close" && b === 1 && it.z < 0) continue;   // (the close-up looks at a building with nothing before it)
        m.copy(place(x + it.x, it.y, it.z, it.yaw, it.s)); put(it.model, null, NEAR_ITEMS * k); }
    }
    // cars: some parked, some driving both ways
    const wheel = (travel: number, r: number) => (n: string) => (/wheel/i.test(n) ? rot.makeRotationX(travel / r) : null);
    const tx = this.truckX(t);
    this.drawn.length = 0;
    if (this.cars.length) for (let i = 0; i < 12; i++) {
      const model = this.cars[(i * 5) % this.cars.length], lane = i % 3, v = lane === 1 ? 1.5 : lane === 2 ? -2.1 : 0;
      const spread = 5.2, x0 = lane === 0 ? i * 7.3 + 1 : 0;
      let x = lane === 0 ? near(x0 + Math.floor(i / 3) * PITCH) : lane === 1 ? tx + 4 + ((i - 1) / 3) * 8.5 + Math.sin(t * 0.4 + i) * 0.4 : near(((i / 3) | 0) * spread * 3 + v * t);
      const z = lane === 0 ? -(ROAD - 0.02 - 0.24) - 0.05 : lane === 1 ? TRUCK_LANE : -0.42;
      if (lane === 0) x = near(Math.round(x / PITCH) * PITCH + [-2.6, 1.2, 3.1, -0.7][(i / 3) | 0]);
      if (camera === "crossing" && lane && Math.abs(x - near(PITCH * 2.5)) < 5) continue;   // (the traffic waits for the crowd, out of view)
      m.copy(place(x, 0.02, z, lane === 1 ? Math.PI / 2 : -Math.PI / 2)); put(model, wheel(Math.abs(v) * t, 0.13), NEAR_MOVERS * k);
      if (lane) this.drawn.push(x, z, lane === 1 ? 0 : Math.PI, model.size[2] / 2);   // (the parked ones' lights are off)
    }
    // people: a walk is two swings of the limbs a second, drawn on twos
    const step = (ph: number, amp: number) => (n: string) => {
      const s = /(L|left|l)$/.test(n) ? 1 : -1;
      if (/leg|foot/i.test(n)) return rot.makeRotationX(Math.sin(ph) * amp * s);
      if (/arm|hand/i.test(n)) return rot.makeRotationX(-Math.sin(ph) * amp * 0.8 * s);
      return null;
    };
    if (this.people.length) {
      for (let i = 0; i < this.crowd; i++) {
        const dir = i % 2 ? 1 : -1, sp = 0.42 + (i % 5) * 0.05, side = i % 4 < 2 ? -1 : 1;
        const x = tx + mod(i * 5.37 + dir * sp * t - tx + 6, 34) - 6, off = mod(x + PITCH / 2, PITCH) < 1.4 || mod(x + PITCH / 2, PITCH) > PITCH - 1.4;
        m.copy(place(x, (off ? 0.01 : KERB) + Math.abs(Math.sin(t * 7 + i)) * 0.012, side * (1.72 + (i % 3) * 0.13), dir * Math.PI / 2));
        put(this.people[i % this.people.length], step(t * 7 + i, 0.55), NEAR_MOVERS * k);
      }
      if (camera === "crossing") for (let i = 0; i < 34; i++) {   // the crowd crossing the road at a junction
        const c = PITCH * 2.5, dir = i % 2 ? 1 : -1, sp = 0.35 + (i % 7) * 0.03, strip = i % 3;
        const along = mod(i * 1.37 + sp * t, 3.4) - 1.7;
        const x = near(c) + (strip === 2 ? along * 1.0 * dir : (strip ? 1 : -1) * (PITCH / 2 - HALF - 0.35) + ((i * 7) % 5) * 0.11 - 0.22), z = strip === 2 ? -ROAD - 0.45 - ((i * 3) % 5) * 0.14 : along * dir * 0.95;
        m.copy(place(x, 0.02 + Math.abs(Math.sin(t * 7 + i * 1.7)) * 0.012, z, strip === 2 ? dir * Math.PI / 2 : dir > 0 ? 0 : Math.PI));
        put(this.people[i % this.people.length], step(t * 7 + i * 1.7, 0.55), NEAR_MOVERS * k);
      }
    }
    for (const q of this.pools) q.done();
    // the truck
    const parked = camera === "close" ? near(PITCH * 1 + 4) : camera === "crossing" ? near(PITCH * 2.5 + 3.6) : tx, bob = Math.sin(t * 9) * 0.006;
    this.truckAt.set(parked, 0.02, TRUCK_LANE);
    for (const [b, o] of this.lampRoot.children.entries()) o.position.x = Math.round(near(b * PITCH) / PITCH) * PITCH;   // (exact: a rounding error would have the lamp map painted again)
    for (const { mesh, at, name, size } of this.truckMeshes) {
      const isWheel = /wheel/i.test(name);
      mesh.position.set(parked + at[2], at[1] + (isWheel ? 0 : bob) + 0.02, TRUCK_LANE - at[0]);
      mesh.rotation.set(isWheel ? tx / (size[1] / 2) : 0, Math.PI / 2, 0);
      mesh.updateMatrix();
      sphere.center.copy(mesh.position); sphere.radius = Math.hypot(...size) / 2;
      if (planes.intersectsSphere(sphere)) tris += mesh.geometry.index!.count / 3;
    }
    this.clouds.forEach((c, i) => {
      c.position.set(cx + mod(i * 11.3 - cx * 0.25 + t * 0.12, 70) - 14, 8 + (i * 5) % 6, -14 - ((i * 13) % 5) * 3); c.scale.setScalar(1.3 + (i % 3) * 0.4); c.updateMatrix();
      sphere.copy(c.geometry.boundingSphere!); sphere.applyMatrix4(c.matrix); if (planes.intersectsSphere(sphere)) tris += c.geometry.index!.count / 3;
    });
    this.tris = tris;
  }

  // The lamps' light round the truck, worked out every frame as Long Day does (longday.ts): the map, the
  // headlights of the truck and the five nearest cars, and the truck's cargo box and cab.
  lamplight() {
    const at = this.truckAt.clone().multiplyScalar(M), night = LAMPS_ON.value > 0, V = HEAD_LIGHTS.value;
    updateLampLights(at);
    V[0].set(at.x + (this.truck.size[2] / 2) * M + 7.5, at.z, 0, night ? 1 : 0); HEAD_Y.value[0] = 0;
    const d = this.drawn, order: number[] = [], far = (i: number) => Math.hypot(d[i] * M - at.x, d[i + 1] * M - at.z);
    for (let i = 0; i < d.length; i += 4) if (far(i) < 120) order.push(i);
    order.sort((a, b) => far(a) - far(b));
    for (let k = 1; k < V.length; k++) {
      const i = order[k - 1];
      if (i === undefined || !night) { V[k].w = 0; continue; }
      const h = d[i + 2], ahead = d[i + 3] * M + 5;
      V[k].set(d[i] * M + Math.cos(h) * ahead, d[i + 1] * M - Math.sin(h) * ahead, h, 0.7); HEAD_Y.value[k] = 0;
    }
    updateHeadDirs();
    // The clay truck is solid, so its lights show on what a box reaches: the rear doors, and the band of the cab's windows.
    domeBox(0, at, 0, -0.96 * M, 0.3 * M, 0.2 * M, 0.62 * M, 0.2 * M, night);
    domeBox(7, at, 0, 0.44 * M, 0.84 * M, 0.34 * M, 0.51 * M, 0.29 * M, night);
  }

  dispose() { const seen = new Set<any>(); this.group.traverse((o: any) => { if (o.geometry && !seen.has(o.geometry)) { seen.add(o.geometry); o.geometry.dispose(); } if (o.isInstancedMesh) o.dispose(); }); }
}
