// A city's own large moving things (docs/long-day-cities.md, "A city's own dressing"): trains on a
// trestle, a Ferris wheel, boats, gulls, a mill wheel, and beams of light after dark. A city lists
// them (citydress.ts CityDress.movers), each a shape and a pose that is a pure function of journey
// time, so a scrubbed frame shows the same thing.
//
// They cost two draw calls at most. One BatchedMesh holds every solid mover in one short material,
// and a second holds the beams, drawn in the backdrop's pass (backdrop.ts) as Futura's searchlights
// are, so that a beam shows over the roofs. A copy beyond its reach, or that its pose hides, or out of
// the frame is not drawn, and a batch with nothing near makes no call.
//
// Its tall landmarks (CityDress.marks) are here too. A chunk's landmark fades out with the land by
// about 150 m, so each of these is drawn whole by one mesh that stands all through the visit, in the
// sea's material (sealife.ts farFog), which fogs over a longer way, and is never in a chunk as well.
// A second mesh holds their lights after dark. The two cost two draw calls.
import * as THREE from "three@0.187.0";
import { applyLampGlow } from "./atmosphere.ts";
import { CITY_DRESS } from "./citydress.ts";
import type { CityPlan } from "./cityplan.ts";
import { applyExactFog } from "./engine.ts";
import { Batch, keepWarm } from "./geom.ts";
import { LAMPS_ON, NIGHT_GLOW } from "./nightlight.ts";
import { OCCLUSION } from "./occlusion.ts";
import { farFog } from "./sealife.ts";

// Where a copy is: its origin in the world, turned by `roll` about its own x, then `pitch` about z,
// then `yaw` about y (a heading, as a vehicle's: +x goes to (cos yaw, -sin yaw)), and its scale.
// A pose starts each frame at 0, scale 1 and shown.
export interface MoverPose { x: number; y: number; z: number; yaw: number; pitch: number; roll: number; scale: number; show: boolean }
export interface CityMover {
  // Its shape about its own origin, facing +x. The tags that work on it are aux.z -1 (plain), -2 (a
  // warm lamp after dark), -3 and -4 (head and tail lamps) and -6 (its own colour after dark). A beam's
  // colours are light added to the sky, so black is nothing.
  draw(b: Batch): void;
  n?: number;                                        // copies (1 when not given): a fleet, or one at each of several sites
  pose(t: number, i: number, p: MoverPose, eye: { x: number; y: number; z: number }): void;    // copy i at journey time t (s), seen from `eye`
  reach?: number;                                    // m from the camera to its origin within which it is drawn (MOVER_REACH; a beam's, anywhere)
  beam?: boolean;                                    // a flat sheet of light in its x and y, only after dark: it is turned about its own y to face the camera
}
const UP = new THREE.Vector3(0, 1, 0);
const FLY_ROOM = 130, FLY_OVER = 16;   // m (clearOver)
export const MOVER_REACH = 230;   // m: past the streamed city's fogged edge

// A tall landmark: its shape about its own origin, the ground under (at[0], at[1]), turned by at[2].
// Its lights are boxes that shine after dark. What it stands on the pavement with is registered by a
// recipe of the city's own (decor.ts pavementObstacle), since a chunk knows nothing of it. One that stands
// in the sea (`atSea`) has no streets round its foot, which fades as the rest of it does.
// With `spot`, the part of a landmark's lights over the height `y0` shows only where one of its two spotlights falls on
// it. Each is a disc SPOT_R m in radius that wanders over the landmark's own z and y about the height `mid` (spotAt).
export interface MarkSpot { y0: number; mid: number; phase: number }
export interface CityMark { name: string; at: [x: number, z: number, rot: number]; draw(b: Batch): void; lights?(b: Batch): void; atSea?: boolean; spot?: MarkSpot }
// Where spotlight k (0 or 1) of a landmark falls at time t: m along its z, and over `mid`. spotLit's shader has the same sum.
const SPOT_R = 5.5;
export function spotAt(t: number, phase: number, k: number): [number, number] { return [7.5 * Math.sin(0.62 * t + phase + k * 2.6), 6 * Math.sin(0.43 * t + 1.7 * phase + k * 4.1)]; }
function spotLit<M extends THREE.Material>(m: M, time: { value: number }): M {
  const prev = m.onBeforeCompile.bind(m), prevKey = m.customProgramCacheKey.bind(m);
  m.onBeforeCompile = (shader, r) => {
    prev(shader, r);
    shader.uniforms.uSpotT = time;
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 aSpot; varying vec3 vSpot;").replace("#include <begin_vertex>", "#include <begin_vertex>\n\tvSpot = aSpot;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uSpotT; varying vec3 vSpot;").replace("#include <color_fragment>", `#include <color_fragment>
\tif (vSpot.z > 0.5) {
\t\tfloat near = 1e3, ph = vSpot.z - 1.0;
\t\tfor (float k = 0.0; k < 2.0; k++) near = min(near, distance(vSpot.xy, vec2(7.5 * sin(0.62 * uSpotT + ph + k * 2.6), 6.0 * sin(0.43 * uSpotT + 1.7 * ph + k * 4.1))));
\t\tif (near > ${SPOT_R.toFixed(1)}) discard;
\t\tdiffuseColor.rgb *= 1.0 - 0.6 * smoothstep(${(SPOT_R * 0.6).toFixed(2)}, ${SPOT_R.toFixed(1)}, near);
\t}`);
  };
  m.customProgramCacheKey = () => prevKey() + "|spotLit";
  return m;
}
export const MARK_REACH = 420;   // m: a landmark has faded into the haze here on a clear day
// The distance at which a clear day's fog is full in town (engine.ts setViewDistance, with
// STREAM_RADIUS cells streamed), and the heights over the ground between which a landmark goes from
// the land's fog to its own: its foot fades with the streets round it, which are not built beyond.
const MARK_FOG = 180, MARK_FOOT = [3, 18];
// A landmark is drawn past the camera's far plane, which stays at the fog's end so that the streets out
// there are still culled. Past four fifths of the way to the plane its depth is squeezed into what is
// left short of it, in order, which all distances to the horizon fit. (The streets that far off are
// lost in the fog.)
function pastFar<M extends THREE.Material>(m: M): M {
  const prev = m.onBeforeCompile.bind(m), prevKey = m.customProgramCacheKey.bind(m);
  m.onBeforeCompile = (shader, r) => {
    prev(shader, r);
    shader.vertexShader = shader.vertexShader.replace("#include <project_vertex>", `#include <project_vertex>
      float markEnd = -projectionMatrix[2][2], markFar = projectionMatrix[3][2] / (1.0 - markEnd), markFrom = markEnd + projectionMatrix[3][2] / (0.8 * markFar);
      float markAt = gl_Position.z / gl_Position.w;
      if (gl_Position.w > 0.0 && markAt > markFrom) gl_Position.z = gl_Position.w * (markFrom + (markAt - markFrom) * (0.99999 - markFrom) / (markEnd - markFrom));`);
  };
  m.customProgramCacheKey = () => prevKey() + "|pastFar";
  return m;
}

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
  private marks: CityMark[] = []; private markPlan: CityPlan | null = null;
  private markGeos: { solid: THREE.BufferGeometry[]; light: THREE.BufferGeometry[]; map: ReturnType<typeof OCCLUSION.add>[] } = { solid: [], light: [], map: [] };
  private markMeshes: THREE.Mesh[] = [];
  private tops: { x: number; z: number; top: number }[] = [];   // (where the landmarks stand tall, for what flies: clearOver)
  private readonly markFog = { solid: { value: 1 }, light: { value: 1 } };
  private readonly spotTime = { value: 0 };
  private readonly markMat: THREE.Material; private readonly markLight: THREE.MeshBasicMaterial;
  private readonly pose: MoverPose = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, scale: 1, show: true };
  private readonly mat = new THREE.Matrix4(); private readonly q = new THREE.Quaternion(); private readonly r = new THREE.Quaternion(); private readonly e = new THREE.Euler(0, 0, 0, "YZX"); private readonly v = new THREE.Vector3(); private readonly s = new THREE.Vector3();
  exact = false;   // (a scrubbed frame shows the movers the played one does: every shape drawn at once)

  // `base`: the ground's material, as the sea's is made from (SeaLife), so the landmarks' programs are
  // the sea's; `lit` gives it the streetlight that falls on everything in the world.
  constructor(private readonly world: THREE.Object3D, private readonly back: THREE.Object3D, base: THREE.Material, lit: (m: THREE.Material) => void) {
    this.markMat = pastFar(farFog(base.clone(), this.markFog.solid)); lit(this.markMat);
    this.markLight = spotLit(pastFar(farFog(new THREE.MeshBasicMaterial({ vertexColors: true }), this.markFog.light)), this.spotTime);
  }

  // Both materials' programs, made on a speck at the start, so the first city with movers stalls no
  // frame (geom.ts keepWarm).
  warm(parent: THREE.Object3D) {
    for (const mat of [this.markMat, this.markLight]) {
      const b = new Batch(); b.box(0, 0, 0, 1, 1, 1, 0);
      const g = b.build(mat)!.geometry; g.setAttribute("aLow", new THREE.BufferAttribute(new Float32Array(g.getAttribute("position").count), 1));
      keepWarm(parent, g, mat);
    }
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
    for (const m of this.markMeshes) { m.removeFromParent(); m.geometry.dispose(); }
    for (const g of [...this.markGeos.solid, ...this.markGeos.light]) g.dispose();
    for (const f of this.markGeos.map) OCCLUSION.remove(f);
    this.batches = []; this.shapes.clear(); this.markMeshes = []; this.markGeos = { solid: [], light: [], map: [] }; this.tops = [];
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
  // One landmark's shape and its lights, placed, with how far each vertex fogs as the land does
  // (sealife.ts farFog's aLow); it goes into the camera's map of what stands in its way.
  private mark(m: CityMark, plan: CityPlan) {
    const g0 = plan.ground.at(m.at[0], m.at[1]), M = this.mat.makeRotationY(m.at[2]).setPosition(m.at[0], g0, m.at[1]);
    for (const [list, mat, fn] of [[this.markGeos.solid, this.markMat, m.draw], [this.markGeos.light, this.markLight, m.lights]] as const) {
      const b = new Batch(); fn?.call(m, b);
      const mesh = b.build(mat);
      if (!mesh) continue;
      // (Its place on the landmark for the spotlights to fall on, and their phase, from 1; 0 is always lit.)
      if (mat === this.markLight) {
        const L = mesh.geometry.getAttribute("position"), at = new Float32Array(L.count * 3), s = m.spot;
        if (s) for (let i = 0; i < L.count; i++) if (L.getY(i) > s.y0) { at[i * 3] = L.getZ(i); at[i * 3 + 1] = L.getY(i) - s.mid; at[i * 3 + 2] = 1 + s.phase; }
        mesh.geometry.setAttribute("aSpot", new THREE.BufferAttribute(at, 3));
      }
      const g = mesh.geometry.applyMatrix4(M), P = g.getAttribute("position") as THREE.BufferAttribute, low = new Float32Array(P.count), cells = new Map<string, number>();
      for (let i = 0; i < P.count; i++) {
        const x = P.getX(i), y = P.getY(i), z = P.getZ(i), u = Math.max(0, Math.min(1, (y - plan.ground.at(x, z) - MARK_FOOT[0]) / (MARK_FOOT[1] - MARK_FOOT[0])));
        low[i] = m.atSea ? 0 : 1 - u * u * (3 - 2 * u);
        const k = `${Math.round(x / 20)},${Math.round(z / 20)}`;
        if (y > (cells.get(k) ?? 30)) cells.set(k, y);
      }
      g.setAttribute("aLow", new THREE.BufferAttribute(low, 1));
      list.push(g);
      if (list !== this.markGeos.solid) continue;
      for (const [k, top] of cells) { const [x, z] = k.split(",").map(Number); this.tops.push({ x: x * 20, z: z * 20, top }); }
      this.markGeos.map.push(OCCLUSION.add(mesh, 0, 0, [], "mark", null, 0, "all"));
    }
  }
  private joinMarks() {
    for (const [list, mat] of [[this.markGeos.solid, this.markMat], [this.markGeos.light, this.markLight]] as const) {
      if (!list.length) continue;
      const all = new THREE.BufferGeometry();
      for (const name of ["position", "normal", "color", "aLow", ...(mat === this.markLight ? ["aSpot"] : [])]) {
        const as = list.map((g) => g.getAttribute(name) as THREE.BufferAttribute), one = as[0], arr = new (one.array as any).constructor(as.reduce((n, a) => n + a.array.length, 0));
        let o = 0; for (const a of as) { arr.set(a.array, o); o += a.array.length; }
        all.setAttribute(name, new THREE.BufferAttribute(arr, one.itemSize, one.normalized));
      }
      for (const g of list) g.dispose();
      list.length = 0;
      const mesh = new THREE.Mesh(all, mat); mesh.frustumCulled = false; this.markMeshes.push(mesh); this.world.add(mesh);
    }
  }
  // The height that what flies past (x, z) keeps above, so it goes over the landmarks: 0 where there is
  // none within FLY_ROOM m, and "y" at least FLY_OVER m over the top of one it passes.
  clearOver(x: number, z: number): number {
    let y = 0;
    for (const t of this.tops) { const d = Math.hypot(t.x - x, t.z - z); if (d < FLY_ROOM) { const u = Math.min(1, (FLY_ROOM - d) / (FLY_ROOM - 45)); y = Math.max(y, (t.top + FLY_OVER) * u * u * (3 - 2 * u)); } }
    return y;
  }
  private movers: CityMover[] = [];

  // How the landmarks fog in weather this foggy (0 to 1): out to their own reach, and as fog comes in
  // as near as the land does, in a city that asks for that (CityDress.marksFog).
  setFog(fog: number) {
    const D = this.plan && CITY_DRESS[this.plan.style.city ?? ""], far = MARK_FOG / (D?.markReach ?? MARK_REACH);
    this.markFog.solid.value = this.markFog.light.value = D?.marksFog ? far + (1 - far) * fog : far;
  }

  // The plan's movers at journey time t, seen from `cam`. `presence` is how far the town's skyline
  // stands (Backdrop.setPresence), by which its landmarks rise, and the lamps of its beams with them.
  // `lamp` is the lantern of the town's lighthouse, where it has the usual one (sealife.ts).
  update(t: number, plan: CityPlan, cam: THREE.Vector3, presence: number, lamp: { x: number; y: number; z: number } | null) {
    const D = CITY_DRESS[plan.style.city ?? ""];
    if (plan !== this.plan) {
      this.plan = plan; this.clear();
      this.movers = [...(D?.movers?.(plan) ?? []), ...(lamp ? lighthouseLight(lamp) : [])]; this.queue = [...this.movers]; this.marks = [...(D?.marks?.(plan) ?? [])];
    }
    if (this.queue.length) {
      do { const m = this.queue.shift()!; this.shapes.set(m, this.shapeOf(m)); } while (this.exact && this.queue.length);
      if (!this.queue.length) this.gather(this.movers);
    }
    if (this.marks.length && (this.exact || !this.queue.length)) {
      do this.mark(this.marks.shift()!, plan); while (this.exact && this.marks.length);
      if (!this.marks.length) this.joinMarks();
    }
    this.world.localToWorld(this.v.set(0, 0, 0));
    const ox = this.v.x, oz = this.v.z, eye = { x: cam.x - ox, y: cam.y, z: cam.z - oz };
    for (const m of this.markMeshes) { m.scale.y = Math.max(0.001, presence); m.visible = presence > 0.01 && (m.material !== this.markLight || LAMPS_ON.value > 0.05); }
    const night = NIGHT_GLOW.value, p = this.pose;
    this.light.opacity = night; this.spotTime.value = t;
    for (const { mesh, items } of this.batches) {
      const beams = mesh.material === this.light;
      let any = false;
      if (!beams || night > 0.02) for (const { m, ids } of items) {
        const reach = m.reach ?? (beams ? Infinity : MOVER_REACH);
        for (let i = 0; i < ids.length; i++) {
          p.x = p.y = p.z = p.yaw = p.pitch = p.roll = 0; p.scale = 1; p.show = true;
          m.pose(t, i, p, eye);
          const on = p.show && Math.hypot(p.x + ox - cam.x, p.z + oz - cam.z) < reach;
          mesh.setVisibleAt(ids[i], on);
          if (!on) continue;
          any = true;
          this.q.setFromEuler(this.e.set(p.roll, p.yaw, p.pitch));
          if (beams) { this.v.set(eye.x - p.x, eye.y - p.y, eye.z - p.z).applyQuaternion(this.r.copy(this.q).invert()); this.q.multiply(this.r.setFromAxisAngle(UP, Math.atan2(this.v.x, this.v.z))); }
          mesh.setMatrixAt(ids[i], this.mat.compose(beams ? this.v.set(p.x + ox - cam.x, p.y * presence, p.z + oz - cam.z) : this.v.set(p.x, p.y, p.z), this.q, this.s.setScalar(p.scale)));
        }
      }
      mesh.visible = any;
    }
  }

  // The middle and radius of each copy drawn this frame, seen from `cam`, and of each landmark (its
  // upper half, which shows over the roofs), with how far off it counts as seen, for tools/run/glance.ts.
  drawn(cam: THREE.Vector3, each: (k: string, x: number, y: number, z: number, r: number, far: number) => void) {
    const D = this.plan && CITY_DRESS[this.plan.style.city ?? ""], reach = D?.markReach ?? MARK_REACH;
    for (const m of this.markMeshes.length ? D!.marks!(this.plan!) : []) {
      const tall = this.tops.filter((t) => Math.hypot(t.x - m.at[0], t.z - m.at[1]) < 60).reduce((a, t) => Math.max(a, t.top), 20);
      each(`mark ${m.name}`, m.at[0], tall * 0.75, m.at[1], 4, reach);
    }
    const sp = new THREE.Sphere();
    for (const { mesh, items } of this.batches) if (mesh.visible) items.forEach(({ ids }, k) => {
      for (const id of ids) if (mesh.getVisibleAt(id)) { mesh.getMatrixAt(id, this.mat); mesh.getBoundingSphereAt(k, sp); sp.applyMatrix4(this.mat); const o = mesh.material === this.light ? 1 : 0; each(o ? `beam ${k}` : `mover ${k}`, sp.center.x + o * cam.x, sp.center.y, sp.center.z + o * cam.z, sp.radius, o ? 900 : MOVER_REACH + sp.radius); }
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
// A beam of light from its lamp at the origin up +y, `len` m long and `r0` to `r1` m to either side: a
// CityMover's draw. It is brightest along its middle and fades to nothing at its sides and its end.
export function moverBeam(b: Batch, len: number, r0: number, r1: number, c: number) {
  const N = 14, K = 12, half = (u: number) => r0 + (r1 - r0) * u;
  const P = (i: number, k: number): P3 => { const u = (i / N) ** 1.5; return [(k / K * 2 - 1) * half(u), u * len, 0]; };
  shine(b, c, (p) => { for (let i = 0; i < N; i++) for (let k = 0; k < K; k++) sheet(p, P(i, k), P(i, k + 1), P(i + 1, k + 1), P(i + 1, k)); },
    (x, y) => { const u = y / len, v = x / half(u); return Math.max(0, 1 - v * v) ** 1.5 * (1 - u) / (1 + 0.6 * u); });
}
type P3 = [number, number, number];
function sheet(b: Batch, p: P3, q: P3, r: P3, o: P3) { b.tri(...p, ...q, ...r, 0xffffff, [0, 0, 1]); b.tri(...p, ...r, ...o, 0xffffff, [0, 0, 1]); }
// What `draw` draws, in the colour c, each corner as bright to the eye (0 to 1) as `light` has it.
function shine(b: Batch, c: number, draw: (p: Batch) => void, light: (x: number, y: number) => number) {
  const p = new Batch(), col = new THREE.Color(c); draw(p);
  const m = p.take();
  for (let o = 0; o < m.count * 3; o += 3) { const k = light(m.pos[o], m.pos[o + 1]) ** 2.2; m.col[o] = k * col.r; m.col[o + 1] = k * col.g; m.col[o + 2] = k * col.b; }
  b.stamp(m, 0, 0, 0, 0);
}
// A lighthouse's light: two opposite beams that go round once in LIGHT_TURN s, a little above level, and the
// glow round the lantern, which swells as either swings past the camera.
const LIGHT_REACH = 260, LIGHT_TURN = 13, LIGHT_COLOR = 0xffecbc;
export function lighthouseLight(lamp: { x: number; y: number; z: number }): CityMover[] {
  const turn = Math.PI * 2 / LIGHT_TURN;
  return [
    { n: 2, beam: true, draw: (b) => moverBeam(b, LIGHT_REACH, 2, 19, LIGHT_COLOR), pose(t, i, p) { p.x = lamp.x; p.y = lamp.y; p.z = lamp.z; p.yaw = t * turn + i * Math.PI; p.pitch = -Math.PI / 2; } },
    { beam: true,
      draw(b) {
        const R = [0, 0.1, 0.2, 0.3, 0.45, 0.6, 0.8, 1].map((k) => k * 12), P = (a: number, r: number): P3 => [Math.sin(a * Math.PI / 10) * r, Math.cos(a * Math.PI / 10) * r, 0];
        shine(b, LIGHT_COLOR, (p) => { for (let i = 1; i < R.length; i++) for (let a = 0; a < 20; a++) sheet(p, P(a, R[i - 1]), P(a + 1, R[i - 1]), P(a + 1, R[i]), P(a, R[i])); },
          (x, y) => 0.95 * Math.max(0, 1 - Math.hypot(x, y) / 12) ** 1.5);
      },
      pose(t, _i, p, eye) { p.x = lamp.x; p.y = lamp.y; p.z = lamp.z; p.scale = 0.7 + 1.3 * Math.abs(Math.cos(t * turn - Math.atan2(p.z - eye.z, eye.x - p.x))) ** 60; } },
  ];
}
