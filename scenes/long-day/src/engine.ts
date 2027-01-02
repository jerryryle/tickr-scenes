// Fog by distance from the camera rather than by depth along the view axis (three's default).
// The strip is ~92 degrees wide, so at the frame's edge depth is only ~0.7x the true distance:
// depth fog would leave the streamed world's edge visible at the sides of open views.
// Set once, before any material compiles; every fogged material picks it up.
import * as THREE from "three@0.187.0";
import { applyCutaway, applyDriverSpot } from "./cutaway.ts";
import { Backdrop, hazeColor } from "./backdrop.ts";
import { Sketch } from "./sketch.ts";

const AHEAD_DRAWS = 12;   // (stand-ins compileStep draws a frame, at most: each that needs no new program costs little)

THREE.ShaderChunk.fog_vertex = "#ifdef USE_FOG\n\tvFogDepth = length( mvPosition.xyz );\n#endif\n";
// That distance is a vertex's, interpolated across each triangle, which overstates it inside a
// long one. A hill town's level streets and long blocks are drawn as quads up to a few hundred
// metres long, and a street a few metres from the camera fogged to the haze's pale blue. So in a
// hill town (EXACT_FOG on: longday.ts) the world's materials (applyExactFog) take the distance
// again at each pixel. A flat city keeps the corners' distances, as it always has.
export const EXACT_FOG = { value: 0 };
export function applyExactFog(mat: THREE.Material) {
  const prev = mat.onBeforeCompile.bind(mat), prevKey = mat.customProgramCacheKey.bind(mat);
  mat.onBeforeCompile = (shader, renderer) => {
    prev(shader, renderer);
    shader.uniforms.uExactFog = EXACT_FOG;
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uExactFog;")
      .replace("#include <fog_fragment>", "#ifdef USE_FOG\n  float exactFogDepth = mix(vFogDepth, length(vViewPosition), uExactFog);\n  #define vFogDepth exactFogDepth\n#endif\n#include <fog_fragment>");
  };
  mat.customProgramCacheKey = () => prevKey() + "|exactfog-v1";
  mat.needsUpdate = true;
}

// Renderer, scene graph, camera and lighting shared by every system.
// Rendering is at native LED resolution (1 canvas pixel = 1 LED), antialiased (4x MSAA on the
// board) to calm edge shimmer as the camera moves; nothing is scaled between the buffer and the
// wall. Every frame is drawn into the sketch's target, in linear light, and its pass puts it on the
// canvas (sketch.ts): three.js builds a separate program for drawing into a render target, so
// drawing the frame one way only means a material has one program, and the sketch coming in
// compiles none.
export class Engine {
  gl: WebGL2RenderingContext;
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera: THREE.PerspectiveCamera;
  world = new THREE.Group();          // streamed content lives here
  // Intensities are physical (three divides diffuse by pi), so daylight needs values well above 1
  // for white paint to read as white rather than mid-grey. Phase 11 animates these.
  static readonly DAY = { sun: 2.4, hemi: 2.0, sunDir: new THREE.Vector3(40, 60, 50) };
  sun = new THREE.DirectionalLight(0xffffff, Engine.DAY.sun);
  hemi = new THREE.HemisphereLight(0xcfe6ff, 0x4a4030, Engine.DAY.hemi);
  fog: THREE.Fog;
  readonly sunDir = Engine.DAY.sunDir.clone();   // set by the atmosphere
  readonly sky = new THREE.Color();
  backdrop: Backdrop | null = null;      // drawn first, behind the world (backdrop.ts)
  readonly sketch: Sketch;               // the target every frame is drawn into, and its pass to the canvas: the sketch city's drawing by its weight (sketch.ts)
  // Shared vertex-coloured materials for Batch meshes, so a chunk costs one draw call each.
  // `solid` can be thinned out by the cutaway (buildings and anything tall); `ground` cannot
  // (terrain, roads, kerbs, markings), which keeps `discard` out of most of the screen.
  mats = {
    solid: new THREE.MeshLambertMaterial({ vertexColors: true }),
    ground: new THREE.MeshLambertMaterial({ vertexColors: true }),
  };

  constructor(public sys: SceneSys) {
    this.gl = sys.gl({ antialias: false });   // (the sketch's target is multisampled: the canvas only takes its pass)
    this.renderer = new THREE.WebGLRenderer({ canvas: this.gl.canvas as any, context: this.gl });
    this.renderer.setSize(sys.width, sys.height, false);
    this.renderer.info.autoReset = false;   // (draw resets it once a frame, for the HUD)
    this.camera = new THREE.PerspectiveCamera(38, sys.width / sys.height, 0.5, 400);
    this.scene.add(this.world, this.hemi, this.sun, this.sun.target);
    this.sun.position.copy(Engine.DAY.sunDir);
    const sky = 0x0b4fc4; // deep saturated day sky (LED-friendly)
    this.sky.setHex(sky);
    this.fog = new THREE.Fog(sky, 60, 130);
    this.scene.fog = this.fog;
    applyCutaway(this.mats.solid); applyDriverSpot(this.mats.solid);
    this.sketch = new Sketch(sys.width, sys.height);
  }

  // Fit fog to the world that exists. `clear` is the distance from the camera to the nearest
  // ground that is not built; fog reaches full strength just before it, so the world's edge and
  // chunks popping in beyond it are never seen. `keepClear` is a distance (normally the truck's)
  // that should stay unfogged where possible.
  setViewDistance(clear: number, keepClear = 0) {
    // (The streamer says 0 before anything is built round the camera and Infinity when nothing
    // round it is unbuilt: keep the camera's far plane finite and past its near one.)
    clear = Number.isFinite(clear) ? Math.max(clear, 20) : 400;
    const far = Math.max(20, clear * 0.95);
    this.fog.far = far;
    this.fog.near = Math.min(far - 12, Math.max(far * this.hazeStart(this.camera.position), keepClear + 8));
    // (Over a town's sea the far plane reaches on past the fog: the sea and its boats fog out over
    // a longer way (sealife.ts farFog), with nothing to stream in out there. In a town with a
    // waterfall it reaches at least as far as the water is seen through thick fog, falls.ts FALLS_FAR.)
    const camFar = Math.max(clear * 1.05, this.seaFar);
    if (Math.abs(this.camera.far - camFar) > 1) {
      this.camera.far = camFar;
      this.camera.updateProjectionMatrix();
    }
  }
  hazeStart: (cam: THREE.Vector3) => number = () => 0.5;   // (This gives the share of the view distance before the haze starts; longday.ts sets it.)
  seaFar = 0;   // (longday.ts sets this for a town with a sea or a waterfall.)

  // Keep the sun's light direction fixed relative to the camera's neighbourhood.
  followSun(focus: THREE.Vector3) {
    this.sun.position.copy(focus).add(this.sunDir);
    this.sun.target.position.copy(focus);
  }

  // Compile every material currently in the scene and the backdrop, for the target every frame is
  // drawn into (call in setup, so the first frame doesn't).
  precompile() {
    const r = this.renderer;
    r.setRenderTarget(this.sketch.target);
    r.compile(this.scene, this.camera);
    if (this.backdrop) r.compile(this.backdrop.scene, this.backdrop.camera);
    r.setRenderTarget(null);
  }

  // A stand-in of each material and vertex layout that `pick` takes (warmDraw), drawn at once (in
  // setup, after precompile): the driver finishes a program for a vertex layout only at its first
  // draw, which stalls the frame it comes in. (Not every one: drawing all of them adds over a
  // second to setup on a Mac, mostly for what the first frame draws anyway.)
  warm(pick: (o: THREE.Object3D) => boolean) {
    const r = this.renderer;
    r.setRenderTarget(this.sketch.target);
    for (const scene of [this.scene, this.backdrop?.scene]) {
      if (!scene) continue;
      const warm = lightsOf(scene), seen = new Set<string>();
      scene.traverse((o) => { const k = kindKey(o); if (k && !seen.has(k) && pick(o)) { seen.add(k); warmDraw(r, o, warm, this.camera); } });
    }
    r.setRenderTarget(null);
  }
  // Stand-ins of what a coming city will draw that the scene doesn't hold yet (theme.ts samples),
  // drawn by compileStep, every frame, up to AHEAD_DRAWS of them, stopping at the first that needed
  // a new program, so that a frame compiles at most one. Each stand-in keeps its material, and with
  // it the program, which the city's own material then finds compiled.
  private samples: THREE.Object3D[] = [];
  private sampleScene = new THREE.Scene();
  sampleAhead(objs: THREE.Object3D[]) {
    this.sampleScene = lightsOf(this.scene);
    this.samples.push(...objs);
  }
  // Stand-ins of every one of `objs`, drawn at once and waited for, so their programs are finished
  // when this returns (longday.ts: on a road sign's shot, its hold).
  compileNow(objs: THREE.Object3D[]) {
    if (!objs.length) return;
    const r = this.renderer, warm = lightsOf(this.scene);
    r.setRenderTarget(this.sketch.target);
    const n = r.info.programs!.length;
    for (const o of objs) warmDraw(r, o, warm, this.camera);
    r.setRenderTarget(null);
    this.keepPrograms(n);
    this.gl.finish();
  }
  // The same for setup, one of them at a time. It waits for a turn of the event loop after each that needed a
  // new program, so that the scene's process can tell the board it is alive between two long compiles.
  async compileEach(objs: THREE.Object3D[]) {
    for (const o of objs) {
      const n = this.renderer.info.programs!.length;
      this.compileNow([o]);
      if (this.renderer.info.programs!.length > n) await new Promise<void>((done) => { setTimeout(done, 0); });
    }
  }
  // Keeps the programs from the `n`th on for as long as the scene runs. three.js counts the materials that use a
  // program and frees it with the last of them, so a show that comes again would compile its own again.
  private keepPrograms(n: number) { for (const p of this.renderer.info.programs!.slice(n)) p.usedTimes++; }
  compileStep() {
    if (!this.samples.length) return;
    const r = this.renderer, ps = r.info.programs!, n = ps.length;
    r.setRenderTarget(this.sketch.target);
    for (let k = 0; k < AHEAD_DRAWS && this.samples.length && ps.length === n; k++) warmDraw(r, this.samples.pop()!, this.sampleScene, this.camera);
    r.setRenderTarget(null);
    this.keepPrograms(n);
  }

  // The sky (clear colour) and the horizon haze the world fades into (fog), which the backdrop's
  // ground shares, so the streamed city's edge melts into the distance below the skyline.
  setSky(color: number) { this.sky.setHex(color); this.fog.color.copy(hazeColor(color)); }

  draw(ctx: CanvasRenderingContext2D) {
    const r = this.renderer;
    r.info.reset();   // (counted over the frame's passes, backdrop and world: autoReset is off)
    r.autoClear = false;
    r.setRenderTarget(this.sketch.target);
    this.sketch.target.resolveDepthBuffer = this.sketch.weight > 0;   // (the pass reads depth only to draw the sketch)
    r.setClearColor(this.sky, 1);
    r.clear();
    if (this.backdrop) { this.backdrop.sync(this.camera); r.render(this.backdrop.scene, this.backdrop.camera); r.clearDepth(); }
    r.render(this.scene, this.camera);
    this.sketch.finish(r, this.camera);
    ctx.drawImage(this.gl.canvas, 0, 0);
  }
}

// The kind of object `o` is, as a program and its vertex layout go (its materials, its kind of
// draw, its copies' own colours, morph targets and attributes); null for one never drawn.
// (three.js gives a batched or instanced mesh the `type` of a plain one.)
export function kindKey(o: any): string | null {
  if (!(o.isMesh || o.isLine || o.isPoints || o.isSprite) || !o.material) return null;
  const M = o.geometry?.morphAttributes ?? {}, mats = Array.isArray(o.material) ? o.material : [o.material];
  return `${mats.map((m: THREE.Material) => m.id).join(",")}|${o.isBatchedMesh ? "batch" : o.isInstancedMesh ? "instances" : o.type}|${o.instanceColor || o._colorsTexture ? 1 : 0}|${M.position?.length ?? 0}${M.normal ? 1 : 0}${M.color ? 1 : 0}|${Object.keys(o.geometry?.attributes ?? {}).join("+")}`;
}

// One object of each kind under `root`.
export function oneOfEachKind(root: THREE.Object3D): THREE.Object3D[] {
  const seen = new Set<string>(), out: THREE.Object3D[] = [];
  root.traverse((o) => { const k = kindKey(o); if (k && !seen.has(k)) { seen.add(k); out.push(o); } });
  return out;
}

// A scene of `scene`'s kinds of light and its fog, to draw stand-ins in: so with its programs.
function lightsOf(scene: THREE.Scene) {
  const warm = new THREE.Scene();
  warm.fog = scene.fog;
  scene.traverse((o: any) => { if (o.isLight) warm.add(o.clone()); });
  return warm;
}

// A stand-in of `o` (its geometry and material, tiny and far under the ground, never culled) drawn
// once in `warm` (Engine.compileStep), into the renderer's current target, over the last frame:
// the next frame's draw clears it.
function warmDraw(r: THREE.WebGLRenderer, o: any, warm: THREE.Scene, camera: THREE.Camera) {
  const s: any = o.isBatchedMesh ? batchOfOne(o) : o.isInstancedMesh ? new THREE.InstancedMesh(o.geometry, o.material, 1) : o.isSprite ? new THREE.Sprite(o.material)
    : o.isLineSegments ? new THREE.LineSegments(o.geometry, o.material) : o.isLineLoop ? new THREE.LineLoop(o.geometry, o.material) : o.isLine ? new THREE.Line(o.geometry, o.material)
    : o.isPoints ? new THREE.Points(o.geometry, o.material) : new THREE.Mesh(o.geometry, o.material);
  if (s.isInstancedMesh) { s.setMatrixAt(0, new THREE.Matrix4()); if (o.instanceColor) s.setColorAt(0, new THREE.Color(0xffffff)); }
  if (o.userData.gate) { s.onBeforeRender = o.onBeforeRender; s.onAfterRender = o.onAfterRender; }   // (a stand-in that switches its material's program for the draw: clay.ts claySamples)
  s.position.y = -60; s.scale.setScalar(1e-3); s.frustumCulled = false;
  warm.add(s);
  r.render(warm, camera);
  warm.remove(s);
  if (s.isInstancedMesh || s.isBatchedMesh) s.dispose();
}
// The first triangle of a geometry, with all of its attributes.
function firstTriangle(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const out = new THREE.BufferGeometry();
  for (const [k, a] of Object.entries(g.attributes)) out.setAttribute(k, new THREE.BufferAttribute(a.array.slice(0, 3 * a.itemSize), a.itemSize, a.normalized));
  return out;
}
// A batch draws with a program of its own, and with another where its instances have colours.
function batchOfOne(o: THREE.BatchedMesh): THREE.BatchedMesh {
  const s = new THREE.BatchedMesh(1, 3, 0, o.material), i = s.addInstance(s.addGeometry(firstTriangle(o.geometry)));
  s.perObjectFrustumCulled = false;   // (a culled instance is not drawn, and the program would only be linked)
  if ((o as any)._colorsTexture) s.setColorAt(i, new THREE.Color(0xffffff));
  return s;
}
// A stand-in of each kind of object under `root`, for compileNow after `root` itself is gone: it has the object's
// material and a single triangle.
export function standIns(root: THREE.Object3D): THREE.Object3D[] {
  const seen = new Set<string>(), out: THREE.Object3D[] = [];
  root.traverse((o: any) => {
    const k = kindKey(o); if (!k || seen.has(k) || o.isSprite) return;
    seen.add(k);
    const g = firstTriangle(o.geometry), s: any = o.isBatchedMesh ? batchOfOne(o) : o.isInstancedMesh ? new THREE.InstancedMesh(g, o.material, 1) : new o.constructor(g, o.material);
    if (o.instanceColor) s.setColorAt(0, new THREE.Color(0xffffff));
    out.push(s);
  });
  return out;
}
