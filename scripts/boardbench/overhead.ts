// The three.js overhead bench (README.md beside it). It draws the same scene of boxes onto the
// canvas through three.js and through WebGL2 calls made directly, and times each frame's CPU and GPU
// work, so the difference is what three.js adds. Each render() call runs one case and logs an
// `OH {...}` line and a progress line.
//
// The scene: `n` boxes in a grid, all in view, lit by a sun and a sky light. The direct paths draw
// three.js's own vertex and index arrays with one small Lambert-like program per material kind.
//
// Env: REPEAT (default 3) runs the whole list that many times, round after round, so drift in the
// board's temperature spreads over every case; ONLY keeps the cases whose name contains it; FRAMES
// sets the frames timed a case (default 60), for a long run under a CPU profile.
import * as THREE from "three";

type GL = WebGL2RenderingContext;
type Sys = { width: number; height: number; gl(a?: unknown): GL; log(...p: unknown[]): void; done(): void };

const W = 384, H = 128;
const WARM = 8;

type Case = {
  name: string;
  path: "three" | "direct";
  n: number;
  // three: "default"; "static" turns matrixAutoUpdate off; "lean" also turns off culling and sorting
  tune?: "default" | "static" | "lean";
  // direct: "minimal" uploads each box's model matrix; "matrices" also does three's per-object work
  // in JS (model-view and normal matrices, a frustum test)
  direct?: "minimal" | "matrices";
  geometries?: "shared" | "each";
  materials?: "shared" | "each" | "8 programs";
  segments?: number;
  // three only: a material other than Lambert, a texture, fog, point lights, nested groups
  three?: { standard?: boolean; map?: boolean; fog?: boolean; points?: number; nest?: number };
  // draw into a 4x multisampled half-float target and resolve it, instead of onto the canvas
  target?: boolean;
  // only one box in ten in view; the others are behind the camera
  spread?: boolean;
};

export default function createScene({ sys, env }: { sys: Sys; env: Record<string, string> }) {
  const FRAMES = +(env.FRAMES ?? 60), REPEAT = +(env.REPEAT ?? 3);
  const gl = sys.gl({ antialias: false });
  const renderer = new THREE.WebGLRenderer({ canvas: (gl as any).canvas, context: gl });
  renderer.setSize(W, H, false);
  const now = () => performance.now();
  const med = (a: number[]) => [...a].sort((x, y) => x - y)[a.length >> 1];
  const r2 = (x: number) => +x.toFixed(x < 0.1 ? 4 : 2);

  const cases: Case[] = [];
  cases.push({ name: "empty scene, three.js", path: "three", n: 0, tune: "default" });
  cases.push({ name: "empty scene, direct", path: "direct", n: 0, direct: "minimal" });
  for (const n of [100, 400, 1000]) {
    cases.push({ name: `${n} boxes, three.js as is`, path: "three", n, tune: "default" });
    cases.push({ name: `${n} boxes, three.js, matrixAutoUpdate off`, path: "three", n, tune: "static" });
    cases.push({ name: `${n} boxes, three.js, also no culling or sorting`, path: "three", n, tune: "lean" });
    cases.push({ name: `${n} boxes, direct, model matrix per box`, path: "direct", n, direct: "minimal" });
    cases.push({ name: `${n} boxes, direct, three's per-box matrix work in JS`, path: "direct", n, direct: "matrices" });
  }
  for (const path of ["three", "direct"] as const) {
    const d = path === "direct" ? { direct: "minimal" as const } : { tune: "default" as const };
    cases.push({ name: `400 boxes, a geometry each, ${path}`, path, n: 400, geometries: "each", ...d });
    cases.push({ name: `400 boxes, a material each (one program), ${path}`, path, n: 400, materials: "each", ...d });
    cases.push({ name: `400 boxes, 8 programs, ${path}`, path, n: 400, materials: "8 programs", ...d });
    cases.push({ name: `100 boxes of 4,800 triangles, ${path}`, path, n: 100, segments: 20, ...d });
    cases.push({ name: `400 boxes into a 4x MSAA half-float target, ${path}`, path, n: 400, target: true, ...d });
  }
  const t = { path: "three" as const, n: 400, tune: "default" as const };
  cases.push({ ...t, name: "400 boxes, MeshStandardMaterial, three", three: { standard: true } });
  cases.push({ ...t, name: "400 boxes, Lambert with a texture, three", three: { map: true } });
  cases.push({ ...t, name: "400 boxes, fog, three", three: { fog: true } });
  cases.push({ ...t, name: "400 boxes, 4 point lights, three", three: { points: 4 } });
  cases.push({ ...t, name: "400 boxes, each 3 groups deep, three", three: { nest: 3 } });
  cases.push({ ...t, name: "400 boxes, each 3 groups deep, matrixAutoUpdate off, three", tune: "static", three: { nest: 3 } });
  cases.push({ name: "4000 boxes, 400 in view, three.js as is", path: "three", n: 4000, tune: "default", spread: true });
  cases.push({ name: "4000 boxes, 400 in view, three.js, matrixAutoUpdate off", path: "three", n: 4000, tune: "static", spread: true });
  cases.push({ name: "4000 boxes, 400 in view, direct with a frustum test in JS", path: "direct", n: 4000, direct: "matrices", spread: true });
  cases.push({ name: "4000 boxes, 400 in view, direct, every box drawn", path: "direct", n: 4000, direct: "minimal", spread: true });
  const only = env.ONLY;
  const list = (only ? cases.filter((c) => c.name.includes(only)) : cases);
  const runs = Array.from({ length: REPEAT }, (_, r) => list.map((c) => ({ c, r }))).flat();

  // ---- the scene, shared by both paths --------------------------------------------------------------
  const camera = new THREE.PerspectiveCamera(50, W / H, 0.5, 200);
  camera.position.set(0, 14, 30); camera.lookAt(0, 0, -10); camera.updateMatrixWorld();
  const SUN = new THREE.Vector3(0.5, 0.8, 0.4).normalize();
  const palette = [0xc0583a, 0x3a8cc0, 0x8cc03a, 0xc0b03a, 0x9a3ac0, 0x3ac0a0, 0xc03a7a, 0x7a7a7a];

  function place(c: Case, i: number, m: THREE.Matrix4) {
    if (!c.spread) return layout(c.n, i, m);
    layout(c.n / 10, Math.floor(i / 10), m);
    if (i % 10) m.elements[14] += 60 + (i % 10) * 4; // behind the camera
    return m;
  }
  function layout(n: number, i: number, m: THREE.Matrix4) {
    const cols = Math.ceil(Math.sqrt(n * 3)), rows = Math.ceil(n / cols);
    const x = (i % cols) - cols / 2, z = Math.floor(i / cols) - rows / 2;
    const s = 44 / cols;
    return m.compose(new THREE.Vector3(x * s, 0, z * s * 0.8 - 10), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, i * 0.7, 0)), new THREE.Vector3(s * 0.6, s * 0.6, s * 0.6));
  }
  function geometries(c: Case) {
    const s = c.segments ?? 1;
    const count = c.geometries === "each" ? c.n : 1;
    return Array.from({ length: count }, () => new THREE.BoxGeometry(1, 1, 1, s, s, s));
  }
  // The material kind of box i: 0..7 for "8 programs", else 0; and its colour slot.
  const kindOf = (c: Case, i: number) => (c.materials === "8 programs" ? i % 8 : 0);
  const colourOf = (c: Case, i: number) => (c.materials === "shared" || !c.materials ? 0 : i % 8);

  // ---- three.js -------------------------------------------------------------------------------------
  function buildThree(c: Case) {
    const o = c.three ?? {};
    const scene = new THREE.Scene();
    if (o.fog) scene.fog = new THREE.Fog(0x0b4fc4, 30, 90);
    for (let k = 0; k < (o.points ?? 0); k++) { const l = new THREE.PointLight(0xffcc88, 30, 40); l.position.set(k * 10 - 15, 5, -10); scene.add(l); }
    const map = o.map ? new THREE.DataTexture(new Uint8Array(64 * 64 * 4).map((_, k) => (k * 37) & 255), 64, 64) : null;
    if (map) { map.needsUpdate = true; map.generateMipmaps = true; map.minFilter = THREE.LinearMipmapLinearFilter; }
    const rt = c.target ? new THREE.WebGLRenderTarget(W, H, { samples: 4, type: THREE.HalfFloatType }) : null;
    scene.add(new THREE.HemisphereLight(0xcfe6ff, 0x4a4030, 1.5));
    const sun = new THREE.DirectionalLight(0xffffff, 2.4); sun.position.copy(SUN); scene.add(sun);
    const geos = geometries(c);
    // 8 programs: Lambert with 8 different `defines`, so three.js makes 8 programs
    const mats = new Map<string, THREE.Material>();
    const mat = (i: number) => {
      const k = c.materials === "each" ? `each${i}` : `${kindOf(c, i)}:${colourOf(c, i)}`;
      let m = mats.get(k);
      if (!m) {
        const lm = o.standard ? new THREE.MeshStandardMaterial({ color: palette[colourOf(c, i)], roughness: 0.8 })
          : new THREE.MeshLambertMaterial({ color: palette[colourOf(c, i)], map });
        if (c.materials === "8 programs") { lm.defines = { KIND: kindOf(c, i) }; }
        mats.set(k, (m = lm));
      }
      return m;
    };
    const m = new THREE.Matrix4();
    for (let i = 0; i < c.n; i++) {
      const mesh = new THREE.Mesh(geos[i % geos.length], mat(i));
      place(c, i, m).decompose(mesh.position, mesh.quaternion, mesh.scale);
      if (c.tune !== "default") { mesh.matrixAutoUpdate = false; mesh.updateMatrix(); }
      if (c.tune === "lean") mesh.frustumCulled = false;
      let parent: THREE.Object3D = scene;
      for (let k = 0; k < (o.nest ?? 0); k++) {
        const g = new THREE.Group();
        if (c.tune !== "default") { g.matrixAutoUpdate = false; g.updateMatrix(); }
        parent.add(g); parent = g;
      }
      parent.add(mesh);
    }
    if (c.tune !== "default") { scene.updateMatrixWorld(true); scene.matrixWorldAutoUpdate = false; }
    renderer.sortObjects = c.tune !== "lean";
    return {
      frame() { renderer.setRenderTarget(rt); renderer.render(scene, camera); renderer.setRenderTarget(null); },
      dispose() { for (const g of geos) g.dispose(); for (const x of mats.values()) x.dispose(); map?.dispose(); rt?.dispose(); renderer.sortObjects = true; },
    };
  }

  // ---- WebGL2 directly ------------------------------------------------------------------------------
  const VS = `#version 300 es
layout(location=0) in vec3 position; layout(location=1) in vec3 normal;
uniform mat4 viewProj, model; uniform mat4 modelView; uniform mat3 normalMatrix; uniform mat4 proj;
out vec3 vN;
void main(){
#ifdef MV
  vN = normalize(normalMatrix * normal); gl_Position = proj * modelView * vec4(position, 1.);
#else
  vN = normalize(mat3(model) * normal); gl_Position = viewProj * model * vec4(position, 1.);
#endif
}`;
  const FS = `#version 300 es
precision highp float;
uniform vec3 colour, sun; in vec3 vN; out vec4 o;
void main(){
  vec3 n = normalize(vN);
  vec3 sky = mix(vec3(0.29, 0.25, 0.19), vec3(0.81, 0.9, 1.0), n.y * 0.5 + 0.5) * 1.5;
  vec3 c = colour * (sky + vec3(2.4) * max(dot(n, sun), 0.)) / 3.14159;
  o = vec4(pow(c + float(KIND) * 1e-5, vec3(1. / 2.2)), 1.);
}`;
  function compile(kind: number, mv: boolean) {
    const sh = (t: number, s: string) => {
      const x = gl.createShader(t)!; gl.shaderSource(x, s.replace("\n", `\n#define KIND ${kind}\n${mv ? "#define MV\n" : ""}`)); gl.compileShader(x);
      if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x) ?? "compile"); return x;
    };
    const p = gl.createProgram()!;
    gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? "link");
    const u = (k: string) => gl.getUniformLocation(p, k);
    return { p, viewProj: u("viewProj"), model: u("model"), modelView: u("modelView"), normalMatrix: u("normalMatrix"), proj: u("proj"), colour: u("colour"), sun: u("sun") };
  }
  function buildDirect(c: Case) {
    const mv = c.direct === "matrices";
    const geos = geometries(c);
    // the target: 4x MSAA RGBA16F colour and depth, resolved by a blit into a single-sampled texture
    let msFb: WebGLFramebuffer | null = null, resFb: WebGLFramebuffer | null = null; const rbs: WebGLRenderbuffer[] = []; let resTex: WebGLTexture | null = null;
    if (c.target) {
      msFb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, msFb);
      for (const [fmt, at] of [[gl.RGBA16F, gl.COLOR_ATTACHMENT0], [gl.DEPTH24_STENCIL8, gl.DEPTH_STENCIL_ATTACHMENT]]) {
        const rb = gl.createRenderbuffer()!; gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, 4, fmt, W, H);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, rb); rbs.push(rb);
      }
      resTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, resTex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, W, H);
      resFb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, resFb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, resTex, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    const vaos = geos.map((g) => {
      const vao = gl.createVertexArray()!, bufs: WebGLBuffer[] = [];
      gl.bindVertexArray(vao);
      const put = (data: ArrayBufferView, kind: number) => { const b = gl.createBuffer()!; gl.bindBuffer(kind, b); gl.bufferData(kind, data, gl.STATIC_DRAW); bufs.push(b); };
      put(g.attributes.position.array as Float32Array, gl.ARRAY_BUFFER); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      put(g.attributes.normal.array as Float32Array, gl.ARRAY_BUFFER); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
      put(g.index!.array as Uint16Array | Uint32Array, gl.ELEMENT_ARRAY_BUFFER);
      gl.bindVertexArray(null);
      return { vao, bufs, count: g.index!.count, type: g.index!.array instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, radius: 0.87 };
    });
    const kinds = c.materials === "8 programs" ? 8 : 1;
    const progs = Array.from({ length: kinds }, (_, k) => compile(k, mv));
    const colours = palette.map((p) => new THREE.Color(p).convertSRGBToLinear().toArray(new Float32Array(3)));
    // The boxes, sorted by program, then geometry, as a renderer would.
    const m = new THREE.Matrix4();
    const boxes = Array.from({ length: c.n }, (_, i) => ({
      model: new Float32Array(place(c, i, m).elements), kind: kindOf(c, i), colour: colourOf(c, i), geo: i % vaos.length,
      scale: 44 / Math.ceil(Math.sqrt((c.spread ? c.n / 10 : c.n) * 3)) * 0.6,
    })).sort((a, b) => a.kind - b.kind || a.geo - b.geo);
    const vp = new Float32Array(16), view = new Float32Array(16), proj = new Float32Array(camera.projectionMatrix.elements);
    const mvm = new Float32Array(16), nm = new Float32Array(9);
    const frustum = new THREE.Frustum(), planes = new Float32Array(24);
    const mul = (a: Float32Array, b: Float32Array, o: Float32Array) => { // o = a * b, column-major
      for (let col = 0; col < 4; col++) for (let row = 0; row < 4; row++) {
        o[col * 4 + row] = a[row] * b[col * 4] + a[4 + row] * b[col * 4 + 1] + a[8 + row] * b[col * 4 + 2] + a[12 + row] * b[col * 4 + 3];
      }
    };
    const normal = (a: Float32Array, o: Float32Array) => { // inverse transpose of the upper 3x3
      const a00 = a[0], a01 = a[1], a02 = a[2], a10 = a[4], a11 = a[5], a12 = a[6], a20 = a[8], a21 = a[9], a22 = a[10];
      const b01 = a22 * a11 - a12 * a21, b11 = -a22 * a10 + a12 * a20, b21 = a21 * a10 - a11 * a20;
      const id = 1 / (a00 * b01 + a01 * b11 + a02 * b21);
      o[0] = b01 * id; o[3] = (-a22 * a01 + a02 * a21) * id; o[6] = (a12 * a01 - a02 * a11) * id;
      o[1] = b11 * id; o[4] = (a22 * a00 - a02 * a20) * id; o[7] = (-a12 * a00 + a02 * a10) * id;
      o[2] = b21 * id; o[5] = (-a21 * a00 + a01 * a20) * id; o[8] = (a11 * a00 - a01 * a10) * id;
    };
    return {
      frame() {
        gl.bindFramebuffer(gl.FRAMEBUFFER, msFb); gl.viewport(0, 0, W, H);
        gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.enable(gl.CULL_FACE); gl.disable(gl.BLEND);
        gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        view.set(camera.matrixWorldInverse.elements); mul(proj, view, vp);
        if (mv) {
          frustum.setFromProjectionMatrix(camera.projectionMatrix.clone().multiply(camera.matrixWorldInverse));
          frustum.planes.forEach((p, k) => { planes[k * 4] = p.normal.x; planes[k * 4 + 1] = p.normal.y; planes[k * 4 + 2] = p.normal.z; planes[k * 4 + 3] = p.constant; });
        }
        let prog = -1, geo = -1, colour = -1;
        for (const b of boxes) {
          if (mv) { // three's per-object work: a frustum test, then the model-view and normal matrices
            const x = b.model[12], y = b.model[13], z = b.model[14], r = 0.87 * b.scale;
            let inside = true;
            for (let k = 0; k < 24; k += 4) if (planes[k] * x + planes[k + 1] * y + planes[k + 2] * z + planes[k + 3] < -r) { inside = false; break; }
            if (!inside) continue;
          }
          if (b.kind !== prog) {
            prog = b.kind; const P = progs[prog]; gl.useProgram(P.p);
            gl.uniform3f(P.sun, SUN.x, SUN.y, SUN.z);
            if (mv) gl.uniformMatrix4fv(P.proj, false, proj); else gl.uniformMatrix4fv(P.viewProj, false, vp);
            colour = -1;
          }
          const P = progs[prog];
          if (b.geo !== geo) { geo = b.geo; gl.bindVertexArray(vaos[geo].vao); }
          if (b.colour !== colour || c.materials === "each") { colour = b.colour; gl.uniform3fv(P.colour, colours[colour]); }
          if (mv) { mul(view, b.model, mvm); normal(mvm, nm); gl.uniformMatrix4fv(P.modelView, false, mvm); gl.uniformMatrix3fv(P.normalMatrix, false, nm); }
          else gl.uniformMatrix4fv(P.model, false, b.model);
          const v = vaos[geo]; gl.drawElements(gl.TRIANGLES, v.count, v.type, 0);
        }
        gl.bindVertexArray(null);
        if (msFb) {
          gl.bindFramebuffer(gl.READ_FRAMEBUFFER, msFb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, resFb);
          gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
          gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        }
      },
      dispose() {
        if (msFb) { gl.deleteFramebuffer(msFb); gl.deleteFramebuffer(resFb); gl.deleteTexture(resTex); for (const r of rbs) gl.deleteRenderbuffer(r); }
        for (const v of vaos) { gl.deleteVertexArray(v.vao); for (const b of v.bufs) gl.deleteBuffer(b); }
        for (const p of progs) gl.deleteProgram(p.p);
        for (const g of geos) g.dispose();
        renderer.resetState();
      },
    };
  }

  function run(c: Case) {
    const s = c.path === "three" ? buildThree(c) : buildDirect(c);
    try {
      for (let k = 0; k < WARM; k++) { s.frame(); gl.finish(); }
      const cpu: number[] = [], all: number[] = [];
      for (let k = 0; k < FRAMES; k++) {
        const t0 = now(); s.frame(); const t1 = now(); gl.finish(); const t2 = now();
        cpu.push(t1 - t0); all.push(t2 - t0);
      }
      const info = c.path === "three" ? { calls: renderer.info.render.calls, programs: renderer.info.programs?.length } : {};
      return { cpu: r2(med(cpu)), ms: r2(med(all)), gpuWait: r2(med(all) - med(cpu)), ...info };
    } finally { s.dispose(); if (c.path === "direct") renderer.resetState(); }
  }

  let i = 0;
  const started = now();
  sys.log(`OVERHEAD ${list.length} cases x ${REPEAT} rounds`);
  return {
    render(ctx: CanvasRenderingContext2D) {
      if (i >= runs.length) { if (i++ === runs.length) sys.log("BENCH DONE"); sys.done(); return; }
      const { c, r } = runs[i++];
      const t0 = now();
      let out: Record<string, unknown>;
      try { out = run(c); } catch (e) { out = { error: String((e as Error)?.stack ?? e).slice(0, 400) }; }
      const err = gl.getError(); if (err) out.glError = err;
      const el = (now() - started) / 1000, left = (el / i) * (runs.length - i);
      sys.log("OH " + JSON.stringify({ name: c.name, round: r + 1, ...out, caseMs: Math.round(now() - t0) }));
      sys.log(`PROGRESS [${i}/${runs.length}] round ${r + 1}: ${c.name}  elapsed ${el.toFixed(0)} s, about ${left.toFixed(0)} s left`);
      ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H);
    },
  };
}
