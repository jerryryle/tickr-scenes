// The board benchmark scene (README.md beside it). It runs a list of cases, one after another, in
// the board's own harness, and logs one JSON line per case. Each case builds a three.js scene, draws
// it through a common pipeline for a 3D scene (a 4x multisampled half-float target, a pass onto the
// canvas, `drawImage(gl.canvas)`), and times its frames.
import * as THREE from "three";

type Case = Record<string, any> & { kind: string; name?: string };
type Sys = { width: number; height: number; gl(a?: unknown): WebGL2RenderingContext; log(...p: unknown[]): void; done(): void };

const W = 384, H = 128;
const WARM = 20, REAL = 90, SPLIT = 40;

export default function createScene({ sys, env }: { sys: Sys; env: Record<string, string> }) {
  const cases: Case[] = JSON.parse(env.CASES ?? "[]");
  const gl = sys.gl({ antialias: false });
  (globalThis as any).__benchCanvas = (gl as any).canvas.constructor;
  const renderer = new THREE.WebGLRenderer({ canvas: (gl as any).canvas, context: gl });
  renderer.setSize(W, H, false);
  renderer.info.autoReset = false;
  const now = () => performance.now();

  // The pass: the target onto the canvas.
  const makeTarget = (samples: number) => new THREE.WebGLRenderTarget(W, H, {
    samples, depthBuffer: true, type: THREE.HalfFloatType,
    depthTexture: new THREE.DepthTexture(W, H),
  });
  const passScene = new THREE.Scene(), passCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const passMat = new THREE.ShaderMaterial({
    uniforms: { tex: { value: null } },
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }",
    fragmentShader: "uniform sampler2D tex; varying vec2 vUv; void main(){ gl_FragColor = texture2D(tex, vUv); }",
    depthTest: false, depthWrite: false,
  });
  passScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), passMat));

  let dot: THREE.Texture | null = null;
  const started = performance.now();
  // One result line, then where the run stands.
  function logResult(r: any) {
    sys.log("BENCH " + JSON.stringify(r));
    const done = ci + 1, el = (performance.now() - started) / 1000;
    sys.log(`PROGRESS [${done}/${cases.length}] ${r.case?.name ?? r.case?.kind}  elapsed ${el.toFixed(0)} s, about ${((el / done) * (cases.length - done)).toFixed(0)} s left`);
  }
  let ci = 0, frame = 0, phase: "build" | "warm" | "real" | "split" = "build";
  let cur: { scene: THREE.Scene; camera: THREE.Camera; target: THREE.WebGLRenderTarget | null; tick?: (f: number) => void; dispose: () => void; info: Record<string, any> } | null = null;
  let lastT = 0, intervals: number[] = [], works: number[] = [], cpu: number[] = [], gpu: number[] = [], read: number[] = [];
  const result: Record<string, any> = {};

  const stats = (a: number[]) => {
    if (!a.length) return null;
    const s = [...a].sort((x, y) => x - y), q = (p: number) => s[Math.min(s.length - 1, Math.floor(p * s.length))];
    return { mean: +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(2), p50: +q(0.5).toFixed(2), p90: +q(0.9).toFixed(2), max: +s[s.length - 1].toFixed(2) };
  };

  function drawFrame(ctx: CanvasRenderingContext2D, split: boolean) {
    const c = cur!;
    // Pipelined (`pipe`): the previous frame is read back first, then this one is drawn and
    // flushed, so the GPU draws it while the harness ships the frame and waits for the next.
    if (c.info.pipe) split = false;
    const t0 = now();
    if (c.info.pipe) ctx.drawImage((gl as any).canvas, 0, 0);
    c.tick?.(frame);
    renderer.info.reset();
    renderer.setRenderTarget(c.target);
    renderer.setClearColor(0x0b4fc4, 1);
    renderer.autoClear = true;
    renderer.render(c.scene, c.camera);
    if (c.target) { renderer.setRenderTarget(null); passMat.uniforms.tex.value = c.target.texture; renderer.render(passScene, passCam); }
    const t1 = now();
    if (split) gl.finish();
    const t2 = now();
    if (c.info.pipe) gl.flush(); else ctx.drawImage((gl as any).canvas, 0, 0);
    const t3 = now();
    if (split) { cpu.push(t1 - t0); gpu.push(t2 - t1); read.push(t3 - t2); }
    works.push(t3 - t0);
  }

  return {
    render(ctx: CanvasRenderingContext2D) {
      if (ci >= cases.length) { if (ci === cases.length) { sys.log("BENCH DONE"); ci++; } sys.done(); return; }
      const c = cases[ci];
      if (phase === "build") {
        const t0 = now();
        try {
          cur = build(c);
        } catch (e) {
          logResult({ case: c, error: String((e as Error)?.stack ?? e) });
          ci++; return;
        }
        Object.assign(result, { case: c, buildMs: +(now() - t0).toFixed(1), ...cur.info });
        phase = c.kind === "compile" || c.kind === "upload" ? "build" : "warm";
        if (phase === "build") { // a one-shot case: its build is its measurement
          logResult(result); for (const k in result) delete result[k];
          cur.dispose(); cur = null; ci++; return;
        }
        frame = 0; lastT = now(); intervals = []; works = []; cpu = []; gpu = []; read = [];
        // the first frame's own time (programs link and buffers upload at the first draw)
        const f0 = now(); drawFrame(ctx, false); result.firstFrameMs = +(now() - f0).toFixed(1); works = [];
        return;
      }
      const t = now(); intervals.push(t - lastT); lastT = t;
      if (phase === "warm") { drawFrame(ctx, false); if (++frame >= WARM) { phase = "real"; frame = 0; intervals = []; works = []; } return; }
      if (phase === "real") {
        drawFrame(ctx, false);
        if (++frame >= REAL) {
          result.interval = stats(intervals.slice(1)); result.work = stats(works);
          const r = renderer.info.render; result.calls = r.calls; result.tris = r.triangles; result.programs = renderer.info.programs?.length;
          phase = "split"; frame = 0; works = [];
        }
        return;
      }
      drawFrame(ctx, true);
      if (++frame >= SPLIT) {
        result.cpu = stats(cpu); result.gpu = stats(gpu); result.read = stats(read);
        if (cur!.info.pipe) result.work = stats(works);
        result.fps = +(1000 / Math.max(1000 / 60, result.interval.mean)).toFixed(1);
        logResult(result); for (const k in result) delete result[k];
        cur!.dispose(); cur = null; renderer.renderLists.dispose();
        phase = "build"; ci++;
      }
    },
  };

  // ---- the cases ---------------------------------------------------------------------------------
  function build(c: Case) {
    switch (c.kind) {
      case "field": return field(c);
      case "fill": return fill(c);
      case "objects": return objects(c);
      case "compile": return compile(c);
      case "upload": return upload(c);
      case "sprites": return sprites(c);
      default: throw new Error("unknown kind " + c.kind);
    }
  }

  function camera(far = 130) {
    const cam = new THREE.PerspectiveCamera(38, W / H, 0.5, far);
    cam.position.set(0, 14, 30); cam.lookAt(0, 0, -30);
    return cam;
  }
  function lit(scene: THREE.Scene, fog = true) {
    const sun = new THREE.DirectionalLight(0xffffff, 2.4); sun.position.set(40, 60, 50);
    scene.add(sun, new THREE.HemisphereLight(0xcfe6ff, 0x4a4030, 2));
    if (fog) scene.fog = new THREE.Fog(0x0b4fc4, 60, 130);
    return sun;
  }
  function material(kind: string): THREE.Material {
    switch (kind) {
      case "basic": return new THREE.MeshBasicMaterial({ vertexColors: true });
      case "phong": return new THREE.MeshPhongMaterial({ vertexColors: true });
      case "standard": return new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
      case "physical": return new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.8, clearcoat: 0.5 });
      case "toon": return new THREE.MeshToonMaterial({ vertexColors: true });
      case "normal": return new THREE.MeshNormalMaterial();
      default: return new THREE.MeshLambertMaterial({ vertexColors: true });
    }
  }
  function disposeScene(scene: THREE.Scene, extra: { dispose(): void }[] = []) {
    return () => {
      scene.traverse((o: any) => { o.geometry?.dispose?.(); for (const m of [o.material].flat()) m?.dispose?.(); });
      for (const e of extra) e.dispose();
    };
  }

  // A box of 12 triangles (24 flat-shaded vertices), coloured, written into arrays at an offset.
  function boxGeometry(count: number, place: (i: number, m: THREE.Matrix4) => void, seed = 1) {
    const unit = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(); // 36 vertices, flat normals
    const up = unit.attributes.position.array as Float32Array, un = unit.attributes.normal.array as Float32Array;
    const nv = up.length / 3;
    const pos = new Float32Array(count * nv * 3), nor = new Float32Array(count * nv * 3), col = new Float32Array(count * nv * 3);
    const m = new THREE.Matrix4(), n = new THREE.Matrix3(), v = new THREE.Vector3();
    let r = seed;
    const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < count; i++) {
      place(i, m); n.getNormalMatrix(m);
      const cr = 0.3 + rnd() * 0.7, cg = 0.3 + rnd() * 0.7, cb = 0.3 + rnd() * 0.7;
      for (let k = 0; k < nv; k++) {
        const o = (i * nv + k) * 3;
        v.fromArray(up, k * 3).applyMatrix4(m).toArray(pos, o);
        v.fromArray(un, k * 3).applyMatrix3(n).normalize().toArray(nor, o);
        col[o] = cr; col[o + 1] = cg; col[o + 2] = cb;
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    return g;
  }

  // `tris` triangles of boxes laid out as a city in front of the camera, split over `draws` meshes.
  // `spread`: "view" keeps every box in the frustum; "around" spreads them over a square round the
  // camera, so most fall behind or beside it (frustum culling by mesh decides what is drawn).
  // `size`: a box's edge in metres (small boxes are small, many-pixel-less triangles).
  function field(c: Case) {
    const scene = new THREE.Scene(); const sun = lit(scene, c.fog !== false);
    const cam = camera();
    // `points`: that many point lights over the field; `shadow`: the sun casts shadows into a map
    // of that size (`shadowType` "pcf", "pcfsoft", "vsm" or "basic")
    for (let i = 0; i < (c.points ?? 0); i++) { const l = new THREE.PointLight(0xffcc88, 30, 40); l.position.set((i % 4) * 20 - 30, 6, -20 - Math.floor(i / 4) * 25); scene.add(l); }
    if (c.shadow) {
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = ({ basic: THREE.BasicShadowMap, pcf: THREE.PCFShadowMap, pcfsoft: THREE.PCFSoftShadowMap, vsm: THREE.VSMShadowMap } as any)[c.shadowType ?? "pcf"];
      sun.castShadow = true; sun.shadow.mapSize.set(c.shadow, c.shadow);
      Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 1, far: 200 }); sun.shadow.camera.updateProjectionMatrix();
      sun.target.position.set(0, 0, -50); scene.add(sun.target);
    }
    const boxes = Math.max(1, Math.round(c.tris / 12)), draws = Math.max(1, c.draws ?? 1);
    const per = Math.ceil(boxes / draws), size = c.size ?? 2;
    const mats = Array.from({ length: c.materials ?? 1 }, (_, i) => { const m = material(c.mat ?? "lambert"); if (i) (m as any).customProgramCacheKey = () => "v" + i; return m; });
    let r = 7;
    const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647);
    const box = (i: number, m: THREE.Matrix4) => {
      let x: number, z: number;
      if (c.spread === "around") { x = (rnd() - 0.5) * 400; z = (rnd() - 0.5) * 400; }
      else { z = -5 - rnd() * 110; x = (rnd() - 0.5) * (Math.abs(z - 30) * 2.2); }
      const h = size * (0.5 + rnd() * 3);
      m.makeScale(size * (0.6 + rnd()), h, size * (0.6 + rnd())).setPosition(x, h / 2, z);
    };
    let made = 0;
    if (c.transparent) for (const m of mats) { m.transparent = true; m.opacity = 0.7; }
    if (c.batched) {
      // `draws` geometries in one BatchedMesh, drawn with WEBGL_multi_draw
      const n = Math.min(per, boxes);
      const bm = new THREE.BatchedMesh(draws, n * 36 * draws, 0, mats[0]);
      for (let d = 0; d < draws && boxes - d * per > 0; d++) { const gid = bm.addGeometry(boxGeometry(Math.min(per, boxes - d * per), box, d + 1)); bm.addInstance(gid); }
      scene.add(bm); made = 1;
    } else if (c.instanced) {
      const g = boxGeometry(1, (_, m) => m.identity());
      const mesh = new THREE.InstancedMesh(g, mats[0], boxes);
      const m = new THREE.Matrix4();
      for (let i = 0; i < boxes; i++) { box(i, m); mesh.setMatrixAt(i, m); }
      mesh.frustumCulled = false; scene.add(mesh); made = 1;
    } else {
      for (let d = 0; d < draws; d++) {
        const n = Math.min(per, boxes - d * per); if (n <= 0) break;
        const g = boxGeometry(n, box, d + 1);
        if (c.indexed) { /* the non-indexed box has no shared vertices; keep it as is */ }
        const mesh = new THREE.Mesh(g, mats[d % mats.length]);
        mesh.matrixAutoUpdate = c.auto === true; mesh.updateMatrix();
        if (c.shadow) { mesh.castShadow = true; mesh.receiveShadow = true; }
        scene.add(mesh); made++;
      }
    }
    // a ground plane
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x557744 }));
    if (c.shadow) ground.receiveShadow = true;
    scene.add(ground);
    const dispose = disposeScene(scene);
    return { scene, camera: cam, target: c.msaa === false ? null : makeTarget(c.msaa ?? 4),
      dispose: () => { dispose(); if (c.shadow) { sun.shadow.map?.dispose(); renderer.shadowMap.enabled = false; } }, info: { meshes: made, pipe: c.pipe === true } };
  }

  // `count` sprites (each its own draw), or `count` points in one Points object
  function sprites(c: Case) {
    const scene = new THREE.Scene(); lit(scene);
    const cam = camera();
    if (c.points) {
      const pos = new Float32Array(c.count * 3); for (let i = 0; i < c.count; i++) pos.set([((i * 7919) % 200) - 100, (i % 13), -5 - ((i * 104729) % 110)], i * 3);
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      scene.add(new THREE.Points(g, new THREE.PointsMaterial({ size: 0.5, color: 0xffffff })));
    } else {
      const mat = new THREE.SpriteMaterial({ color: 0xffffff });
      for (let i = 0; i < c.count; i++) { const s = new THREE.Sprite(mat); s.position.set(((i * 7919) % 200) - 100, (i % 13), -5 - ((i * 104729) % 110)); scene.add(s); }
    }
    return { scene, camera: cam, target: makeTarget(4), dispose: disposeScene(scene), info: {} };
  }

  // Overdraw: `layers` full-screen quads, front to back or back to front, opaque, blended or
  // with discard, each lit by `mat`.
  function fill(c: Case) {
    const scene = new THREE.Scene(); lit(scene);
    const cam = camera();
    const layers = c.layers ?? 1;
    for (let i = 0; i < layers; i++) {
      const m = material(c.mat ?? "lambert") as THREE.MeshLambertMaterial;
      m.vertexColors = false; m.color.setHSL(i / layers, 0.6, 0.5);
      if (c.blend) { m.transparent = true; m.opacity = 0.3; m.depthWrite = false; }
      if (c.discard) m.alphaTest = 0.5, m.alphaMap = dotTexture();
      const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m);
      // a quad in front of the camera that fills the view; back to front unless `ftb`
      const d = c.ftb ? 2 + i * 0.1 : 2 + (layers - i) * 0.1;
      quad.position.set(0, 0, -d); quad.scale.set(d * 3.2, d * 0.7, 1);
      cam.add(quad);
    }
    scene.add(cam);
    return { scene, camera: cam, target: c.msaa === false ? null : makeTarget(c.msaa ?? 4), dispose: disposeScene(scene), info: {} };
  }
  function dotTexture() {
    if (dot) return dot;
    const data = new Uint8Array(64 * 64 * 4);
    for (let i = 0; i < 64 * 64; i++) data.fill(((i % 64) ^ (i >> 6)) & 8 ? 255 : 0, i * 4, i * 4 + 4);
    dot = new THREE.DataTexture(data, 64, 64); dot.needsUpdate = true; return dot;
  }

  // Scene-graph cost: `count` objects (each a mesh of `tris` triangles, sharing one geometry and
  // material), of which `visible` fraction are inside the view and the rest behind the camera;
  // `auto` leaves matrixAutoUpdate on; `groups` nests them in that many groups.
  function objects(c: Case) {
    const scene = new THREE.Scene(); lit(scene);
    const cam = camera();
    const g = boxGeometry(Math.max(1, Math.round((c.tris ?? 12) / 12)), (i, m) => m.makeTranslation((i % 4) * 1.5, 0, Math.floor(i / 4) * 1.5));
    const mat = material(c.mat ?? "lambert");
    const groups = Array.from({ length: c.groups ?? 1 }, () => { const gr = new THREE.Group(); scene.add(gr); return gr; });
    const visible = c.visible ?? 1;
    for (let i = 0; i < c.count; i++) {
      const mesh = new THREE.Mesh(g, mat);
      const inView = i < c.count * visible;
      const z = inView ? -5 - (i * 7919 % 110) : 60 + (i % 50);
      const x = inView ? ((i * 104729 % 1000) / 1000 - 0.5) * Math.abs(z - 30) * 2 : (i % 37) * 3;
      mesh.position.set(x, 0.5, z);
      mesh.matrixAutoUpdate = c.auto !== false; mesh.updateMatrix();
      groups[i % groups.length].add(mesh);
    }
    return { scene, camera: cam, target: makeTarget(4), dispose: disposeScene(scene), info: {} };
  }

  // Program compile and link: `count` materials of `mat`, each made a program of its own by a
  // define, compiled with renderer.compile (three checks each program's link status, which
  // waits for the driver), then each drawn once and finished (a vertex layout's first draw).
  function compile(c: Case) {
    const scene = new THREE.Scene(); lit(scene);
    const cam = camera();
    const target = makeTarget(4);
    const salt = Math.random().toString(36).slice(2);
    const g = boxGeometry(1, (_, m) => m.makeTranslation(0, 1, -10));
    if (c.uv) { const uv = new Float32Array(g.attributes.position.count * 2); g.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); }
    const meshes: THREE.Mesh[] = [];
    for (let i = 0; i < c.count; i++) {
      const m = material(c.mat ?? "lambert");
      if (c.map) (m as any).map = dotTexture();
      if (c.cutaway) cutaway(m);
      if (c.shader === "big") bigShader(m, c.loops ?? 8);
      m.defines = { ...(m.defines ?? {}), BENCH_VARIANT: `${i}`, BENCH_SALT: `${salt.length + i}` };
      (m as any).customProgramCacheKey = () => `bench-${salt}-${i}`;
      const mesh = new THREE.Mesh(g, m); scene.add(mesh); meshes.push(mesh);
    }
    renderer.setRenderTarget(target);
    gl.finish();
    const t0 = now();
    renderer.compile(scene, cam);
    const t1 = now();
    gl.finish();
    const t2 = now();
    // first draws: program in use, vertex layout new
    const draws: number[] = [];
    for (const mesh of meshes) {
      for (const o of meshes) o.visible = o === mesh;
      const a = now(); renderer.render(scene, cam); gl.finish(); draws.push(now() - a);
    }
    // second draws of the same, warm
    const again: number[] = [];
    for (const mesh of meshes) {
      for (const o of meshes) o.visible = o === mesh;
      const a = now(); renderer.render(scene, cam); gl.finish(); again.push(now() - a);
    }
    renderer.setRenderTarget(null);
    const info = { count: c.count, compileMs: +(t1 - t0).toFixed(1), perProgramMs: +((t1 - t0) / c.count).toFixed(1), finishMs: +(t2 - t1).toFixed(1),
      firstDraw: stats(draws), warmDraw: stats(again), programs: renderer.info.programs?.length };
    return { scene, camera: cam, target, dispose: disposeScene(scene, [target]), info };
  }
  // A cutaway: a uniform-driven discard in the fragment shader.
  function cutaway(m: THREE.Material) {
    m.onBeforeCompile = (s) => {
      s.uniforms.uCut = { value: new THREE.Vector4() };
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWorld;").replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec4 uCut; varying vec3 vWorld;").replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\nif (length(vWorld.xz - uCut.xy) < uCut.z && vWorld.y > uCut.w) discard;");
    };
  }
  // A heavier fragment shader: `loops` iterations of noise, as a procedural material has.
  function bigShader(m: THREE.Material, loops: number) {
    m.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
float bh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float bn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(bh(i), bh(i+vec2(1,0)), f.x), mix(bh(i+vec2(0,1)), bh(i+vec2(1,1)), f.x), f.y); }`)
        .replace("#include <dithering_fragment>", `#include <dithering_fragment>
{ float acc = 0.; vec2 p = gl_FragCoord.xy * 0.05; for (int k = 0; k < ${loops}; k++) { acc += bn(p) / float(k + 1); p *= 2.03; }
  gl_FragColor.rgb *= 0.8 + 0.2 * acc; }`);
    };
  }

  // Upload: a geometry of `mb` megabytes, or a texture of `tex` pixels square, timed from its
  // first use to a finish; `sub` uploads a `sub`-pixel slot into an existing texture instead.
  function upload(c: Case) {
    const scene = new THREE.Scene(); lit(scene);
    const cam = camera();
    const target = makeTarget(4);
    renderer.setRenderTarget(target);
    const info: Record<string, any> = {};
    if (c.mb) {
      const boxes = Math.round((c.mb * 1024 * 1024) / (36 * 9 * 4));
      const g = boxGeometry(boxes, (i, m) => m.makeTranslation((i % 100) - 50, 0, -20 - Math.floor(i / 100) * 0.01));
      const mesh = new THREE.Mesh(g, material("lambert")); scene.add(mesh);
      renderer.render(scene, cam); gl.finish(); // the program, compiled
      mesh.geometry = boxGeometry(boxes, (i, m) => m.makeTranslation((i % 100) - 50, 0, -20), 3); g.dispose();
      const t0 = now(); renderer.render(scene, cam); gl.finish(); info.uploadMs = +(now() - t0).toFixed(1);
      const t1 = now(); renderer.render(scene, cam); gl.finish(); info.redrawMs = +(now() - t1).toFixed(1);
      info.mb = c.mb; info.tris = boxes * 12;
    } else {
      const size = c.tex;
      const cv = new OffscreenCanvasLike(size);
      // `via: "imagedata"`: the canvas read out with getImageData and uploaded as data
      let tex: THREE.Texture;
      if (c.via === "imagedata") {
        const t = now(); const id = cv.canvas.getContext("2d").getImageData(0, 0, size, size); info.getImageDataMs = +(now() - t).toFixed(1);
        tex = new THREE.DataTexture(new Uint8Array(id.data.buffer), size, size);
      } else tex = c.data ? new THREE.DataTexture(new Uint8Array(size * size * 4).fill(128), size, size) : new THREE.CanvasTexture(cv.canvas as any);
      tex.generateMipmaps = c.mips !== false; if (c.mips === false) tex.minFilter = THREE.LinearFilter;
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.MeshBasicMaterial({ map: tex })); mesh.position.set(0, 2, -10); scene.add(mesh);
      if (c.sub) {
        tex.needsUpdate = true; renderer.render(scene, cam); gl.finish();
        const slot = new THREE.DataTexture(new Uint8Array(c.sub * c.sub * 4).fill(200), c.sub, c.sub);
        const times: number[] = [];
        for (let k = 0; k < 10; k++) {
          const t0 = now(); renderer.copyTextureToTexture(slot, tex, null, new THREE.Vector2(k * c.sub % size, 0)); renderer.render(scene, cam); gl.finish(); times.push(now() - t0);
        }
        info.subMs = stats(times);
      } else {
        // the program, compiled first, so the upload alone is timed
        const t0 = now(); tex.needsUpdate = true; renderer.render(scene, cam); gl.finish(); info.uploadMs = +(now() - t0).toFixed(1);
        tex.needsUpdate = true;
        const t1 = now(); renderer.render(scene, cam); gl.finish(); info.reuploadMs = +(now() - t1).toFixed(1);
      }
      info.tex = size;
    }
    renderer.setRenderTarget(null);
    return { scene, camera: cam, target, dispose: disposeScene(scene, [target]), info };
  }
}

// A 2D canvas the size of a texture: the harness's canvas class, reached through the scene's own
// gl.canvas (its constructor makes canvases of any size).
class OffscreenCanvasLike {
  canvas: any;
  constructor(size: number) {
    const Ctor = (globalThis as any).__benchCanvas;
    this.canvas = new Ctor(size, size);
    const c = this.canvas.getContext("2d");
    for (let i = 0; i < 64; i++) { c.fillStyle = `hsl(${i * 37},60%,50%)`; c.fillRect((i % 8) * size / 8, Math.floor(i / 8) * size / 8, size / 8, size / 8); }
  }
}
