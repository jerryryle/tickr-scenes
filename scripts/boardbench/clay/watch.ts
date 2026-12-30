// Times each WebGL program's link and first draw, and keeps the shaders' lengths. It wraps the
// context before three.js sees it. The timing is on only between start and stop, so the frames
// that are measured pay one test a draw.
type Fn = (...a: any[]) => any;
export function watch(gl: any) {
  const now = () => performance.now();
  const src = new Map<any, string>(), progs = new Map<any, any>();
  let current: any = null, on = false, list: any[] = [], shaderMs = 0;
  const wrap = (name: string, f: (o: Fn, a: any[]) => any) => { const o = gl[name].bind(gl); Object.defineProperty(gl, name, { value: (...a: any[]) => f(o, a), configurable: true }); };
  wrap("shaderSource", (o, a) => { src.set(a[0], a[1]); return o(...a); });
  wrap("compileShader", (o, a) => { const t = now(), r = o(...a); shaderMs += now() - t; return r; });
  wrap("attachShader", (o, a) => {
    const p = progs.get(a[0]) ?? { name: "depth", fragChars: 0, vertChars: 0, linkMs: 0, firstDrawMs: 0, drawn: false }, s = src.get(a[1]) ?? "";
    if (!progs.has(a[0])) { progs.set(a[0], p); list.push(p); }
    const frag = /out highp vec4 pc_fragColor|out vec4 frag\b|gl_FragDepth/.test(s) || !/gl_Position\s*=/.test(s);
    if (frag) { p.frag = s; p.fragChars = s.length; } else { p.vert = s; p.vertChars = s.length; }
    p.name = (/#define SHADER_NAME (\S+)/.exec(s)?.[1] ?? p.name) + (frag ? "" : /#define USE_INSTANCING\b/.test(s) ? " (instanced)" : "");
    if (!frag) p.label = p.name;
    return o(...a);
  });
  wrap("linkProgram", (o, a) => { const t = now(), r = o(...a), p = progs.get(a[0]); if (p) { p.linkMs += now() - t + shaderMs; shaderMs = 0; } return r; });
  wrap("getProgramParameter", (o, a) => { const t = now(), r = o(...a), p = progs.get(a[0]); if (p && !p.drawn) p.linkMs += now() - t; return r; });
  wrap("useProgram", (o, a) => { current = progs.get(a[0]); return o(...a); });
  for (const n of ["drawElements", "drawArrays", "drawElementsInstanced", "drawArraysInstanced"]) wrap(n, (o, a) => {
    if (!current || current.drawn) return o(...a);
    current.drawn = true; if (!on) return o(...a);
    gl.finish(); const t = now(), r = o(...a); gl.finish(); current.firstDrawMs = now() - t; return r;
  });
  // the lamp map's uploads: the only texture of 256 x 256 that is ever sent (sized for texSubImage2D and texImage2D)
  const uploads: number[] = [];
  for (const [n, w] of [["texSubImage2D", 4], ["texImage2D", 3]] as [string, number][]) wrap(n, (o, a) => { if (a[w] !== 256 || a[w + 1] !== 256 || !a[8]) return o(...a); const t = now(), r = o(...a); uploads.push(now() - t); return r; });
  const brief = (p: any) => ({ name: p.label ?? p.name, fragChars: p.fragChars, vertChars: p.vertChars, linkMs: +p.linkMs.toFixed(1), firstDrawMs: +p.firstDrawMs.toFixed(1) });
  return { uploads, start() { on = true; list = []; }, stop() { on = false; return list.map(brief); }, sources: () => [...progs.values()].map((p) => ({ ...brief(p), frag: p.frag })) };
}
