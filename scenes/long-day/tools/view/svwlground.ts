// The ground, the long shadows and the light of the surreal town's works district (tools/view/svwlife.ts), which thins out
// into a desert plain. The road runs along x: block A from -60 to 0, a crossing from 0 to 18, block B from 18 to 78, then the plain.
//
// The whole ground is one material that works out its colour from the place alone (SVWL_SOIL), so that a shadow can be drawn as
// the same ground again without its sunlight. The shadows are blended by taking the darker of the two pictures, so shadows that
// cross do not darken twice, and a soft edge meets the lit ground exactly.
//   const sh = new SvwlShade(); sh.cast([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], 9); root.add(sh.build(ctx));
import * as THREE from "three@0.187.0";
import { Batch } from "../../src/geom.ts";
import { CURB_H, LOT_TOP } from "../../src/grid.ts";
import { applyLampLight, updateLampLights } from "../../src/atmosphere.ts";
import type { ViewCtx } from "./subject.ts";

// How far a point throws its shadow along x and z for each metre of its height, which is the same as SVWB_CAST of the district's buildings
// (svwbuild.ts). The sun stands low behind the traffic, a little to its right, and by night the moon stands in its place.
export const SVWL_CAST = [2.1, -0.42];
const SVWL_EL = Math.atan(1 / Math.hypot(SVWL_CAST[0], SVWL_CAST[1])), SVWL_AZ = Math.atan2(-SVWL_CAST[1], -SVWL_CAST[0]);
export const SVWL_SUN = new THREE.Vector3(Math.cos(SVWL_EL) * Math.cos(SVWL_AZ), Math.sin(SVWL_EL), Math.cos(SVWL_EL) * Math.sin(SVWL_AZ));
export const SVWL_SAND = 0xf3e6c8;   // the plain's colour
export const SVWL_EDGE = 78;         // m: where the pavements end
const SVWL_X0 = -260, SVWL_X1 = 1240, SVWL_SIDE = 900;
const SVWL_SOFT = 0.05;              // how much wider a shadow's soft edge grows for each metre its caster stands over the ground

// The ground's height at a place: the road, the crossing and the plain lie at 0, the pavements and lots at the kerb's height.
export const svwlFloor = (x: number, z: number) => x >= SVWL_EDGE || Math.abs(z) < 6 || (x > 3 && x < 15) ? 0 : CURB_H;

export const SVWL_TABLE = [101, 15, 1.7, 3.4];   // m: the dinner table's middle, and its half length each way

// ---- the ground's picture -----------------------------------------------------------------------------
// One small repeating picture holds the setts (red), the flagstones (green) and a smooth noise (blue).
function svwlPicture(): THREE.DataTexture {
  const N = 256, D = new Uint8Array(N * N * 4), h = (a: number, b: number) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
  const course = (i: number, j: number, rows: number, n: number, joint: number, spread: number) => {
    const row = Math.floor(j / N * rows), u = i / N * n + (row % 2) / 2, col = Math.floor(u) % n, fj = (j / N * rows - row) * N / rows, fi = (u - Math.floor(u)) * N / n;
    return fj < joint || fi < joint ? 0.5 : 1 - spread * h(row + 3, col + 7);
  };
  const soft = (i: number, j: number, n: number) => {
    const u = i / N * n, v = j / N * n, a = Math.floor(u), b = Math.floor(v), e = (w: number) => w * w * (3 - 2 * w), fu = e(u - a), fv = e(v - b), g = (p: number, q: number) => h(p % n + n * 3, q % n + n * 5);
    return (g(a, b) * (1 - fu) + g(a + 1, b) * fu) * (1 - fv) + (g(a, b + 1) * (1 - fu) + g(a + 1, b + 1) * fu) * fv;
  };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const o = (j * N + i) * 4; D[o] = 255 * course(i, j, 12, 8, 3, 0.34); D[o + 1] = 255 * course(i, j, 4, 4, 3, 0.24);
    D[o + 2] = 255 * (soft(i, j, 5) * 0.55 + soft(i, j, 11) * 0.3 + soft(i, j, 29) * 0.15); D[o + 3] = 255;
  }
  const t = new THREE.DataTexture(D, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}
const svwlRgb = (hex: number, k = 1) => { const c = new THREE.Color(hex).multiplyScalar(k); return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`; };
// The colour of the ground at p (x, z). Sand lies where its level at a place is over the noise there: it begins at the kerbs
// past the crossing, runs over the pavements through block B and leaves only the crown of the road clear on the plain.
const SVWL_SOIL = `
uniform sampler2D uSoil;
vec3 svwlSoil(vec2 p) {
  float x = p.x, a = abs(p.y), w = max(fwidth(a), 0.02), plain = smoothstep(72.0, 96.0, x), wide = mix(6.0, 4.6, smoothstep(74.0, 116.0, x));
  float n = texture2D(uSoil, p / 71.0).b * 0.55 + texture2D(uSoil, p.yx / 19.0).b * 0.45;
  vec3 road = ${svwlRgb(0x716f6a)} * mix(texture2D(uSoil, p.yx / 6.0).r * 1.12, 0.96, plain);
  vec3 off = a < 9.0 ? ${svwlRgb(0xa59c88)} * texture2D(uSoil, p.yx / 5.4).g * 1.1 : ${svwlRgb(0x9a8a6e)} * texture2D(uSoil, p / 7.0).r * 1.1;
  bool cross = x > 3.0 && x < 15.0;
  if (x < ${SVWL_EDGE.toFixed(1)}) {
    if (a < 6.0 && a > 5.55 && !cross) road *= 0.72;
    if ((a > 6.0 && a < 6.3) || (a > 6.0 && ((x > 2.7 && x < 3.0) || (x > 15.0 && x < 15.3)))) off = ${svwlRgb(0xbdb296)};
    if (cross) off = road;
  }
  float away = smoothstep(wide - w, wide + w, a), level = smoothstep(4.0, 76.0, x), e = min(a / wide, 1.0);
  vec3 bare = mix(road, off, away);
  float on = mix(level * (0.12 + 0.62 * e * e * e), 0.06 + 0.62 * pow(e, 6.0), plain), side = max(level * 1.05, plain * 2.0) + smoothstep(26.0, 60.0, a) * 1.5;
  float lies = smoothstep(n - 0.07, n + 0.07, mix(on, side, away));
  if (x > 96.0) bare = mix(bare, ${svwlRgb(0xe8e2d2)}, (1.0 - smoothstep(0.1, 0.1 + w, a)) * step(mod(x, 9.0), 3.0) * (1.0 - smoothstep(0.05, 0.4, w)));
  vec3 c = mix(bare, ${svwlRgb(SVWL_SAND)} * (0.95 + 0.1 * n), lies);
  // The cloth of the dinner table, which runs out in folds until it is the sand.
  vec2 q = p - vec2(${SVWL_TABLE[0].toFixed(1)}, ${SVWL_TABLE[1].toFixed(1)}), o = max(abs(q) - vec2(${SVWL_TABLE[2].toFixed(1)}, ${SVWL_TABLE[3].toFixed(1)}), 0.0); float d = length(o);
  if (d < 16.0) {
    float t = atan(q.y, q.x), far = 7.6 + 1.3 * sin(t * 5.0 + 1.0) + 0.8 * sin(t * 11.0) - 1.6 * max(0.0, -sin(t)), here = (1.0 - smoothstep(far * 0.45, far, d)) * away, fold = 0.5 + 0.5 * sin(t * 26.0 + 2.0 * sin(t * 7.0) + d * 0.25);
    c = mix(c, ${svwlRgb(0xfffaf0)} * mix(1.0, 0.72, fold * fold * (1.0 - smoothstep(1.0, far * 0.9, d))), here);
  }
  return c;
}`;

// The scene's own lamplight (atmosphere.ts applyLampLight), but fading out up a wall over 4.5 m where the scene's stops dead at the
// lantern's height. The quiet street does the same to the viewer's materials (svground.ts), so one that has the light already is left alone.
function svwlLit(m: THREE.Material) {
  if (m.customProgramCacheKey().includes("lamplight")) return;
  applyLampLight(m); const prev = m.onBeforeCompile.bind(m), key = m.customProgramCacheKey.bind(m);
  m.onBeforeCompile = (s, r) => { prev(s, r); s.fragmentShader = s.fragmentShader.replace("step(y, m.g)", "(1.0 - smoothstep(m.g - 2.5 / uLampMapY.y, m.g + 2.0 / uLampMapY.y, y))"); }; m.customProgramCacheKey = () => key() + "|svwl"; m.needsUpdate = true;
}
interface SvwlMats { solid: THREE.Material; batched: THREE.Material; soil: THREE.Material; still: THREE.Material; moving: THREE.Material }
const svwlMade = new WeakMap<ViewCtx, SvwlMats>();
// The district's materials: things in the viewer's lit, vertex-coloured material with the lamps' light, and the ground with its shadows.
export function svwlMats(ctx: ViewCtx): SvwlMats {
  const got = svwlMade.get(ctx); if (got) return got;
  svwlLit(ctx.mats.solid); svwlLit(ctx.mats.facade()); const before = ctx.mats.solid.onBeforeCompile.bind(ctx.mats.solid);
  const thing = (batched: boolean) => {
    const m = new THREE.MeshLambertMaterial({ vertexColors: true }); m.onBeforeCompile = before; m.customProgramCacheKey = () => batched ? "svwl-batched" : "svwl-solid";
    if (batched) {
      // (The lamps' light asks where a point is, which applyLampLight works out for instances but not for a BatchedMesh.)
      const prev = m.onBeforeCompile.bind(m);
      m.onBeforeCompile = (s, r) => { prev(s, r); s.vertexShader = s.vertexShader.replace("vec3 ln = objectNormal;", "vec3 ln = objectNormal;\n#ifdef USE_BATCHING\nlw = batchingMatrix * lw; ln = mat3(batchingMatrix) * ln;\n#endif"); };
    }
    return m;
  };
  const uSoil = { value: svwlPicture() };
  const ground = (kind: "soil" | "still" | "moving") => {
    const m = new THREE.MeshLambertMaterial(kind === "soil" ? {} : { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.MinEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide });
    m.onBeforeCompile = (s) => {
      s.uniforms.uSoil = uSoil;
      const shade = kind === "still" ? "attribute float aDeep; varying float vDeep;" : kind === "moving" ? "attribute vec4 iA; attribute vec4 iB; attribute vec2 iD; varying vec2 vQ; varying float vDeep; varying float vWiden; flat varying vec4 vA; flat varying vec4 vB;" : "";
      s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\nvarying vec3 vAt; ${shade}`);
      // A moving shadow is a line between two points (iA and iB: x, z, half width, soft edge) on the floor at iD.x. A ball's shadow is longer
      // along the sun's bearing by 1 / sin(its height), so it is worked out on a map that is shorter by as much, where it is round.
      if (kind === "moving") s.vertexShader = s.vertexShader.replace("#include <begin_vertex>", `
        vec2 S = vec2(${Math.cos(SVWL_AZ).toFixed(5)}, ${Math.sin(SVWL_AZ).toFixed(5)}), C = vec2(-S.y, S.x); float flatK = ${Math.sin(SVWL_EL).toFixed(5)};
        vA = vec4(dot(iA.xy, S) * flatK, dot(iA.xy, C), iA.zw); vB = vec4(dot(iB.xy, S) * flatK, dot(iB.xy, C), iB.zw);
        float off = distance(cameraPosition.xz, (iA.xy + iB.xy) * 0.5), least = off * 0.0042; vWiden = max(0.0, least - max(iA.z, iB.z));
        vec2 along = vB.xy - vA.xy; float len = length(along); along = len > 1e-4 ? along / len : vec2(1.0, 0.0);
        float big = max(iA.z + iA.w, iB.z + iB.w) + vWiden; vec2 q = (position.x < 0.0 ? vA.xy : vB.xy) + along * position.x * big + vec2(-along.y, along.x) * position.z * big;
        // (One that lies across the view and is less than a pixel deep on the board would break into dashes, so it fades by as much.)
        vec2 run = iB.xy - iA.xy, view = normalize((iA.xy + iB.xy) * 0.5 - cameraPosition.xz); float slant = length(run) > 0.01 ? max(0.12, abs(run.x * view.y - run.y * view.x) / length(run)) : 1.0;
        vQ = q; vDeep = iD.y * smoothstep(0.35, 1.1, 2.0 * max(iA.z, iB.z) / slant * cameraPosition.y / (off * off * 0.0024)); vec2 to = S * (q.x / flatK) + C * q.y; vec3 transformed = vec3(to.x, iD.x, to.y);`);
      if (kind === "still") s.vertexShader = s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvDeep = aDeep;");
      s.vertexShader = s.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\nvAt = (modelMatrix * vec4(transformed, 1.0)).xyz;");
      const head = kind === "still" ? "varying float vDeep;" : kind === "moving" ? "varying vec2 vQ; varying float vDeep; varying float vWiden; flat varying vec4 vA; flat varying vec4 vB;" : "";
      let first = "";
      if (kind !== "soil") first = `float floorAt = vAt.x >= ${SVWL_EDGE.toFixed(1)} || abs(vAt.z) < 6.0 || (vAt.x > 3.0 && vAt.x < 15.0) ? 0.0 : ${CURB_H.toFixed(3)}; if (abs(vAt.y - floorAt) > 0.08) discard; float deep = clamp(vDeep, 0.0, 1.0);`;
      if (kind === "moving") first += `vec2 ab = vB.xy - vA.xy; float u = clamp(dot(vQ - vA.xy, ab) / max(dot(ab, ab), 1e-5), 0.0, 1.0), wideR = mix(vA.z, vB.z, u), softR = mix(vA.w, vB.w, u), r = wideR + vWiden;
        deep *= (1.0 - smoothstep(r - softR, r + softR, distance(vQ, vA.xy + ab * u))) * sqrt(wideR / r); if (deep < 0.004) discard;`;
      if (kind !== "soil") first += "deep *= 1.0 - smoothstep(180.0, 420.0, distance(vAt, cameraPosition));";
      s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vAt; ${head}\n${SVWL_SOIL}`)
        .replace("#include <color_fragment>", `diffuseColor.rgb = svwlSoil(vAt.xz);\n${first}`)
        .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>\n${kind === "soil" ? "" : "reflectedLight.directDiffuse *= 1.0 - deep; reflectedLight.indirectDiffuse *= mix(vec3(1.0), vec3(1.06, 0.92, 0.84), deep);   // (a warm shade, as the buildings' shadows have)"}`);
    };
    m.customProgramCacheKey = () => "svwl-" + kind; applyLampLight(m); return m;
  };
  const made = { solid: thing(false), batched: thing(true), soil: ground("soil"), still: ground("still"), moving: ground("moving") };
  svwlMade.set(ctx, made); return made;
}

// ---- shadows that lie still ---------------------------------------------------------------------------
const SVWL_RAISE = 0.015;   // m: a shadow's height over its floor
export class SvwlShade {
  private pos: number[] = []; private deep: number[] = [];
  // The long shadow of an upright thing with a flat top: its footprint's corners [x, z] (convex, in either order), its height and its
  // foot's height over the ground (m). The edge is sharp at the foot and softens with the height of what casts it.
  cast(foot: readonly (readonly number[])[], height: number, base = 0, deep = 1) {
    const [cx, cz] = SVWL_CAST; this.hull(foot.flatMap(([x, z]) => [[x + cx * base, z + cz * base, base], [x + cx * height, z + cz * height, height]]), deep);
  }
  // The shadow of any convex set of points [x, y, z].
  points(P: readonly (readonly number[])[], deep = 1) { const [cx, cz] = SVWL_CAST; this.hull(P.map(([x, y, z]) => [x + cx * y, z + cz * y, y]), deep); }
  // The shadow of a thin line of points [x, y, z], `r` its half width at each.
  line(P: readonly (readonly number[])[], r: (i: number) => number, deep = 1) {
    for (let i = 0; i + 1 < P.length; i++) {
      const [a, b] = [P[i], P[i + 1]], ra = r(i), rb = r(i + 1), ring = (p: readonly number[], q: number) => [[p[0] - q, p[1], p[2]], [p[0] + q, p[1], p[2]], [p[0], p[1], p[2] - q], [p[0], p[1], p[2] + q], [p[0], p[1] + q, p[2]], [p[0], Math.max(0, p[1] - q), p[2]]];
      this.points([...ring(a, ra), ...ring(b, rb)], deep);
    }
  }
  // A round patch straight under a thing, for one that the low sun forgets.
  under(x: number, z: number, rx: number, rz: number, soft: number, deep = 1, seg = 28) {
    const at = (k: number, g: number) => [x + Math.cos(k / seg * Math.PI * 2) * rx * g, z + Math.sin(k / seg * Math.PI * 2) * rz * g];
    for (let k = 0; k < seg; k++) {
      const g = 1 - soft, m = 1 - soft / 2, p = at(k, g), q = at(k + 1, g), s = at(k, m), t = at(k + 1, m), u = at(k, 1), v = at(k + 1, 1);
      this.tri([x, z], p, q, deep, deep, deep); this.tri(p, s, t, deep, deep / 2, deep / 2); this.tri(p, t, q, deep, deep / 2, deep); this.tri(s, u, v, deep / 2, 0, 0); this.tri(s, v, t, deep / 2, 0, deep / 2);
    }
  }
  private tri(a: number[], b: number[], c: number[], da: number, db: number, dc: number) {
    // (Wound to face up: the light on a face's back is the ground's, which is brown.)
    if ((b[0] - a[0]) * (c[1] - a[1]) > (b[1] - a[1]) * (c[0] - a[0])) { this.tri(a, c, b, da, dc, db); return; }
    const kerbed = Math.min(a[0], b[0], c[0]) < SVWL_EDGE;
    for (const y of kerbed ? [0, CURB_H] : [0]) { for (const p of [a, b, c]) this.pos.push(p[0], y + SVWL_RAISE, p[1]); this.deep.push(da, db, dc); }
  }
  private hull(P: number[][], deep: number) {
    const S = [...P].sort((a, b) => a[0] - b[0] || a[1] - b[1]), turn = (o: number[], a: number[], b: number[]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const half = (L: number[][]) => { const H: number[][] = []; for (const p of L) { while (H.length > 1 && turn(H[H.length - 2], H[H.length - 1], p) <= 1e-6) H.pop(); H.push(p); } H.pop(); return H; };
    const H = [...half(S), ...half([...S].reverse())], n = H.length; if (n < 3) return;
    const normal = H.map((a, i) => { const b = H[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; });
    const thin = Math.min(...normal.map((m, i) => Math.max(...H.map((p) => (H[i][0] - p[0]) * m[0] + (H[i][1] - p[1]) * m[1]))));
    const ring = (sign: number) => H.map((p, i) => {
      const a = normal[(i + n - 1) % n], b = normal[i], k = Math.max(0.35, 1 + a[0] * b[0] + a[1] * b[1]), w = 0.03 + SVWL_SOFT * p[2], r = sign * (sign < 0 ? Math.min(w, thin * 0.4) : w);
      return [p[0] + (a[0] + b[0]) / k * r, p[1] + (a[1] + b[1]) / k * r];
    });
    const I = ring(-1), O = ring(1), soft = 0.03 + SVWL_SOFT * Math.max(...H.map((p) => p[2])), d = deep * Math.min(1, 0.45 + thin / soft);
    for (let i = 1; i + 1 < n; i++) this.tri(I[0], I[i], I[i + 1], d, d, d);
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; this.tri(I[i], O[i], O[j], d, 0, 0); this.tri(I[i], O[j], I[j], d, 0, d); }
  }
  build(ctx: ViewCtx): THREE.Mesh {
    const g = new THREE.BufferGeometry(), up = new Float32Array(this.pos.length); for (let i = 1; i < up.length; i += 3) up[i] = 1;
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(up, 3)); g.setAttribute("aDeep", new THREE.Float32BufferAttribute(this.deep, 1));
    const m = new THREE.Mesh(g, svwlMats(ctx).still); m.renderOrder = 1; m.frustumCulled = false; return m;
  }
}
// ---- shadows that move ----------------------------------------------------------------------------------
// Each is the shadow of a line between two points in the air with a half width at each end, two triangles on each floor it may lie on.
export class SvwlMoving {
  readonly mesh: THREE.Mesh; private n = 0; private readonly geo = new THREE.InstancedBufferGeometry();
  private readonly A: THREE.InstancedBufferAttribute; private readonly B: THREE.InstancedBufferAttribute; private readonly D: THREE.InstancedBufferAttribute;
  constructor(ctx: ViewCtx, private readonly room: number) {
    const g = this.geo, at = (k: number) => new THREE.InstancedBufferAttribute(new Float32Array(room * k), k).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
    g.setAttribute("position", new THREE.Float32BufferAttribute([-1, 0, -1, 1, 0, 1, 1, 0, -1, -1, 0, -1, -1, 0, 1, 1, 0, 1], 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
    this.A = at(4); this.B = at(4); this.D = at(2); g.setAttribute("iA", this.A); g.setAttribute("iB", this.B); g.setAttribute("iD", this.D);
    this.mesh = new THREE.Mesh(g, svwlMats(ctx).moving); this.mesh.renderOrder = 1; this.mesh.frustumCulled = false;
  }
  begin() { this.n = 0; }
  line(a: THREE.Vector3, b: THREE.Vector3, ra: number, rb: number, deep = 1) {
    const [cx, cz] = SVWL_CAST, ax = a.x + cx * a.y, bx = b.x + cx * b.y;
    for (const y of Math.min(ax, bx) < SVWL_EDGE + 2 ? [0, CURB_H] : [0]) {
      if (this.n >= this.room) return;
      this.A.setXYZW(this.n, ax, a.z + cz * a.y, ra, 0.02 + SVWL_SOFT * 0.7 * Math.max(0, a.y)); this.B.setXYZW(this.n, bx, b.z + cz * b.y, rb, 0.02 + SVWL_SOFT * 0.7 * Math.max(0, b.y)); this.D.setXY(this.n, y + SVWL_RAISE, deep); this.n++;
    }
  }
  end() { this.geo.instanceCount = this.n; this.A.needsUpdate = this.B.needsUpdate = this.D.needsUpdate = true; }
  get count() { return this.n; }
}

// ---- the ground's shape ---------------------------------------------------------------------------------
export function svwlGround(ctx: ViewCtx, b: Batch): THREE.Mesh {
  const pos: number[] = [], lay = (x0: number, z0: number, x1: number, z1: number, y0: number, y1 = y0) => { pos.push(x0, y0, z0, x0, y0, z1, x1, y1, z1, x0, y0, z0, x1, y1, z1, x1, y1, z0); };
  const run = (x0: number, x1: number, z0: number, z1: number, y: number, step = 60) => { for (let x = x0; x < x1 - 1e-6; x = Math.min(x1, x + step)) lay(x, z0, Math.min(x1, x + step), z1, y); };
  run(SVWL_X0, SVWL_EDGE, -6, 6, 0);
  for (const s of [-1, 1]) {
    const side = (x0: number, x1: number, a: number, c: number, y: number) => run(x0, x1, s < 0 ? -c : a, s < 0 ? -a : c, y);
    for (const [x0, x1] of [[SVWL_X0, 3], [15, SVWL_EDGE]]) side(x0, x1, 6, 9, CURB_H);
    side(0, 3, 9, 240, CURB_H); side(15, 18, 9, 240, CURB_H); side(3, 15, 6, 240, 0);
    for (const [x0, x1] of [[SVWL_X0, 0], [18, SVWL_EDGE]]) side(x0, x1, 9, 240, LOT_TOP);
    side(SVWL_X0, SVWL_EDGE, 240, SVWL_SIDE, 0);
    // (Sand slopes off the ends of the pavement and the lots.)
    lay(SVWL_EDGE, s < 0 ? -240 : 6, SVWL_EDGE + 1.6, s < 0 ? -6 : 240, CURB_H, 0);
    for (const [z0, z1] of [[0, 6], [6, 60], [60, 240], [240, SVWL_SIDE]]) side(SVWL_EDGE, SVWL_X1, z0, z1, 0);
    // The kerbs' faces.
    const kerb = (x0: number, a: number, x1: number, c: number, ink = 0x8a8070) => b.span(x0, -0.1, s * a, x1, CURB_H - 0.002, s * c, ink);
    kerb(SVWL_X0, 5.98, 3.02, 6.02); kerb(14.98, 5.98, 46, 6.02); kerb(46, 5.98, SVWL_EDGE, 6.02, 0xa39474); kerb(2.98, 6, 3.02, 240); kerb(14.98, 6, 15.02, 240);
  }
  const g = new THREE.BufferGeometry(), up = new Float32Array(pos.length); for (let i = 1; i < up.length; i += 3) up[i] = 1;
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(up, 3));
  const m = new THREE.Mesh(g, svwlMats(ctx).soil); m.frustumCulled = false; return m;
}

// ---- the sky, and the light -------------------------------------------------------------------------------
const SVWL_DAY = { low: 0xf3dcae, mid: 0xc9cbb2, high: 0x86aeb4, disc: 0xfff6da, halo: 0xffe2a4, fog: 0xf0d9ac, sun: 0xffdfae, up: 0xcfdde6, down: 0x9c8a68, bright: 2.4, fill: 2.15 };
const SVWL_NIGHT = { low: 0xc47c58, mid: 0x4f4a72, high: 0x161f48, disc: 0xf3ead0, halo: 0x9a86a0, fog: 0x7a5a60, sun: 0xc9cbe6, up: 0x6c7cb8, down: 0x3a2e36, bright: 0.6, fill: 0.95 };
const SVWL_FOG = [80, 420];   // m, near and far
const svwlTone = { low: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, high: { value: new THREE.Color() }, disc: { value: new THREE.Color() }, halo: { value: new THREE.Color() } };
export const SVWL_SKY = SVWL_DAY.low;
export function svwlSkyDome(): THREE.Mesh {
  const L = SVWL_SUN, m = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthTest: false, depthWrite: false, uniforms: { uLow: svwlTone.low, uMid: svwlTone.mid, uHigh: svwlTone.high, uDisc: svwlTone.disc, uHalo: svwlTone.halo },
    vertexShader: "varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position * 10.0, 1.0); }",
    fragmentShader: `varying vec3 vDir; uniform vec3 uLow, uMid, uHigh, uDisc, uHalo; void main() {
      vec3 d = normalize(vDir), c = mix(mix(uLow, uMid, smoothstep(0.0, 0.2, d.y)), uHigh, smoothstep(0.12, 0.62, d.y));
      float off = acos(clamp(dot(d, vec3(${L.x.toFixed(5)}, ${L.y.toFixed(5)}, ${L.z.toFixed(5)})), -1.0, 1.0));
      c = mix(c, uHalo, 0.75 * exp(-off * 9.0)); c = mix(c, uDisc, 1.0 - smoothstep(0.046, 0.052, off));
      gl_FragColor = vec4(c, 1.0);\n#include <colorspace_fragment>\n}`,
  }));
  m.frustumCulled = false; m.renderOrder = -10; return m;
}
const svwlInk = new THREE.Color(), SVWL_MID = new THREE.Vector3(9, 0, 0);
// Sets the sky, the haze and the viewer's own sun and sky light, from day (night = 0) to night (1), each frame.
export function svwlSetLight(night: number, scene: THREE.Scene, x = 9): void {
  const D = SVWL_DAY, N = SVWL_NIGHT, mix = (a: number, b: number) => a + (b - a) * night, ink = (c: THREE.Color, a: number, b: number) => c.setHex(a).lerp(svwlInk.setHex(b), night);
  for (const k of ["low", "mid", "high", "disc", "halo"] as const) ink(svwlTone[k].value, D[k], N[k]);
  if (!(scene.fog instanceof THREE.Fog)) scene.fog = new THREE.Fog(0);
  const fog = scene.fog as THREE.Fog; ink(fog.color, D.fog, N.fog); fog.near = SVWL_FOG[0]; fog.far = SVWL_FOG[1];
  for (const o of scene.children) {
    if (o instanceof THREE.DirectionalLight) { o.position.copy(SVWL_SUN).multiplyScalar(100); ink(o.color, D.sun, N.sun); o.intensity = mix(D.bright, N.bright); }
    else if (o instanceof THREE.HemisphereLight) { ink(o.color, D.up, N.up); ink(o.groundColor, D.down, N.down); o.intensity = mix(D.fill, N.fill); }
  }
  SVWL_MID.x = Math.round(x / 24) * 24; updateLampLights(SVWL_MID);   // (its map reaches 110 m from there, and is drawn again only when the middle has moved)
}
