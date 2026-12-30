// Parked rental trucks, baked into static geometry. Each model is built once as a template Truck
// (never added to the scene) and flattened to one vertex array per material in the truck's own
// frame; a rental lot then merges its stalls into one mesh per material (paint, each livery,
// glass), so a whole lot of trucks costs a handful of draw calls. Lamps, the dashboard screen
// and other unlit details are left out; parked trucks have their lights off anyway.
import * as THREE from "three@0.187.0";
import { Truck, TruckKit } from "./truck.ts";
import { DOCK_TRUCK, SPECS, TRUCK_MODELS } from "./truckspec.ts";
import { lightShip } from "./city-scifi/ship-light.ts";
import { ShipCoats } from "./ship.ts";
import { HorseTeam } from "./carriage.ts";
import { teamLayout } from "./truckspec.ts";
import { HORSE_COATS } from "./horse.ts";
import type { TruckModel } from "./truckspec.ts";
import type { ParkedLook, TruckBody } from "./styles.ts";
import type { StallPose } from "./city.ts";
import { coarseAt, coarseSteps, pickVertices } from "./geom.ts";
import { drain } from "./slices.ts";
import type { Steps } from "./slices.ts";

interface FleetPart { material: THREE.Material; names: string[]; arrays: Float32Array[]; count: number; far?: Float32Array[] }   // (far: its coarse model's arrays, on a truck met in traffic)
// (A stall's look is baked in quarters: fleet trucks between two looks take the nearest.)
const qLook = (k: number) => Math.round(THREE.MathUtils.clamp(k, 0, 1) * 4) / 4;
// CAB_WHITE is the Ryder truck's cab off-white (truck.ts TC.white), which a plain stall's `cab` repaints.
const CAB_WHITE = 0xf4f4f0;
const partsKey = (model: TruckModel, toon: number, carriage: number, atomic: number, hitched: boolean, body: TruckBody, plain = false, ship = false) => `${model}/${qLook(toon)}/${qLook(carriage)}/${qLook(atomic)}/${hitched}/${body}${plain ? "/plain" : ""}${ship ? "/ship" : ""}`;
const WANTED_MS = 8;   // (a frame's baking while traffic waits for a template: FleetBaker.vehicle)
const RYDER_TRAFFIC: TruckModel[] = ["box16", "box26"];   // (traffic.ts: a Ryder truck in traffic is one of these)

export class FleetBaker {
  private glass: THREE.Material | null = null;   // (this holds the glass every template's trucks are baked with: see flatten)
  constructor(private kit: TruckKit) {}

  // (`body`: what a town's trucks are made of, if not steel: styles.ts TruckBody.)
  build(stalls: StallPose[], body: TruckBody = null): THREE.Object3D | null {
    const groups = new Map<THREE.Material, { part: FleetPart; clay: boolean; stalls: StallPose[] }[]>();
    for (const st of stalls) {
      const clay = !!st.clay || body === "clay";
      for (const part of this.partsFor(st.model, st.toon ?? 0, st.carriage ?? 0, st.atomic ?? 0, false, clay ? "clay" : body, st.plain !== undefined)) {
        let list = groups.get(part.material);
        if (!list) groups.set(part.material, (list = []));
        const entry = list.find((e) => e.part === part);
        if (entry) entry.stalls.push(st); else list.push({ part, clay, stalls: [st] });
      }
    }
    const root = new THREE.Group(), repaint = new THREE.Color(), recab = new THREE.Color(), CAB = new THREE.Color(CAB_WHITE);
    for (const [material, list] of groups) {
      // Every part sharing a material has the same attributes (see flatten).
      const names = list[0].part.names;
      let total = 0;
      const drawn = (p: FleetPart, clay: boolean) => (clay ? p.far! : p.arrays);
      for (const e of list) total += drawn(e.part, e.clay)[0].length / 3 * e.stalls.length;
      const out = names.map((n) => new Float32Array(total * (n === "uv" ? 2 : 3)));
      let v = 0;
      for (const e of list)
        for (const st of e.stalls) {
          const c = Math.cos(st.h), s = Math.sin(st.h), y = st.y ?? 0;   // (y: a hill town's plateau)
          // (Another firm's truck has its pure white repainted in its own colour.)
          if (st.plain !== undefined) repaint.setHex(st.plain);
          const pr = repaint.r, pg = repaint.g, pb = repaint.b, cab = st.cab !== undefined;
          if (cab) recab.setHex(st.cab!);
          names.forEach((n, ai) => {
            const src = drawn(e.part, e.clay)[ai], dst = out[ai];
            if (n === "position") for (let i = 0, o = v * 3; i < src.length; i += 3, o += 3) {
              const x = src[i], z = src[i + 2];
              dst[o] = st.x + x * c + z * s; dst[o + 1] = src[i + 1] + y; dst[o + 2] = st.z - x * s + z * c;
            } else if (n === "normal") for (let i = 0, o = v * 3; i < src.length; i += 3, o += 3) {
              const x = src[i], z = src[i + 2];
              dst[o] = x * c + z * s; dst[o + 1] = src[i + 1]; dst[o + 2] = -x * s + z * c;
            } else if (n === "color" && st.plain !== undefined) for (let i = 0, o = v * 3; i < src.length; i += 3, o += 3) {
              const white = src[i] > 0.999 && src[i + 1] > 0.999 && src[i + 2] > 0.999;
              // (With `cab`, its cab's off-white, CAB_WHITE, is repainted too.)
              const cw = cab && Math.abs(src[i] - CAB.r) < 2e-3 && Math.abs(src[i + 1] - CAB.g) < 2e-3 && Math.abs(src[i + 2] - CAB.b) < 2e-3;
              dst[o] = white ? pr : cw ? recab.r : src[i]; dst[o + 1] = white ? pg : cw ? recab.g : src[i + 1]; dst[o + 2] = white ? pb : cw ? recab.b : src[i + 2];
            } else dst.set(src, v * (n === "uv" ? 2 : 3));
          });
          v += drawn(e.part, e.clay)[0].length / 3;
        }
      const g = new THREE.BufferGeometry();
      names.forEach((n, ai) => g.setAttribute(n, new THREE.BufferAttribute(out[ai], n === "uv" ? 2 : 3)));
      g.computeBoundingSphere();
      root.add(new THREE.Mesh(g, material));
    }
    return root.children.length ? root : null;
  }

  // (A stall's `toon` is how cartoonish its truck is, in and near the whimsy city (truck.ts
  // toonWarp), and its `carriage` how much it is a carriage, in and near the Victorian city (truck.ts
  // makeCarriage), and its `atomic` how much it is an atomic truck, in and near the fair town
  // (truck.ts makeAtomic); each is baked in its quarters. A parked carriage stands unhitched, its shafts
  // down; one in traffic is `hitched`, its team drawn live: vehicle.)
  // A template wanted before it is baked ahead (ahead, below) is baked at once, from as far as the
  // baking ahead got with it: the steps are the same either way, so it comes out the same.
  private parts = new Map<string, FleetPart[]>();
  private partsFor(model: TruckModel, toon: number, carriage: number, atomic: number, hitched: boolean, body: TruckBody, plain = false, ship = false): FleetPart[] {
    const key = partsKey(model, toon, carriage, atomic, hitched, body, plain, ship);
    let p = this.parts.get(key);
    if (!p) {
      p = drain(this.job?.key === key ? this.job.steps : this.bake(model, toon, carriage, atomic, hitched, body, plain, ship));
      if (this.job?.key === key) this.job = null;
      this.parts.set(key, p);
    }
    return p;
  }
  // (`plain` marks another firm's truck, whose liveries are baked as plain white paint: flatten.)
  private *bake(model: TruckModel, toon: number, carriage: number, atomic: number, hitched: boolean, body: TruckBody, plain = false, ship = false): Steps<FleetPart[]> {
    const parts = ship ? this.shipParts(model) : yield* this.truckParts(model, toon, carriage, atomic, hitched, body, plain);
    if (body === "clay") {   // (clay has far models of its own, and a stall's truck is drawn with them: build)
      const far = yield* this.truckParts(model, toon, carriage, atomic, hitched, body, plain, 1);
      for (const p of parts) p.far = far.find((f) => f.material === p.material)?.arrays ?? p.names.map(() => new Float32Array(0));
    } else if (RYDER_TRAFFIC.includes(model) && !plain) for (const p of parts) {
      const at = (n: string) => p.names.indexOf(n), { pos, keep } = yield* coarseSteps(p.arrays[at("position")], p.arrays[at("color")] ?? null);
      p.far = p.names.map((n, i) => (n === "position" ? pos : pickVertices(p.arrays[i], n === "uv" ? 2 : 3, keep)));
      yield;
    }
    return parts;
  }
  // The Ryder ships of a flown town's traffic, in one set of a ship's materials.
  private coats: ShipCoats | null = null;
  private get shipCoats() { return this.coats ??= new ShipCoats(this.kit.livery.liverySide26); }
  // (How much of the night's lights are on, 0 to 1.)
  set nightLights(k: number) { this.shipCoats.setNight(k); }
  private shipParts(model: TruckModel): FleetPart[] {
    const { paint, always, lamps, logo } = lightShip(model), C = this.shipCoats, of = (material: THREE.Material, names: string[], arrays: Float32Array[]) => ({ material, names, arrays, count: arrays[0].length / 3 });
    return [...([[C.paint, paint], [C.always, always], [C.lamps, lamps]] as const).map(([m, b]) => of(m, ["position", "normal", "color"], [b.pos, b.nrm, b.col])), of(C.logo, ["position", "normal", "uv"], [logo.pos, logo.nrm, logo.uv])];
  }
  private *truckParts(model: TruckModel, toon: number, carriage: number, atomic: number, hitched: boolean, body: TruckBody, plain: boolean, level = 0): Steps<FleetPart[]> {
    const t = new Truck(this.kit, model); t.toon = qLook(toon); t.carriage = qLook(carriage); t.atomic = qLook(atomic); t.hitched = hitched; if (body === "card") t.popupCard(1); else if (body === "clay") t.clayBody(1, { level, plain });
    yield* t.shapeSteps();
    t.update(0);
    return yield* this.flatten(t, plain);
  }

  // Baking ahead: the templates a city or a road will want, queued as it comes (longday.ts), and baked
  // a step at a time, for about `ms` a frame (work). A cartoon's or a carriage's template takes tens
  // of milliseconds to bake (truck.ts makeToon, makeCarriage); baked when a truck first wanted it, it
  // stalled a frame, as the first Ryder truck came by in the whimsy or Victorian city.
  private queue: { key: string; model: TruckModel; toon: number; carriage: number; atomic: number; hitched: boolean; body: TruckBody; plain?: boolean; ship?: boolean }[] = [];
  private job: { key: string; steps: Steps<FleetPart[]> } | null = null;
  ahead(model: TruckModel, toon: number, carriage: number, atomic = 0, hitched = false, body: TruckBody = null, plain = false, ship = false) {
    const key = partsKey(model, toon, carriage, atomic, hitched, body, plain, ship);
    if (!this.parts.has(key) && this.job?.key !== key && !this.queue.some((j) => j.key === key)) this.queue.push({ key, model, toon, carriage, atomic, hitched, body, plain, ship });
  }
  // aheadCity queues the templates a city's trucks take, in its look: every model parked in its lots, another firm's
  // box truck parked at its docks (docksite.ts), and the Ryder trucks in its traffic (traffic.ts:
  // hitched, as carriages).
  aheadCity({ toon, carriage, atomic, body, ship }: ParkedLook) {
    if (ship) { for (const model of RYDER_TRAFFIC) this.ahead(model, toon, carriage, atomic, false, body, false, true); return; }   // (no truck is parked in a flown town)
    for (const model of TRUCK_MODELS) this.ahead(model, toon, carriage, atomic, false, body);
    this.ahead(DOCK_TRUCK, toon, carriage, atomic, false, body, true);
    if (carriage > 0) for (const model of RYDER_TRAFFIC) this.ahead(model, toon, carriage, atomic, true);
  }
  exact = false;   // (as CountryWorld.exact: a scrub shows what play does, so nothing waits)
  private wanted = false;
  private ready(model: TruckModel, toon: number, carriage: number, atomic: number, hitched: boolean, body: TruckBody, ship: boolean) {
    const key = partsKey(model, toon, carriage, atomic, hitched, body, false, ship);
    if (this.exact || this.parts.has(key)) return true;
    this.wanted = true;
    const i = this.queue.findIndex((j) => j.key === key);
    if (this.job?.key !== key && i !== 0) {
      if (i > 0) this.queue.splice(i, 1);
      this.queue.unshift({ key, model, toon, carriage, atomic, hitched, body, ship });
    }
    return false;
  }
  work(ms: number) {
    if (this.wanted) { ms = Math.max(ms, WANTED_MS); this.wanted = false; }
    const t0 = performance.now();
    do {
      if (!this.job) {
        const j = this.queue.shift();
        if (!j) return;
        if (this.parts.has(j.key)) continue;
        this.job = { key: j.key, steps: this.bake(j.model, j.toon, j.carriage, j.atomic, j.hitched, j.body, j.plain, j.ship) };
      }
      const r = this.job.steps.next();
      if (r.done) { this.parts.set(this.job.key, r.value); this.job = null; }
    } while (performance.now() - t0 < ms);
  }

  // A Ryder truck in traffic (traffic.ts): baked as a parked one is, and as a carriage, hitched to
  // its team, whose horses are drawn live (userData.team: pose them from how far it has come).
  // (One whose template is not baked yet waits: null, its template first in line and baked for
  // WANTED_MS a frame (work), so a frame never bakes a whole one. In exact mode it is baked at once.)
  // Its coarse model follows the whole one in each mesh's vertices, and the mesh draws one or the other by how far off
  // it is (geom.ts coarseAt).
  vehicle(model: TruckModel, { toon, carriage, atomic, body, ship }: ParkedLook): THREE.Object3D | null {
    if (!this.ready(model, toon, carriage, atomic, carriage > 0, carriage > 0 ? null : body, !!ship)) return null;
    const parts = this.partsFor(model, toon, carriage, atomic, carriage > 0, carriage > 0 ? null : body, false, !!ship);
    const g = new THREE.Group();
    for (const part of parts) {
      const geo = new THREE.BufferGeometry();
      part.names.forEach((n, ai) => {
        const near = part.arrays[ai], far = part.far![ai], a = new Float32Array(near.length + far.length);
        a.set(near); a.set(far, near.length);
        geo.setAttribute(n, new THREE.BufferAttribute(a, n === "uv" ? 2 : 3));
      });
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, part.material), at = new THREE.Vector3();
      mesh.onBeforeRender = (_r, _s, camera) => {
        if (coarseAt(camera, at.setFromMatrixPosition(mesh.matrixWorld).distanceTo(camera.position))) geo.setDrawRange(part.count, Infinity);
        else geo.setDrawRange(0, part.count);
      };
      g.add(mesh);
    }
    if (carriage <= 0) return g;
    const L = teamLayout(SPECS[model]), team = new HorseTeam(this.kit.paintInstanced, HORSE_COATS[(model.length * 3) % HORSE_COATS.length], L.horses.length);
    g.add(...team.meshes);
    const base = new THREE.Matrix4(), sc = L.scale * carriage;
    g.userData.team = (odo: number, v: number, t: number, seed: number) => {
      L.horses.forEach(([x, z], j) => { base.makeScale(sc, sc, sc).setPosition(x, 0, z); team.pose(j, base, odo / sc, v / sc, t, seed + j * 0.53); });
      team.commit();
    };
    return g;
  }

  // One vertex array per material, in the truck's frame (origin at the rear axle, x forward), a mesh
  // of the truck at a step.
  // With `unbranded`, the liveries are baked as the paint in plain white, and build repaints a stall's white.
  private *flatten(t: Truck, unbranded = false): Steps<FleetPart[]> {
    const kit = this.kit, liveries = new Set<THREE.Material>(Object.values(kit.livery)), paint = kit.paint, CAB = new THREE.Color(CAB_WHITE);
    t.root.updateMatrixWorld(true);
    const byMat = new Map<THREE.Material, { names: string[]; chunks: Float32Array[][]; count: number }>();
    const m = new THREE.Matrix4(), nm = new THREE.Matrix3();
    const keep = (mat: THREE.Material) => mat instanceof THREE.MeshLambertMaterial || (mat instanceof THREE.MeshBasicMaterial && mat.transparent && (!mat.map || mat.blending === THREE.MultiplyBlending));
    const tint = new THREE.Color();
    // (A step an attribute, and one every SPAN values of it: a cartoon's sliced body runs to a couple
    // of hundred thousand vertices.)
    const SPAN = 3 * 65536;
    const glass = (mat: THREE.Material) => this.glass ??= mat;
    function* add(geo: THREE.BufferGeometry, mat: THREE.Material, world: THREE.Matrix4, infl: number[] | null = null, inst: THREE.Color | null = null): Steps<void> {
      // (Every template's glass is the same see-through tint: one material is shared by all, so a lot whose
      // trucks come from different templates, as a country stop's cartoons do, draws its glass at once.)
      if (mat instanceof THREE.MeshBasicMaterial && mat.transparent && !mat.map) mat = glass(mat);
      const asPaint = unbranded && liveries.has(mat), cabDoor = asPaint && mat === kit.livery.liveryCabDoor;
      if (asPaint) mat = paint;
      const g = geo.index ? geo.toNonIndexed() : geo;
      const names = asPaint ? ["position", "normal", "color"] : ["position", "normal", "color", "uv"].filter((n) => g.getAttribute(n));
      if (!names.includes("position") || !names.includes("normal")) return;
      let entry = byMat.get(mat);
      if (!entry) byMat.set(mat, (entry = { names, chunks: names.map(() => []), count: 0 }));
      if (!asPaint && entry.names.some((n) => !g.getAttribute(n))) return;   // (This skips a stray part with fewer attributes.)
      nm.getNormalMatrix(world);
      const count = g.getAttribute("position").count, e = world.elements, q = nm.elements;
      for (let ai = 0; ai < entry.names.length; ai++) {
        const n = entry.names[ai];
        // (A cartoon's or a carriage's shape and colours come from its morph targets, as far as the
        // truck has each: the targets are relative, added in at their influence.)
        const size = n === "uv" ? 2 : 3, arr = new Float32Array(count * size);
        // (The cab doors' panel takes the cab's off-white, as the cab does, and the rest take the box's white.)
        if (asPaint && n === "color") { if (cabDoor) for (let i = 0; i < arr.length; i += 3) { arr[i] = CAB.r; arr[i + 1] = CAB.g; arr[i + 2] = CAB.b; } else arr.fill(1); entry.chunks[ai].push(arr); yield; continue; }
        const plain = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute) => !(a as any).isInterleavedBufferAttribute && !a.normalized && a.itemSize === size ? a.array as Float32Array : null;
        const a = g.getAttribute(n), A = plain(a);
        if (A) arr.set(A.subarray(0, count * size));
        else for (let i = 0; i < count; i++) for (let k = 0; k < size; k++) arr[i * size + k] = a.getComponent(i, k);
        const ms = (g.morphAttributes as Record<string, THREE.BufferAttribute[] | undefined>)[n];
        if (infl && ms) for (let j = 0; j < ms.length; j++) if (infl[j]) {
          const w = infl[j], M = ms[j], P = plain(M);
          if (P) for (let o = 0; o < arr.length; o++) { arr[o] += P[o] * w; if (o % SPAN === SPAN - 1) yield; }
          else for (let i = 0; i < count; i++) for (let k = 0; k < size; k++) arr[i * size + k] += M.getComponent(i, k) * w;
        }
        if (n === "position") for (let o = 0; o < arr.length; o += 3) {
          const x = arr[o], y = arr[o + 1], z = arr[o + 2];
          arr[o] = e[0] * x + e[4] * y + e[8] * z + e[12]; arr[o + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; arr[o + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
          if (o % SPAN === SPAN - 3) yield;
        } else if (n === "normal") for (let o = 0; o < arr.length; o += 3) {
          const x = arr[o], y = arr[o + 1], z = arr[o + 2];
          const X = q[0] * x + q[3] * y + q[6] * z, Y = q[1] * x + q[4] * y + q[7] * z, Z = q[2] * x + q[5] * y + q[8] * z, l = Math.sqrt(X * X + Y * Y + Z * Z) || 1;
          arr[o] = X / l; arr[o + 1] = Y / l; arr[o + 2] = Z / l;
          if (o % SPAN === SPAN - 3) yield;
        } else if (inst && n === "color") for (let o = 0; o < arr.length; o += 3) { arr[o] *= inst.r; arr[o + 1] *= inst.g; arr[o + 2] *= inst.b; }   // (an instance's colour makes a cartoon's rims pink)
        entry.chunks[ai].push(arr);
        yield;
      }
      entry.count += count;
      if (g !== geo) g.dispose();
    }
    const meshes: any[] = [];
    t.root.traverseVisible((o: any) => { if (o.isMesh && !Array.isArray(o.material) && keep(o.material) && !o.userData.noBake) meshes.push(o); });
    for (const o of meshes) {
      if (o.isInstancedMesh) {
        // (Its geometry made non-indexed once for all its instances.)
        const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry;
        for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); if (o.instanceColor) o.getColorAt(i, tint); yield* add(g, o.material, m.premultiply(o.matrixWorld), null, o.instanceColor ? tint : null); }
        if (g !== o.geometry) g.dispose();
      } else yield* add(o.geometry, o.material, o.matrixWorld, o.morphTargetInfluences ?? null);
      yield;
    }
    const out: FleetPart[] = [];
    for (const [material, e] of byMat) {
      const arrays: Float32Array[] = [];
      for (const parts of e.chunks) {
        const arr = new Float32Array(parts.reduce((s, a) => s + a.length, 0));
        let o = 0; for (const a of parts) { arr.set(a, o); o += a.length; }
        arrays.push(arr);
        yield;
      }
      out.push({ material, names: e.names, arrays, count: e.count });
    }
    return out;
  }
}
