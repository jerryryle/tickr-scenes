// A wrapper round a scene's factory that measures it on the board (README.md beside it). It wraps
// the scene's WebGL context and its render(), and logs one PERF line per second of wall time: the
// frames rendered, their render() times, draw calls and triangles, and the time spent linking
// programs, uploading buffers and textures, and waiting for the GPU in readPixels. A frame over
// 50 ms gets a SLOW line of its own.
type Fn = (...a: any[]) => any;

export function instrument(createScene: Fn): Fn {
  return (inputs: any) => {
    const sys = inputs.sys;
    const now = () => performance.now();
    let sec = blank(), frame = blankFrame();
    function blank() { return { frames: 0, ms: [] as number[], draws: 0, drawsMax: 0, tris: 0, trisMax: 0, link: 0, linkMs: 0, linkMax: 0, upMB: 0, upMs: 0, texMs: 0, wait: 0, slow: 0, over33: 0 }; }
    function blankFrame() { return { firstDraws: 0, firstDrawMs: 0, draws: 0, tris: 0, link: 0, linkMs: 0, upMs: 0, texMs: 0, wait: 0, shaderMs: 0 }; }

    let wrapped = false;
    const origGl = sys.gl.bind(sys);
    sys.gl = (attrs?: unknown) => {
      const gl = origGl(attrs);
      if (wrapped) return gl;
      wrapped = true;
      const wrap = (name: string, around: (orig: Fn, args: any[]) => any) => {
        const orig = gl[name].bind(gl);
        Object.defineProperty(gl, name, { value: (...args: any[]) => around(orig, args), configurable: true });
      };
      const prims = (mode: number, count: number, inst = 1) => {
        if (mode === gl.TRIANGLES) return Math.floor(count / 3) * inst;
        if (mode === gl.TRIANGLE_STRIP || mode === gl.TRIANGLE_FAN) return Math.max(0, count - 2) * inst;
        return 0;
      };
      // A program's name (three's SHADER_NAME, or its first line), and the first draw of each
      // program timed: the driver compiles a program's GPU code at its first draw.
      const shaderName = new Map<unknown, string>(), progName = new Map<unknown, string>(), drawn = new Set<unknown>();
      let current: unknown = null;
      wrap("shaderSource", (o, a) => { const m = /#define SHADER_NAME (\S+)/.exec(a[1]); shaderName.set(a[0], m ? m[1] : String(a[1]).split("\n").find((l: string) => l.includes("main")) ? "custom" : "?"); return o(...a); });
      wrap("attachShader", (o, a) => { const n = shaderName.get(a[1]); if (n && n !== "?") progName.set(a[0], n); return o(...a); });
      wrap("useProgram", (o, a) => { current = a[0]; return o(...a); });
      const timedDraw = (o: Fn, a: any[], tris: number) => {
        frame.draws++; frame.tris += tris;
        if (drawn.has(current)) return o(...a);
        drawn.add(current);
        const t = now(); const r = o(...a); const ms = now() - t;
        frame.firstDraws++; frame.firstDrawMs += ms;
        if (ms > 20) sys.log(`FIRSTDRAW ms=${ms.toFixed(0)} program=${progName.get(current) ?? "?"}`);
        return r;
      };
      wrap("drawElements", (o, a) => timedDraw(o, a, prims(a[0], a[1])));
      wrap("drawArrays", (o, a) => timedDraw(o, a, prims(a[0], a[2])));
      wrap("drawElementsInstanced", (o, a) => timedDraw(o, a, prims(a[0], a[1], a[4])));
      wrap("drawArraysInstanced", (o, a) => timedDraw(o, a, prims(a[0], a[2], a[3])));
      // three links a program and reads its status at once (checkShaderErrors), so the link and
      // the status read together are the program's whole compile on the CPU.
      wrap("linkProgram", (o, a) => { const t = now(); const r = o(...a); frame.linkMs += now() - t; frame.link++; return r; });
      wrap("getProgramParameter", (o, a) => { const t = now(); const r = o(...a); frame.linkMs += now() - t; return r; });
      wrap("compileShader", (o, a) => { const t = now(); const r = o(...a); frame.shaderMs += now() - t; return r; });
      for (const n of ["bufferData", "bufferSubData"]) wrap(n, (o, a) => {
        const t = now(); const r = o(...a); frame.upMs += now() - t;
        const d = a[1]; if (d && typeof d === "object" && "byteLength" in d) sec.upMB += d.byteLength / 1048576;
        return r;
      });
      for (const n of ["texImage2D", "texSubImage2D", "texImage3D", "texSubImage3D", "texStorage2D", "generateMipmap", "copyTexSubImage2D"]) wrap(n, (o, a) => { const t = now(); const r = o(...a); frame.texMs += now() - t; return r; });
      wrap("readPixels", (o, a) => { const t = now(); const r = o(...a); frame.wait += now() - t; return r; });
      wrap("finish", (o, a) => { const t = now(); const r = o(...a); frame.wait += now() - t; return r; });
      return gl;
    };

    const scene = createScene(inputs);
    const render = scene.render.bind(scene);
    let last = now(), setupMs = 0;
    if (scene.setup) {
      const setup = scene.setup.bind(scene);
      scene.setup = async (...a: any[]) => {
        const t = now(); frame = blankFrame();
        const r = await setup(...a);
        setupMs = now() - t;
        sys.log(`PERF setup ms=${setupMs.toFixed(0)} firstDraws=${frame.firstDraws}/${frame.firstDrawMs.toFixed(0)}ms links=${frame.link} linkMs=${(frame.linkMs + frame.shaderMs).toFixed(0)} upMs=${frame.upMs.toFixed(0)} texMs=${frame.texMs.toFixed(0)}`);
        frame = blankFrame(); last = now();
        return r;
      };
    }
    scene.render = (ctx: any, f: any) => {
      frame = blankFrame();
      const t = now();
      const r = render(ctx, f);
      const ms = now() - t;
      sec.frames++; sec.ms.push(ms);
      sec.draws += frame.draws; sec.drawsMax = Math.max(sec.drawsMax, frame.draws);
      sec.tris += frame.tris; sec.trisMax = Math.max(sec.trisMax, frame.tris);
      sec.link += frame.link; sec.linkMs += frame.linkMs + frame.shaderMs; sec.linkMax = Math.max(sec.linkMax, frame.linkMs + frame.shaderMs);
      sec.upMs += frame.upMs; sec.texMs += frame.texMs; sec.wait += frame.wait;
      if (ms > 33.4) sec.over33++;
      if (ms > 50) {
        sec.slow++;
        sys.log(`SLOW t=${f.t.toFixed(1)} ms=${ms.toFixed(0)} firstDraws=${frame.firstDraws}/${frame.firstDrawMs.toFixed(0)}ms links=${frame.link} linkMs=${(frame.linkMs + frame.shaderMs).toFixed(0)} upMs=${frame.upMs.toFixed(0)} texMs=${frame.texMs.toFixed(0)} wait=${frame.wait.toFixed(0)} draws=${frame.draws} tris=${frame.tris}`);
      }
      if (now() - last >= 1000) {
        const n = sec.frames, s = [...sec.ms].sort((a, b) => a - b);
        sys.log(`PERF t=${f.t.toFixed(0)} fps=${n} ms=${(s.reduce((a, b) => a + b, 0) / n).toFixed(1)} p90=${s[Math.floor(n * 0.9)].toFixed(1)} max=${s[n - 1].toFixed(0)} wait=${(sec.wait / n).toFixed(1)} ` +
          `draws=${Math.round(sec.draws / n)}/${sec.drawsMax} tris=${Math.round(sec.tris / n)}/${sec.trisMax} links=${sec.link} linkMs=${sec.linkMs.toFixed(0)} linkMax=${sec.linkMax.toFixed(0)} ` +
          `upMB=${sec.upMB.toFixed(1)} upMs=${sec.upMs.toFixed(0)} texMs=${sec.texMs.toFixed(0)} over33=${sec.over33} slow=${sec.slow}`);
        sec = blank(); last = now();
      }
      return r;
    };
    return scene;
  };
}
