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

// Renderer, scene graph, camera and lighting shared by every system.
// Rendering is at native LED resolution (1 canvas pixel = 1 LED), antialiased (4x MSAA on the
// board) to calm edge shimmer as the camera moves; nothing is scaled between the buffer and the
// wall.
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
  readonly sketch: Sketch;               // the sketch city's drawing, drawn over the frame by its weight (sketch.ts)
  // Shared vertex-coloured materials for Batch meshes, so a chunk costs one draw call each.
  // `solid` can be thinned out by the cutaway (buildings and anything tall); `ground` cannot
  // (terrain, roads, kerbs, markings), which keeps `discard` out of most of the screen.
  mats = {
    solid: new THREE.MeshLambertMaterial({ vertexColors: true }),
    ground: new THREE.MeshLambertMaterial({ vertexColors: true }),
  };

  constructor(public sys: SceneSys) {
    this.gl = sys.gl({ antialias: true });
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
    this.fog.near = Math.min(far - 12, Math.max(far * 0.5, keepClear + 8));
    // (Over a town's sea the far plane reaches on past the fog: the sea and its boats fog out over
    // a longer way (sealife.ts farFog), with nothing to stream in out there.)
    const camFar = Math.max(clear * 1.05, this.seaFar);
    if (Math.abs(this.camera.far - camFar) > 1) {
      this.camera.far = camFar;
      this.camera.updateProjectionMatrix();
    }
  }
  seaFar = 0;   // (longday.ts: set with the town's sea)

  // Keep the sun's light direction fixed relative to the camera's neighbourhood.
  followSun(focus: THREE.Vector3) {
    this.sun.position.copy(focus).add(this.sunDir);
    this.sun.target.position.copy(focus);
  }

  // Compile every material currently in the scene and the backdrop (call in setup, so the first
  // frame doesn't), once for the canvas and once for the sketch's target. three.js builds a separate
  // program for a material drawn into a render target (its output stays in linear light), so without
  // the second pass the first frame the sketch blends in compiles one for everything in sight.
  precompile() {
    const r = this.renderer;
    for (const target of [null, this.sketch.target]) {
      r.setRenderTarget(target);
      r.compile(this.scene, this.camera);
      if (this.backdrop) r.compile(this.backdrop.scene, this.backdrop.camera);
    }
    r.setRenderTarget(null);
  }

  // Drawing ahead: each material the scene and the backdrop hold, drawn once for drawing into the
  // sketch's target (sketch) or out of it again, a frame before the frame is drawn that way.
  // three.js builds a separate program for drawing into a render target (see precompile), and the
  // driver finishes a program for a target only at its first draw there. compileAhead lists one
  // object for each material and vertex layout; compileStep, every frame, draws a tiny stand-in of
  // up to AHEAD_DRAWS of them (warmDraw) and stops at the first that needed a new program, so a
  // frame compiles at most one.
  private ahead: { o: THREE.Object3D; scene: THREE.Scene }[] = [];
  private aheadTarget: THREE.WebGLRenderTarget | null = null;
  private warmScenes = new Map<THREE.Scene, THREE.Scene>();
  compileAhead(sketch: boolean) {
    const seen = new Set<string>(), list: typeof this.ahead = [];
    this.warmScenes.clear();
    const add = (scene: THREE.Scene) => {
      // (The stand-ins are drawn with the scene's own kinds of light and its fog: so with its programs.)
      const warm = new THREE.Scene();
      warm.fog = scene.fog;
      scene.traverse((o: any) => {
        if (o.isLight) { warm.add(o.clone()); return; }
        if (!(o.isMesh || o.isLine || o.isPoints || o.isSprite) || !o.material) return;
        const M = o.geometry?.morphAttributes ?? {}, mats = Array.isArray(o.material) ? o.material : [o.material];
        const key = `${mats.map((m: THREE.Material) => m.id).join(",")}|${o.type}|${o.instanceColor ? 1 : 0}|${M.position?.length ?? 0}${M.normal ? 1 : 0}${M.color ? 1 : 0}|${Object.keys(o.geometry?.attributes ?? {}).join("+")}`;
        if (!seen.has(key)) { seen.add(key); list.push({ o, scene }); }
      });
      this.warmScenes.set(scene, warm);
    };
    add(this.scene);
    if (this.backdrop) add(this.backdrop.scene);
    this.ahead = list; this.aheadTarget = sketch ? this.sketch.target : null;
  }
  // A stand-in of each that `pick` takes, drawn at once for the canvas and for the sketch's target
  // (in setup, after precompile): the driver finishes a program for a vertex layout and a target
  // only at its first draw there, which stalls the frame it comes in. (Not every one: drawing all
  // of them adds over a second to setup on a Mac, mostly for what the first frame draws anyway.)
  warm(pick: (o: THREE.Object3D) => boolean) {
    const r = this.renderer;
    this.compileAhead(false);
    for (const target of [null, this.sketch.target]) {
      r.setRenderTarget(target);
      for (const { o, scene } of this.ahead) if (pick(o)) warmDraw(r, o, this.warmScenes.get(scene)!, this.camera);
    }
    r.setRenderTarget(null);
    this.ahead = [];
  }
  // Stand-ins of what a coming city will draw that the scene doesn't hold yet (theme.ts samples),
  // drawn by compileStep for the canvas once what compileAhead listed is drawn, so that a frame
  // compiles at most one program of them. Each stand-in keeps its material, and with it the
  // program, which the city's own material then finds compiled.
  private samples: THREE.Object3D[] = [];
  private sampleScene = new THREE.Scene();
  sampleAhead(objs: THREE.Object3D[]) {
    const S = this.sampleScene;
    S.clear(); S.fog = this.scene.fog;
    this.scene.traverse((o: any) => { if (o.isLight) S.add(o.clone()); });
    this.samples.push(...objs);
  }
  compileStep() {
    const r = this.renderer, ps = r.info.programs!, n = ps.length;
    if (!this.ahead.length) {
      for (let k = 0; k < AHEAD_DRAWS && this.samples.length && ps.length === n; k++) warmDraw(r, this.samples.pop()!, this.sampleScene, this.camera);
      return;
    }
    r.setRenderTarget(this.aheadTarget);
    for (let k = 0; k < AHEAD_DRAWS && this.ahead.length && ps.length === n; k++) {
      const { o, scene } = this.ahead.pop()!;
      let top = o; while (top.parent) top = top.parent;
      if (top === scene) warmDraw(r, o, this.warmScenes.get(scene)!, this.camera);   // (not one taken out of the scene since: a block streamed away)
    }
    r.setRenderTarget(null);
  }

  // The sky (clear colour) and the horizon haze the world fades into (fog), which the backdrop's
  // ground shares, so the streamed city's edge melts into the distance below the skyline.
  setSky(color: number) { this.sky.setHex(color); this.fog.color.copy(hazeColor(color)); }

  draw(ctx: CanvasRenderingContext2D) {
    const r = this.renderer;
    r.info.reset();   // (counted over the frame's passes, backdrop and world: autoReset is off)
    r.autoClear = false;
    const sketch = this.sketch.weight > 0;
    if (sketch) r.setRenderTarget(this.sketch.target);
    r.setClearColor(this.sky, 1);
    r.clear();
    if (this.backdrop) { this.backdrop.sync(this.camera); r.render(this.backdrop.scene, this.backdrop.camera); r.clearDepth(); }
    r.render(this.scene, this.camera);
    if (sketch) this.sketch.finish(r, this.camera);
    ctx.drawImage(this.gl.canvas, 0, 0);
  }
}

// A stand-in of `o` (its geometry and material, tiny and far under the ground, never culled) drawn
// once in `warm` (Engine.compileStep), into the renderer's current target, over the last frame:
// the next frame's draw clears it.
function warmDraw(r: THREE.WebGLRenderer, o: any, warm: THREE.Scene, camera: THREE.Camera) {
  const s: any = o.isInstancedMesh ? new THREE.InstancedMesh(o.geometry, o.material, 1) : o.isSprite ? new THREE.Sprite(o.material)
    : o.isLineSegments ? new THREE.LineSegments(o.geometry, o.material) : o.isLineLoop ? new THREE.LineLoop(o.geometry, o.material) : o.isLine ? new THREE.Line(o.geometry, o.material)
    : o.isPoints ? new THREE.Points(o.geometry, o.material) : new THREE.Mesh(o.geometry, o.material);
  if (s.isInstancedMesh) { s.setMatrixAt(0, new THREE.Matrix4()); if (o.instanceColor) s.setColorAt(0, new THREE.Color(0xffffff)); }
  s.position.y = -60; s.scale.setScalar(1e-3); s.frustumCulled = false;
  warm.add(s);
  r.render(warm, camera);
  warm.remove(s);
  if (s.isInstancedMesh) s.dispose();
}
