// The viewer's subject of the elephants on stilts (tools/view.ts): a prototype of a mover for the surrealist
// town. Elephants with legs 29 m long carry small houses across the road at the edge of town, and a Ryder box
// truck drives between their legs.
//   make view VIDEO=1 VIEW='stilts cam=fixed secs=14; stilts cam=chase secs=14; stilts cam=low secs=10'
//
// An elephant's pose (svelPose) is a pure function of how far it has walked and of nothing else, so it is a
// pure function of time and its index. Its stride is twice the road's width and more, and its phases are set so
// that every foot lands on a verge and is lifted clear over the carriageway. Nothing has to time the traffic.
import * as THREE from "three@0.187.0";
import { Batch } from "../../src/geom.ts";
import { Truck, TruckKit } from "../../src/truck.ts";
import { num } from "./subject.ts";
import type { Built, Subject, ViewCtx } from "./subject.ts";

// ---- what stands in the sun -----------------------------------------------------------------------------
// Shadows on the truck, the houses and the elephants. The sun's rays are parallel, so whatever stands in them is laid flat on the
// plane across them: a leg's piece, a body or a load is a line on that plane with a width. A lit fragment finds its own
// place there and is in shade when it lies within the width of a line that is nearer the sun. Each receiver holds the
// SVEL_CASTS lines nearest to it, which are its only cost: a few uniforms a frame, no pass and no texture.
const SVEL_CASTS = 12, SVEL_CLEAR = 6;   // (m toward the sun within which nothing shades: an elephant does not shade itself)
export interface SvelCast { a: THREE.Vector3; b: THREE.Vector3; r: number }
export class SvelSun {
  readonly lines = { value: Array.from({ length: SVEL_CASTS }, () => new THREE.Vector4()) };
  readonly sizes = { value: Array.from({ length: SVEL_CASTS }, () => new THREE.Vector2(0, -1e4)) };   // (its half width, and its place toward the sun)
  readonly deep = { value: 1 }; readonly fill = { value: new THREE.Color(0) };   // (how dark the shade is, and a light of the receiver's own)
  readonly turn = { value: new THREE.Matrix3() };
  private readonly u = new THREE.Vector3(); private readonly v = new THREE.Vector3(); private readonly L = new THREE.Vector3();
  constructor(L?: THREE.Vector3) { if (L) this.aim(L); }
  aim(L: THREE.Vector3) {
    const { u, v } = this; this.L.copy(L); u.set(0, 1, 0).cross(L).normalize(); v.copy(L).cross(u);
    this.turn.value.set(u.x, u.y, u.z, v.x, v.y, v.z, L.x, L.y, L.z); return this;
  }
  // Takes the lines nearest to `at`, which is `size` m in radius, of those that stand toward the sun from it.
  take(casts: SvelCast[], n: number, at: THREE.Vector3 | null, size = 0) {
    const { u, v, L } = this, cx = at ? at.dot(u) : 0, cy = at ? at.dot(v) : 0, cl = at ? at.dot(L) : 0, best: [number, number][] = [];
    for (let i = 0; i < n; i++) {
      const c = casts[i]; let d = 0;
      if (at) {
        if (Math.max(c.a.dot(L), c.b.dot(L)) < cl) continue;
        const ax = c.a.dot(u), ay = c.a.dot(v), bx = c.b.dot(u) - ax, by = c.b.dot(v) - ay, t = Math.max(0, Math.min(1, ((cx - ax) * bx + (cy - ay) * by) / (bx * bx + by * by || 1)));
        d = Math.hypot(cx - ax - bx * t, cy - ay - by * t) - c.r; if (d > size) continue;
      }
      best.push([d, i]);
    }
    if (best.length > SVEL_CASTS) best.sort((a, b) => a[0] - b[0]);
    for (let k = 0; k < SVEL_CASTS; k++) { const c = k < best.length ? casts[best[k][1]] : null; if (c) { this.lines.value[k].set(c.a.dot(u), c.a.dot(v), c.b.dot(u), c.b.dot(v)); this.sizes.value[k].set(c.r, (c.a.dot(L) + c.b.dot(L)) / 2); } else this.sizes.value[k].set(0, -1e4); }
    return best.length;
  }
  // A lit material that stands in this sun.
  on<M extends THREE.Material>(m: M): M {
    const prev = m.onBeforeCompile.bind(m), key = m.customProgramCacheKey.bind(m);
    m.onBeforeCompile = (s, r) => {
      prev(s, r); Object.assign(s.uniforms, { uSunLines: this.lines, uSunSizes: this.sizes, uSunDeep: this.deep, uSunFill: this.fill, uSunTurn: this.turn });
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vSunAt; uniform mat3 uSunTurn;").replace("#include <project_vertex>", `#include <project_vertex>
{ vec4 q = vec4(transformed, 1.0);
#ifdef USE_BATCHING
q = batchingMatrix * q;
#endif
#ifdef USE_INSTANCING
q = instanceMatrix * q;
#endif
vSunAt = uSunTurn * (modelMatrix * q).xyz; }`);
      s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
varying vec3 vSunAt; uniform vec4 uSunLines[${SVEL_CASTS}]; uniform vec2 uSunSizes[${SVEL_CASTS}]; uniform float uSunDeep; uniform vec3 uSunFill;`)
        .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
{ float shade = 0.0;
for (int i = 0; i < ${SVEL_CASTS}; i++) if (uSunSizes[i].y > vSunAt.z + ${SVEL_CLEAR.toFixed(1)}) {
  vec4 l = uSunLines[i]; vec2 p = vSunAt.xy - l.xy, d = l.zw - l.xy;
  float r = uSunSizes[i].x; shade = max(shade, 1.0 - smoothstep(r - 0.12, r + 0.12, length(p - d * clamp(dot(p, d) / max(dot(d, d), 1e-4), 0.0, 1.0)))); }
reflectedLight.directDiffuse *= 1.0 - shade * uSunDeep; reflectedLight.indirectDiffuse += diffuseColor.rgb * uSunFill; }`);
    };
    m.customProgramCacheKey = () => key() + "|svel-sun"; m.needsUpdate = true; return m;
  }
}
// A square of light that fades from its middle to its edge, laid by its corners: `at` gives the place of (u, v), each -1 to 1.
export function svelGlow(at: (u: number, v: number) => [number, number, number], color: number, peak: (u: number, v: number) => number): THREE.Mesh {
  const N = 14, P: number[] = [], C: number[] = [], I: number[] = [], c = new THREE.Color(color);
  for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) { const u = i / N * 2 - 1, v = j / N * 2 - 1, k = peak(u, v); P.push(...at(u, v)); C.push(c.r * k, c.g * k, c.b * k); if (i < N && j < N) { const a = i * (N + 1) + j; I.push(a, a + 1, a + N + 2, a, a + N + 2, a + N + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide })); m.frustumCulled = false; return m;
}
// ---- the stage both prototypes share ---------------------------------------------------------------
export const SVEL_V = 11;              // m/s: the truck
export const SVEL_LANE = 3;            // m: its lane's middle from the road's, as on the country road (country.ts LANE)
let svelKit: TruckKit | null = null;
export const svelKitSun = new SvelSun();   // (The kit's materials are shared, so they stand in one sun, which each subject aims.)
// A box truck on the road along +x, its rear axle at `x0` + 11 t.
export function svelTruck(root: THREE.Object3D) {
  const fresh = !svelKit, kit = svelKit ??= new TruckKit(), sun = svelKitSun, T = new Truck(kit, "box16"); root.add(T.root);
  if (fresh) for (const m of [kit.paint, kit.paintInstanced, ...Object.values(kit.livery)]) sun.on(m);
  // Its lights after dark: the headlights' pool on the road, and a glow round each lamp.
  const lamps = new THREE.Group(), round = (u: number, v: number) => Math.max(0, 1 - Math.hypot(u, v)) ** 2; lamps.visible = false; root.add(lamps);
  lamps.add(svelGlow((u, v) => [17 + u * 12, 0.09, v * (2.6 + (u + 1) * 1.6)], 0xffe2ae, (u, v) => 0.5 * Math.max(0, 1 - v * v) ** 2.5 * Math.min(1, (u + 1) * 2.5) ** 2 * Math.max(0, 1 - (u + 1) / 2) ** 2));
  for (const z of [-0.85, 0.85]) { lamps.add(svelGlow((u, v) => [5.25, 0.95 + u * 0.9, z + v * 0.9], 0xfff0cc, (u, v) => 0.9 * round(u, v))); lamps.add(svelGlow((u, v) => [-1.95, 0.8 + u * 0.7, z + v * 0.7], 0xff2a18, (u, v) => 0.8 * round(u, v))); }
  return { T, at(t: number, x0: number, dark: boolean) { kit.paintLiveries(); T.setPose(x0 + SVEL_V * t, SVEL_LANE, 0); T.distance = SVEL_V * t; T.speed = SVEL_V; T.headlights = dark; T.update(0, t); lamps.visible = dark; lamps.position.set(x0 + SVEL_V * t, 0, SVEL_LANE); sun.fill.value.setHex(dark ? 0x8a7a68 : 0).multiplyScalar(0.9); return T.root.position.x; } };
}
// The camera behind the truck: 11 m behind its tail and 13 m up, aimed `ahead` m past its rear axle.
export function svelChase(cam: THREE.PerspectiveCamera, x: number, ahead: number, up = 0) {
  cam.position.set(x - 1.8 - 11, 13, SVEL_LANE); cam.up.set(0, 1, 0); cam.lookAt(x + ahead, up, SVEL_LANE * 0.5);
}
// A dome of sky shaded from the horizon (`low`) up (`high`).
export function svelSky(low: number, high: number): THREE.Mesh {
  const g = new THREE.SphereGeometry(1500, 24, 24), P = g.getAttribute("position"), c = new Float32Array(P.count * 3), a = new THREE.Color(low), b = new THREE.Color(high), m = new THREE.Color();
  for (let i = 0; i < P.count; i++) { const u = Math.max(0, Math.min(1, P.getY(i) / 1500 / 0.7)); m.copy(a).lerp(b, Math.pow(u, 0.7)); c.set([m.r, m.g, m.b], i * 3); }
  g.setAttribute("color", new THREE.BufferAttribute(c, 3));
  const k = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false })); k.renderOrder = -10; k.frustumCulled = false;
  return k;
}
// The stage's sun and sky light, which the viewer sets each frame before a subject's own frame.
export function svelLights(ctx: ViewCtx) {
  const sun = ctx.scene.children.find((o) => o instanceof THREE.DirectionalLight) as THREE.DirectionalLight, hemi = ctx.scene.children.find((o) => o instanceof THREE.HemisphereLight) as THREE.HemisphereLight;
  return { sun, hemi };
}
// A shape from a Batch, with the tags that the lit material reads.
export function svelShape(draw: (b: Batch) => void, mat: THREE.Material): THREE.BufferGeometry {
  const b = new Batch(); draw(b); const g = b.build(mat)!.geometry;
  if (!g.getAttribute("aAux")) { const a = new Float32Array(g.getAttribute("position").count * 3); for (let i = 2; i < a.length; i += 3) a[i] = -1; g.setAttribute("aAux", new THREE.BufferAttribute(a, 3)); }
  return g;
}
// The triangles of everything under `o` that is shown.
export function svelTris(o: THREE.Object3D): number {
  let n = 0; o.traverseVisible((m) => { if (m instanceof THREE.Mesh) n += (m.geometry.index ?? m.geometry.getAttribute("position")).count / 3 * (m instanceof THREE.InstancedMesh ? m.count : 1); }); return n;
}
// Logs what a frame drew: every draw and triangle on the stage, and those of the prototype's own meshes.
export function svelCount(ctx: ViewCtx, name: string, own: () => string, every = 1) {
  let said = 0;
  return (t: number) => {
    const I = ctx.renderer.info; if (I.render.triangles === 0 || t < said) return;
    said = t + every; ctx.sys.log(`${name}: t ${t.toFixed(every < 1 ? 2 : 1)} last frame ${I.render.triangles} triangles in ${I.render.calls} draws, ${I.programs?.length} programs; ${own()}`);
  };
}

// ---- the elephants ----------------------------------------------------------------------------------
export const SVEL_SPEED = 2.1;   // m/s: an elephant
const SVEL_STRIDE = 20, SVEL_DUTY = 0.62;   // m, the share of a stride a foot stands
const SVEL_HIP = 28, SVEL_HX = 3.2, SVEL_HZ = 1.45, SVEL_LIFT = 5.8;   // m: the hips' height, their places on the body, a foot's lift
const SVEL_LEG = [7.6, 6.4, 5.9, 5.2, 3.9];                   // m: a leg's five pieces, hip to ankle
const SVEL_ANKLE = 0.8;   // m: the foot's height
// How far each piece leans forward for one unit of folding. A leg bends one way in a long curve: the thigh swings
// forward, the knee leads, and the shank and foot trail under it. A hind leg bends a little higher up than a fore leg.
const SVEL_FOLD = [[0.92, 0.72, -0.02, -0.72, -0.88], [0.78, 0.9, 0.3, -0.66, -0.98]];
// Each foot: hind or fore, its side, and its phase, so that it lands 5 m from the road's middle. The hind foot
// lands first and the fore foot of the same side 0.18 of a stride after it.
const SVEL_FEET = [[-1, -1, 0], [1, -1, 0.5], [-1, 1, 0.5], [1, 1, 0]].map(([fore, side, half]) => ({ fore, side, phase: (fore * SVEL_HX + SVEL_DUTY * SVEL_STRIDE / 2 - 5) / SVEL_STRIDE + half }));
const SVEL_TRUNK = 8;

const SVEL_SKIN = 0x7d7770, SVEL_SHANK = 0x6a645e, SVEL_KNUCKLE = 0x57514c, SVEL_STRAP = 0xb9842c, SVEL_QUILT = 0x2f4a63;
const svelBarrel = [[0, 0], [0.42, 0.02], [0.74, 0.1], [0.93, 0.24], [1, 0.42], [0.99, 0.6], [0.9, 0.78], [0.66, 0.92], [0.34, 0.985], [0, 1]] as const;
const svelRound = [[0, 0], [0.55, 0.1], [0.9, 0.3], [1, 0.5], [0.9, 0.7], [0.55, 0.9], [0, 1]] as const;

// A flat strap round the body at x, `w` wide, over an ellipse about height `cy`.
function svelGirth(b: Batch, x: number, w: number, cy: number, ry: number, rz: number, color: number) {
  const N = 14, at = (i: number, s: number) => { const a = i / N * Math.PI * 2; return [x + s * w / 2, cy + Math.cos(a) * ry, Math.sin(a) * rz]; };
  for (let i = 0; i < N; i++) b.poly([at(i, 1), at(i, -1), at(i + 1, -1), at(i + 1, 1)], null, color);
}
// A lit window or a door on a house's wall: `face` 0 +x, 1 -x, 2 +z, 3 -z.
function svelPane(b: Batch, face: number, along: number, y: number, out: number, w: number, h: number, color: number, lit = false) {
  if (lit) b.aux.z = -2;
  if (face < 2) b.box((face ? -1 : 1) * out, y, along, 0.12, h, w, color); else b.box(along, y, (face === 3 ? -1 : 1) * out, w, h, 0.12, color);
  b.aux.z = -1;
}
// The three small buildings the elephants carry, standing on y 0: a gabled cottage, a signal cabin, a town house.
function svelLoad(b: Batch, kind: number) {
  const GLASS = 0x39424a;
  if (kind === 0) {
    b.box(0, 1.5, 0, 4.4, 3, 3.4, 0xe6dcc6); b.prism(0, 3.75, 0, 4.9, 1.7, 4.1, 0x8c4534); b.box(-1.4, 4.6, 0.5, 0.6, 1.6, 0.6, 0x9a5a44);
    for (const f of [2, 3]) { svelPane(b, f, -1.3, 1.7, 1.7, 0.9, 1.1, GLASS, true); svelPane(b, f, 1.3, 1.7, 1.7, 0.9, 1.1, GLASS); svelPane(b, f, 0, 1.05, 1.7, 0.9, 2.1, 0x3d5a48); }
    for (const f of [0, 1]) svelPane(b, f, 0, 1.8, 2.2, 1, 1.1, GLASS, f === 0);
  } else if (kind === 1) {
    b.box(0, 1.1, 0, 3.6, 2.2, 3, 0x96584a); b.box(0, 2.95, 0, 4.4, 1.5, 3.6, 0xe9e2cf); b.box(0, 3.05, 0, 4.46, 0.85, 3.66, GLASS);
    for (const x of [-2.2, -0.75, 0.75, 2.2]) for (const z of [-1.82, 1.82]) b.box(x, 3.05, z, 0.16, 0.9, 0.12, 0xe9e2cf);
    b.prism(0, 4.15, 0, 5.1, 0.9, 4.4, 0x46505a); svelPane(b, 2, 0.9, 1, 1.5, 0.8, 1.8, 0x2c3f52); svelPane(b, 3, -0.9, 1, 1.5, 0.8, 1.8, 0x2c3f52);
    b.aux.z = -2; b.box(0.75, 3.05, 1.85, 1.2, 0.7, 0.05, GLASS); b.box(-1.5, 3.05, -1.85, 1.2, 0.7, 0.05, GLASS); b.aux.z = -1;
  } else {
    b.box(0, 2.5, 0, 3.3, 5, 3, 0xc3c9c2); b.box(0, 5.1, 0, 3.7, 0.35, 3.4, 0x6c7470); b.box(0.9, 5.7, -0.8, 0.5, 1, 0.5, 0x7a5a4c);
    for (const f of [0, 1, 2, 3]) for (const y of [1.6, 3.8]) for (const s of [-0.75, 0.75]) svelPane(b, f, s, y, f < 2 ? 1.65 : 1.5, 0.7, 1.15, GLASS, (f + (y > 2 ? 1 : 0) + (s > 0 ? 1 : 0)) % 3 === 0);
  }
}
// The body with its harness and load, about the middle of its four hips.
function svelBody(b: Batch, kind: number) {
  b.pod("svelBarrel", svelBarrel, -5, 1.5, 0, 9.8, 2.55, 2.2, SVEL_SKIN, 14);
  b.pod("svelRound", svelRound, -3.6, 0.35, 0, 6.6, 1.75, 1.75, 0x6f6963, 12);          // (the belly's sag)
  for (const x of [-SVEL_HX, SVEL_HX]) for (const z of [-1, 1]) b.lathe("svelRound", svelRound, x, -1.6, z * 1.25, 1.15, 4.4, SVEL_SKIN, 10);
  b.pod("svelRound", svelRound, 2.7, 2.1, 0, 3, 1.6, 1.35, SVEL_SKIN, 10);                // (the neck)
  // The harness: two girths, a breast strap, and a quilted removal blanket under a timber pallet.
  svelGirth(b, -1.5, 0.45, 1.4, 2.72, 2.33, SVEL_STRAP); svelGirth(b, 1.7, 0.45, 1.4, 2.72, 2.33, SVEL_STRAP);
  for (const z of [-1, 1]) { b.box(0.1, 2.6, z * 2.0, 5.4, 1.9, 0.5, SVEL_QUILT); b.box(0.1, 1.62, z * 2.02, 5.45, 0.22, 0.54, 0xd9cfb8); b.box(3, 1.9, z * 1.9, 2.8, 0.35, 0.3, SVEL_STRAP); }
  b.box(0.1, 3.75, 0, 5.4, 0.5, 4.2, SVEL_QUILT);
  for (const z of [-1.7, 0, 1.7]) b.box(0.1, 4.15, z, 5.6, 0.35, 0.4, 0x6e5238);
  b.box(0.1, 4.42, 0, 5.8, 0.2, 4.3, 0xa07a50);
  b.dy = 4.52; svelLoad(b, kind); b.dy = 0;
}
// The head about the neck's pivot, its tusks short and its brow high.
function svelHead(b: Batch) {
  b.pod("svelRound", svelRound, -0.7, 0.5, 0, 3.4, 1.75, 1.4, SVEL_SKIN, 12);
  b.lathe("svelRound", svelRound, 0.75, 0.6, 0, 1.15, 2.1, SVEL_SKIN, 10);
  b.lathe("svelRound", svelRound, 1.7, -1.7, 0, 0.75, 2.6, SVEL_SKIN, 10);
  for (const z of [-1, 1]) {
    b.box(1.75, 0.75, z * 1.02, 0.28, 0.28, 0.16, 0x15120f);
    b.skin([[1.7, -0.9, z * 0.6], [2.4, -1.7, z * 0.75], [3.3, -2.0, z * 0.8]], (i) => [0.2, 0.17, 0.03][i], () => 0xf1ead6, 6);
  }
}
// One ear, hung from its root at the origin, reaching back (-x) and down; both faces are drawn.
function svelEar(b: Batch) {
  const E = [[0, 1.1], [-0.9, 1.5], [-2.1, 1.0], [-2.5, -0.2], [-2.0, -1.5], [-1.0, -2.3], [-0.3, -1.3]];
  b.poly(E.map(([x, y]) => [x, y, 0.09]), null, 0x68625c); b.poly([...E].reverse().map(([x, y]) => [x, y, -0.09]), null, 0x8d7c73);
}
// Piece k of a leg, from its joint at the origin down -y, with the knuckle at its top.
function svelPiece(b: Batch, k: number) {
  const L = SVEL_LEG[k];
  if (k === 0) b.skin([[0, 1, 0], [0, -0.6, 0], [0, -2.2, 0], [0, -L, 0]], (i) => [1.0, 0.95, 0.5, 0.31][i], () => SVEL_SKIN, 8);
  else { b.skin([[0, 0, 0], [0, -L * 0.25, 0], [0, -L, 0]], (i) => [0.4, 0.27, 0.36][i], () => SVEL_SHANK, 7); b.lathe("svelRound", svelRound, 0, -0.75, 0, 0.47, 1.5, SVEL_KNUCKLE, 8); }
}
function svelFoot(b: Batch) {
  b.lathe("svelRound", svelRound, 0, -0.5, 0, 0.45, 1, SVEL_KNUCKLE, 8);
  b.lathe("svelFoot", [[1, 0], [0.98, 0.25], [0.7, 0.7], [0.42, 1]], 0, -SVEL_ANKLE, 0, 0.85, SVEL_ANKLE, SVEL_SKIN, 10);
  for (const a of [-0.6, 0, 0.6]) b.box(Math.cos(a) * 0.8, -SVEL_ANKLE + 0.16, Math.sin(a) * 0.8, 0.16, 0.26, 0.3, 0xd8cfbc, -a);
}
function svelTrunkPiece(b: Batch) { b.skin([[0, 0.12, 0], [0, -1.08, 0]], (i) => [0.5, 0.43][i], () => SVEL_SKIN, 8); b.tubeSeg(0, -0.5, 0, 0.485, 0.14, 0x625c56, 8); }
function svelTail(b: Batch) { b.skin([[0, 0, 0], [-0.35, -1.6, 0], [-0.3, -3.2, 0]], (i) => [0.2, 0.12, 0.08][i], () => SVEL_SKIN, 5); b.lathe("svelRound", svelRound, -0.3, -4.1, 0, 0.24, 1.1, 0x2c2825, 6); }

const svelMod = (a: number, n: number) => ((a % n) + n) % n;
// Where foot k stands or swings when the body has walked `s` m from the road's middle: its place along the
// walk, its height and how far it is through its swing (0 while it stands).
export function svelFootAt(s: number, k: number): [number, number, number] {
  const F = SVEL_FEET[k], u = s / SVEL_STRIDE + F.phase, n = Math.floor(u), w = u - n, stand = (n - F.phase) * SVEL_STRIDE + F.fore * SVEL_HX + SVEL_DUTY * SVEL_STRIDE / 2;
  if (w < SVEL_DUTY) return [stand, 0, 0];
  const q = (w - SVEL_DUTY) / (1 - SVEL_DUTY), r = (1 - Math.cos(Math.PI * 2 * q)) / 2;
  // (It is over the height of a truck by the time it reaches one, and stays level from there, so the leg folds slowly.)
  return [stand + SVEL_STRIDE * q * q * (3 - 2 * q), SVEL_LIFT * (1 - (1 - r) ** 2.5), q];
}
// How far elephant i has walked past the road's middle at time t. It is over the road as the truck reaches it.
export interface SvelWalk { x: number; dir: 1 | -1; lead: number; kind: number; hidden?: boolean; size?: number; hurry?: (t: number) => number; moved?: THREE.Matrix4 }
export function svelWalked(w: SvelWalk, t: number, truck0: number): number { return SVEL_SPEED * (t - (w.x - 3 - truck0) / SVEL_V) + w.lead + (w.hurry?.(t) ?? 0); }

// Parts of one elephant in the order svelPose gives their matrices, by the name of their shape.
const SVEL_PARTS: string[] = ["body", "head", "ear", "ear", "tail", ...Array(SVEL_TRUNK).fill("trunk"), ...[0, 1, 2, 3].flatMap(() => ["leg0", "leg1", "leg2", "leg3", "leg4", "foot"])];
const svelQ = new THREE.Quaternion(), svelE = new THREE.Euler(), svelA = new THREE.Vector3(), svelB = new THREE.Vector3(), svelC = new THREE.Vector3(), svelOne = new THREE.Vector3(1, 1, 1);
const svelBodyM = new THREE.Matrix4(), svelHeadM = new THREE.Matrix4(), svelTmp = new THREE.Matrix4(), svelHipP = new THREE.Vector3(), svelDn = new THREE.Vector3(), svelFw = new THREE.Vector3(), svelSd = new THREE.Vector3(), svelJ = new THREE.Vector3();
// An elephant's pose in its walk's own frame (+x the way it walks, the road's middle at x 0), from how far it
// has walked (`s`) and its own number (`seed`): a matrix for each of SVEL_PARTS.
export function svelPose(s: number, seed: number, out: THREE.Matrix4[]) {
  const g = s / SVEL_STRIDE * Math.PI * 2, slow = g * 0.5 + seed * 2.1;
  // The body sways over the side that stands, dips a little at each of the two landings of a side, and nods.
  svelBodyM.compose(svelA.set(s, SVEL_HIP + 0.22 * Math.sin(2 * g + 0.4), 0.55 * Math.sin(g + 0.9)), svelQ.setFromEuler(svelE.set(0.045 * Math.sin(g + 0.5), 0.02 * Math.sin(g), 0.018 * Math.sin(2 * g), "YXZ")), svelOne);
  out[0].copy(svelBodyM);
  const at = (parent: THREE.Matrix4, to: THREE.Matrix4, x: number, y: number, z: number, rx: number, ry: number, rz: number) => to.compose(svelA.set(x, y, z), svelQ.setFromEuler(svelE.set(rx, ry, rz, "YXZ")), svelOne).premultiply(parent);
  at(svelBodyM, svelHeadM, 5.1, 2.5, 0, 0, 0.1 * Math.sin(slow), -0.05 + 0.06 * Math.sin(2 * g - 0.7)); out[1].copy(svelHeadM);
  for (const [i, k] of [[2, -1], [3, 1]] as const) at(svelHeadM, out[i], 0.35, 0.5, k * 1.2, 0, k * (0.5 + 0.16 * Math.sin(2 * g + seed + k * 0.3)), 0);
  at(svelBodyM, out[4], -4.75, 2.2, 0, 0.22 * Math.sin(g + 1), 0, 0);
  // The trunk hangs from the brow as a chain, and each piece swings a little behind the one over it.
  svelTmp.copy(svelHeadM).multiply(svelBodyM.clone().makeTranslation(2.0, -1.0, 0));
  for (let k = 0; k < SVEL_TRUNK; k++) {
    const c = 1 - k * 0.075, r = k === 0 ? 0.25 : -0.055 + 0.035 * Math.sin(2 * g - k * 0.45) + (k > 5 ? 0.3 : 0);
    svelQ.setFromEuler(svelE.set(0.03 * Math.sin(g - k * 0.4), 0, r));
    svelTmp.multiply(out[5 + k].makeRotationFromQuaternion(svelQ)); out[5 + k].copy(svelTmp).scale(svelC.set(c, 1, c));
    svelTmp.multiply(svelHeadM.clone().makeTranslation(0, -1, 0));
  }
  // The legs: five stiff pieces from the hip to the ankle, folded as much as the way between them asks.
  for (let k = 0; k < 4; k++) {
    const F = SVEL_FEET[k], [fx, fy, q] = svelFootAt(s, k), p = SVEL_FOLD[F.fore > 0 ? 1 : 0], o = 5 + SVEL_TRUNK + k * 6;
    svelHipP.set(F.fore * SVEL_HX, 0, F.side * SVEL_HZ).applyMatrix4(svelBodyM); svelB.set(fx, fy + SVEL_ANKLE, F.side * SVEL_HZ);
    svelDn.copy(svelB).sub(svelHipP); const D = svelDn.length(); svelDn.divideScalar(D);
    svelSd.set(1, 0, 0).cross(svelDn).normalize(); svelFw.copy(svelDn).cross(svelSd).normalize();
    let lo = 0, hi = 1.8, X = 0, Y = 0;
    for (let n = 0; n < 22; n++) { const a = (lo + hi) / 2; X = 0; Y = 0; for (let j = 0; j < 5; j++) { X += SVEL_LEG[j] * Math.sin(p[j] * a); Y += SVEL_LEG[j] * Math.cos(p[j] * a); } if (Math.hypot(X, Y) > D) lo = a; else hi = a; }
    const turn = Math.atan2(X, Y), fold = (lo + hi) / 2; svelJ.copy(svelHipP);
    for (let j = 0; j < 5; j++) {
      const b = p[j] * fold - turn; svelA.copy(svelDn).multiplyScalar(Math.cos(b)).addScaledVector(svelFw, Math.sin(b));   // (the piece's way down)
      svelB.copy(svelA).negate(); svelC.crossVectors(svelB, svelSd).normalize();
      out[o + j].makeBasis(svelC, svelB, svelA.crossVectors(svelC, svelB)).setPosition(svelJ); svelJ.addScaledVector(svelB, -SVEL_LEG[j]);
    }
    out[o + 5].makeRotationZ(-0.75 * Math.sin(Math.PI * q) * (1 - 0.55 * q) * (q > 0 ? 1 : 0)).setPosition(fx, fy + SVEL_ANKLE, F.side * SVEL_HZ);
  }
}

// The houses at the edge of town: [x, z, width along the road, depth, height, wall, roof].
const SVEL_HOUSES: [number, number, number, number, number, number, number][] = [
  [-66, -17, 13, 9, 6.5, 0xd9cbb0, 0x7d4a3c], [-66, 17, 13, 9, 6.5, 0xb9beb6, 0x565c62], [-27, -17, 12, 9, 6.2, 0xc9b79a, 0x7d4a3c],
  [-88, 17, 12, 9, 7, 0xd3c6ae, 0x7d4a3c], [-88, -17, 12, 9, 6.2, 0xc4c8c0, 0x565c62]];
function svelTown(b: Batch) {
  for (const [x, z, w, d, h, wall, roof] of SVEL_HOUSES) {
    b.box(x, h / 2, z, w, h, d, wall); b.prism(x, h + 1.5, z, w + 0.8, 3, d + 1, roof); b.box(x + w * 0.3, h + 2.6, z, 1, 2.6, 1, 0x7a5548);
    const s = z < 0 ? 1 : -1;
    for (const side of [s, -s]) for (let i = -1; i <= 1; i++) for (const y of [1.7, 4.5]) {
      const door = i === 0 && y < 2; if (y + 0.8 > h) continue;
      b.aux.z = !door && (i + x + Math.round(y)) % 2 === 0 ? -2 : -1; b.box(x + i * w * 0.3, door ? 1.1 : y, z + side * d / 2, door ? 1.1 : 1.2, door ? 2.2 : 1.5, 0.12, door ? 0x37503f : 0x3a4148); b.aux.z = -1;
    }
    for (const e of [-1, 1]) b.box(x + e * w / 2, 3, z, 0.12, 1.5, 1.2, 0x3a4148);
  }
}

export const SVEL_PLAIN = 0xf3e6c8, SVEL_TAR = 0x66666a, SVEL_HALF = 6, SVEL_ROAD = 4.6;   // (the plain's colour, the road's, how far from its middle the kerbs of the town are, and the half width that is clear of sand on the plain)
const SVEL_FADE = [90, 300];   // m from the camera over which a shadow fades into the ground
// The material of shadows on the plain: the ground's own colour in shade, the road's where it lies on the
// road. tone sets both for this light, `deep` from 0 (as the ground in the sun) to 1.
export function svelShade() {
  const shade = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), shadePlain = { value: new THREE.Color() }, shadeRoad = { value: new THREE.Color() }, litPlain = { value: new THREE.Color() }, litRoad = { value: new THREE.Color() };
  shade.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uPlain: shadePlain, uRoad: shadeRoad, uLitPlain: litPlain, uLitRoad: litRoad });
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying float vAcross; varying float vOff;").replace("#include <project_vertex>", "#include <project_vertex>\nvAcross = (batchingMatrix * vec4(transformed, 1.0)).z; vOff = length(mvPosition.xyz);");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vAcross; varying float vOff; uniform vec3 uPlain, uRoad, uLitPlain, uLitRoad;").replace("#include <color_fragment>", `float away = smoothstep(${SVEL_FADE[0].toFixed(1)}, ${SVEL_FADE[1].toFixed(1)}, vOff); diffuseColor.rgb = abs(vAcross) < ${SVEL_ROAD.toFixed(2)} ? mix(uRoad, uLitRoad, away) : mix(uPlain, uLitPlain, away);`);
  };
  shade.customProgramCacheKey = () => "svel-shade";
  const lit = new THREE.Color(), low = new THREE.Color();
  return { shade, tone(sun: THREE.DirectionalLight, hemi: THREE.HemisphereLight, deep = 1) {
    low.copy(hemi.color).multiplyScalar(hemi.intensity / Math.PI); lit.copy(sun.color).multiplyScalar(sun.intensity * sun.position.y / sun.position.length() / Math.PI).add(low); litPlain.value.setHex(SVEL_PLAIN).multiply(lit); litRoad.value.setHex(SVEL_TAR).multiply(lit); lit.lerp(low, deep);
    shadePlain.value.setHex(SVEL_PLAIN).multiply(lit); shadeRoad.value.setHex(SVEL_TAR).multiply(lit);
  } };
}
// A herd on the plain with its shadows, which are the same shapes flattened onto the ground along the sun's light `L`. The
// shadows' material is opaque, the ground's own colour in shade, so shadows that cross do not darken twice. `room` is how many
// more shadows of boxes (`house`) and gables (`roof`) the caller adds with `cast`.
export function svelHerd(root: THREE.Object3D, walks: SvelWalk[], L: THREE.Vector3, mat: THREE.Material, room = 0) {
  const casts: SvelCast[] = Array.from({ length: walks.length * 22 }, () => ({ a: new THREE.Vector3(), b: new THREE.Vector3(), r: 0 })), bulks: SvelCast[] = [], wide = new THREE.Matrix4();
  for (let i = 0; i < walks.length; i++) { casts[i * 22].r = 2.3; casts[i * 22 + 1].r = 2; bulks.push(casts[i * 22], casts[i * 22 + 1]); for (let j = 0; j < 20; j++) casts[i * 22 + 2 + j].r = j % 5 ? 0.36 : 0.6; }
  const shapes: Record<string, THREE.BufferGeometry> = {
    body0: svelShape((b) => svelBody(b, 0), mat), body1: svelShape((b) => svelBody(b, 1), mat), body2: svelShape((b) => svelBody(b, 2), mat),
    head: svelShape(svelHead, mat), ear: svelShape(svelEar, mat), tail: svelShape(svelTail, mat), trunk: svelShape(svelTrunkPiece, mat), foot: svelShape(svelFoot, mat),
    ...Object.fromEntries(SVEL_LEG.map((_, k) => [`leg${k}`, svelShape((b) => svelPiece(b, k), mat)])) };
  const cast = { ...shapes, house: svelShape((b) => { b.box(0, 0.5, 0, 1, 1, 1, 0); }, mat), roof: svelShape((b) => { b.prism(0, 0.5, 0, 1, 1, 1, 0); }, mat) };
  const verts = (S: Record<string, THREE.BufferGeometry>) => Object.values(S).reduce((n, g) => n + g.getAttribute("position").count, 0);
  const batch = (S: Record<string, THREE.BufferGeometry>, m: THREE.Material, cap: number) => { const B = new THREE.BatchedMesh(cap, verts(S), 0, m), ids: Record<string, number> = {}; B.sortObjects = false; B.frustumCulled = false; for (const [k, g] of Object.entries(S)) ids[k] = B.addGeometry(g); root.add(B); return { B, ids }; };
  const N = SVEL_PARTS.length, live = batch(shapes, mat, walks.length * N);
  const { shade, tone } = svelShade();
  const dark = batch(cast, shade, walks.length * N + room + 2); dark.B.perObjectFrustumCulled = false;
  const flat = new THREE.Matrix4().set(1, -L.x / L.y, 0, 0, 0, 0, 0, 0.07, 0, -L.z / L.y, 1, 0, 0, 0, 0, 1), M = new THREE.Matrix4(), W = new THREE.Matrix4();
  const lives: number[][] = [], darks: number[][] = [];
  for (const w of walks) { const name = (n: string) => n === "body" ? `body${w.kind}` : n; lives.push(SVEL_PARTS.map((n) => live.B.addInstance(live.ids[name(n)]))); darks.push(SVEL_PARTS.map((n) => dark.B.addInstance(dark.ids[name(n)]))); }
  const boxes = [dark.B.addInstance(dark.ids.house), dark.B.addInstance(dark.ids.house)], pose = Array.from({ length: N }, () => new THREE.Matrix4());
  return {
    casts, bulks, live: live.B, dark: dark.B, tone, flat, each: SVEL_PARTS.reduce((n, k) => n + shapes[k === "body" ? "body0" : k].getAttribute("position").count / 3, 0),
    // A box or a gable, `M` its size and place from the unit shape, whose shadow does not move.
    cast(kind: "house" | "roof", m: THREE.Matrix4) { dark.B.setMatrixAt(dark.B.addInstance(dark.ids[kind]), m.premultiply(flat)); },
    // Everybody at time t, the truck having started at `truck0` and being at `truckX` now.
    frame(t: number, truck0: number, truckX: number, eye: THREE.Vector3) {
      dark.B.setMatrixAt(boxes[0], M.makeScale(4.9, 2.4, 2.3).setPosition(truckX + 0.75, 0.85, SVEL_LANE).premultiply(flat)); dark.B.setMatrixAt(boxes[1], M.makeScale(1.8, 2.3, 2.1).setPosition(truckX + 4.2, 0.45, SVEL_LANE).premultiply(flat));
      walks.forEach((w, i) => {
        for (let k = 0; k < N; k++) { live.B.setVisibleAt(lives[i][k], !w.hidden); dark.B.setVisibleAt(darks[i][k], !w.hidden); }
        svelPose(svelWalked(w, t, truck0), i, pose); W.makeRotationY(-w.dir * Math.PI / 2).setPosition(w.x, 0, 0);
        if (w.size !== undefined && w.size !== 1) { const s = svelWalked(w, t, truck0); W.multiply(M.makeScale(w.size, w.size, w.size).setPosition(s * (1 - w.size), 0, 0)); }
        if (w.moved) W.premultiply(w.moved);
        // (A leg's shadow is widened with its distance, so that it stays wider than a pixel and does not break into dots.)
        const w1 = Math.max(1, Math.min(3.2, Math.hypot(w.x - eye.x, eye.z) / 65)); wide.makeScale(w1, 1, w1);
        for (let k = 0; k < N; k++) {
          M.multiplyMatrices(W, pose[k]); live.B.setMatrixAt(lives[i][k], M);
          const leg = k - 5 - SVEL_TRUNK, c = i * 22;
          if (k === 0) { casts[c].a.set(-3.2, 1.4, 0).applyMatrix4(M); casts[c].b.set(3.4, 1.6, 0).applyMatrix4(M); casts[c + 1].a.set(-0.3, 6, 0).applyMatrix4(M); casts[c + 1].b.set(0.3, 7.6, 0).applyMatrix4(M); }
          else if (leg >= 0 && leg % 6 < 5) { const q = casts[c + 2 + Math.floor(leg / 6) * 5 + leg % 6]; q.a.setFromMatrixPosition(M); q.b.set(0, -SVEL_LEG[leg % 6], 0).applyMatrix4(M); }
          if (leg >= 0) M.multiply(wide); dark.B.setMatrixAt(darks[i][k], M.premultiply(flat));
        }
      });
    },
  };
}
// The plain with its road from x0 to x1, laid in squares round the road: a polygon under another, or 1,800 m long, showed through it.
export function svelGround(b: Batch, x0: number, x1: number, dashes = true) {
  const R = SVEL_HALF, lay = (a0: number, a1: number, z0: number, z1: number, y: number, c: number) => b.poly([[a0, y, z1], [a1, y, z1], [a1, y, z0], [a0, y, z0]], null, c);
  for (let x = x0; x < x1; x += 60) { lay(x, x + 60, -R, R, 0, SVEL_TAR); for (const [z0, z1] of [[R, 60], [60, 250], [250, 900]]) { lay(x, x + 60, z0, z1, 0, SVEL_PLAIN); lay(x, x + 60, -z1, -z0, 0, SVEL_PLAIN); } }
  if (dashes) for (let x = -198; x < 400; x += 9) lay(x, x + 3, -0.09, 0.09, 0.05, 0xe8e2d2);
}

const svelStilts: Subject = {
  about: "elephants on stilts carrying houses over the road at the edge of town, a box truck under them: tx= the truck's rear axle at the start (m along the road, the elephants stand 50 m apart from -46), from= the time the shot begins at (s), sun=deg its height, saz=deg its bearing from +x toward +z; cam=fixed|side|chase|low|body",
  make(ctx, p): Built {
    const root = new THREE.Group(), mat = ctx.mats.solid, tx = num(p, "tx", -64), from = num(p, "from", 0);
    const el = num(p, "sun", 15) * Math.PI / 180, az = num(p, "saz", -28) * Math.PI / 180, L = new THREE.Vector3(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az));
    const walks: SvelWalk[] = [
      { x: -46, dir: -1, lead: 30, kind: 1 }, { x: 0, dir: 1, lead: -0.5, kind: 0 }, { x: 50, dir: 1, lead: 0, kind: 2 }, { x: 100, dir: -1, lead: 6, kind: 1 }, { x: 150, dir: -1, lead: 5.5, kind: 0 }, { x: 200, dir: 1, lead: -0.5, kind: 2 }];
    const plain = new Batch(); svelGround(plain, -900, 900); const ground = plain.build(mat)!; ground.frustumCulled = false; root.add(ground);
    // (The truck, the houses and the elephants each stand in a sun of their own, with the lines nearest to them. An elephant takes bodies and loads alone.)
    const onTruck = svelKitSun, onHouses = new SvelSun(L), onHerd = new SvelSun(L), own = () => { const m = new THREE.MeshLambertMaterial({ vertexColors: true }); m.onBeforeCompile = mat.onBeforeCompile; m.customProgramCacheKey = mat.customProgramCacheKey; return m; };
    const built = new Batch(); svelTown(built); const houses = built.build(onHouses.on(own()))!; houses.frustumCulled = false; root.add(houses);
    const day = svelSky(0xf3dcae, 0x86aeb4), dusk = svelSky(0xe0a072, 0x5a6c94); root.add(day, dusk);
    const M = new THREE.Matrix4(), herd = svelHerd(root, walks, L, onHerd.on(own()), SVEL_HOUSES.length * 2), truck = svelTruck(root), eye = new THREE.PerspectiveCamera(), mid = new THREE.Vector3(), { sun, hemi } = svelLights(ctx);
    for (const [x, z, w, d, h] of SVEL_HOUSES) { herd.cast("house", M.makeScale(w, h, d).setPosition(x, 0, z)); herd.cast("roof", M.makeScale(w + 0.8, 3, d + 1).setPosition(x, h, z)); }
    const count = svelCount(ctx, "stilts", () => `an elephant ${herd.each} triangles, its shadow as many, ${walks.length} elephants in 1 draw and every shadow in 1; the plain and houses ${svelTris(ground) + svelTris(houses)}, the truck ${svelTris(truck.T.root)}`);
    let truckX = tx;
    return {
      root, focus: new THREE.Vector3(0, 16, 0), size: 24, ground: false, sky: 0xf3dcae, fog: [260, 900],
      frame(time, shot) {
        const t = time + from, night = num(shot.params, "night", 0) > 0; count(time);
        day.visible = !night; dusk.visible = night;
        sun.position.copy(L).multiplyScalar(100); sun.color.setHex(night ? 0xff9a66 : 0xffdfae); sun.intensity = night ? 0.7 : 3.9;
        hemi.color.setHex(night ? 0x7a86b8 : 0xcfdde6); hemi.groundColor.setHex(night ? 0x3a2e36 : 0x9c8a68); hemi.intensity = night ? 1.15 : 2.15;
        herd.tone(sun, hemi);
        ctx.scene.fog = new THREE.Fog(night ? 0xb0745c : 0xf0d9ac, 220, 1000);
        truckX = truck.at(t, tx, night);
        this.camera!(eye, shot, time); herd.frame(t, tx, truckX, eye.position);
        onTruck.aim(L).take(herd.casts, herd.casts.length, mid.set(truckX + 1.7, 1.8, SVEL_LANE), 4.5); onHouses.take(herd.casts, herd.casts.length, mid.set(-60, 4, 0), 60); onHerd.take(herd.bulks, herd.bulks.length, null);
      },
      camera(cam, shot) {
        const P = shot.params, set = (e: [number, number, number], a: [number, number, number], fov: number) => { cam.position.set(...e); cam.up.set(0, 1, 0); cam.lookAt(...a); if (P.fov === undefined) cam.fov = fov; };
        if (P.cam === "chase") { svelChase(cam, truckX, num(P, "ahead", 24)); if (P.fov === undefined) cam.fov = 50; }
        else if (P.cam === "low") set([num(P, "ex", 26), 1.3, 7.5], [num(P, "ex", 26) - 26, num(P, "ay", 9.5), -1], 52);
        else if (P.cam === "side") set([num(P, "ex", -44), 6, 1.85], [40, 17, 0], 44);
        else if (P.cam === "body") set([-26, 33, 14], [0, 31, 0], 34);
        else set([num(P, "ex", -46), num(P, "ey", 9), num(P, "ez", 44)], [num(P, "ax", 8), num(P, "ay", 16.5), num(P, "az2", -8)], 44);
        return true;
      },
    };
  },
};
export const SUBJECTS_STILTS: Record<string, Subject> = { stilts: svelStilts };
