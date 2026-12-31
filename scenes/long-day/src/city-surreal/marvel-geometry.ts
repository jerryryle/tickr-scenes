// What the marvels of strange geometry (`pieces`, `sides`, `turning` and `longer`) are built from: paved ground, baked shadows, trees and lamps, rows of
// houses, and their light at night. Everything is in the marvel's own frame (marvels.ts).
import * as THREE from "three@0.187.0";
import type { MarvelLook, MarvelSky } from "./marvel-show.ts";
import type { Building } from "../streetbuild.ts";
import { applyLampLight, LAMP_SITES } from "../atmosphere.ts";
import { Batch } from "../geom.ts";
import { CURB_H } from "../grid.ts";
import { CS, CT, setCityStyle } from "../palette.ts";
import { hash2, mulberry32 } from "../rng.ts";
import { drawDesign } from "../streetbuild.ts";
import { ENTRY } from "../streetdoors.ts";
import { STYLES } from "../styles.ts";
import { MARVEL_LANE } from "./marvels.ts";
import { mgMix } from "./marvel-geometry-path.ts";

export const MG_ROAD = 6, MG_WALL = 9.4, MG_MOUTH = 9;   // m from an ordinary street's middle to its kerbs and to the fronts of its houses, and how far a junction's own ground reaches along the street
const MG_KERB = 0.3, MG_INK = { road: 0x6b6b69, flag: 0xb0ab9b, kerb: 0xc0baa9, soil: 0x4b443a, leaf: 0x5d6a50, leafDark: 0x4f5d48, rim: 0x78836a, bark: 0x38352d, iron: 0x2b3034, glass: 0xd8d2bc, wood: 0x7c5f3e };
export type MgPoint = [x: number, z: number];

// ---- The ground ----
// Paving as a small repeating picture: `rows` courses of `n` stones, every other course shifted by half a stone, each stone a tone of its own.
function mgPaving(rows: number, n: number, spread: number): THREE.DataTexture {
  const N = 256, D = new Uint8Array(N * N * 4), noise = (a: number, b: number) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const row = Math.floor(j / N * rows), u = i / N * n + (row % 2) / 2, col = Math.floor(u) % n, fj = (j / N * rows - row) * N / rows, fi = (u - Math.floor(u)) * N / n;
    const v = rows && (fj < 3 || fi < 3) ? 176 : 255 - spread * noise(row + 3, col + 7), o = (j * N + i) * 4; D[o] = D[o + 1] = D[o + 2] = v; D[o + 3] = 255;
  }
  const t = new THREE.DataTexture(D, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true;
  return t;
}
// The weather on the ground: rain darkens it and lays a sheen of the sky on it, and snow lies on it in patches that close up. `most` is the most of it that snow covers.
const MG_WET = { value: 0 }, MG_SNOW = { value: 0 };
function mgGroundMaterial(map: THREE.Texture | null, most: number): THREE.Material {
  const mat = new THREE.MeshLambertMaterial({ map, vertexColors: true }); applyLampLight(mat);
  const prev = mat.onBeforeCompile.bind(mat), key = mat.customProgramCacheKey.bind(mat);
  mat.onBeforeCompile = (sh, r) => {
    prev(sh, r); sh.uniforms.uMgWet = MG_WET; sh.uniforms.uMgSnow = MG_SNOW; sh.uniforms.uMgMost = { value: most };
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uMgWet; uniform float uMgSnow; uniform float uMgMost;")
      .replace("#include <color_fragment>", `#include <color_fragment>
  { vec2 q = vLampWP.xz; float lie = 0.5 + 0.25 * (sin(q.x * 0.7 + 1.7 * sin(q.y * 0.45)) + sin(q.y * 0.9 + 1.3 * sin(q.x * 0.31)));
    diffuseColor.rgb = mix(diffuseColor.rgb * (1.0 - 0.38 * uMgWet), vec3(0.72, 0.76, 0.81), smoothstep(1.0 - uMgSnow, 1.6 - uMgSnow, lie * 0.6 + uMgSnow * 0.6) * uMgMost); }`)
      .replace("#include <opaque_fragment>", `
#ifdef USE_FOG
  { float graze = 1.0 - max(dot(normalize(vViewPosition), normal), 0.0); outgoingLight = mix(outgoingLight, fogColor, uMgWet * (0.06 + 0.5 * graze * graze * graze * graze)); }
#endif
#include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => key() + "|marvel-ground"; return mat;
}
// The three kinds of ground, each a picture `size` metres wide: setts on the roads, flags on the pavements, and earth, which has none.
export type MgKind = "setts" | "flags" | "earth";
let MG_GROUNDS: Record<MgKind, { mat: THREE.Material; size: number; ink: number }> | null = null;
const mgGrounds = () => MG_GROUNDS ??= { setts: { mat: mgGroundMaterial(mgPaving(12, 8, 46), 0.25), size: 6, ink: MG_INK.road }, flags: { mat: mgGroundMaterial(mgPaving(4, 4, 34), 0.6), size: 5.4, ink: MG_INK.flag }, earth: { mat: mgGroundMaterial(null, 1), size: 6, ink: 0x6d6b5a } };
const mgTone = new THREE.Color();
type MgAngle = number | ((r: number) => number);
// Level ground, a mesh for each kind.
export class MgGround {
  private of = new Map<MgKind, { pos: number[]; uv: number[]; ink: number[] }>();
  private put(kind: MgKind, x: number, y: number, z: number, u: number, v: number, ink: number, shade: number) {
    let S = this.of.get(kind); if (!S) this.of.set(kind, S = { pos: [], uv: [], ink: [] });
    mgTone.setHex(ink).multiplyScalar(shade); S.pos.push(x, y, z); S.uv.push(u, v); S.ink.push(mgTone.r, mgTone.g, mgTone.b);
  }
  // A rectangle. Its courses run across x, or across z with `turn`.
  rect(kind: MgKind, x0: number, z0: number, x1: number, z1: number, y: number, o: { turn?: boolean; shade?: number; ink?: number } = {}) {
    if (x1 - x0 < 1e-3 || z1 - z0 < 1e-3) return;
    const { size, ink } = mgGrounds()[kind], n = Math.ceil((x1 - x0) / 50), m = Math.ceil((z1 - z0) / 50);
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      const a = mgMix(x0, x1, i / n), b = mgMix(x0, x1, (i + 1) / n), c = mgMix(z0, z1, j / m), d = mgMix(z0, z1, (j + 1) / m);
      for (const [x, z] of [[a, c], [a, d], [b, d], [a, c], [b, d], [b, c]]) this.put(kind, x, y, z, (o.turn ? x : z) / size, (o.turn ? z : x) / size, o.ink ?? ink, o.shade ?? 1);
    }
  }
  // The ground between two circles about (cx, cz), from the angle a0 to a1 (degrees from the north, by the east), either of which may go by the radius. With `round` its courses go round.
  ring(kind: MgKind, [cx, cz]: MgPoint, r0: number, r1: number, a0: MgAngle, a1: MgAngle, y: number, o: { round?: boolean; shade?: number; ink?: number } = {}) {
    const { size, ink } = mgGrounds()[kind], f = (a: MgAngle, r: number) => typeof a === "number" ? a : a(r), n = Math.max(1, Math.ceil(Math.max(Math.abs(f(a1, r1) - f(a0, r1)), Math.abs(f(a1, r0) - f(a0, r0))) / 3)), m = Math.max(1, Math.round((r1 - r0) / 2)), laps = Math.round(2 * Math.PI * (r0 + r1) / 2 / size);
    const at = (i: number, j: number) => { const r = mgMix(r0, r1, j / m), a = mgMix(f(a0, r), f(a1, r), i / n), [x, z] = mgPolar(r, a); if (o.round) this.put(kind, cx + x, y, cz + z, a / 360 * laps, r / size, o.ink ?? ink, o.shade ?? 1); else this.put(kind, cx + x, y, cz + z, (cz + z) / size, (cx + x) / size, o.ink ?? ink, o.shade ?? 1); };
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) for (const [p, q] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) at(i + p, j + q);
  }
  build(): THREE.Mesh[] {
    return [...this.of].map(([kind, S]) => {
      const g = new THREE.BufferGeometry(), up = new Float32Array(S.pos.length); for (let i = 1; i < up.length; i += 3) up[i] = 1;
      for (const [k, a, n] of [["position", S.pos, 3], ["uv", S.uv, 2], ["color", S.ink, 3]] as const) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); g.setAttribute("normal", new THREE.BufferAttribute(up, 3));
      const m = new THREE.Mesh(g, mgGrounds()[kind].mat); m.name = `marvel-${kind}`; return m;
    });
  }
}
// The place r m from the middle at `a` degrees from the north (-z), by the east.
export const mgPolar = (r: number, a: number): MgPoint => [r * Math.sin(a * Math.PI / 180), -r * Math.cos(a * Math.PI / 180)];
// An ordinary street from x0 to x1: its road, gutters, kerbs and pavements, and the earth under its houses `deep` m from its middle on either side.
export function mgStreet(G: MgGround, b: Batch, x0: number, x1: number, deep = 60, half = MG_ROAD, wall = 9) {
  G.rect("setts", x0, -half + 0.45, x1, half - 0.45, 0);
  for (const s of [-1, 1]) {
    const z = (p: number, q: number): [number, number] => s < 0 ? [-q, -p] : [p, q], [g0, g1] = z(half - 0.45, half), [w0, w1] = z(half + MG_KERB, wall), [k0, k1] = z(half, half + MG_KERB), [e0, e1] = z(wall, deep);
    G.rect("setts", x0, g0, x1, g1, 0, { shade: 0.7 }); G.rect("flags", x0, w0, x1, w1, CURB_H); b.span(x0, -0.05, k0, x1, CURB_H + 0.005, k1, MG_INK.kerb); if (deep > wall) G.rect("earth", x0, e0, x1, e1, CURB_H - 0.03);
  }
}

// ---- The shadows ----
// The sun stands behind the camera, a little to its right. A point y over the ground throws its shadow this far along x and z for each metre of y.
export const MG_CAST: MgPoint = [1.3, -0.27];
// (A shadow is drawn with the solid things, so that what is drawn after them covers it as it covers them. So it is not marked transparent, and is blended by hand.)
const MG_BLEND = { blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor };
export const MG_SHADE = new THREE.MeshBasicMaterial({ color: 0x1c2430, opacity: 0.38, ...MG_BLEND, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
// Baked shadows. They are cut to the ground's level pieces [x0, z0, x1, z1, y], so that they step up a kerb, or, where `floor` gives the ground's height at a place, cut small wherever that changes.
export class MgShade {
  private pos: number[] = [];
  constructor(private floor: number[][] | ((x: number, z: number) => number)) {}
  // Adds the shadow of a flat convex shape, its corners [x, y, z] with y over the ground.
  cast(P: number[][]) {
    const flat = P.map(([x, y, z]) => [x + MG_CAST[0] * y, z + MG_CAST[1] * y]);
    if (typeof this.floor === "function") { for (let k = 1; k + 1 < flat.length; k++) this.lay(this.floor, flat[0], flat[k], flat[k + 1]); return; }
    for (const [x0, z0, x1, z1, y] of this.floor) {
      let Q = flat;
      for (const [axis, at, sign] of [[0, x0, 1], [0, x1, -1], [1, z0, 1], [1, z1, -1]]) {
        const out: number[][] = [], inside = (p: number[]) => (p[axis] - at) * sign;
        Q.forEach((a, i) => { const b = Q[(i + 1) % Q.length], da = inside(a), db = inside(b); if (da >= 0) out.push(a); if (da >= 0 !== db >= 0) { const t = da / (da - db); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } });
        Q = out;
      }
      for (let k = 1; k + 1 < Q.length; k++) for (const q of [Q[0], Q[k], Q[k + 1]]) this.pos.push(q[0], y + 0.015, q[1]);
    }
  }
  private lay(high: (x: number, z: number) => number, a: number[], b: number[], c: number[]) {
    const T = [a, b, c], e = [[a, b], [b, c], [c, a]].map(([p, q]) => Math.hypot(p[0] - q[0], p[1] - q[1])), k = e.indexOf(Math.max(...e)), h = high((a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3), same = T.every((p) => high(p[0], p[1]) === h);
    if (e[k] > (same ? 3 : 0.3)) { const p = T[k], q = T[(k + 1) % 3], o = T[(k + 2) % 3], n = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; this.lay(high, p, n, o); this.lay(high, n, q, o); } else for (const p of T) this.pos.push(p[0], h + 0.03, p[1]);
  }
  // A thin upright thing's: `w` wide at each height, [y, w] from the foot up.
  post(x: number, z: number, prof: number[][]) {
    const l = Math.hypot(...MG_CAST), ax = -MG_CAST[1] / l / 2, az = MG_CAST[0] / l / 2;
    for (let i = 0; i + 1 < prof.length; i++) { const [[y0, w0], [y1, w1]] = [prof[i], prof[i + 1]]; this.cast([[x - ax * w0, y0, z - az * w0], [x + ax * w0, y0, z + az * w0], [x + ax * w1, y1, z + az * w1], [x - ax * w1, y1, z - az * w1]]); }
  }
  // A row of houses' along x, from x0 to x1, whose fronts are `wall` m from the street's middle on side `s`.
  row(x0: number, x1: number, s: number, h = 8, wall = MG_WALL) { const [a, c] = s > 0 ? [wall, wall + 9.6] : [-wall - 9.6, -wall]; this.cast([[x0, 0, a], [x0, h, a], [x1, h, a], [x1, h, c], [x1, 0, c], [x0, 0, c]]); }
  build(): THREE.Mesh | null {
    if (!this.pos.length) return null;
    // (three.js culls a shadow whose corners run the other way.)
    const P = this.pos; for (let i = 0; i < P.length; i += 9) if ((P[i + 3] - P[i]) * (P[i + 8] - P[i + 2]) - (P[i + 6] - P[i]) * (P[i + 5] - P[i + 2]) > 0) for (const k of [0, 2]) { const v = P[i + 3 + k]; P[i + 3 + k] = P[i + 6 + k]; P[i + 6 + k] = v; }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); const m = new THREE.Mesh(g, MG_SHADE); m.renderOrder = 1; m.name = "marvel-shade"; return m;
  }
}
// Flat shadows with soft edges: each has a middle, two half sides along the ground, the width of its soft edge (m), and how dark it is.
const mgSoftNight = { value: 0 };
export class MgSoft {
  readonly mesh: THREE.InstancedMesh; private readonly how: THREE.InstancedBufferAttribute; private readonly M = new THREE.Matrix4();
  constructor(n: number) {
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute([-1, 0, -1, -1, 0, 1, 1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0, -1], 3));
    this.how = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute; g.setAttribute("aHow", this.how);
    this.mesh = new THREE.InstancedMesh(g, mgSoftMaterial(), n); this.mesh.frustumCulled = false; this.mesh.renderOrder = 1; this.mesh.name = "marvel-soft";
  }
  put(i: number, x: number, y: number, z: number, u: MgPoint, v: MgPoint, soft: number, dark: number) {
    this.M.set(u[0], 0, v[0], x, 0, 1, 0, y, u[1], 0, v[1], z, 0, 0, 0, 1); this.mesh.setMatrixAt(i, this.M); this.mesh.instanceMatrix.needsUpdate = true;
    this.how.setXYZ(i, Math.min(0.95, soft / Math.max(0.05, Math.hypot(...u))), Math.min(0.95, soft / Math.max(0.05, Math.hypot(...v))), dark); this.how.needsUpdate = true;
  }
}
let MG_SOFT: THREE.Material | null = null;
const mgSoftMaterial = () => MG_SOFT ??= new THREE.ShaderMaterial({ ...MG_BLEND, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { uNight: mgSoftNight }, vertexShader: `
attribute vec3 aHow; varying vec2 vAt; varying vec3 vHow;
void main() { vAt = position.xz * (1.0 + aHow.xy); vHow = aHow; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position.x * (1.0 + aHow.x), 0.0, position.z * (1.0 + aHow.y), 1.0); }`, fragmentShader: `
varying vec2 vAt; varying vec3 vHow; uniform float uNight;
void main() { vec2 e = 1.0 - smoothstep(1.0 - vHow.xy, 1.0 + vHow.xy, abs(vAt)); gl_FragColor = vec4(0.012, 0.018, 0.03, e.x * e.y * vHow.z * (1.0 - 0.65 * uNight)); }` });

// ---- What stands on the pavements ----
// One tree: a leaf on its stalk, `h` high in all, which faces back along the street and a little towards its middle.
const mgLeaf = (t: number) => 3.03 * Math.pow(t, 0.56) * Math.pow(1 - t, 1.2);   // (its half width at t of its height, 0 at the stalk to 1 at the tip)
export function mgTree(b: Batch, sh: MgShade, x: number, z: number, h = 7, wide = 0.66, turn = 0.35, s = Math.sign(z)) {
  const I = MG_INK, N = [-Math.cos(turn), -s * Math.sin(turn)], A = [-N[1], N[0]], T = 0.34, y0 = h * 0.29, H = h - y0, half = H * wide / 2, n = 12;
  // A point u across the leaf, y up it and d out of its middle, on either half's plane.
  const at = (u: number, y: number, d: number) => { const e = d - 0.2 * Math.abs(u); return [x + A[0] * u + N[0] * e, y + CURB_H, z + A[1] * u + N[1] * e]; };
  const four = (p: number[], q: number[], r: number[], t: number[], ink: number, f: [number, number, number]) => { b.tri(p[0], p[1], p[2], q[0], q[1], q[2], r[0], r[1], r[2], ink, f); b.tri(p[0], p[1], p[2], r[0], r[1], r[2], t[0], t[1], t[2], ink, f); };
  const front: [number, number, number] = [N[0], 0, N[1]], back: [number, number, number] = [-N[0], 0, -N[1]];
  for (let i = 0; i < n; i++) {
    const a = i / n, c = (i + 1) / n, ya = y0 + a * H, yc = y0 + c * H, ua = mgLeaf(a) * half, uc = mgLeaf(c) * half;
    for (const k of [-1, 1]) {
      const ink = k === 1 ? I.leaf : I.leafDark, side: [number, number, number] = [A[0] * k, a < 0.4 ? -0.6 : 0.6, A[1] * k];
      four(at(0, ya, T / 2), at(k * ua, ya, T / 2), at(k * uc, yc, T / 2), at(0, yc, T / 2), ink, front); four(at(0, ya, -T / 2), at(k * ua, ya, -T / 2), at(k * uc, yc, -T / 2), at(0, yc, -T / 2), ink, back); four(at(k * ua, ya, T / 2), at(k * ua, ya, -T / 2), at(k * uc, yc, -T / 2), at(k * uc, yc, T / 2), I.rim, side);
    }
    sh.cast([at(-ua, ya - CURB_H, 0), at(ua, ya - CURB_H, 0), at(uc, yc - CURB_H, 0), at(-uc, yc - CURB_H, 0)]);
  }
  // Its veins, on both faces: a middle one that the trunk runs up into, and five pairs that leave it as branches do.
  for (const [d, f] of [[T / 2 + 0.05, front], [-T / 2 - 0.05, back]] as [number, [number, number, number]][]) {
    const w = 0.21 * h / 7; for (const k of [-1, 1]) four(at(0, y0, d + Math.sign(d) * 0.05), at(k * w * 0.9, y0, d), at(k * 0.03, y0 + H * 0.96, d), at(0, y0 + H * 0.96, d), I.bark, f);
    for (let i = 0; i < 5; i++) for (const k of [-1, 1]) { const a = 0.09 + i * 0.155, c = Math.min(0.95, a + 0.2 - i * 0.012), u = mgLeaf(c) * half * 0.9, v = w * (1 - i * 0.1); four(at(0, y0 + a * H - v / 2, d), at(k * u, y0 + c * H - v * 0.2, d), at(k * u, y0 + c * H + v * 0.2, d), at(0, y0 + a * H + v / 2, d), I.bark, f); }
  }
  b.lathe("mgTrunk", [[1, 0], [0.62, 0.12], [0.5, 0.5], [0.46, 1]], x, CURB_H, z, 0.36 * h / 7, y0 + 0.25, I.bark, 10); sh.post(x, z, [[0, 0.5], [y0, 0.34]]); b.box(x, CURB_H + 0.01, z, 1.5, 0.06, 1.5, I.kerb); b.box(x, CURB_H + 0.03, z, 1.2, 0.06, 1.2, I.soil);
}
// A lamp with a four-sided lantern. Its light's place goes into `lit`, for mgLit.
export function mgLamp(b: Batch, sh: MgShade, lit: number[], x: number, z: number) {
  const I = MG_INK, y = CURB_H, top = 4.7, q = Math.SQRT1_2, r0 = 0.25, r1 = 0.4, h = 0.8, g0 = top - 0.42;
  b.lathe("mgLamp", [[1, 0], [1, 0.05], [0.62, 0.07], [0.62, 0.2], [0.8, 0.22], [0.36, 0.26], [0.3, 0.9], [0.5, 0.93], [0.3, 0.96], [0.5, 1]], x, y, z, 0.24, top - 0.45, I.iron, 8); b.box(x, y + top - 0.85, z, 0.07, 0.07, 1.0, I.iron);
  b.aux.set(0, 0, -2); b.lathe("mgGlass", [[r0 / r1, 0], [1, 1]], x, y + g0, z, r1 / q * 0.97, h, I.glass, 4, Math.PI / 4); b.aux.set(0, 0, -1);
  for (const [i, k] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.skin([[x + i * r0, y + g0, z + k * r0], [x + i * r1, y + g0 + h, z + k * r1]], () => 0.045, () => I.iron, 4);
  b.box(x, y + g0, z, 0.6, 0.08, 0.6, I.iron); b.box(x, y + g0 + h, z, 0.96, 0.08, 0.96, I.iron); b.cone(x, y + g0 + h + 0.2, z, 0.64, 0.34, I.iron, 4, 0, Math.PI / 4); b.ico(x, y + g0 + h + 0.44, z, 0.1, I.iron);
  sh.post(x, z, [[0, 0.4], [1.1, 0.3], [1.2, 0.16], [g0, 0.16]]); sh.post(x, z, [[g0, 0.55], [g0 + h, 0.95], [g0 + h + 0.4, 0.1]]); lit.push(x, y + top, z);
}
// A bench beside an ordinary street, which faces it.
export function mgBench(b: Batch, sh: MgShade, x: number, z: number) {
  const I = MG_INK, s = Math.sign(z), y = CURB_H; for (const dx of [-0.8, 0.8]) { b.box(x + dx, y + 0.22, z, 0.08, 0.44, 0.5, I.iron); b.box(x + dx, y + 0.66, z + s * 0.24, 0.08, 0.5, 0.08, I.iron); }
  for (const dz of [-0.16, 0.08]) b.box(x, y + 0.47, z + dz * s, 2, 0.07, 0.2, I.wood); for (const h of [0.66, 0.86]) b.box(x, y + h, z + s * 0.2, 2, 0.14, 0.06, I.wood);
  sh.cast([[x - 1, 0, z - 0.25], [x + 1, 0, z - 0.25], [x + 1, 0, z + 0.25], [x - 1, 0, z + 0.25]]); sh.cast([[x - 1, 0.1, z + 0.22 * s], [x + 1, 0.1, z + 0.22 * s], [x + 1, 0.92, z + 0.22 * s], [x - 1, 0.92, z + 0.22 * s]]);
}

// ---- The houses ----
const MG_WALLS: Record<string, number> = { r: 0x8d6a5e, w: 0xb0a898, p: 0xcfc4ac, b: 0x7f8a94, o: 0xb59a68, u: 0x63504a }, MG_DOORS = [0x26362f, 0x5a2a28, 0x24324a], MG_ROOFS = [0x43484f, 0x4b5057, 0x3e4147];
export type MgHouse = [type: string, wall: string, floors: number, w: number];
export interface MgHow { ends?: Building["flank"]; d?: number; seed?: number }
// The rows' ordinary houses, and the plain ones of the rows behind them.
export const MG_ROW: MgHouse[] = [["plainterrace", "r", 2, 6.6], ["lowhouse", "p", 2, 6.2], ["leadmansard", "w", 2, 6.8], ["crowstepgable", "u", 2, 6.4], ["plainterrace", "o", 3, 6.2], ["lowhouse", "b", 2, 6], ["orielhouse", "w", 3, 6.6], ["plainterrace", "u", 2, 6.4], ["lowhouse", "r", 2, 6.2], ["tallhouse", "b", 3, 5.6]];
export const MG_BACK: MgHouse[] = [..."rwuprbuwor"].map((c, i) => ["backrow", c, i % 4 ? 2 : 3, 6.8]);
// Draws a house whose front has its middle at (x, z) and faces the way (nx, nz). `ends` says what each end wall meets, the one towards (-nz, nx) last.
export function mgHouse(s: Batch, [type, wall, floors, w]: MgHouse, x: number, z: number, nx: number, nz: number, o: MgHow = {}): number {
  const m = s.mark(), h = (q: number) => hash2(Math.round(x * 10) + (o.seed ?? 0), Math.round(z * 10), 23, q), model = Math.floor(h(2) * 1000), back = type === "backrow", rot = Math.atan2(-nx, -nz), c = Math.cos(rot), k = Math.sin(rot);
  const b: Building = { side: 0, a0: -w / 2, a1: w / 2, n0: 0, d: o.d ?? (back ? 9 : 9.6), type, year: 1910, floors, model, mat: wall === "r" || wall === "u" ? "brick" : "stucco", wall: MG_WALLS[wall], trim: 0xe0d9c8, accent: MG_DOORS[Math.floor(h(3) * 3)], roof: MG_ROOFS[Math.floor(h(4) * 3)],
    door: w * 0.25, flank: o.ends ?? ["party", "party"], shop: 0, done: back ? ["far"] : [], entry: back ? undefined : h(5) < 0.6 ? [ENTRY.recess, 3, 2, 0.7] : [ENTRY.stoop, 2, 1, 0.35] };
  // (The houses are the Victorian style's, whatever style the town is in while this is built.)
  const style = CS, theme = CT; setCityStyle(STYLES.victorian, null); drawDesign(b, new Batch(), s, mulberry32(model)); setCityStyle(style, theme);
  s.transformFrom(m, { ox: x - c * 9 - k * 18, oz: z + k * 9 - c * 18, rot }); return m;
}
// A row of houses along the line from (x0, z0) to (x1, z1), whose fronts face the way (nx, nz). The list goes round again until the row is full. `ends` are what its first and its last end wall meet.
export function mgRow(s: Batch, list: readonly MgHouse[], x0: number, z0: number, x1: number, z1: number, nx: number, nz: number, o: MgHow = {}) {
  const long = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / long, uz = (z1 - z0) / long, lots: MgHouse[] = [], on = ux * -nz + uz * nx > 0; let sum = 0, at = 0;
  for (let i = 0; sum + list[i % list.length][3] * 0.5 < long; i++) { const h = list[i % list.length]; lots.push(h); sum += h[3]; }
  lots.forEach(([type, wall, floors, w], i) => {
    const a = i ? "party" : o.ends?.[0] ?? "gap", b = i < lots.length - 1 ? "party" : o.ends?.[1] ?? "gap", v = w * long / sum, mid = at + v / 2; at += v;
    mgHouse(s, [type, wall, floors, v], x0 + ux * mid, z0 + uz * mid, nx, nz, { ...o, ends: on ? [a, b] : [b, a] });
  });
}
// A tapering roof, four slopes on a square or a rectangle, drawn in `rows` courses from half sides a, b at y0 to ones at y1.
export function mgHip(b: Batch, [ax, az]: MgPoint, [bx, bz]: MgPoint, y0: number, y1: number, rows: number, ink: (i: number) => number) {
  for (let i = 0; i < rows; i++) for (const [sx, sz] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
    const p = i / rows, q = (i + 1) / rows, at = (u: number, k: number): [number, number, number] => [(sx || k) * mgMix(ax, bx, u), mgMix(y0, y1, u), (sz || k) * mgMix(az, bz, u)], N: [number, number, number] = [sx * (y1 - y0), sx ? ax - bx : az - bz, sz * (y1 - y0)], P = [at(p, -1), at(p, 1), at(q, 1), at(q, -1)];
    b.tri(...P[0], ...P[1], ...P[2], ink(i), N); b.tri(...P[0], ...P[2], ...P[3], ink(i), N);
  }
}

// ---- The light, the camera and the end ----
// Gives an object's lamps, [x, y, z] each in its own frame, to the scene's streetlight (atmosphere.ts), which they join while it is shown.
export function mgLit(o: THREE.Object3D, lamps: number[]) { o.userData.lampLit = () => { for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible) return false; return true; }; LAMP_SITES.set(o, lamps); }
// Sets the ground and the shadows for the hour and the weather, each frame.
export function mgSky(sky: MarvelSky) { MG_WET.value = sky.wet; MG_SNOW.value = sky.snow; MG_SHADE.opacity = mgMix(mgMix(0.38, 0.14, Math.max(sky.wet, sky.snow)), 0.1, sky.night); mgSoftNight.value = sky.night; }
// Puts the marvel's camera where the town's follow camera stands behind a truck whose rear axle is at x on an ordinary street.
export function mgFollow(x: number, look: MarvelLook) { look.eye.set(x - 12.8, 13, MARVEL_LANE); look.aim.set(x + 24, 0, 3); look.fov = 50; }
export function mgDispose(root: THREE.Object3D) { root.traverse((o) => { LAMP_SITES.delete(o); if (o instanceof THREE.BatchedMesh || o instanceof THREE.InstancedMesh) o.dispose(); if (o instanceof THREE.Mesh) (o.geometry as THREE.BufferGeometry).dispose(); }); }
