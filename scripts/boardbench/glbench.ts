// The raw WebGL2 bench (README.md beside it): one construct at a time, each changed on its own from
// one baseline, to find what is expensive on the board and what is cheap. Each render() call runs
// one case and logs a `GL {...}` line and a progress line; `CASES` in the env picks the groups.
//
// A GPU case times a pass: bind the target, clear, draw, flush. It runs the pass `reps` times and
// finishes, ITERS times, and reports the median per pass of the submission ("cpu") and of the
// whole ("ms"). A CPU case times a loop of one call without finishing.
type GL = WebGL2RenderingContext;
type Sys = { width: number; height: number; gl(a?: unknown): GL; log(...p: unknown[]): void; done(): void };

const ITERS = 7;
const W = 384, H = 128;

export default function createScene({ sys, env }: { sys: Sys; env: Record<string, string> }) {
  const gl = sys.gl({ antialias: env.CTX_AA === "1" });
  const now = () => performance.now();
  const med = (a: number[]) => [...a].sort((x, y) => x - y)[a.length >> 1];
  const r2 = (x: number) => +x.toFixed(x < 0.1 ? 4 : 2);
  // Float render targets need these, as in a browser.
  gl.getExtension("EXT_color_buffer_float"); gl.getExtension("EXT_color_buffer_half_float");
  const groups = (env.GROUPS ?? "calls,prims,frag,targets,aa,transfer,compile").split(",");

  // ---- helpers -------------------------------------------------------------------------------------
  function shader(type: number, src: string) {
    const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) + "\n" + src);
    return s;
  }
  function program(vs: string, fs: string, check = true) {
    const p = gl.createProgram()!;
    gl.attachShader(p, shader(gl.VERTEX_SHADER, "#version 300 es\nprecision highp float;\n" + vs));
    gl.attachShader(p, shader(gl.FRAGMENT_SHADER, "#version 300 es\nprecision highp float;\n" + fs));
    gl.bindAttribLocation(p, 0, "pos");
    gl.linkProgram(p);
    if (check && !gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? "link");
    return p;
  }
  const VS_POS = "in vec3 pos; void main(){ gl_Position = vec4(pos, 1.0); gl_PointSize = 2.0; }";
  const FS_FLAT = "uniform vec4 col; out vec4 o; void main(){ o = col; }";

  function target(o: { w?: number; h?: number; fmt?: "rgba8" | "rgba16f" | "rgba32f" | "r11g11b10f"; samples?: number; depth?: boolean; mrt?: number } = {}) {
    const w = o.w ?? W, h = o.h ?? H, fb = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    const internal = { rgba8: gl.RGBA8, rgba16f: gl.RGBA16F, rgba32f: gl.RGBA32F, r11g11b10f: gl.R11F_G11F_B10F }[o.fmt ?? "rgba8"];
    const n = o.mrt ?? 1, rbs: WebGLRenderbuffer[] = [];
    for (let i = 0; i < n; i++) {
      const rb = gl.createRenderbuffer()!; gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
      if (o.samples) gl.renderbufferStorageMultisample(gl.RENDERBUFFER, o.samples, internal, w, h); else gl.renderbufferStorage(gl.RENDERBUFFER, internal, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.RENDERBUFFER, rb); rbs.push(rb);
    }
    if (n > 1) gl.drawBuffers(Array.from({ length: n }, (_, i) => gl.COLOR_ATTACHMENT0 + i));
    if (o.depth !== false) {
      const d = gl.createRenderbuffer()!; gl.bindRenderbuffer(gl.RENDERBUFFER, d);
      if (o.samples) gl.renderbufferStorageMultisample(gl.RENDERBUFFER, o.samples, gl.DEPTH24_STENCIL8, w, h); else gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH24_STENCIL8, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_STENCIL_ATTACHMENT, gl.RENDERBUFFER, d); rbs.push(d);
    }
    const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    if (!ok) throw new Error("framebuffer incomplete");
    return { fb, w, h, dispose() { gl.deleteFramebuffer(fb); for (const r of rbs) gl.deleteRenderbuffer(r); } };
  }
  function buffer(data: ArrayBufferView, kind = gl.ARRAY_BUFFER) {
    const b = gl.createBuffer()!; gl.bindBuffer(kind, b); gl.bufferData(kind, data, gl.STATIC_DRAW); return b;
  }
  // A full-screen quad at depth z, as two triangles.
  function quadVao(z = 0) {
    const vao = gl.createVertexArray()!; gl.bindVertexArray(vao);
    buffer(new Float32Array([-1, -1, z, 1, -1, z, -1, 1, z, -1, 1, z, 1, -1, z, 1, 1, z]));
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null); return vao;
  }
  // `n` triangles of `area` pixels each, in rows across the screen (layer after layer).
  // fmt "f32": position only, 12 bytes; "fat": position, normal, colour, uv as floats, 48 bytes;
  // "packed": the same as half floats and bytes, 20 bytes. `indexed`: two triangles a quad share
  // four vertices (u32 indices).
  function triVao(n: number, area: number, o: { fmt?: "f32" | "fat" | "packed"; indexed?: boolean; offscreen?: boolean } = {}) {
    const side = Math.sqrt(2 * Math.max(area, 1e-6)); // a right triangle of legs `side` px
    const sx = (2 * side) / W, sy = (2 * side) / H;
    const perRow = Math.max(1, Math.floor(W / Math.max(side, 1))), perCol = Math.max(1, Math.floor(H / Math.max(side, 1)));
    const quads = Math.ceil(n / 2), verts = o.indexed ? quads * 4 : n * 3;
    const fmt = o.fmt ?? "f32";
    const stride = fmt === "f32" ? 12 : fmt === "fat" ? 48 : 20;
    const ab = new ArrayBuffer(verts * stride), f = new Float32Array(ab), dv = new DataView(ab);
    const idx = o.indexed ? new Uint32Array(quads * 6) : null;
    const half = (x: number) => { // float to half, enough for these values
      const b = new Float32Array([x]), i = new Uint32Array(b.buffer)[0];
      const s = (i >> 16) & 0x8000, e = ((i >> 23) & 0xff) - 112, m = (i >> 13) & 0x3ff;
      return e <= 0 ? s : e >= 31 ? s | 0x7c00 : s | (e << 10) | m;
    };
    let v = 0;
    const put = (x: number, y: number) => {
      const z = 0.5;
      if (fmt === "packed") {
        const b = v * stride;
        dv.setUint16(b, half(x), true); dv.setUint16(b + 2, half(y), true); dv.setUint16(b + 4, half(z), true); dv.setUint16(b + 6, 0, true);
        dv.setInt8(b + 8, 0); dv.setInt8(b + 9, 127); dv.setInt8(b + 10, 0); dv.setInt8(b + 11, 0);
        dv.setUint8(b + 12, 200); dv.setUint8(b + 13, 100); dv.setUint8(b + 14, 50); dv.setUint8(b + 15, 255);
        dv.setUint16(b + 16, half(0.5), true); dv.setUint16(b + 18, half(0.5), true);
      } else {
        const b = (v * stride) / 4;
        f[b] = x; f[b + 1] = y; f[b + 2] = z;
        if (fmt === "fat") { f.set([0, 1, 0, 0.8, 0.4, 0.2, 0.5, 0.5, 0], b + 3); }
      }
      v++;
    };
    for (let q = 0; q < quads; q++) {
      const cell = q % (perRow * perCol), cx = cell % perRow, cy = Math.floor(cell / perRow);
      let x0 = -1 + cx * sx / 2, y0 = -1 + cy * sy / 2;
      if (o.offscreen) x0 += 3;
      const x1 = x0 + sx / 2, y1 = y0 + sy / 2;
      if (o.indexed) {
        const b = v; put(x0, y0); put(x1, y0); put(x0, y1); put(x1, y1);
        idx!.set([b, b + 1, b + 2, b + 2, b + 1, b + 3], q * 6);
      } else { put(x0, y0); put(x1, y0); put(x0, y1); if (q * 2 + 1 < n) { put(x0, y1); put(x1, y0); put(x1, y1); } }
    }
    const vao = gl.createVertexArray()!; gl.bindVertexArray(vao);
    buffer(new Uint8Array(ab));
    if (fmt === "packed") {
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.HALF_FLOAT, false, stride, 0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.BYTE, true, stride, 8);
      gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, stride, 12);
      gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 2, gl.HALF_FLOAT, false, stride, 16);
    } else {
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride, 0);
      if (fmt === "fat") {
        gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, stride, 12);
        gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, stride, 24);
        gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 3, gl.FLOAT, false, stride, 36);
      }
    }
    if (idx) buffer(idx, gl.ELEMENT_ARRAY_BUFFER);
    gl.bindVertexArray(null);
    return { vao, count: idx ? idx.length : verts, indexed: !!idx, bytes: ab.byteLength + (idx?.byteLength ?? 0) };
  }
  const VS_FAT = "layout(location=0) in vec4 pos; layout(location=1) in vec3 nor; layout(location=2) in vec3 col; layout(location=3) in vec2 uv; out vec3 vc; void main(){ vc = col * max(dot(nor, vec3(0,1,0)), 0.2) + vec3(uv, 0.) * 0.01; gl_Position = vec4(pos.xyz, 1.0); }";
  const FS_VC = "in vec3 vc; out vec4 o; void main(){ o = vec4(vc, 1.); }";

  function texture(o: { size?: number; fmt?: "rgba8" | "rgba16f" | "rgba32f" | "etc2" | "astc"; mips?: boolean; filter?: "nearest" | "linear" | "mip"; aniso?: number }) {
    const s = o.size ?? 1024, t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    const fmt = o.fmt ?? "rgba8";
    if (fmt === "etc2" || fmt === "astc") {
      const ext = fmt === "etc2" ? gl.getExtension("WEBGL_compressed_texture_etc") : gl.getExtension("WEBGL_compressed_texture_astc");
      if (!ext) throw new Error("no " + fmt);
      const internal = fmt === "etc2" ? (ext as any).COMPRESSED_RGBA8_ETC2_EAC : (ext as any).COMPRESSED_RGBA_ASTC_4x4_KHR;
      let lvl = 0;
      for (let sz = s; sz >= 4 && (lvl === 0 || o.mips !== false); sz >>= 1, lvl++) {
        const data = new Uint8Array((sz / 4) * (sz / 4) * 16); for (let i = 0; i < data.length; i++) data[i] = (i * 2654435761) >>> 24;
        gl.compressedTexImage2D(gl.TEXTURE_2D, lvl, internal, sz, sz, 0, data);
      }
      if (o.mips !== false) gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, lvl - 1);
    } else {
      const [internal, type, Arr] = fmt === "rgba8" ? [gl.RGBA8, gl.UNSIGNED_BYTE, Uint8Array] : fmt === "rgba16f" ? [gl.RGBA16F, gl.HALF_FLOAT, Uint16Array] : [gl.RGBA32F, gl.FLOAT, Float32Array];
      const data = new (Arr as any)(s * s * 4); for (let i = 0; i < data.length; i++) data[i] = fmt === "rgba32f" ? (i % 7) / 7 : fmt === "rgba16f" ? 0x3800 : (i * 37) & 255;
      gl.texImage2D(gl.TEXTURE_2D, 0, internal, s, s, 0, gl.RGBA, type, data);
      if (o.filter === "mip" || o.mips) gl.generateMipmap(gl.TEXTURE_2D);
    }
    const filter = o.filter ?? "linear";
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter === "nearest" ? gl.NEAREST : filter === "mip" ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter === "nearest" ? gl.NEAREST : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    if (o.aniso) { const e = gl.getExtension("EXT_texture_filter_anisotropic"); if (e) gl.texParameterf(gl.TEXTURE_2D, (e as any).TEXTURE_MAX_ANISOTROPY_EXT, o.aniso); }
    return t;
  }

  // Time a pass `reps` times a sample, ITERS samples.
  function timePass(pass: () => void, reps: number) {
    pass(); gl.finish(); pass(); gl.finish();
    const cpu: number[] = [], all: number[] = [];
    for (let i = 0; i < ITERS; i++) {
      const t0 = now();
      for (let r = 0; r < reps; r++) { pass(); gl.flush(); }
      const t1 = now(); gl.finish(); const t2 = now();
      cpu.push((t1 - t0) / reps); all.push((t2 - t0) / reps);
    }
    return { cpu: r2(med(cpu)), ms: r2(med(all)) };
  }
  // Time `n` calls of `call` on the CPU, in µs a call.
  function timeCalls(call: (i: number) => void, n = 2000) {
    for (let i = 0; i < 200; i++) call(i); gl.finish();
    const s: number[] = [];
    for (let k = 0; k < 5; k++) { const t0 = now(); for (let i = 0; i < n; i++) call(i); s.push(((now() - t0) * 1000) / n); gl.finish(); }
    return { us: r2(med(s)) };
  }

  // ---- the cases -----------------------------------------------------------------------------------
  type Case = { group: string; name: string; run: () => Record<string, unknown> };
  const cases: Case[] = [];
  const add = (group: string, name: string, run: () => Record<string, unknown>) => { if (groups.includes(group)) cases.push({ group, name, run }); };

  // 1. What one call costs on the CPU, through oxgl.
  {
    let ready = false, p1: WebGLProgram, p2: WebGLProgram, vaoA: WebGLVertexArrayObject, vaoB: WebGLVertexArrayObject, t1: WebGLTexture, t2: WebGLTexture, ub: WebGLBuffer, rt: ReturnType<typeof target>, loc: WebGLUniformLocation, mloc: WebGLUniformLocation, vloc: WebGLUniformLocation, tiny: WebGLBuffer;
    const prep = () => {
      if (ready) return; ready = true;
      const fs = "uniform vec4 col; uniform mat4 m; uniform vec4 v[16]; out vec4 o; void main(){ o = col + m[0] * 0.0 + v[3] * 0.0; }";
      p1 = program(VS_POS, fs); p2 = program(VS_POS, fs + "\n");
      loc = gl.getUniformLocation(p1, "col")!; mloc = gl.getUniformLocation(p1, "m")!; vloc = gl.getUniformLocation(p1, "v")!;
      vaoA = quadVao(0.5); vaoB = quadVao(0.4);
      t1 = texture({ size: 64 }); t2 = texture({ size: 64 });
      ub = buffer(new Float32Array(64), gl.UNIFORM_BUFFER); tiny = buffer(new Float32Array(16));
      rt = target({ w: 64, h: 64 });
      gl.bindFramebuffer(gl.FRAMEBUFFER, rt.fb); gl.viewport(0, 0, 64, 64); gl.useProgram(p1); gl.bindVertexArray(vaoA);
    };
    const m16 = new Float32Array(16), v64 = new Float32Array(64), small = new Float32Array(16);
    const call = (name: string, f: (i: number) => void, n?: number) => add("calls", name, () => { prep(); gl.bindFramebuffer(gl.FRAMEBUFFER, rt.fb); gl.useProgram(p1); gl.bindVertexArray(vaoA); return timeCalls(f, n); });
    call("uniform4f", (i) => gl.uniform4f(loc, i, 0, 0, 1));
    call("uniformMatrix4fv", (i) => { m16[0] = i; gl.uniformMatrix4fv(mloc, false, m16); });
    call("uniformMatrix4fv, same value again", () => gl.uniformMatrix4fv(mloc, false, m16));
    call("uniform4fv x16", (i) => { v64[0] = i; gl.uniform4fv(vloc, v64); });
    call("bindTexture (alternating)", (i) => gl.bindTexture(gl.TEXTURE_2D, i & 1 ? t1 : t2));
    call("useProgram (alternating)", (i) => gl.useProgram(i & 1 ? p1 : p2));
    call("bindVertexArray (alternating)", (i) => gl.bindVertexArray(i & 1 ? vaoA : vaoB));
    call("enable/disable BLEND", (i) => (i & 1 ? gl.enable(gl.BLEND) : gl.disable(gl.BLEND)));
    call("bufferSubData 64 B", () => { gl.bindBuffer(gl.ARRAY_BUFFER, tiny); gl.bufferSubData(gl.ARRAY_BUFFER, 0, small); });
    call("bindBufferRange UBO", () => gl.bindBufferRange(gl.UNIFORM_BUFFER, 0, ub, 0, 64));
    call("drawArrays, 2 triangles", () => gl.drawArrays(gl.TRIANGLES, 0, 6), 1000);
    call("drawArraysInstanced, 2 triangles x1", () => gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, 1), 1000);
    call("getError", () => gl.getError());
    call("getParameter(VIEWPORT)", () => gl.getParameter(gl.VIEWPORT));
    call("getUniformLocation", () => gl.getUniformLocation(p1, "col"));
    add("calls", "multiDrawArrays, 100 draws in one call (per draw)", () => {
      prep(); const md = gl.getExtension("WEBGL_multi_draw") as any; if (!md) return { error: "no WEBGL_multi_draw" };
      const firsts = new Int32Array(100), counts = new Int32Array(100).fill(6);
      gl.bindFramebuffer(gl.FRAMEBUFFER, rt.fb); gl.useProgram(p1); gl.bindVertexArray(vaoA);
      const r = timeCalls(() => md.multiDrawArraysWEBGL(gl.TRIANGLES, firsts, 0, counts, 0, 100), 50);
      return { us: r2((r.us as number) / 100) };
    });
    add("calls", "a three.js-like draw (6 uniforms, texture, VAO, draw)", () => {
      prep(); gl.bindFramebuffer(gl.FRAMEBUFFER, rt.fb); gl.useProgram(p1);
      return timeCalls((i) => {
        m16[0] = i; gl.bindVertexArray(i & 1 ? vaoA : vaoB); gl.uniformMatrix4fv(mloc, false, m16); m16[1] = i; gl.uniformMatrix4fv(mloc, false, m16);
        gl.uniform4f(loc, 1, 0, 0, 1); gl.uniform4f(loc, 1, 0, 0, 1); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, i & 1 ? t1 : t2);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }, 1000);
    });
  }

  // 2. Primitives: 200k triangles from one baseline (1 px² each, position only, non-indexed).
  {
    const N = 200000;
    let prog: WebGLProgram | null = null, fat: WebGLProgram | null = null, rt: ReturnType<typeof target> | null = null;
    const prim = (name: string, area: number, o: Parameters<typeof triVao>[2] & { mode?: "lines" | "points" | "instanced" } = {}) => add("prims", name, () => {
      prog ??= program(VS_POS, FS_FLAT); fat ??= program(VS_FAT, FS_VC); rt ??= target();
      let draw: () => void, mesh: ReturnType<typeof triVao> | null = null, cleanup = () => {};
      const p = o.fmt === "fat" || o.fmt === "packed" ? fat : prog;
      if (o.mode === "instanced") {
        // one triangle drawn N times, moved by an instance offset
        const vs = "layout(location=0) in vec3 pos; layout(location=1) in vec2 off; void main(){ gl_Position = vec4(pos.xy + off, 0.5, 1.0); }";
        const ip = program(vs, FS_FLAT), vao = gl.createVertexArray()!; gl.bindVertexArray(vao);
        const s = Math.sqrt(2 * area); buffer(new Float32Array([0, 0, 0, 2 * s / W, 0, 0, 0, 2 * s / H, 0]));
        gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
        const off = new Float32Array(N * 2); for (let i = 0; i < N; i++) { off[i * 2] = -1 + ((i % 300) / 300) * 2; off[i * 2 + 1] = -1 + ((Math.floor(i / 300) % 100) / 100) * 2; }
        buffer(off); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(1, 1);
        gl.bindVertexArray(null);
        draw = () => { gl.useProgram(ip); gl.bindVertexArray(vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, 3, N); };
        cleanup = () => { gl.deleteVertexArray(vao); gl.deleteProgram(ip); };
      } else {
        // (lines: the triangles' 600k vertices taken in pairs; points: 200k of them)
        mesh = triVao(o.mode === "points" ? Math.round(N / 3) : N, area, o);
        const m = mesh, mode = o.mode === "lines" ? gl.LINES : o.mode === "points" ? gl.POINTS : gl.TRIANGLES;
        draw = () => { gl.useProgram(p); gl.bindVertexArray(m.vao); m.indexed ? gl.drawElements(mode, m.count, gl.UNSIGNED_INT, 0) : gl.drawArrays(mode, 0, m.count); };
        cleanup = () => gl.deleteVertexArray(m.vao);
      }
      gl.useProgram(prog); gl.uniform4f(gl.getUniformLocation(prog, "col"), 1, 0.5, 0.2, 1);
      const t = timePass(() => { gl.bindFramebuffer(gl.FRAMEBUFFER, rt!.fb); gl.viewport(0, 0, W, H); gl.disable(gl.DEPTH_TEST); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); draw(); }, 3);
      cleanup();
      return { ...t, per100k: r2((t.ms as number) / (N / 100000)), bytes: mesh?.bytes };
    });
    prim("baseline: 200k tris, 1 px each", 1);
    prim("zero-area (degenerate) tris", 0);
    prim("off-screen tris (clipped)", 1, { offscreen: true });
    prim("8 px tris", 8);
    prim("32 px tris", 32);
    prim("128 px tris", 128);
    prim("indexed (u32, shared vertices)", 1, { indexed: true });
    prim("48-byte vertices (4 float attributes)", 1, { fmt: "fat" });
    prim("20-byte vertices (half floats, bytes)", 1, { fmt: "packed" });
    prim("instanced: 1 tri x 200k", 1, { mode: "instanced" });
    prim("lines: 300k segments", 1, { mode: "lines" });
    prim("points: 200k, 2 px", 1, { mode: "points" });
  }

  // 3. Fragment work: full-screen layers at 384x128 into a 4x multisampled RGBA8 target with depth.
  {
    const LAYERS = 32;
    let rt: ReturnType<typeof target> | null = null, quads: WebGLVertexArrayObject[] = [];
    const frag = (name: string, fs: string, o: { tex?: Parameters<typeof texture>[0]; blend?: boolean; depth?: "ftb" | "btf"; uvScale?: number; layers?: number; rt?: Parameters<typeof target>[0] } = {}) => add("frag", name, () => {
      const target_ = o.rt ? target(o.rt) : (rt ??= target({ samples: 4 }));
      if (!quads.length) quads = Array.from({ length: LAYERS }, (_, i) => quadVao(-0.9 + (i / LAYERS) * 1.8));
      // uv: one texel a pixel of a 1024 texture, times `s`
      const vs = "layout(location=0) in vec3 pos; out vec2 uv; uniform float s; void main(){ uv = (pos.xy * 0.5 + 0.5) * vec2(384.0, 128.0) / 1024.0 * s; gl_Position = vec4(pos, 1.0); }";
      const p = program(vs, fs);
      const t = o.tex ? texture(o.tex) : null;
      const layers = o.layers ?? LAYERS;
      gl.useProgram(p); gl.uniform1f(gl.getUniformLocation(p, "s"), o.uvScale ?? 1);
      const ord = o.depth === "ftb" ? quads.slice(0, layers) : quads.slice(0, layers).reverse();
      const r = timePass(() => {
        gl.bindFramebuffer(gl.FRAMEBUFFER, target_.fb); gl.viewport(0, 0, target_.w, target_.h); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        if (o.depth) { gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); } else gl.disable(gl.DEPTH_TEST);
        if (o.blend) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); } else gl.disable(gl.BLEND);
        gl.useProgram(p); if (t) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); }
        for (const q of ord) { gl.bindVertexArray(q); gl.drawArrays(gl.TRIANGLES, 0, 6); }
      }, 2);
      gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
      gl.deleteProgram(p); if (t) gl.deleteTexture(t); if (o.rt) target_.dispose();
      return { ...r, perLayer: r2((r.ms as number) / layers) };
    });
    const FS_TEX = (taps: number) => `in vec2 uv; uniform sampler2D t; out vec4 o; void main(){ vec4 a = vec4(0); ${Array.from({ length: taps }, (_, i) => `a += texture(t, uv + vec2(${i * 0.013}, ${i * 0.007}));`).join(" ")} o = a / ${taps}.0; }`;
    frag("baseline: flat colour", "out vec4 o; void main(){ o = vec4(0.5, 0.3, 0.2, 1.); }");
    frag("blended (alpha)", "out vec4 o; void main(){ o = vec4(0.5, 0.3, 0.2, 0.5); }", { blend: true });
    frag("depth test, front to back", "out vec4 o; void main(){ o = vec4(0.5, 0.3, 0.2, 1.); }", { depth: "ftb" });
    frag("depth test, back to front", "out vec4 o; void main(){ o = vec4(0.5, 0.3, 0.2, 1.); }", { depth: "btf" });
    frag("discard half the pixels", "in vec2 uv; out vec4 o; void main(){ if (fract(uv.x * 40.) > 0.5) discard; o = vec4(0.5, 0.3, 0.2, 1.); }");
    frag("discard + depth, front to back", "in vec2 uv; out vec4 o; void main(){ if (fract(uv.x * 40.) > 0.5) discard; o = vec4(0.5, 0.3, 0.2, 1.); }", { depth: "ftb" });
    frag("writes gl_FragDepth, front to back", "out vec4 o; void main(){ gl_FragDepth = gl_FragCoord.z; o = vec4(0.5, 0.3, 0.2, 1.); }", { depth: "ftb" });
    frag("1 texture tap, RGBA8 1024, linear", FS_TEX(1), { tex: { size: 1024 } });
    frag("4 texture taps", FS_TEX(4), { tex: { size: 1024 } });
    frag("1 tap, nearest", FS_TEX(1), { tex: { size: 1024, filter: "nearest" } });
    frag("1 tap, minified 8x, no mipmaps", FS_TEX(1), { tex: { size: 1024 }, uvScale: 8 });
    frag("1 tap, 4096 texture, 1:1", FS_TEX(1), { tex: { size: 4096 } });
    frag("1 tap, minified 8x, mipmapped", FS_TEX(1), { tex: { size: 1024, filter: "mip" }, uvScale: 8 });
    frag("1 tap, mipmapped, anisotropic 16x", FS_TEX(1), { tex: { size: 1024, filter: "mip", aniso: 16 }, uvScale: 8 });
    frag("1 tap, RGBA16F texture", FS_TEX(1), { tex: { size: 1024, fmt: "rgba16f" } });
    frag("1 tap, RGBA32F texture (nearest: no float filtering)", FS_TEX(1), { tex: { size: 1024, fmt: "rgba32f", filter: "nearest" } });
    frag("1 tap, minified 8x, ETC2, no mipmaps", FS_TEX(1), { tex: { size: 1024, fmt: "etc2", mips: false }, uvScale: 8 });
    frag("1 tap, minified 2x, no mipmaps", FS_TEX(1), { tex: { size: 1024 }, uvScale: 2 });
    frag("1 tap, ETC2 texture", FS_TEX(1), { tex: { size: 1024, fmt: "etc2", mips: false } });
    frag("1 tap, ASTC 4x4 texture", FS_TEX(1), { tex: { size: 1024, fmt: "astc", mips: false } });
    frag("dependent read (tap's result offsets the next)", "in vec2 uv; uniform sampler2D t; out vec4 o; void main(){ vec4 a = texture(t, uv); a = texture(t, uv + a.xy * 0.1); o = texture(t, uv + a.zw * 0.1); }", { tex: { size: 1024 } });
    const alu = (n: number) => `in vec2 uv; out vec4 o; void main(){ float a = uv.x; for (int i = 0; i < ${n}; i++) a = sin(a * 1.7 + 0.3) * 0.9 + cos(a); o = vec4(a, a * 0.5, 0.2, 1.); }`;
    frag("ALU: 8 sin+cos", alu(8));
    frag("ALU: 32 sin+cos", alu(32));
    frag("ALU: 8 sin+cos, depth test, front to back", alu(8), { depth: "ftb" });
    frag("ALU: 8 sin+cos, depth test, back to front", alu(8), { depth: "btf" });
    frag("ALU: 8 sin+cos, blended", alu(8).replace("1.); }", "0.5); }"), { blend: true });
    frag("ALU: 32 sin+cos, mediump", alu(32).replace("void main", "precision mediump float; void main"));
    frag("dynamic branch (half the pixels skip 32 sin+cos)", "in vec2 uv; out vec4 o; void main(){ float a = uv.x; if (fract(uv.y * 8.) > 0.5) { for (int i = 0; i < 32; i++) a = sin(a * 1.7 + 0.3) * 0.9 + cos(a); } o = vec4(a, 0.5, 0.2, 1.); }");
    frag("derivatives (fwidth)", "in vec2 uv; out vec4 o; void main(){ float w = fwidth(uv.x * 40.); o = vec4(w, 0.3, 0.2, 1.); }");
    frag("4 render targets (MRT), flat", "layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; layout(location=3) out vec4 o3; void main(){ o0 = o1 = o2 = o3 = vec4(0.5, 0.3, 0.2, 1.); }", { rt: { samples: 4, mrt: 4 } });
  }

  // 4. Render targets: the flat baseline above (32 layers) into other targets.
  {
    const fs = "out vec4 o; void main(){ o = vec4(0.5, 0.3, 0.2, 1.); }";
    const tgt = (name: string, rt: Parameters<typeof target>[0]) => add("targets", name, () => {
      const t = target(rt), p = program("layout(location=0) in vec3 pos; void main(){ gl_Position = vec4(pos, 1.0); }", fs), q = quadVao(0);
      const r = timePass(() => { gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.viewport(0, 0, t.w, t.h); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.useProgram(p); gl.bindVertexArray(q); for (let i = 0; i < 32; i++) gl.drawArrays(gl.TRIANGLES, 0, 6); }, 2);
      // the clear alone, for the target's fixed cost
      const c = timePass(() => { gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.viewport(0, 0, t.w, t.h); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.useProgram(p); gl.bindVertexArray(q); gl.drawArrays(gl.TRIANGLES, 0, 6); }, 4);
      t.dispose(); gl.deleteProgram(p);
      return { ...r, perLayer: r2((r.ms as number) / 32), oneLayer: c.ms };
    });
    tgt("RGBA8, no MSAA", {});
    tgt("RGBA8, 2x MSAA", { samples: 2 });
    tgt("RGBA8, 4x MSAA", { samples: 4 });
    tgt("RGBA16F, no MSAA", { fmt: "rgba16f" });
    tgt("RGBA16F, 4x MSAA", { fmt: "rgba16f", samples: 4 });
    tgt("RGBA32F, no MSAA", { fmt: "rgba32f" });
    tgt("R11F_G11F_B10F, 4x MSAA", { fmt: "r11g11b10f", samples: 4 });
    tgt("RGBA8, no depth buffer", { depth: false });
    tgt("RGBA8, 768x256 (2x supersampled)", { w: 768, h: 256 });
    tgt("RGBA8, 1536x512 (4x supersampled)", { w: 1536, h: 512 });
  }

  // 5. Antialiasing, whole frames: a scene of 100k triangles of 8 px each and its way to the
  // canvas, per method. The default framebuffer's own multisampling is the context attribute
  // (CTX_AA=1, a run of its own).
  {
    let pass4: WebGLProgram | null = null;
    let scene: ReturnType<typeof triVao> | null = null, sp: WebGLProgram | null = null, pass: WebGLProgram | null = null, fxaa: WebGLProgram | null = null, q: WebGLVertexArrayObject | null = null;
    const prep = () => {
      // the scene: 100k triangles of 2 px (about four layers deep), each pixel lit with a little maths
      scene ??= triVao(100000, 2, { fmt: "fat" });
      sp ??= program(VS_FAT, "in vec3 vc; out vec4 o; void main(){ vec3 c = vc; for (int i = 0; i < 4; i++) c = c * 0.9 + sin(c.yzx * 3.1) * 0.1; o = vec4(c, 1.); }");
      q ??= quadVao(0);
      const vs = "layout(location=0) in vec3 pos; out vec2 uv; void main(){ uv = pos.xy * 0.5 + 0.5; gl_Position = vec4(pos, 1.0); }";
      pass ??= program(vs, "in vec2 uv; uniform sampler2D t; out vec4 o; void main(){ o = texture(t, uv); }");
      // 4x4 source pixels an output pixel: four bilinear taps
      pass4 ??= program(vs, "in vec2 uv; uniform sampler2D t; uniform vec2 px; out vec4 o; void main(){ vec2 d = px * 0.25; o = 0.25 * (texture(t, uv + vec2(-d.x, -d.y)) + texture(t, uv + vec2(d.x, -d.y)) + texture(t, uv + vec2(-d.x, d.y)) + texture(t, uv + vec2(d.x, d.y))); }");
      // FXAA 3.11's console version, in kind: 5 taps and a blend along the edge
      fxaa ??= program(vs, `in vec2 uv; uniform sampler2D t; uniform vec2 px; out vec4 o;
        float l(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }
        void main(){ vec3 m = texture(t, uv).rgb; float lm = l(m);
          float ln = l(texture(t, uv + vec2(0, px.y)).rgb), ls = l(texture(t, uv - vec2(0, px.y)).rgb), le = l(texture(t, uv + vec2(px.x, 0)).rgb), lw = l(texture(t, uv - vec2(px.x, 0)).rgb);
          float lo = min(lm, min(min(ln, ls), min(le, lw))), hi = max(lm, max(max(ln, ls), max(le, lw)));
          if (hi - lo < max(0.0312, hi * 0.125)) { o = vec4(m, 1.); return; }
          vec2 dir = vec2(-((ln + ls) - 2. * lm), (le + lw) - 2. * lm); dir = normalize(dir + 1e-5) * px;
          vec3 a = 0.5 * (texture(t, uv + dir * (1./3. - 0.5)).rgb + texture(t, uv + dir * (2./3. - 0.5)).rgb);
          o = vec4(a, 1.); }`);
    };
    const drawScene = () => { gl.useProgram(sp); gl.bindVertexArray(scene!.vao); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.drawArrays(gl.TRIANGLES, 0, scene!.count); gl.disable(gl.DEPTH_TEST); };
    const texTarget = (w: number, h: number) => {
      const t = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      const fb = gl.createFramebuffer()!; gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      const d = gl.createRenderbuffer()!; gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH24_STENCIL8, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_STENCIL_ATTACHMENT, gl.RENDERBUFFER, d);
      return { t, fb, w, h };
    };
    const toCanvas = (tex: WebGLTexture, prog: WebGLProgram) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.useProgram(prog); gl.bindVertexArray(q);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
      const pl = gl.getUniformLocation(prog, "px"); if (pl) gl.uniform2f(pl, 1 / W, 1 / H);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    };
    const readback = new Uint8Array(W * H * 4);
    const aa = (name: string, frame: () => void) => add("aa", name, () => {
      prep();
      const r = timePass(() => { frame(); }, 2);
      // the same with the readback a frame needs to reach the 2D canvas
      const withRead = timePass(() => { frame(); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, readback); }, 2);
      return { ...r, withReadback: withRead.ms, ctxAA: env.CTX_AA === "1" };
    });
    aa("straight to the canvas" + (env.CTX_AA === "1" ? " (context antialias: true)" : ""), () => { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); drawScene(); });
    if (env.CTX_AA !== "1") {
      for (const s of [2, 4]) {
        let ms: ReturnType<typeof target> | null = null, res: ReturnType<typeof texTarget> | null = null;
        aa(`${s}x MSAA target, resolved by blit, then a pass`, () => {
          ms ??= target({ samples: s }); res ??= texTarget(W, H);
          gl.bindFramebuffer(gl.FRAMEBUFFER, ms.fb); gl.viewport(0, 0, W, H); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); drawScene();
          gl.bindFramebuffer(gl.READ_FRAMEBUFFER, ms.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, res.fb); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
          toCanvas(res.t, pass!);
        });
      }
      let plain: ReturnType<typeof texTarget> | null = null;
      aa("no AA target, then a pass", () => { plain ??= texTarget(W, H); gl.bindFramebuffer(gl.FRAMEBUFFER, plain.fb); gl.viewport(0, 0, W, H); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); drawScene(); toCanvas(plain.t, pass!); });
      aa("no AA target, then FXAA", () => { plain ??= texTarget(W, H); gl.bindFramebuffer(gl.FRAMEBUFFER, plain.fb); gl.viewport(0, 0, W, H); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); drawScene(); toCanvas(plain.t, fxaa!); });
      for (const s of [2, 4]) {
        let big: ReturnType<typeof texTarget> | null = null;
        aa(`${s}x supersampled (${W * s}x${H * s}), downsampled by a pass`, () => {
          big ??= texTarget(W * s, H * s);
          gl.bindFramebuffer(gl.FRAMEBUFFER, big.fb); gl.viewport(0, 0, big.w, big.h); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); drawScene();
          // a linear pass at 2x averages 2x2; at 4x it takes 4 bilinear taps (16 samples)
          toCanvas(big.t, s === 4 ? pass4! : pass!);
        });
      }
    }
  }

  // 6. Transfers.
  {
    let buf: WebGLBuffer | null = null, tex: WebGLTexture | null = null;
    for (const kb of [1, 64, 1024, 8192]) add("transfer", `bufferSubData ${kb} KB`, () => {
      buf ??= buffer(new Uint8Array(16 << 20)); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      const data = new Uint8Array(kb * 1024);
      const r = timePass(() => { gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data); }, 4);
      return { ...r, msPerMB: r2((r.ms as number) / (kb / 1024)) };
    });
    for (const px of [64, 256, 1024, 2048]) add("transfer", `texSubImage2D ${px}x${px} RGBA8`, () => {
      tex ??= (() => { const t = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 2048, 2048); return t; })();
      const data = new Uint8Array(px * px * 4);
      const r = timePass(() => { gl.bindTexture(gl.TEXTURE_2D, tex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, px, px, gl.RGBA, gl.UNSIGNED_BYTE, data); }, 2);
      return { ...r, msPerMP: r2((r.ms as number) / ((px * px) / 1e6)) };
    });
    add("transfer", "generateMipmap 2048x2048", () => {
      tex ??= (() => { const t = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 2048, 2048); return t; })();
      const t = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 12, gl.RGBA8, 2048, 2048);
      const r = timePass(() => { gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D); }, 2);
      gl.deleteTexture(t); return r;
    });
    const rp = (name: string, fmt: "u8" | "f32") => add("transfer", name, () => {
      const rt = fmt === "u8" ? target() : target({ fmt: "rgba32f" }), out = fmt === "u8" ? new Uint8Array(W * H * 4) : new Float32Array(W * H * 4);
      const r = timePass(() => { gl.bindFramebuffer(gl.FRAMEBUFFER, rt.fb); gl.clear(gl.COLOR_BUFFER_BIT); gl.readPixels(0, 0, W, H, gl.RGBA, fmt === "u8" ? gl.UNSIGNED_BYTE : gl.FLOAT, out); }, 4);
      rt.dispose(); return r;
    });
    rp("readPixels 384x128 RGBA8 (sync)", "u8");
    rp("readPixels 384x128 RGBA32F (sync)", "f32");
    add("transfer", "readPixels into a PBO + fence, read a frame later", () => {
      const rt = target(), pbo = gl.createBuffer()!, out = new Uint8Array(W * H * 4);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pbo); gl.bufferData(gl.PIXEL_PACK_BUFFER, W * H * 4, gl.STREAM_READ); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      // the cost on the CPU of starting the read, and of collecting it once the fence has passed
      const start: number[] = [], collect: number[] = [];
      for (let i = 0; i < 20; i++) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, rt.fb); gl.clear(gl.COLOR_BUFFER_BIT);
        const t0 = now(); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pbo); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, 0); const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)!; gl.flush(); start.push(now() - t0);
        gl.finish();
        const t1 = now(); gl.clientWaitSync(f, 0, 0); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, out); collect.push(now() - t1);
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); gl.deleteSync(f);
      }
      rt.dispose(); gl.deleteBuffer(pbo);
      return { startMs: r2(med(start)), collectMs: r2(med(collect)) };
    });
    add("transfer", "blitFramebuffer: resolve 4x MSAA 384x128", () => {
      const ms = target({ samples: 4 }), res = target();
      const r = timePass(() => { gl.bindFramebuffer(gl.FRAMEBUFFER, ms.fb); gl.clear(gl.COLOR_BUFFER_BIT); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, ms.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, res.fb); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST); }, 4);
      ms.dispose(); res.dispose(); return r;
    });
  }

  // 7. Programs: compile, link and first draw by shader size, and what makes the driver compile
  // a program again at a later draw.
  {
    let salt = 0;
    const lit = (lights: number, extra = 0) => {
      salt++;
      return {
        vs: `layout(location=0) in vec4 pos; layout(location=1) in vec3 nor; layout(location=2) in vec3 col; layout(location=3) in vec2 uv; out vec3 vn; out vec3 vcol; out vec3 vw; void main(){ vn = nor; vcol = col; vw = pos.xyz; gl_Position = vec4(pos.xyz, 1.0); }`,
        fs: `in vec3 vn; in vec3 vcol; in vec3 vw; uniform vec4 L[${Math.max(lights, 1)} * 2]; out vec4 o; const float SALT = ${salt}.0;
          void main(){ vec3 c = vcol * 0.1;
            ${Array.from({ length: lights }, (_, i) => `{ vec3 d = L[${i * 2}].xyz - vw; float k = max(dot(normalize(vn), normalize(d)), 0.) / (1. + dot(d, d) * L[${i * 2}].w); c += vcol * L[${i * 2 + 1}].rgb * k; }`).join("\n")}
            ${Array.from({ length: extra }, (_, i) => `c = c * 0.99 + sin(c.yzx * ${((i + 1) * 0.37).toFixed(3)}) * 0.01;`).join("\n")}
            o = vec4(c + SALT * 1e-9, 1.); }`,
      };
    };
    let rt: ReturnType<typeof target> | null = null, mesh: ReturnType<typeof triVao> | null = null, packed: ReturnType<typeof triVao> | null = null;
    const prep = () => { rt ??= target({ samples: 4 }); mesh ??= triVao(2, 8, { fmt: "fat" }); packed ??= triVao(2, 8, { fmt: "packed" }); };
    const drawOnce = (p: WebGLProgram, o: { vao?: WebGLVertexArrayObject; fb?: WebGLFramebuffer | null; blend?: boolean; cull?: boolean; mask?: boolean } = {}) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, o.fb === undefined ? rt!.fb : o.fb); gl.viewport(0, 0, W, H);
      if (o.blend) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); }
      if (o.cull) gl.enable(gl.CULL_FACE);
      if (o.mask) gl.colorMask(true, true, true, false);
      gl.useProgram(p); gl.bindVertexArray(o.vao ?? mesh!.vao);
      const t = now(); gl.drawArrays(gl.TRIANGLES, 0, 6); gl.finish(); const ms = now() - t;
      gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.colorMask(true, true, true, true);
      return r2(ms);
    };
    const size = (name: string, lights: number, extra: number) => add("compile", name, () => {
      prep(); const s = lit(lights, extra);
      const t0 = now();
      const vs = shader(gl.VERTEX_SHADER, "#version 300 es\nprecision highp float;\n" + s.vs), fs = shader(gl.FRAGMENT_SHADER, "#version 300 es\nprecision highp float;\n" + s.fs);
      const t1 = now();
      const p = gl.createProgram()!; gl.attachShader(p, vs); gl.attachShader(p, fs); gl.linkProgram(p); gl.getProgramParameter(p, gl.LINK_STATUS);
      const t2 = now();
      const first = drawOnce(p), second = drawOnce(p);
      gl.deleteProgram(p);
      return { compileMs: r2(t1 - t0), linkMs: r2(t2 - t1), firstDrawMs: first, secondDrawMs: second, fsChars: s.fs.length };
    });
    size("tiny: flat colour", 0, 0);
    size("1 light", 1, 0);
    size("4 lights", 4, 0);
    size("16 lights (unrolled)", 16, 0);
    size("4 lights + 50 lines of maths", 4, 50);
    size("4 lights + 200 lines of maths", 4, 200);
    // A program drawn once in the baseline state, then in one changed state: the draw's time.
    const again = (name: string, changeOf: () => Parameters<typeof drawOnce>[1] | "msaa-off" | "rgba16f" | "same") => add("compile", "redraw: " + name, () => {
      prep(); const s = lit(4, 50), p = program(s.vs, s.fs), change = changeOf();
      drawOnce(p);
      let ms: number;
      if (change === "same") ms = drawOnce(p);
      else if (change === "msaa-off") { const t = target(); ms = drawOnce(p, { fb: t.fb }); t.dispose(); }
      else if (change === "rgba16f") { const t = target({ fmt: "rgba16f", samples: 4 }); ms = drawOnce(p, { fb: t.fb }); t.dispose(); }
      else ms = drawOnce(p, change);
      gl.deleteProgram(p);
      return { drawMs: ms };
    });
    again("same state (no recompile)", () => "same");
    again("other vertex formats (half floats, bytes)", () => ({ vao: packed!.vao }));
    again("blending on", () => ({ blend: true }));
    again("face culling on", () => ({ cull: true }));
    again("colour mask changed", () => ({ mask: true }));
    again("into a target without MSAA", () => "msaa-off");
    again("into an RGBA16F target", () => "rgba16f");
    again("into the canvas (default framebuffer)", () => ({ fb: null }));
  }

  // ---- the run -------------------------------------------------------------------------------------
  let i = 0;
  const started = now();
  sys.log(`GLBENCH ${cases.length} cases`);
  return {
    render(ctx: CanvasRenderingContext2D) {
      if (i >= cases.length) { if (i++ === cases.length) sys.log("BENCH DONE"); sys.done(); return; }
      const c = cases[i++];
      const t0 = now();
      let out: Record<string, unknown>;
      try { out = c.run(); } catch (e) { out = { error: String((e as Error)?.message ?? e).slice(0, 300) }; }
      const err = gl.getError(); if (err) out.glError = err;
      const el = (now() - started) / 1000, left = (el / i) * (cases.length - i);
      sys.log("GL " + JSON.stringify({ group: c.group, name: c.name, ...out, caseMs: Math.round(now() - t0) }));
      sys.log(`PROGRESS [${i}/${cases.length}] ${c.group}: ${c.name}  elapsed ${el.toFixed(0)} s, about ${left.toFixed(0)} s left`);
      ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H);
    },
  };
}
