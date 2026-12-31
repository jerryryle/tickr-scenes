// The shade of Kneadham: the sun's shadows of the town, and the soft dark that gathers round the foot of whatever stands on
// the ground.
//
// 1. The sun's shadows are read from a map of what stands within CSH_HALF m of the view. It holds the town's models at their
//    distant level (clay.ts ClayCast), which stand still, so it is drawn again only when the view has gone CSH_STEP m, the sun
//    has moved or a tile has come. The clay finish reads it (applyClay).
// 2. The dark at the feet is a quad on the ground for each model and vehicle, all of them in two draws. A vehicle's
//    also holds its shadow, since it moves and the map leaves it out.
import * as THREE from "three@0.187.0";
import { CLAY_SUN, CLAY_SUN_SIZE, CLAY_FOOT } from "./clay.ts";
import type { ClayCast } from "./clay.ts";
import { CURB_H } from "./grid.ts";

const CSH_HALF = 80, CSH_AHEAD = 48, CSH_STEP = 9, CSH_DEPTH = 160;
const CSH_FEET = 2400, CSH_MOVERS = 64;

const footMaterial = () => new THREE.ShaderMaterial({
  uniforms: { uSun: { value: new THREE.Vector4() }, uFog: { value: new THREE.Vector2(60, 130) }, uDark: { value: 0 } },
  transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
  blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor,
  vertexShader: `attribute vec4 aFoot; attribute vec4 aTurn; uniform vec4 uSun;
varying vec2 vP; varying vec4 vBox; varying vec2 vThrow; varying float vFar;
void main() {
  // (uSun: how far a shadow is thrown for a metre of height, and how strong it is. aTurn: cosine, sine, height, and 1 for a vehicle.)
  float reach = min(1.5, 0.35 + 0.22 * aTurn.z); vec2 t = uSun.xy * aTurn.z * aTurn.w * step(0.01, uSun.z);
  vThrow = vec2(aTurn.x * t.x - aTurn.y * t.y, aTurn.y * t.x + aTurn.x * t.y);
  vec2 grow = aFoot.zw + reach, lo = -grow + min(vThrow, 0.0), hi = grow + max(vThrow, 0.0);
  vP = mix(lo, hi, position.xy); vBox = vec4(aFoot.zw, reach, aTurn.w);
  vec4 v = viewMatrix * vec4(aFoot.x + aTurn.x * vP.x + aTurn.y * vP.y, ${(CURB_H + 0.03).toFixed(3)}, aFoot.y - aTurn.y * vP.x + aTurn.x * vP.y, 1.0);
  vFar = length(v.xyz); gl_Position = projectionMatrix * v;
}`,
  fragmentShader: `varying vec2 vP; varying vec4 vBox; varying vec2 vThrow; varying float vFar; uniform vec4 uSun; uniform vec2 uFog; uniform float uDark;
float box(vec2 p) { vec2 d = abs(p) - vBox.xy + 0.3; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - 0.3; }
void main() {
  float d = box(vP), k = clamp(1.0 - d / vBox.z, 0.0, 1.0), dark = uDark * k * (0.35 + 0.65 * k);
  if (vBox.w * uSun.z > 0.0) {
    float s = min(min(d, box(vP - vThrow * 0.33)), min(box(vP - vThrow * 0.67), box(vP - vThrow)));
    dark = max(dark, uSun.z * (1.0 - smoothstep(-0.35, 0.3, s)));
  }
  dark *= 1.0 - smoothstep(uFog.x, uFog.y, vFar);
  // (Shade on clay keeps its warmth.)
  gl_FragColor = vec4(1.0 - dark * vec3(0.94, 1.0, 0.97), 1.0);
}`,
});

export class ClayShade {
  private target = new THREE.WebGLRenderTarget(CLAY_SUN_SIZE, CLAY_SUN_SIZE);
  private camera = new THREE.OrthographicCamera(-CSH_HALF, CSH_HALF, CSH_HALF, -CSH_HALF, 1, 2 * CSH_DEPTH);
  private scene = new THREE.Scene();
  private depth = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
  private at = new THREE.Vector3(Infinity, 0, 0); private sun = new THREE.Vector3(); private tiles = "";
  private mid = new THREE.Vector3(); private dir = new THREE.Vector3(); private toMap = new THREE.Matrix4().makeScale(0.5, 0.5, 0.5).setPosition(0.5, 0.5, 0.5);
  private feet: THREE.Mesh; private movers: THREE.Mesh;
  readonly material = footMaterial();

  constructor(private renderer: THREE.WebGLRenderer, scene: THREE.Scene) {
    const d = this.target.depthTexture = new THREE.DepthTexture(CLAY_SUN_SIZE, CLAY_SUN_SIZE, THREE.UnsignedIntType);
    d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter;
    CLAY_SUN.map.value = d;
    this.clear();
    const quads = (n: number) => {
      const g = new THREE.InstancedBufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, 0, 1, 0, 1, 1, 0, 1, 0, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
      for (const k of ["aFoot", "aTurn"]) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage));
      const m = new THREE.Mesh(g, this.material); m.frustumCulled = false; m.visible = false; m.renderOrder = -1; g.instanceCount = 0; scene.add(m); return m;
    };
    this.feet = quads(CSH_FEET); this.movers = quads(CSH_MOVERS);
  }
  private clear() { const r = this.renderer; r.setRenderTarget(this.target); r.clear(true, true, false); r.setRenderTarget(null); }

  // `on` is how much of the land is the town's, `day` how strongly the sun casts, and `movers` each vehicle's middle x and z,
  // heading, half length, half width and height.
  update(camera: THREE.Camera, chunks: Iterable<{ obj: THREE.Object3D }>, sunDir: THREE.Vector3, fog: THREE.Fog, on: number, day: number, movers: readonly number[]) {
    this.feet.visible = this.movers.visible = on > 0.02;
    CLAY_SUN.on.value = on > 0.02 ? day : 0;
    if (on <= 0.02) { this.at.x = Infinity; return; }
    const U = this.material.uniforms, dir = this.dir.copy(sunDir).normalize();
    U.uSun.value.set(-dir.x / Math.max(0.35, dir.y), -dir.z / Math.max(0.35, dir.y), 0.74 * day, 0); U.uDark.value = 0.84 * on; U.uFog.value.set(fog.near, fog.far);
    const n = Math.min(CSH_MOVERS, movers.length / 6);
    for (let i = 0; i < n; i++) { const o = i * 6; this.put(this.movers, i, movers[o], movers[o + 1], movers[o + 3], movers[o + 4], Math.cos(movers[o + 2]), Math.sin(movers[o + 2]), movers[o + 5], 1); }
    this.sent(this.movers, n);
    camera.getWorldDirection(this.mid); this.mid.y = 0;
    this.mid.normalize().multiplyScalar(CSH_AHEAD).add(camera.position); this.mid.y = 0;
    const near: { obj: THREE.Object3D; cast: ClayCast }[] = []; let tiles = day > 0 ? "sun," : "";   // (the map is not drawn without sun, so it is when the sun comes out)
    for (const { obj } of chunks) { const cast = obj.userData.cast as ClayCast | undefined; if (cast) { near.push({ obj, cast }); tiles += obj.id + ","; } }
    if (this.mid.distanceTo(this.at) < CSH_STEP && this.sun.dot(dir) > 0.9998 && tiles === this.tiles) return;
    this.at.copy(this.mid); this.sun.copy(dir); this.tiles = tiles;
    let k = 0;
    for (const { obj, cast: { feet: f } } of near) for (let o = 0; o < f.length && k < CSH_FEET; o += CLAY_FOOT) {
      const x = f[o] + obj.position.x, z = f[o + 1] + obj.position.z;
      if ((x - this.mid.x) ** 2 + (z - this.mid.z) ** 2 < 95 ** 2) this.put(this.feet, k++, x, z, f[o + 2], f[o + 3], f[o + 4], f[o + 5], f[o + 6], 0);
    }
    this.sent(this.feet, k);
    if (day > 0) this.draw(near);
  }
  private put(m: THREE.Mesh, i: number, x: number, z: number, hw: number, hd: number, c: number, s: number, h: number, moves: number) {
    (m.geometry.getAttribute("aFoot") as THREE.BufferAttribute).setXYZW(i, x, z, hw, hd); (m.geometry.getAttribute("aTurn") as THREE.BufferAttribute).setXYZW(i, c, s, h, moves);
  }
  private sent(m: THREE.Mesh, n: number) {
    const g = m.geometry as THREE.InstancedBufferGeometry; g.instanceCount = n; if (!n) m.visible = false;
    for (const k of ["aFoot", "aTurn"]) { const a = g.getAttribute(k) as THREE.BufferAttribute; a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; }
  }
  private draw(near: { obj: THREE.Object3D; cast: ClayCast }[]) {
    const { camera: c, scene, renderer: r } = this;
    // (The middle is moved to a whole texel of the map, so that still edges stay put from one drawing to the next.)
    c.position.copy(this.sun); c.lookAt(0, 0, 0); c.updateMatrixWorld();
    const p = this.mid.clone().applyMatrix4(c.matrixWorldInverse), t = (2 * CSH_HALF) / CLAY_SUN_SIZE;
    p.set(Math.round(p.x / t) * t, Math.round(p.y / t) * t, p.z + CSH_DEPTH); c.position.copy(p.applyMatrix4(c.matrixWorld)); c.updateMatrixWorld();
    scene.clear();
    for (const { obj, cast: { mesh } } of near) if (mesh) { mesh.material = this.depth; mesh.position.copy(obj.position); scene.add(mesh); }
    const was = r.autoClear; r.autoClear = false;
    r.setRenderTarget(this.target); r.clear(true, true, false); r.render(scene, c); r.setRenderTarget(null); r.autoClear = was;
    scene.clear();
    CLAY_SUN.place.value.multiplyMatrices(this.toMap, c.projectionMatrix).multiply(c.matrixWorldInverse);
  }
}
