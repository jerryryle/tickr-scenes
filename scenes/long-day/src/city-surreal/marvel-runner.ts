// How the marvels are played in the town. The journey (journey.ts) says which marvel the truck is in or comes to and what its clock reads, and the
// runner builds that marvel's show (marvel-show.ts), puts it on its street, and draws the truck, the camera and the town as the show has them.
//
// The journey, the streaming, the director and the crew all go by the truck's place on the street, which never jumps. Only a drawn frame has the truck
// where the marvel's pose puts it: `take` moves the truck and the camera there, and `leave` puts them back once the frame is drawn. So the runner
// keeps nothing from one frame to the next but the shows it has built, and a scrubbed frame shows what the played one does.
import * as THREE from "three@0.187.0";
import type { ChunkStreamer } from "../chunks.ts";
import type { CityPlan } from "../cityplan.ts";
import type { CStreet } from "../citygraph.ts";
import type { Engine } from "../engine.ts";
import { standIns } from "../engine.ts";
import type { Journey, MarvelNow } from "../journey.ts";
import type { Truck } from "../truck.ts";
import type { MarvelLook, MarvelMats, MarvelShow, MarvelSky, MarvelTown } from "./marvel-show.ts";
import type { MarvelPose } from "./marvels.ts";
import { Batch } from "../geom.ts";
import { BLOCK, CURB_H } from "../grid.ts";
import { OCCLUSION } from "../occlusion.ts";
import { MARVEL_MAKERS } from "./marvel-makers.ts";
import { MARVEL_WAYS, marvelAt, marvelPose } from "./marvel-ways.ts";
import { disposeStreet, streetBatches, streetMeshes, streetParts } from "./marvel-street.ts";
import { MARVEL_MOUTH } from "./marvels.ts";

// Puts a truck, whose rear axle is at the origin of `rig` and which faces its x, where `p` has it.
export function placeMarvelTruck(rig: THREE.Object3D, p: MarvelPose) { rig.position.set(p.x, p.y, p.z); rig.rotation.set(p.roll, p.yaw, p.pitch, "YZX"); rig.scale.setScalar(p.scale); }

const mrMix = (a: number, b: number, u: number) => a + (b - a) * u;
export class MarvelCamera {
  readonly look: MarvelLook = { eye: new THREE.Vector3(), aim: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0), fov: 50, near: 0.3, fog: 1, sun: new THREE.Vector3() };
  weight = 0;   // how much of the picture the marvel's camera has
  fog = 1;      // how many times as far off the fog is as in the town
  readonly sun = new THREE.Vector3();   // the way to the sun, as long as the marvel has of it (MarvelLook.sun)
  private d = new THREE.Vector3(); private a = new THREE.Vector3(); private e = new THREE.Vector3(); private u = new THREE.Vector3();
  // Moves `cam`, which stands where the scene has it, to where it is `t` seconds into the show. It turns about the point that the marvel's camera looks at.
  blend(cam: THREE.PerspectiveCamera, show: MarvelShow, t: number, frame?: THREE.Matrix4) {
    const L = this.look; L.up.set(0, 1, 0); L.fov = cam.fov; L.near = cam.near; L.fog = 1; L.sun.set(0, 0, 0);
    const w = this.weight = Math.min(1, Math.max(0, show.camera(t, L)));
    this.fog = Math.exp(mrMix(0, Math.log(L.fog), w));
    this.sun.copy(L.sun); if (frame) { const k = L.sun.length(); if (k > 0) this.sun.transformDirection(frame).multiplyScalar(k); }
    if (w <= 0) return;
    this.e.copy(L.eye); this.a.copy(L.aim); this.u.copy(L.up);
    if (frame) { this.e.applyMatrix4(frame); this.a.applyMatrix4(frame); this.u.transformDirection(frame); }
    this.d.set(0, 0, -1).applyQuaternion(cam.quaternion).multiplyScalar(cam.position.distanceTo(this.a)).add(cam.position);
    cam.position.lerp(this.e, w); this.d.lerp(this.a, w); cam.up.set(0, 1, 0).lerp(this.u, w).normalize(); cam.lookAt(this.d);
    cam.fov = mrMix(cam.fov, L.fov, w); cam.near = mrMix(cam.near, L.near, w);
  }
  // Turns `dir`, the way from what is lit to the sun, as far as the marvel has it, and leaves its length.
  light(dir: THREE.Vector3) {
    const k = this.sun.length(), far = dir.length();
    if (k > 0) dir.multiplyScalar((1 - k) / far).add(this.sun).setLength(far);
  }
}

// A marvel's show on its street. `made` is null until its maker is done.
interface Playing { street: number; way: MarvelShow["way"]; frame: THREE.Matrix4; making: Generator<void, MarvelShow, void> | null; made: MarvelShow | null }

const MR_EASE = 0.05;   // s: the step over which the change of a pose's speed is taken
const MR_FAR = 1300;   // m: how far the camera sees at least while the town is gone
const MR_LAYS = 8;     // s: how long before a marvel that lays its own ground the open land is left out
// A set reaches over the streets near its own, so once its marvel is over it goes as soon as the truck is MR_CLEAR m from the street, or MR_OVER s later. The street is an ordinary one
// from then on, since the truck may drive by it on its way to somewhere else.
const MR_CLEAR = 70, MR_OVER = 60;
const MR_NEAR = 190, MR_PART = 60;   // m: how near the camera a marvel's street gets its houses while no show is on it, and how long the parts are that they are drawn in
const MR_ROW = { from: 9.4, deep: 9.6, high: 11, step: 10 };   // m: the rows of houses as the camera knows them (occlusion.ts), in lengths of `step`
const MR_ROAD = { road: 0x6b6b69, walk: 0xb0ab9b, kerb: 0xc0baa9 };   // (marvel-street.ts STREET_INK's road, flag and kerb)
// A marvel's street while no show is on it: an ordinary street of the Rows, in parts along it.
interface Resting { street: number; group: THREE.Group; making: Generator<void> | null; parts: { x0: number; x1: number; meshes: THREE.Mesh[] }[] }
export class MarvelRunner {
  readonly rig = new THREE.Group();   // the trucks and their crew, moved as one to where a marvel draws the truck
  readonly place = { x: 0, y: 0, z: 0, h: 0, scale: 1 };   // where the truck is drawn in this frame (its rear axle), its heading and its size
  private shows: Playing[] = [];
  private roads = new Map<number, THREE.Mesh>();   // (each one's bare road, for as long as neither its show nor its houses are up)
  private rows: ReturnType<typeof OCCLUSION.add>[] = [];
  private resting = new Map<number, Resting>();
  private ground = new THREE.Group();
  private view = new MarvelCamera();
  private playing: Playing | null = null; private t = 0;   // the marvel that has this frame, and its clock
  private town: MarvelTown = { shown: true, past: false };
  private pose = marvelPose(); private pose2 = marvelPose();
  private hidden: THREE.Object3D[] = [];
  private kept: { pos: THREE.Vector3; turn: THREE.Quaternion; fov: number; near: number; far: number; fogNear: number; fogFar: number } | null = null;
  private moved = false;
  private m = new THREE.Matrix4(); private put = new THREE.Object3D(); private eye = new THREE.Vector3(); private e = new THREE.Vector3();
  constructor(private engine: Engine, private mats: MarvelMats, private roadMat: THREE.Material) {
    this.rig.matrixAutoUpdate = false; this.ground.matrixAutoUpdate = false;
    engine.scene.add(this.rig, this.ground);
  }

  // A new town: its marvels' streets each get a bare road, which is drawn while no show is on it.
  city(plan: CityPlan) {
    for (const p of this.shows) this.drop(p);
    for (const r of this.resting.values()) this.clear(r);
    this.resting.clear();
    this.shows.length = 0; this.playing = null;
    for (const m of this.roads.values()) { this.ground.remove(m); m.geometry.dispose(); }
    this.roads.clear();
    for (const f of this.rows) OCCLUSION.remove(f);
    this.rows.length = 0;
    for (const st of plan.graph.streets) if (st.marvel) {
      const b = new Batch(), x0 = MARVEL_MOUTH, x1 = st.len - MARVEL_MOUTH;
      b.poly([[x0, 0, 6], [x1, 0, 6], [x1, 0, -6], [x0, 0, -6]], null, MR_ROAD.road);
      for (const s of [-1, 1]) { b.span(x0, -0.2, Math.min(s * 6, s * 6.3), x1, CURB_H + 0.005, Math.max(s * 6, s * 6.3), MR_ROAD.kerb); b.span(x0, -0.2, Math.min(s * 6.3, s * 9), x1, CURB_H, Math.max(s * 6.3, s * 9), MR_ROAD.walk); }
      const mesh = b.build(this.roadMat)!; mesh.matrixAutoUpdate = false; mesh.matrix.copy(marvelFrame(plan, st, new THREE.Matrix4()));
      this.roads.set(st.id, mesh); this.ground.add(mesh);
      // The town's camera keeps out of the houses there, whether a show stands them up or not.
      const rows = new Batch(), n = Math.round((x1 - x0) / MR_ROW.step), w = (x1 - x0) / n;
      for (let i = 0; i < n; i++) for (const s of [-1, 1]) rows.box(x0 + (i + 0.5) * w, MR_ROW.high / 2, s * (MR_ROW.from + MR_ROW.deep / 2), w, MR_ROW.high, MR_ROW.deep);
      const solid = rows.build(this.roadMat)!, whole = new THREE.Group(); solid.matrixAutoUpdate = false; solid.matrix.copy(mesh.matrix); whole.add(solid);
      this.rows.push(OCCLUSION.add(whole, 0, 0, [], "marvel")); solid.geometry.dispose();
    }
  }
  private drop(p: Playing) { if (p.made) { this.engine.scene.remove(p.made.root); p.made.dispose(); } p.making = p.made = null; }

  // The houses of the marvels' streets near the camera, made a house a call, or whole with `all`. They stay until the street is well out of sight.
  private rest(plan: CityPlan, all: boolean) {
    const G = plan.graph, cam = this.engine.camera.position; let made = false;
    for (const st of G.streets) if (st.marvel) {
      const [a, o] = G.toStreet(st.id, cam.x, cam.z), off = Math.hypot(a - Math.min(st.len, Math.max(0, a)), o); let r = this.resting.get(st.id);
      if (r && off > MR_NEAR + 60) { this.clear(r); this.resting.delete(st.id); continue; }
      if (!r && off < MR_NEAR) {
        const group = new THREE.Group(), parts: Resting["parts"] = [], n = Math.round(st.len / MR_PART); group.applyMatrix4(marvelFrame(plan, st, new THREE.Matrix4())); group.visible = false;
        this.engine.scene.add(group); group.updateMatrixWorld(true);
        const making = (function* () {
          for (let i = 0; i < n; i++) {
            const q = streetBatches(), x0 = i ? i * MR_PART : MARVEL_MOUTH, x1 = i < n - 1 ? (i + 1) * MR_PART : st.len - MARVEL_MOUTH;
            yield* streetParts(q, { x0, x1, seed: st.id * 7 + i, ends: [i ? "party" : "street", i < n - 1 ? "party" : "street"] });
            const meshes = streetMeshes(q); group.add(...meshes); for (const m of meshes) m.updateMatrixWorld(true); parts.push({ x0, x1, meshes }); yield;
          }
        })();
        this.resting.set(st.id, r = { street: st.id, group, making, parts });
      }
      while (r?.making && (all || !made)) { made = true; if (r.making.next().done) r.making = null; }
    }
  }
  private clear(r: Resting) { this.engine.scene.remove(r.group); for (const p of r.parts) disposeStreet(p.meshes); r.making = null; }

  // Every marvel's programs, readied once a run. The makers run ahead of the first visit, a step a call, each only for the stand-ins of what its show draws with, and
  // longday.ts compiles those while the picture is held still. Compiled as each marvel comes up, they would stop the moving truck for up to a quarter of a second apiece.
  private readying: Generator<void> | null = null; private samples: THREE.Object3D[] | null = [];
  ahead(seed: number) {
    const { mats, samples } = this;
    if (!samples) return;
    this.readying ??= (function* () { for (const maker of Object.values(MARVEL_MAKERS)) { const show = yield* maker(mats, seed); samples.push(...standIns(show.root)); show.dispose(); yield; } })();
    if (!this.ready && this.readying.next().done) this.ready = true;
  }
  ready = false;   // whether the stand-ins wait to be compiled (takeSamples)
  takeSamples(): THREE.Object3D[] { const s = this.ready ? this.samples! : []; if (this.ready) { this.samples = this.readying = null; this.ready = false; } return s; }

  // Has the shows of the marvels of `now` built or in the making, a part a call, or whole with `all` and where the truck is already in one (after a seek), and drops every other one.
  prepare(j: Journey, all: boolean) {
    const now = j.renderMarvels();
    this.rest(j.plan, all);
    this.shows = this.shows.filter((p) => { if (now.some((n) => n.street === p.street)) return true; this.drop(p); return false; });
    for (const n of now) {
      let p = this.shows.find((q) => q.street === n.street);
      if (!p) {
        const maker = MARVEL_MAKERS[n.id];
        if (!maker) continue;   // (its way is known and its show is not built yet: its street stays bare)
        this.shows.push(p = { street: n.street, way: MARVEL_WAYS[n.id]!, frame: marvelFrame(j.plan, j.plan.graph.streets[n.street], new THREE.Matrix4()), making: maker(this.mats, j.st.citySeed), made: null });
      }
      while (p.making) {
        const r = p.making.next();
        if (r.done) {
          p.making = null; p.made = r.value;
          p.made.root.applyMatrix4(p.frame); this.engine.scene.add(p.made.root); p.made.root.updateMatrixWorld(true);
          // (Any program of its own not compiled yet is, a frame each, before the truck comes to it.)
          if (!all && !this.samples) { const of = new Set<string>(), kinds: THREE.Object3D[] = []; p.made.root.traverse((o: any) => { if (!o.material || !o.geometry) return; const k = `${o.material.uuid}|${o.type}|${!!o.instanceColor}`; if (!of.has(k)) { of.add(k); kinds.push(o); } }); this.engine.sampleAhead(kinds); }
        }
        if (!all && n.t < 0) return;
      }
    }
  }

  // The marvel that the truck is in, with its clock: null on every other street.
  private inside(j: Journey): MarvelNow | null { return j.st.mode === "drive" ? j.renderMarvels().find((n) => n.t >= 0 && n.t <= MARVEL_WAYS[n.id]!.secs) ?? null : null; }
  // Where the truck, which stands at its place on the street, is drawn: `out` takes it from there to the marvel's pose. False on every other street.
  private moveOf(j: Journey, truck: Truck, out: THREE.Matrix4): boolean {
    const n = this.inside(j);
    if (!n) return false;
    placeMarvelTruck(this.put, marvelAt(MARVEL_WAYS[n.id]!, n.t, this.pose)); this.put.updateMatrix();
    truck.root.updateMatrix();
    marvelFrame(j.plan, j.plan.graph.streets[n.street], out).multiply(this.put.matrix).multiply(this.m.copy(truck.root.matrix).invert());
    return true;
  }
  // How fast the truck's wheels turn in a marvel (m/s, at its own size) and how that changes, in place of the journey's speed along the street: null outside one.
  wheels(j: Journey): { v: number; a: number } | null {
    const n = this.inside(j);
    if (!n) return null;
    const W = MARVEL_WAYS[n.id]!, v = marvelAt(W, n.t, this.pose).speed;
    return { v, a: Math.min(3, Math.max(-3, (marvelAt(W, n.t + MR_EASE, this.pose2).speed - v) / MR_EASE)) };
  }
  // What the exhaust's puffs are moved by as they leave (puffs.ts): null outside a marvel.
  private puffM = new THREE.Matrix4();
  puffsFrom(j: Journey, truck: Truck): THREE.Matrix4 | null { return this.moveOf(j, truck, this.puffM) ? this.puffM : null; }

  // ---- a drawn frame ------------------------------------------------------------------------------
  // The truck where its marvel has it, and with `film` the camera too. `leave` undoes both after the frame.
  take(j: Journey, truck: Truck, film: boolean) {
    const cam = this.engine.camera, fog = this.engine.fog, now = j.renderMarvels();
    this.kept = { pos: cam.position.clone(), turn: cam.quaternion.clone(), fov: cam.fov, near: cam.near, far: cam.far, fogNear: fog.near, fogFar: fog.far };
    this.moved = this.moveOf(j, truck, this.rig.matrix);
    if (this.moved) { this.rig.matrixWorldNeedsUpdate = true; this.rig.updateMatrixWorld(true); }
    else truck.root.updateMatrixWorld();
    const M = truck.root.matrixWorld, d = this.e.setFromMatrixColumn(M, 0);
    this.place.scale = d.length(); this.place.h = this.moved ? Math.atan2(-d.z, d.x) : truck.heading;
    [this.place.x, this.place.y, this.place.z] = [M.elements[12], M.elements[13], M.elements[14]];
    // The show that has the frame is the one whose time it is, or the nearest to it.
    let best = Infinity; this.playing = null; this.town = { shown: true, past: false }; this.view.weight = 0; this.view.fog = 1; this.view.sun.set(0, 0, 0);
    for (const p of this.shows) {
      const n = now.find((q) => q.street === p.street);
      if (!p.made || !n) continue;
      const off = Math.max(0, -n.t, n.t - p.way.secs);
      if (off < best) { best = off; this.playing = p; this.t = n.t; }
    }
    if (!this.playing) return;
    // (The show has the town only for as long as the marvel lasts. Before and after it the truck is on the town's own streets.)
    if (this.t >= 0 && this.t <= this.playing.way.secs) this.town = this.playing.made!.town(this.t);
    if (film) { this.view.blend(cam, this.playing.made!, this.t, this.playing.frame); if (this.view.weight > 0) { cam.updateProjectionMatrix(); cam.updateMatrixWorld(); } }
  }
  // The truck's doors as the marvel works them, once the frame's lights are set. `driver` is the crew's, who is not drawn while the show's own is out.
  private doors: { of: Truck; rear: number; cab: number } | null = null;
  work(truck: Truck, driver: THREE.Object3D) {
    const S = this.playing?.made, t = this.t;
    if (!S?.truck || t < 0 || t > this.playing!.way.secs) return;
    this.doors = { of: truck, rear: truck.rearDoor, cab: truck.cabDoor };
    if (S.truck(t, truck) && driver.visible) this.hide(driver);
    truck.poseDoors();
  }
  get working() { return !!this.doors; }
  get filming() { return this.view.weight > 0; }
  get townShown() { return this.town.shown; }
  get showing(): THREE.Object3D | null { return this.playing?.made?.root ?? null; }   // (the show that has this frame)
  // The place whose lamps light the frame (atmosphere.ts updateLampLights): the truck's, or as far ahead of it as the show wants.
  litRound(out: THREE.Vector3): THREE.Vector3 {
    const p = this.playing, ahead = p?.made?.lampsAhead?.(this.t) ?? 0; out.set(this.place.x, this.place.y, this.place.z);
    return ahead ? out.addScaledVector(this.e.setFromMatrixColumn(p!.frame, 0), ahead) : out;
  }
  // The shows posed, and the fog and the town as they want them, once the frame's fog, hour and weather are known. `keep` is what stays with the town hidden, and `under` the
  // wide plane under the town.
  dress(j: Journey, sky: MarvelSky, streamer: ChunkStreamer, keep: readonly THREE.Object3D[], under: THREE.Object3D) {
    const { scene, camera: cam, fog } = this.engine, now = j.renderMarvels();
    this.view.light(this.engine.sunDir);
    if (this.view.fog !== 1) { fog.near *= this.view.fog; fog.far *= this.view.fog; }
    // (With the town gone it is seen as far as a show puts anything: the sun on the plain's horizon is 990 m off, marvel-sun.ts.)
    const far = Math.max(fog.far * 1.05, this.town.shown ? 0 : MR_FAR);
    if (cam.far < far) { cam.far = far; cam.updateProjectionMatrix(); }
    for (const mesh of this.roads.values()) mesh.visible = true;
    for (const r of this.resting.values()) {
      r.group.visible = !r.making; if (r.making) continue;
      this.roads.get(r.street)!.visible = false; this.eye.copy(cam.position).applyMatrix4(this.m.copy(r.group.matrix).invert());
      for (const p of r.parts) { const near = Math.hypot(this.eye.x - Math.min(p.x1, Math.max(p.x0, this.eye.x)), this.eye.y, Math.max(0, Math.abs(this.eye.z) - 60)) < fog.far; for (const m of p.meshes) m.visible = near; }
    }
    for (const p of this.shows) {
      const S = p.made, n = now.find((q) => q.street === p.street);
      if (!S || !n) continue;
      const L = p.way.length, over = n.t - p.way.secs, from = (q: THREE.Vector3) => Math.hypot(q.x - Math.min(L, Math.max(0, q.x)), q.y, q.z); this.m.copy(p.frame).invert();
      if (over > MR_OVER || over > 0 && from(this.eye.set(this.place.x, this.place.y, this.place.z).applyMatrix4(this.m)) > MR_CLEAR) { S.root.visible = false; continue; }
      this.roads.get(p.street)!.visible = false; const r = this.resting.get(p.street); if (r) r.group.visible = false;
      const off = from(this.eye.copy(cam.position).applyMatrix4(this.m));
      S.root.visible = p === this.playing ? off < fog.far + 30 || !this.town.shown : this.town.shown && off < fog.far + 30;
      if (S.root.visible) S.frame(n.t, marvelAt(p.way, n.t, this.pose), this.eye, sky);
    }
    if (!this.town.shown) {
      for (const o of scene.children) if (o.visible && o !== this.rig && o !== this.playing!.made!.root && !(o as THREE.Light).isLight && !keep.includes(o)) this.hide(o);
      return;
    }
    if (this.playing && this.t > -MR_LAYS && this.t <= this.playing.way.secs && (this.town.lays ?? this.playing.made!.town(0).lays)) {
      const G = j.plan.graph; if (under.visible) this.hide(under);
      for (const { cx, cz, obj } of streamer.chunks.values()) if (obj.visible) { const T = G.tile(cx, cz); if (!T.nodes.length && !T.streets.length && !G.blocksOver(cx, cz).some((b) => G.blocks[b].inCity)) this.hide(obj); }
    }
    if (this.town.past) {
      const F = this.m.copy(this.playing!.frame).invert(), from = this.town.from ?? this.playing!.way.length / 2, world = this.engine.world, houses = [...this.resting.values()].map((r) => r.group);
      // (A set that says `from` lies over the town's near part, so of the town's own things only the tiles and the houses beyond it are drawn, and no traffic, people or skyline.)
      if (this.town.from !== undefined) { const kept = new Set<THREE.Object3D>([this.rig, this.playing!.made!.root, world, ...keep, ...houses, ...[...streamer.chunks.values()].map((c) => c.obj)]); for (const o of [...scene.children, ...world.children]) if (o.visible && !kept.has(o) && !(o as THREE.Light).isLight) this.hide(o); }
      // (The houses of the other marvels' streets go as the tiles round them do.)
      for (const r of this.resting.values()) if (r.group.visible) for (const p of r.parts) if (this.eye.set((p.x0 + p.x1) / 2, 0, 0).applyMatrix4(r.group.matrix).applyMatrix4(F).x < from) for (const m of p.meshes) if (m.visible) this.hide(m);
      for (const { obj } of streamer.chunks.values()) if (obj.visible && this.eye.set(obj.position.x + BLOCK / 2, 0, obj.position.z + BLOCK / 2).applyMatrix4(F).x < from) this.hide(obj);
    }
  }
  // What says whether a place in the world is seen under the roof of the show that has this frame (MarvelShow.indoors), once it is dressed. It is null for a show without one.
  get indoors(): ((at: THREE.Vector3) => boolean) | null {
    const p = this.playing, S = p?.made;
    if (!S?.indoors || !S.root.visible) return null;
    const to = this.m.copy(p!.frame).invert();
    return (at) => S.indoors!(this.e.copy(at).applyMatrix4(to));
  }
  private hide(o: THREE.Object3D) { o.visible = false; this.hidden.push(o); }
  leave() {
    const k = this.kept, cam = this.engine.camera, fog = this.engine.fog;
    for (const o of this.hidden) o.visible = true;
    this.hidden.length = 0;
    if (this.doors) { const { of, rear, cab } = this.doors; of.rearDoor = rear; of.cabDoor = cab; of.poseDoors(); this.doors = null; }
    if (this.moved) { this.rig.matrix.identity(); this.rig.matrixWorldNeedsUpdate = true; this.rig.updateMatrixWorld(true); this.moved = false; }
    if (!k) return;
    cam.position.copy(k.pos); cam.quaternion.copy(k.turn); cam.up.set(0, 1, 0); cam.fov = k.fov; cam.near = k.near; cam.far = k.far; fog.near = k.fogNear; fog.far = k.fogFar;
    cam.updateProjectionMatrix(); cam.updateMatrixWorld(); this.kept = null;
  }
}
// A marvel's frame in the world: its street's first junction, with x along the street.
function marvelFrame(plan: CityPlan, st: CStreet, out: THREE.Matrix4): THREE.Matrix4 {
  const A = plan.graph.nodes[st.n0];
  return out.makeRotationY(st.h0).setPosition(A.x, plan.ground.flat ? 0 : plan.ground.at(A.x, A.z), A.z);
}
