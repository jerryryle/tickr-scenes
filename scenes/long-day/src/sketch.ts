// The sketch city's drawing (README.md, "Source"): a town of paper-white
// fills with ink lines modelled into it, drawn as a pencil sketch. Three things make the look.
//
// 1. Ink lines are geometry. A drawer writes them into the chunk's InkBatch beside its fills: edges
//    that overshoot their corners, hatching laid on shaded faces, window frames and glints. They
//    draw with skInkMaterial, which nudges every vertex a little each drawing (the boil) and fades
//    them towards the paper with distance.
// 2. Fills are flat paper (skFillMaterial): unlit vertex colours, pushed back in depth so the ink
//    on them wins. A drawer paints only paper and ink.
// 3. The pass (Sketch) draws the frame into an offscreen buffer and turns it into the drawing: the
//    silhouettes against what lies behind them, heavier near the camera, every colour mapped to
//    paper or ink, the paper's grain, and after dark the paper turned to slate and the ink to chalk.
//    Light alone keeps its colour: what is bright and strongly coloured, as a lit signal is.
//    Its weight blends it in (city-sketch/sketch-theme.ts).
//
// The drawing is redrawn SK_DRAWINGS times a second: SK.seed changes, and the lines and the pass's
// sampling move with it.
import * as THREE from "three@0.187.0";
import { applyDriverSpot } from "./cutaway.ts";
import { BATCH } from "./geom.ts";
import type { Frame2 } from "./placed.ts";
import { SK_INK, SK_PAPER } from "./city-sketch/sketch-style.ts";

export const SK_DRAWINGS = 12;
// (The drawing's number and the frame's size, shared by the sketch's materials: longday.ts sets the seed.)
// (`glow`: how far the lit windows and lanterns are on, the city's night glow; `fade`: how far the
// ink that fades in on the road in has come in, the trucks' and the sky's (skFadeInkMaterial): longday.ts
// sets both.)
export const SK = { seed: { value: 0 }, res: { value: new THREE.Vector2(384, 128) }, tone: { value: 0 }, glow: { value: 0 }, fade: { value: 1 } };

// ---- ink ------------------------------------------------------------------------------------------
// The lines of one chunk (or one model): segments in tile-local metres. inFrame turns and moves
// what a part adds (city.ts), as it does a Batch's. Each vertex also carries the weight `w` set when
// it was written (1 unless a drawer sets it): how far in its line has come, for skLandInkMaterial.
// (The weights go into the geometry only when one of them isn't 1, or the material reads them: the
// town's ink has none.)
// A dry build (BATCH.dry, city.ts pavementObstacles) writes no lines, as it writes no Batch faces.
export class InkBatch {
  private pos = new Float32Array(3 * 2 * 256);
  private wt = new Float32Array(2 * 256);
  private n = 0;   // vertices written
  private weighted = false;
  w = 1;
  get count() { return this.n; }
  mark() { return this.n; }
  private grow(k: number) {
    if (this.n * 3 + k <= this.pos.length) return;
    const p = new Float32Array(Math.max(this.pos.length * 2, this.n * 3 + k)); p.set(this.pos); this.pos = p;
    const w = new Float32Array(p.length / 3); w.set(this.wt); this.wt = w;
  }
  // A segment from a to b, overshooting each end by up to `over` metres (a hand's line runs past
  // its corner): how far is hashed from the ends, so a rebuilt chunk draws the same.
  seg(ax: number, ay: number, az: number, bx: number, by: number, bz: number, over = 0) {
    if (BATCH.dry) return;
    if (over) {
      const dx = bx - ax, dy = by - ay, dz = bz - az, L = Math.hypot(dx, dy, dz) || 1;
      const o0 = over * (0.3 + 0.7 * skHash(ax + bz * 3.1, ay + bx * 1.7 + az * 0.3)), o1 = over * (0.3 + 0.7 * skHash(bx + az, by - ax));
      ax -= dx / L * o0; ay -= dy / L * o0; az -= dz / L * o0; bx += dx / L * o1; by += dy / L * o1; bz += dz / L * o1;
    }
    this.grow(6);
    const P = this.pos, o = this.n * 3;
    P[o] = ax; P[o + 1] = ay; P[o + 2] = az; P[o + 3] = bx; P[o + 4] = by; P[o + 5] = bz;
    this.wt[this.n] = this.wt[this.n + 1] = this.w; if (this.w !== 1) this.weighted = true;
    this.n += 2;
  }
  // A line through the points, `closed` back to the first.
  poly(p: readonly (readonly number[])[], closed = false, over = 0) {
    for (let i = 0; i + 1 < p.length; i++) this.seg(p[i][0], p[i][1], p[i][2], p[i + 1][0], p[i + 1][1], p[i + 1][2], over);
    if (closed && p.length > 2) { const a = p[p.length - 1], b = p[0]; this.seg(a[0], a[1], a[2], b[0], b[1], b[2], over); }
  }
  // An axis-aligned box's twelve edges.
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, over = 0.15) {
    for (const y of [y0, y1]) for (const z of [z0, z1]) this.seg(x0, y, z, x1, y, z, over);
    for (const x of [x0, x1]) for (const z of [z0, z1]) this.seg(x, y0, z, x, y1, z, over);
    for (const x of [x0, x1]) for (const y of [y0, y1]) this.seg(x, y, z0, x, y, z1, over);
  }
  // Hatching across the parallelogram o, o + u, o + u + v, o + v: strokes at 45 degrees to its
  // sides (`s` 1 or -1) `gap` metres apart, each trimmed a little at its ends, a few left out. Its
  // draws are hashed from where it is, so it needs no stream.
  hatch(o: readonly number[], u: readonly number[], v: readonly number[], gap: number, s = 1, drop = 0.08) {
    if (BATCH.dry) return;
    const lu = Math.hypot(u[0], u[1], u[2]), lv = Math.hypot(v[0], v[1], v[2]), dc = gap * Math.SQRT2;
    if (lu < 0.2 || lv < 0.2) return;
    const c0 = s > 0 ? -lv : 0, c1 = s > 0 ? lu : lu + lv;
    let k = 0;
    for (let c = c0 + dc * skHash(o[0], o[2] + o[1]); c < c1; c += dc, k++) {
      const h = skHash(o[0] + k * 1.31, o[2] - k * 0.77 + o[1]);
      if (h < drop) continue;
      let x0 = s > 0 ? Math.max(0, c) : Math.max(0, c - lv), x1 = s > 0 ? Math.min(lu, c + lv) : Math.min(lu, c);
      const L = x1 - x0; if (L < 0.15) continue;
      x0 += L * 0.12 * skHash(h, k); x1 -= L * 0.12 * skHash(k, h);
      const at = (x: number) => {
        const y = s > 0 ? x - c : c - x, a = x / lu, b = y / lv;
        return [o[0] + u[0] * a + v[0] * b, o[1] + u[1] * a + v[1] * b, o[2] + u[2] * a + v[2] * b];
      };
      const p = at(x0), q = at(x1); this.seg(p[0], p[1], p[2], q[0], q[1], q[2]);
    }
  }
  // Squiggle lettering along +x from (x, y, z), `len` long and `h` tall, in the plane z: the hand's
  // shorthand for a sign's words.
  squiggle(x: number, y: number, z: number, len: number, h: number) {
    if (BATCH.dry) return;
    let a = 0, k = 0, px = x, py = y + 0.05 * h;
    while (a < len) {
      const r = skHash(x + k * 0.71, y + z + k * 1.3), tall = r < 0.3 ? 1 : 0.55, w = 0.12 + skHash(k, x) * 0.1;
      const mx = x + a + w * 0.4, my = y + tall * h, ex = x + a + w, ey = y + 0.1 * h;
      this.seg(px, py, z, mx, my, z); this.seg(mx, my, z, ex, ey, z);
      px = ex; py = ey; a += w; k++;
      if (r > 0.82) { a += 0.25; px = x + a; py = y + 0.05 * h; }   // (a space between words)
    }
  }
  // Put the vertices written since mark n0 into frame f, as Batch.transformFrom does.
  transformFrom(n0: number, f: Frame2) {
    const c = Math.cos(f.rot), s = Math.sin(f.rot), P = this.pos;
    for (let o = n0 * 3; o < this.n * 3; o += 3) { const x = P[o], z = P[o + 2]; P[o] = f.ox + c * x + s * z; P[o + 2] = f.oz - s * x + c * z; }
  }
  // Lift the vertices written since mark n0, as Batch.liftFrom does.
  liftFrom(n0: number, oy: number, drape?: (x: number, z: number) => number) {
    const P = this.pos;
    for (let o = n0 * 3; o < this.n * 3; o += 3) P[o + 1] += oy + (drape ? drape(P[o], P[o + 2]) : 0);
  }
  // (`weights`: write them even when every one is 1, for a material that reads them, skLandInkMaterial.)
  build(material: THREE.Material = skInkMaterial(), weights = this.weighted): THREE.LineSegments | null {
    if (!this.n) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(this.pos.slice(0, this.n * 3), 3));
    if (weights) g.setAttribute("aW", new THREE.BufferAttribute(this.wt.slice(0, this.n), 1));
    g.computeBoundingSphere();
    this.n = 0; this.w = 1; this.weighted = false;
    return new THREE.LineSegments(g, material);
  }
}
// A hash of two numbers to [0, 1).
export function skHash(a: number, b: number) { const t = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return t - Math.floor(t); }

// The ink's material: each vertex nudged by up to SK_BOIL pixels, a new way each drawing (hashed
// from where it is, so a chunk rebuilt boils as it did), and the line faded towards the paper from
// SK_FADE[0] to SK_FADE[1] metres off. The sky's ink (skSkyInkMaterial: the skyline;
// skSkyFadeInkMaterial: the sun, the moon, the stars and the clouds) is far off and keeps one weight,
// SK_SKY_FADE of the way to the paper.
// On the road in the ink comes in gradually, as see-through lines: the land's (skLandInkMaterial)
// by each vertex's weight, which the land sets by how far the town has reached where it lies; the
// trucks' and the moving sky's (skFadeInkMaterial, skSkyFadeInkMaterial) by SK.fade.
const SK_BOIL = 1.1, SK_FADE = [30, 120], SK_SKY_FADE = 0.3;
type InkAlpha = "none" | "vertex" | "fade";
const inkMats = new Map<string, THREE.ShaderMaterial>();
// The ink of the town and the trucks (not the land's, which lies on the ground, nor the sky's) is cut by
// the driver spotlight, as the fills it is drawn on are (cutaway.ts applyDriverSpot).
const ink = (sky: boolean, alpha: InkAlpha) => {
  const k = `${sky}/${alpha}`; let m = inkMats.get(k);
  if (!m) { inkMats.set(k, m = makeInk(sky, alpha)); if (!sky && alpha !== "vertex") applyDriverSpot(m); }
  return m;
};
export function skInkMaterial(): THREE.ShaderMaterial { return ink(false, "none"); }
export function skLandInkMaterial(): THREE.ShaderMaterial { return ink(false, "vertex"); }
export function skFadeInkMaterial(): THREE.ShaderMaterial { return ink(false, "fade"); }
export function skSkyInkMaterial(): THREE.ShaderMaterial { return ink(true, "none"); }
export function skSkyFadeInkMaterial(): THREE.ShaderMaterial { return ink(true, "fade"); }
function makeInk(sky: boolean, alpha: InkAlpha): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uSeed: SK.seed, uRes: SK.res, uInk: { value: new THREE.Color(SK_INK) }, uPaper: { value: new THREE.Color(SK_PAPER) }, uFade: SK.fade },
    transparent: alpha !== "none", depthWrite: alpha === "none",
    vertexShader: `
#include <common>
uniform float uSeed;
uniform vec2 uRes;
attribute float aW;
varying float vDist;
varying float vW;
float skh(vec3 p, float k) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719)) + uSeed * 17.13 + k) * 43758.5453); }
void main() {
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  // <spot_view>
  vDist = -mvPosition.z; vW = aW;
  gl_Position = projectionMatrix * mvPosition;
  gl_Position.xy += (vec2(skh(position, 0.0), skh(position, 7.31)) - 0.5) * ${SK_BOIL.toFixed(2)} * 2.0 / uRes * gl_Position.w;
}`,
    fragmentShader: `
#include <common>
uniform vec3 uInk, uPaper;
uniform float uFade;
varying float vDist;
varying float vW;
void main() { gl_FragColor = vec4(mix(uInk, uPaper, ${sky ? SK_SKY_FADE.toFixed(2) : `smoothstep(${SK_FADE[0].toFixed(1)}, ${SK_FADE[1].toFixed(1)}, vDist) * 0.55`}), ${alpha === "vertex" ? "vW" : alpha === "fade" ? "uFade" : "1.0"}); }`,
  });
}
// The movers' materials (the trucks', the traffic's, the crowd's and the crew's: longday.ts) drawn in the
// sketch's tones by SK.tone (longday.ts sets it to the sketch's weight): each surface flat paper or
// ink by how light its own colour is, its lighting dropped, as a pen draws it. A vehicle's lamps
// (atmosphere.ts applyLampGlow, which defines SK_LAMP_TAG) keep their light after dark, in a colour
// strong enough for the pass to keep (its colour rule): a headlamp's warm white drawn as SK_LAMP's
// yellow, a tail lamp's red as itself.
// `lo` and `hi` are the linear lightness below which a colour is ink and above which it is paper.
export function applySketchTone(m: THREE.Material, [lo, hi]: [number, number] = [0.2, 0.4]) {
  const prev = m.onBeforeCompile.bind(m), prevKey = m.customProgramCacheKey.bind(m);
  m.onBeforeCompile = (sh, r) => {
    prev(sh, r);
    sh.uniforms.uSkTone = SK.tone; sh.uniforms.uSkInk = { value: new THREE.Color(SK_INK) }; sh.uniforms.uSkPaper = { value: new THREE.Color(SK_PAPER) };
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uSkTone;\nuniform vec3 uSkInk, uSkPaper;")
      .replace("#include <opaque_fragment>", `outgoingLight = mix(outgoingLight, mix(uSkInk, uSkPaper, smoothstep(${lo.toFixed(3)}, ${hi.toFixed(3)}, dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114)))), uSkTone);
#ifdef SK_LAMP_TAG
{ float head = vLampTag < -2.5 && vLampTag > -3.5 ? 1.0 : 0.0, tail = vLampTag < -3.5 && vLampTag > -4.5 ? 1.0 : 0.0;
  outgoingLight = mix(outgoingLight, head * vec3(${SK_LAMP.map((c) => c.toFixed(2)).join(", ")}) + tail * vec3(1.0, 0.08, 0.06), uSkTone * uLampsOn * (head + tail)); }
#endif
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => prevKey() + `|sktone${lo}/${hi}/3`;
}
// The ink of a model's mesh: its creased edges (EdgesGeometry, over SK_CREASE degrees), each run on
// past its ends a little as a hand's line is.
const SK_CREASE = 35;
export function skEdges(g: THREE.BufferGeometry): THREE.BufferGeometry | null {
  const e = new THREE.EdgesGeometry(g, SK_CREASE), P = e.getAttribute("position") as THREE.BufferAttribute;
  if (!P || P.count === 0) { e.dispose(); return null; }
  for (let i = 0; i < P.count; i += 2) {
    const ax = P.getX(i), ay = P.getY(i), az = P.getZ(i), bx = P.getX(i + 1), by = P.getY(i + 1), bz = P.getZ(i + 1);
    const L = Math.hypot(bx - ax, by - ay, bz - az) || 1, o = Math.min(0.12, Math.max(0.02, L * 0.06)) / L;
    P.setXYZ(i, ax - (bx - ax) * o, ay - (by - ay) * o, az - (bz - az) * o); P.setXYZ(i + 1, bx + (bx - ax) * o, by + (by - ay) * o, bz + (bz - az) * o);
  }
  return e;
}
// The fills' material: flat vertex colours, pushed back so the ink on them draws over them.
// What a drawer tags with skGlow lights after dark (by SK.glow): a lit window's pane, a lantern. Its
// vertex colour is the light's; aux.x is the glow it comes on at, and aux.y says what it is by day:
// 1 nothing (a pane over a window, drawn only while lit), 0 paper (a lantern).
export const SK_GLOW_TAG = -7, SK_LAMP = [1.0, 0.78, 0.25];
export function skGlow(b: { aux: { set(x: number, y: number, z: number): unknown } }, on: number, pane: boolean) { b.aux.set(on, pane ? 1 : 0, SK_GLOW_TAG); }
// (The ground's fills have an instance of their own, skGroundMaterial, the same program, so the
// camera's occlusion can leave them out as it does every city's ground: longday.ts.)
let fillMat: THREE.MeshBasicMaterial | null = null, groundMat: THREE.MeshBasicMaterial | null = null;
// The fills of the town and the trucks are cut by the driver spotlight; the ground's are not.
export function skFillMaterial(): THREE.MeshBasicMaterial { if (!fillMat) { fillMat = makeFill(); applyDriverSpot(fillMat); } return fillMat; }
export function skGroundMaterial(): THREE.MeshBasicMaterial { return groundMat ??= makeFill(); }
function makeFill(): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uSkGlow = SK.glow; sh.uniforms.uSkPaper = { value: new THREE.Color(SK_PAPER) };
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec3 aAux;\nuniform float uSkGlow;\nvarying float vSkLit;\nvarying float vSkGlow;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
  vSkGlow = abs(aAux.z - ${SK_GLOW_TAG.toFixed(1)}) < 0.5 ? 1.0 : 0.0;
  vSkLit = vSkGlow * smoothstep(aAux.x, aAux.x + 0.06, uSkGlow);
  if (vSkGlow > 0.5 && aAux.y > 0.5 && vSkLit < 0.01) transformed = vec3(0.0);`);
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 uSkPaper;\nvarying float vSkLit;\nvarying float vSkGlow;")
      .replace("#include <color_fragment>", "#include <color_fragment>\n  if (vSkGlow > 0.5) diffuseColor.rgb = mix(uSkPaper, diffuseColor.rgb, vSkLit);");
  };
  m.customProgramCacheKey = () => "skfill-glow-1";
  return m;
}

// ---- the pass -------------------------------------------------------------------------------------
const SK_PASS = `
precision highp float;
uniform sampler2D uColor, uDepth;
uniform vec2 uRes;
uniform float uNear, uFar, uSeed, uWeight, uNight;
uniform vec3 uInk, uPaper, uSlate, uChalk;
varying vec2 vUv;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7)) + uSeed * 17.31) * 43758.5453); }
float grain(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
// Inverse distance, linear across a flat surface on screen.
float invZ(vec2 uv) { float d = texture2D(uDepth, uv).r; return (uFar - d * (uFar - uNear)) / (uNear * uFar); }
// How far a neighbour at offset o lies behind this pixel, against this pixel's distance.
float sil(vec2 uv, vec2 o, float iz) { return max(iz - invZ(uv + o), 0.0) / iz; }
float lum(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
// The frame is drawn into the target in linear light; the canvas wants it as the renderer shows it
// drawn straight to the screen, encoded to sRGB.
vec3 srgb(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
void main() {
  vec3 orig = texture2D(uColor, vUv).rgb;
  if (uWeight <= 0.0) { gl_FragColor = vec4(srgb(orig), 1.0); return; }   // (no sketch: the frame as drawn)
  vec2 px = 1.0 / uRes, frag = vUv * uRes;
  // The boil: a smooth field of nudges under a pixel and a half wide, new for each drawing.
  vec2 uv = vUv + (vec2(vnoise(frag / 7.0), vnoise(frag / 7.0 + 31.7)) - 0.5) * 1.3 * px;
  vec3 col = texture2D(uColor, uv).rgb;
  float iz = invZ(uv), z = 1.0 / iz;
  // Silhouettes, on their nearer side: two pixels thick near the camera, fading far off.
  float s = max(max(sil(uv, vec2(px.x, 0.0), iz), sil(uv, -vec2(px.x, 0.0), iz)), max(sil(uv, vec2(0.0, px.y), iz), sil(uv, -vec2(0.0, px.y), iz)));
  if (z < 18.0) s = max(s, max(max(sil(uv, vec2(2.0 * px.x, 0.0), iz), sil(uv, -vec2(2.0 * px.x, 0.0), iz)), sil(uv, vec2(0.0, 2.0 * px.y), iz)));
  float line = smoothstep(0.12, 0.3, s) * mix(1.0, 0.3, smoothstep(30.0, 120.0, z)) * step(0.07, hash(floor(frag / 2.0)));
  // Every colour to a tone between ink and paper, by how light it is (in linear light, as the frame
  // is drawn): the drawing's own paper and ink map to themselves, a thin line's antialiased edge to
  // a lighter stroke.
  float paper = clamp((lum(col) - 0.02) / 0.6, 0.0, 1.0) * (1.0 - line);
  vec3 day = mix(uInk, uPaper, paper), night = mix(uChalk, uSlate, paper);
  vec3 o = mix(day, night, uNight) * (0.97 + 0.06 * grain(floor(frag)));
  // Light comes through in its own colour: what is both bright and strongly coloured (a lit
  // signal's lamp) keeps its colour.
  float hi = max(col.r, max(col.g, col.b)), sat = hi - min(col.r, min(col.g, col.b));
  o = mix(o, srgb(col), smoothstep(0.35, 0.55, sat) * smoothstep(0.5, 0.75, hi));
  gl_FragColor = vec4(mix(srgb(orig), o, uWeight), 1.0);
}`;
export class Sketch {
  readonly target: THREE.WebGLRenderTarget;
  private mat: THREE.ShaderMaterial;
  private quad: THREE.Mesh;
  private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  weight = 0;   // (how much of the frame is the sketch, 0 to 1: city-sketch/sketch-theme.ts)
  night = 0;    // (how far into the night it is drawn, 0 to 1)

  constructor(w: number, h: number) {
    const depth = new THREE.DepthTexture(w, h, THREE.FloatType);
    // (Half floats: every frame is drawn here in linear light, whose darks 8 bits would band.)
    this.target = new THREE.WebGLRenderTarget(w, h, { samples: 4, depthTexture: depth, depthBuffer: true, type: THREE.HalfFloatType });
    this.target.texture.minFilter = this.target.texture.magFilter = THREE.LinearFilter;
    // (The pass writes its colours to the canvas as they are: they are the hexes as shown, unconverted.)
    const C = (x: number) => ({ value: new THREE.Color().setHex(x, THREE.LinearSRGBColorSpace) });
    this.mat = new THREE.ShaderMaterial({
      vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }", fragmentShader: SK_PASS,
      depthTest: false, depthWrite: false,
      uniforms: {
        uColor: { value: this.target.texture }, uDepth: { value: depth }, uRes: { value: new THREE.Vector2(w, h) },
        uNear: { value: 0.5 }, uFar: { value: 400 }, uSeed: SK.seed, uWeight: { value: 0 }, uNight: { value: 0 },
        uInk: C(SK_INK), uPaper: C(SK_PAPER), uSlate: C(0x1a1c26), uChalk: C(0xa8aec0),
      },
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat);
    this.quad.frustumCulled = false;
    SK.res.value.set(w, h);
  }

  // The pass's program compiled and its buffer made on the GPU, at the start (sketch-theme.ts warm).
  warm(r: THREE.WebGLRenderer) {
    r.compile(this.quad, this.cam);
    r.setRenderTarget(this.target); r.clear(); r.setRenderTarget(null);
  }
  // The pass, from the target the frame was drawn into to the canvas: the frame encoded to sRGB, and
  // the sketch over it by its weight.
  finish(r: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera) {
    const u = this.mat.uniforms;
    u.uNear.value = camera.near; u.uFar.value = camera.far;
    u.uWeight.value = this.weight; u.uNight.value = this.night;
    r.setRenderTarget(null);
    r.render(this.quad, this.cam);
  }
}
// The drawing's number at scene time t (SK.seed): it changes SK_DRAWINGS times a second.
export function sketchDrawing(t: number) { SK.seed.value = Math.floor(t * SK_DRAWINGS) % 97; }
