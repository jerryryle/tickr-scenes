// What the four marvels that change the shape of a street share (marvel-plain.ts, marvel-sun.ts, marvel-rolling.ts and marvel-upright.ts): the lens, which
// moves the vertices of a street as they are drawn, the street that it moves, and the light round them.
//
// The street belongs to the marvel, so nothing of the town needs the lens. All of it is in the marvel's frame (marvels.ts), and each mesh of it lies at the
// marvel's root with no turn or place of its own, or in `rolling` in a group that turns as one piece.
import * as THREE from "three@0.187.0";
import type { MarvelMats, MarvelSky } from "./marvel-show.ts";
import { LAMP_SITES } from "../atmosphere.ts";
import { Batch } from "../geom.ts";
import { CURB_H } from "../grid.ts";
import { KERB_WIDE, LAMP_TALL, PLANT_FROM, PLANT_LINE, PLANT_STEP, ROAD_HALF, STREET_GUTTER, STREET_INK, TREE_TALL, WALK_BACK, drawBackRows, drawStreetLamp, drawStreetTree, terraceParts, type StreetSide } from "./marvel-street.ts";

export const lensUnit = (u: number) => Math.max(0, Math.min(1, u));
export const lensSoft = (u: number) => { const c = lensUnit(u); return c * c * (3 - 2 * c); };
export const lensEase = (u: number) => { const c = lensUnit(u); return c * c * c * (c * (6 * c - 15) + 10); };
export const lensMix = (a: number, b: number, u: number) => a + (b - a) * u;

// ---- the lens ----
// Its one move at a time. In a "leave" the street is pressed towards the camera and its two sides bend away outwards and behind it. In a "return" the
// street comes in from the horizon, its near end flared outwards. In a "roll" it curls up ahead on a radius until it hangs overhead.
//   near, far   where the ends of the LENS_REACH on either side of the camera are drawn (m from the camera)
//   thin        how much closer together the near part is drawn than the far part (1: all alike)
//   curve       the sides' curvature (1/m), and `turn` where they begin to curve (m from the camera)
//   down        how far the whole street is sunk (m)
export interface LensPress { near: number; far: number; thin: number; curve: number; turn: number; down: number }
export const LENS_REACH = 224;   // m
const LENS_BALANCE = 0.15, LENS_FLARE = 28;   // how much of a leave is curving, the rest being pressing; m over which the returning street's near end flares
const LENS_COMING = [[0, 400], [0.1, 230], [0.2, 130], [0.3, 78], [0.42, 46], [0.54, 24], [0.66, 6], [0.76, -20], [0.88, -120], [1, -LENS_REACH]];
// A smooth way through the points [u, value], which goes past none of them.
export function lensThrough(P: readonly (readonly number[])[], u: number): number {
  let i = 0; while (i < P.length - 2 && u > P[i + 1][0]) i++;
  const slope = (j: number) => j < 0 || j > P.length - 2 ? 0 : (P[j + 1][1] - P[j][1]) / (P[j + 1][0] - P[j][0]);
  const at = (j: number) => { const a = slope(j - 1), b = slope(j); return j === P.length - 1 || a * b <= 0 ? 0 : 2 * a * b / (a + b); };
  const h = P[i + 1][0] - P[i][0], c = lensUnit((u - P[i][0]) / h), c2 = c * c, c3 = c2 * c, m0 = i === 0 ? slope(0) : at(i), m1 = at(i + 1);
  return (2 * c3 - 3 * c2 + 1) * P[i][1] + (c3 - 2 * c2 + c) * h * m0 + (3 * c2 - 2 * c3) * P[i + 1][1] + (c3 - c2) * h * m1;
}
export function lensLeave(u: number): LensPress {
  const k = Math.pow(lensMix(0.04, 0.15, LENS_BALANCE), u), R = lensMix(26, 9, LENS_BALANCE);
  return { near: -LENS_REACH * k, far: LENS_REACH * k, thin: 1, curve: 1e-4 + Math.pow(u, 1.3) / R, turn: LENS_REACH / (1 + 18 * u) - (R * 0.783 + 7) * Math.pow(u, 2.5), down: 0 };
}
export function lensReturn(u: number): LensPress {
  const near = lensThrough(LENS_COMING, u);
  return { near, far: 470 - (470 - LENS_REACH) * lensSoft(u), thin: 0.08 + 0.92 * lensSoft((u - 0.5) / 0.5), curve: 20 * (1 - lensSoft((u - 0.4) / 0.3)), turn: near + LENS_FLARE, down: 60 * (1 - lensSoft(u / 0.16)) };
}
// Where a leave draws the point `x` metres ahead of the camera and `z` from the road's middle: [ahead, across].
export function lensLeft(L: LensPress, x: number, z: number): [number, number] {
  const q = lensUnit((x + LENS_REACH) / (2 * LENS_REACH)), l = L.near + (L.far - L.near) * q * (L.thin + (1 - L.thin) * q), a = Math.max(0, l - L.turn) * L.curve, off = Math.abs(z);
  if (a <= 0) return [l, off];
  const inner = Math.exp(-(off - 6) * L.curve) / L.curve; return [L.turn + inner * Math.sin(a), 6 + 1 / L.curve - inner * Math.cos(a)];
}

const LENS_GLSL = `
uniform vec4 uLensA, uLensB;
float lensLow(float y, float hi) { float lo = 0.5 * hi, k = hi - lo; return y < lo ? y : lo + k * (1.0 - exp((lo - y) / k)); }
void lensBend(inout vec3 p, inout vec3 n) {
  if (uLensA.x > 2.5) {
    float s0 = uLensA.y, R = uLensA.z, a = clamp((p.x - s0) / R, 0.0, 3.14159265), past = max(p.x - s0 - R * 3.14159265, 0.0), c = cos(a), s = sin(a), h = sin(0.5 * a);
    float y = mix(p.y, lensLow(p.y, R * mix(1.1, 0.85, smoothstep(s0 - 30.0, s0, p.x))), uLensA.w);
    p.xy = vec2(min(p.x, s0) + R * s + past * c - s * y, 2.0 * R * h * h + past * s + c * y);
    float ct = cos(uLensB.x), st = sin(uLensB.x); n.xy = vec2(ct * n.x - st * n.y, st * n.x + ct * n.y);
    return;   // (it keeps the light that it has on the ground, or what hangs overhead would be dark)
  }
  float side = p.z < 0.0 ? -1.0 : 1.0, z = abs(p.z), curve = uLensB.y, turnAt = uLensB.z, turn = 0.0;
  float q = max(0.0, (p.x - uLensA.y + ${LENS_REACH.toFixed(1)}) / ${(2 * LENS_REACH).toFixed(1)}), l = uLensA.z + (uLensA.w - uLensA.z) * q * (uLensB.x + (1.0 - uLensB.x) * q), x = l;
  if (uLensA.x < 1.5) {
    float a = max(0.0, l - turnAt) * curve, inner = exp(-(z - 6.0) * curve) / curve;
    if (a > 0.0) { x = turnAt + inner * sin(a); z = 6.0 + 1.0 / curve - inner * cos(a); turn = side * a; }
  } else { float m = clamp((turnAt - l) / ${LENS_FLARE.toFixed(1)}, 0.0, 1.0); z += curve * m * m; turn = -side * atan(2.0 * curve * m / ${LENS_FLARE.toFixed(1)}); }
  p = vec3(uLensA.y + x, max(p.y, -0.2) - uLensB.w, side * z);
  float c = cos(turn), s = sin(turn); n.xz = vec2(c * n.x - s * n.z, s * n.x + c * n.z);
}`;
// (Applied last, so that whatever else the material works out from a vertex's place is of the street as it stands.)
// (`lamps`: whether the material reads the lamps' and the headlights' light, atmosphere.ts applyLampLight. It falls where the street was before the lens moved it, so each lamp's light stays on its own piece of road. In a roll the street is also turned as a whole, and uLensB says where it would lie flat.)
const lensApply = (when: string, lamps: boolean) => `
  if (uLensA.x > 0.5 && ${when}) {
    vec3 lensP = transformed, lensN = objectNormal; lensBend(lensP, lensN);
    mvPosition = modelViewMatrix * vec4(lensP, 1.0); gl_Position = projectionMatrix * mvPosition; vViewPosition = -mvPosition.xyz; vNormal = normalize(normalMatrix * lensN);
    ${lamps ? "if (uLensA.x > 2.5) { vec2 q = transformed.xy + uLensB.yz; float ct = cos(uLensB.x), st = sin(uLensB.x); vLampWP = (modelMatrix * vec4(ct * q.x - st * q.y, st * q.x + ct * q.y, transformed.z, 1.0)).xyz; vLampWN = normalize(mat3(modelMatrix) * lensN); }" : ""}
    #ifdef USE_FOG
    vFogDepth = length(mvPosition.xyz);
    #endif
  }
}`;
// A lit material that does what `base` does to a shader and more. The base is asked for it when the shader is made, since some of what it does is set later.
export function lensMaterial(base: THREE.Material, name: string, more: (s: THREE.WebGLProgramParametersWithUniforms) => void, o: THREE.MeshLambertMaterialParameters = {}): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, ...o }); m.userData = base.userData;
  m.onBeforeCompile = (s, r) => { base.onBeforeCompile.call(base, s, r); more(s); };
  m.customProgramCacheKey = () => `${base.customProgramCacheKey()}|${name}`; return m;
}
// The setts of the road (red) and the flagstones of the pavement (green), one picture for both.
let LENS_PAVING: THREE.DataTexture | null = null;   // (made once, and kept)
function lensPaving(): THREE.DataTexture {
  if (LENS_PAVING) return LENS_PAVING;
  const N = 256, D = new Uint8Array(N * N * 4), noise = (a: number, b: number) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
  const course = (i: number, j: number, rows: number, n: number, spread: number) => {
    const row = Math.floor(j / N * rows), u = i / N * n + (row % 2) / 2, fj = (j / N * rows - row) * N / rows, fi = (u - Math.floor(u)) * N / n;
    return fj < 3 || fi < 3 ? 113 : 255 * ((255 - spread * noise(row + 3, Math.floor(u) % n + 7)) / 255) ** 2.2;
  };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const o = (j * N + i) * 4; D[o] = course(i, j, 12, 8, 46); D[o + 1] = course(i, j, 4, 4, 34); D[o + 2] = 0; D[o + 3] = 255; }
  const t = new THREE.DataTexture(D, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return LENS_PAVING = t;
}
export class Lens {
  readonly houses: THREE.MeshLambertMaterial;   // the facades' material, and everything else that stands in the street
  readonly ground: THREE.MeshLambertMaterial;   // the paving's (LensGround)
  readonly shade = { value: 1 };                // how dark the shadows on the ground are, 0 to 1
  private readonly a = { value: new THREE.Vector4() }; private readonly b = { value: new THREE.Vector4() }; private readonly paving = { value: lensPaving() };
  constructor(mats: MarvelMats) {
    const bend = (s: THREE.WebGLProgramParametersWithUniforms, when = "true") => {
      s.uniforms.uLensA = this.a; s.uniforms.uLensB = this.b;
      s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\n${LENS_GLSL}`).replace(/\}\s*$/, lensApply(when, s.vertexShader.includes("vLampWP")));
    };
    this.houses = lensMaterial(mats.facade, "lens", (s) => bend(s));
    // (Of each vertex of the ground, aPave is its place in the paving's picture, and which of the two it is: 1 the setts, 2 the flagstones, 0 neither, and 4 more in a shadow.)
    this.ground = lensMaterial(mats.solid, "lens-ground", (s) => {
      bend(s, "(uLensA.x > 2.5 || abs(mod(aPave.z, 4.0) - 1.0) > 0.5)");   // (a press leaves the road where it is, with the truck on it)
      s.uniforms.uPaving = this.paving; s.uniforms.uLensShade = this.shade;
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 aPave; varying vec3 vPave;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvPave = aPave;");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform sampler2D uPaving; uniform float uLensShade; varying vec3 vPave;")
        .replace("#include <color_fragment>", `#include <color_fragment>
{ vec4 tile = texture2D(uPaving, vPave.xy); float kind = mod(vPave.z + 0.5, 4.0); if (kind > 2.0) diffuseColor.rgb *= tile.g; else if (kind > 1.0) diffuseColor.rgb *= tile.r; if (vPave.z > 3.5) diffuseColor.rgb *= 1.0 - 0.36 * uLensShade; }`);
    });
  }
  // Whether the lens moves anything now.
  get on() { return this.a.value.x > 0; }
  rest() { this.a.value.x = 0; }
  leave(L: LensPress, eye: number) { this.a.value.set(1, eye, L.near, L.far); this.b.value.set(L.thin, L.curve, L.turn, L.down); }
  come(L: LensPress, eye: number) { this.a.value.set(2, eye, L.near, L.far); this.b.value.set(L.thin, L.curve, L.turn, L.down); }
  // The street curls up from `at` on, on radius `r`. `low` is how far its roofs are kept under the middle of the curl (0 to 1), and `turned` how far the whole street is turned nose down about z (rad), which its light then does not follow. Laid flat, with the truck where it is on it, the street would lie (`x`, `y`) from where its group stands (m).
  roll(at: number, r: number, low: number, turned: number, x: number, y: number) { this.a.value.set(3, at, r, low); this.b.value.set(turned, x, y, 0); }
  dispose() { this.houses.dispose(); this.ground.dispose(); }
}

// ---- the ground ----
const LENS_SETTS = 6, LENS_FLAGS = 6;   // m: how much of the road and of the pavement the picture covers
const LENS_CAST = [0.55, -0.42];   // m along x and z that a shadow in the street falls for each metre of its caster's height
const LENS_STEP = 6;   // m: the longest piece of ground along the street, so that it follows a bend
export class LensGround {
  private pos: number[] = []; private nrm: number[] = []; private col: number[] = []; private pave: number[] = []; private readonly ink = new THREE.Color();
  private tri(P: readonly (readonly number[])[], color: number, kind: number, up = [0, 1, 0]) {
    const c = this.ink.setHex(color), k = kind % 4, size = k === 1 ? LENS_SETTS : LENS_FLAGS;
    for (const [x, y, z] of P) { this.pos.push(x, y, z); this.nrm.push(up[0], up[1], up[2]); this.col.push(c.r, c.g, c.b); this.pave.push(z / size, x / size, kind); }
  }
  // A level piece from (x0, z0) to (x1, z1), cut along the street.
  lay(x0: number, z0: number, x1: number, z1: number, y: number, color: number, kind: number) {
    const n = Math.max(1, Math.ceil((x1 - x0) / LENS_STEP - 1e-6));
    for (let i = 0; i < n; i++) { const a = x0 + (x1 - x0) * i / n, b = x0 + (x1 - x0) * (i + 1) / n; this.tri([[a, y, z0], [a, y, z1], [b, y, z1]], color, kind); this.tri([[a, y, z0], [b, y, z1], [b, y, z0]], color, kind); }
  }
  // An upright face along the street at z, turned towards the road's middle.
  curb(x0: number, x1: number, z: number, y0: number, y1: number, color: number) {
    const n = Math.max(1, Math.ceil((x1 - x0) / LENS_STEP - 1e-6)), f = [0, 0, -Math.sign(z)];
    for (let i = 0; i < n; i++) { const a = x0 + (x1 - x0) * i / n, b = x0 + (x1 - x0) * (i + 1) / n, P = [[a, y0, z], [b, y0, z], [b, y1, z], [a, y1, z]]; if (z < 0) for (const T of [[0, 1, 2], [0, 2, 3]]) this.tri(T.map((k) => P[k]), color, 0, f); else for (const T of [[0, 2, 1], [0, 3, 2]]) this.tri(T.map((k) => P[k]), color, 0, f); }
  }
  // The shadow of a flat convex shape on the road and the pavements, its corners [x, y, z] with y over the ground.
  shadow(P: readonly (readonly number[])[]) {
    const flat = P.map(([x, y, z]) => [x + LENS_CAST[0] * y, z + LENS_CAST[1] * y]);
    for (const [z0, z1, y, color, kind] of [[-6, 6, 0, STREET_INK.road, 5], [6.3, 9, CURB_H, STREET_INK.flag, 6], [-9, -6.3, CURB_H, STREET_INK.flag, 6]]) {
      let Q = flat;
      for (const [at, sign] of [[z0, 1], [z1, -1]]) {
        const out: number[][] = [], inside = (p: number[]) => (p[1] - at) * sign;
        Q.forEach((a, i) => { const b = Q[(i + 1) % Q.length], da = inside(a), db = inside(b); if (da >= 0) out.push(a); if (da >= 0 !== db >= 0) { const t = da / (da - db); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } });
        Q = out;
      }
      for (let k = 1; k + 1 < Q.length; k++) {
        const T = [Q[0], Q[k], Q[k + 1]].map(([x, z]) => [x, y + 0.02, z]), up = (T[1][2] - T[0][2]) * (T[2][0] - T[0][0]) - (T[1][0] - T[0][0]) * (T[2][2] - T[0][2]);
        this.tri(up > 0 ? T : [T[0], T[2], T[1]], color, kind);
      }
    }
  }
  // Moves everything laid so far.
  move(f: (p: number[], n: number[]) => void) {
    const p = [0, 0, 0], n = [0, 0, 0];
    for (let i = 0; i < this.pos.length; i += 3) { for (let k = 0; k < 3; k++) { p[k] = this.pos[i + k]; n[k] = this.nrm[i + k]; } f(p, n); for (let k = 0; k < 3; k++) { this.pos[i + k] = p[k]; this.nrm[i + k] = n[k]; } }
  }
  build(mat: THREE.Material): THREE.Mesh {
    const g = new THREE.BufferGeometry(); for (const [name, A] of [["position", this.pos], ["normal", this.nrm], ["color", this.col], ["aPave", this.pave]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(A, 3));
    this.pos = []; this.nrm = []; this.col = []; this.pave = []; g.computeBoundingSphere(); return new THREE.Mesh(g, mat);
  }
}

// ---- the street ----
const LENS_FARTHER = 40, LENS_LONGEST = 48, LENS_SILL = 0.15;   // m: how much farther off than the kit's rows behind the farther ones stand; the greatest length of street in one mesh; and how far back the corner houses stand, whose window sills would reach into the junction

// The kit's tree and lamp (marvel-street.ts), with their shadows on the ground.
export function lensTree(b: Batch, g: LensGround, x: number, side: StreetSide) {
  const z = side * PLANT_LINE, h = TREE_TALL, yaw = Math.PI + side * 0.35, A = [Math.sin(yaw), Math.cos(yaw)], y0 = h * 0.29, H = h - y0, wide = (t: number) => 3.03 * Math.pow(t, 0.56) * Math.pow(1 - t, 1.2) * H * 0.33, at = (u: number, y: number) => [x + A[0] * u, y, z + A[1] * u];
  drawStreetTree(b, x, CURB_H, z, h, yaw);
  for (let i = 0; i < 9; i++) { const a = i / 9, c = (i + 1) / 9, ya = y0 + a * H, yc = y0 + c * H; g.shadow([at(-wide(a), ya), at(wide(a), ya), at(wide(c), yc), at(-wide(c), yc)]); }
  g.shadow([[x - 0.2, 0, z], [x + 0.2, 0, z], [x + 0.2, y0, z], [x - 0.2, y0, z]]);
}
export function lensLamp(b: Batch, g: LensGround, x: number, side: StreetSide) {
  const z = side * PLANT_LINE, foot = LAMP_TALL - 0.42; drawStreetLamp(b, x, CURB_H, z);
  g.shadow([[x - 0.09, 0, z], [x + 0.09, 0, z], [x + 0.09, foot, z], [x - 0.09, foot, z]]); g.shadow([[x - 0.3, foot, z], [x + 0.3, foot, z], [x + 0.45, foot + 1.1, z], [x - 0.45, foot + 1.1, z]]);
}

export interface LensPlot { mesh: THREE.Mesh; x0: number; x1: number }
export interface LensStreet { root: THREE.Group; road: THREE.Mesh; plots: LensPlot[]; lamps: number[] }
// (`starts` and `ends`: where the street of the town starts and ends, for a longer one that is a part of the town's before its show and another part after it. Its road is then in the plots.
// `end`: where the street of the town ends, for one that goes on past it while the town is not seen; `far`: whether more rows stand behind the kit's; `lots`: how far from the road's middle the ground goes.)
export interface LensStreetPlan { x0: number; x1: number; starts?: number[]; ends?: number[]; end?: number; far?: boolean; lots?: number }
// The street from x0 to x1 with its houses, the rows behind them, trees and lamps, in meshes of LENS_LONGEST m at most, and none goes across `end`, or one of `starts` or `ends`. The road is a mesh of its own.
export function* lensStreet(lens: Lens, seed: number, P: LensStreetPlan): Generator<void, LensStreet, void> {
  const root = new THREE.Group(), plots: LensPlot[] = [], lamps: number[] = [], I = STREET_INK, lots = P.lots ?? 72, within = new LensGround(), end = P.end ?? P.x1, starts = P.starts ?? [P.x0], ends = P.ends ?? [end], cuts = [...new Set([P.x0, ...starts, ...ends, P.x1])].sort((a, c) => a - c), parts: [number, number][] = [];
  const put = (mesh: THREE.Mesh | null, x0: number, x1: number) => { if (mesh) { root.add(mesh); plots.push({ mesh, x0, x1 }); } };
  for (let k = 0; k + 1 < cuts.length; k++) { const a = cuts[k], c = cuts[k + 1], n = Math.ceil((c - a) / LENS_LONGEST - 1e-6); for (let i = 0; i < n; i++) parts.push([a + (c - a) * i / n, a + (c - a) * (i + 1) / n]); }
  for (const [i, [a, c]] of parts.entries()) {
    const b = new Batch(), far = new Batch(), g = new LensGround(), paved = !P.starts && a < end ? within : g, e = ROAD_HALF - STREET_GUTTER, k = ROAD_HALF + KERB_WIDE, top = CURB_H + 0.005;
    const run = { x0: starts.includes(a) ? a + LENS_SILL : a, x1: ends.includes(c) ? c - LENS_SILL : c, seed: seed * 53 + i, ends: [starts.includes(a) ? "street" : "party", ends.includes(c) ? "street" : "party"] as const };
    paved.lay(a, -e, c, e, 0, I.road, 1);
    for (const s of [-1, 1] as const) {
      const strip = (G: LensGround, z0: number, z1: number, y: number, ink: number, kind: number) => G.lay(a, Math.min(s * z0, s * z1), c, Math.max(s * z0, s * z1), y, ink, kind);
      strip(paved, e, ROAD_HALF, 0, I.gutter, 1); strip(g, k, WALK_BACK, CURB_H, I.flag, 2); strip(g, ROAD_HALF, k, top, I.kerb, 0); g.curb(a, c, s * ROAD_HALF, -0.2, top, I.kerb); strip(g, WALK_BACK, lots, CURB_H - 0.03, I.lot, 0);
      let house = 0; for (const _ of terraceParts(b, s, run)) if (++house % 4 === 0) yield;   // (four houses to a part, so that the show is made in some forty frames)
    }
    // (A tree and a lamp in turn, as the kit plants them, all the way from the street's start, and before it where the street goes farther back.)
    for (let j = 0, x = starts[0] + PLANT_FROM - Math.ceil((starts[0] - P.x0) / PLANT_STEP) * PLANT_STEP; x < P.x1 - 2; x += PLANT_STEP / 2, j++) if (x >= a && x < c && ends.every((e) => Math.abs(x - e) > 2)) for (const s of [-1, 1] as const) if (j % 2) { lensLamp(b, g, x, s); lamps.push(x, CURB_H + LAMP_TALL, s * PLANT_LINE); } else lensTree(b, g, x, s);
    put(b.build(lens.houses, 0), a, c); yield;
    for (const s of [-1, 1] as const) { if (P.far) { const m = far.mark(); drawBackRows(far, s, { ...run, seed: run.seed + 7 }); far.transformFrom(m, { ox: 0, oz: s * LENS_FARTHER, rot: 0 }); } drawBackRows(far, s, run); }
    put(far.build(lens.houses, 0), a, c); put(g.build(lens.ground), a, c); yield;
  }
  const road = within.build(lens.ground); root.add(road);
  LAMP_SITES.set(root, lamps);
  return { root, road, plots, lamps };
}
export function lensStreetGone(S: LensStreet) { LAMP_SITES.delete(S.root); for (const { mesh } of S.plots) mesh.geometry.dispose(); S.road.geometry.dispose(); }
// Shows the plots of a street that reach from `x0` to `x1`. While the lens moves them, none is left out for lying outside the view, as it stands in the lens.
export function lensPlots(S: LensStreet, x0: number, x1: number, moved: boolean) { for (const p of S.plots) { p.mesh.visible = p.x1 > x0 && p.x0 < x1; p.mesh.frustumCulled = !moved; } }

// ---- the light ----
// The scene's lights and haze round a marvel, found from its root. The scene sets them for the hour before each frame, and a marvel changes them from there.
export interface LensAir { scene: THREE.Scene; sun: THREE.DirectionalLight; hemi: THREE.HemisphereLight }
export function lensAir(root: THREE.Object3D): LensAir | null {
  let o: THREE.Object3D = root; while (o.parent) o = o.parent;
  if (!(o instanceof THREE.Scene)) return null;
  const sun = o.children.find((c) => c instanceof THREE.DirectionalLight) as THREE.DirectionalLight | undefined, hemi = o.children.find((c) => c instanceof THREE.HemisphereLight) as THREE.HemisphereLight | undefined;
  return sun && hemi ? { scene: o, sun, hemi } : null;
}
// A look of the open plain: its sky from the horizon (`low`) up (`high`), its haze, and its sun's and its sky's light.
export interface LensLook { low: number; high: number; haze: number; sun: number; sunK: number; sky: number; ground: number; skyK: number }
export class LensLight {
  readonly low = new THREE.Color(); readonly high = new THREE.Color(); readonly haze = new THREE.Color(); readonly sun = new THREE.Color(); readonly sky = new THREE.Color(); readonly ground = new THREE.Color(); sunK = 0; skyK = 0;
  private readonly c = new THREE.Color();
  set(L: LensLook) { this.low.setHex(L.low); this.high.setHex(L.high); this.haze.setHex(L.haze); this.sun.setHex(L.sun); this.sky.setHex(L.sky); this.ground.setHex(L.ground); this.sunK = L.sunK; this.skyK = L.skyK; return this; }
  mix(L: LensLook, u: number) {
    if (u <= 0) return this; const c = this.c;
    this.low.lerp(c.setHex(L.low), u); this.high.lerp(c.setHex(L.high), u); this.haze.lerp(c.setHex(L.haze), u); this.sun.lerp(c.setHex(L.sun), u); this.sky.lerp(c.setHex(L.sky), u); this.ground.lerp(c.setHex(L.ground), u);
    this.sunK += (L.sunK - this.sunK) * u; this.skyK += (L.skyK - this.skyK) * u; return this;
  }
}
// Brings the scene's own light over to `to` by `k` (0 to 1), its sun to the direction `L`. The light that the sun lays on the ground goes evenly from one to the other, however high it stands on the way.
const lensToSun = new THREE.Vector3(), lensWant = new THREE.Vector3();
export function lensLightTo(air: LensAir, to: LensLight, L: THREE.Vector3, k: number) {
  if (k <= 0) return;
  const { sun, hemi } = air, d = lensToSun.copy(sun.position).sub(sun.target.position), far = d.length() || 1; d.divideScalar(far);
  const down = sun.intensity * d.y, want = lensWant.copy(L).normalize(); d.lerp(want, k).normalize(); const y = Math.max(0.05, d.y);
  sun.position.copy(sun.target.position).addScaledVector(d, far); sun.color.lerp(to.sun, k); sun.intensity = (down + (to.sunK * want.y - down) * k) / y;
  hemi.color.lerp(to.sky, k); hemi.groundColor.lerp(to.ground, k); hemi.intensity += (to.skyK - hemi.intensity) * k;
}

// A dome of sky round the camera, which comes in over whatever the scene draws behind the town. It holds the sun or the moon as a disc.
// It also sets the haze's colour as it is drawn, first of all that is, since the scene may set its haze after the marvel's frame.
export class LensDome {
  readonly mesh: THREE.Mesh; readonly haze = new THREE.Color(); private k = 0; private fresh = false;
  readonly disc = { value: new THREE.Vector4(1, 0, 0, 0) };   // (its direction, and how strongly it shows)
  readonly discInk = { value: new THREE.Color(0xfff6da) }; readonly discSize = { value: 62 / 1300 };   // (rad)
  private readonly low = { value: new THREE.Color() }; private readonly high = { value: new THREE.Color() }; private readonly alpha = { value: 0 };
  private readonly stars: THREE.Points;
  constructor(readonly root: THREE.Object3D) {
    const m = this.mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor,
      uniforms: { uLow: this.low, uHigh: this.high, uAlpha: this.alpha, uDisc: this.disc, uDiscInk: this.discInk, uDiscSize: this.discSize },
      vertexShader: "varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * vec4(mat3(modelViewMatrix) * position * 10.0, 1.0); }",
      fragmentShader: `varying vec3 vDir; uniform vec3 uLow, uHigh, uDiscInk; uniform vec4 uDisc; uniform float uAlpha, uDiscSize;
void main() { vec3 d = normalize(vDir); float off = 2.0 * asin(clamp(0.5 * distance(d, uDisc.xyz), 0.0, 1.0)), edge = max(fwidth(off), 1e-4);
gl_FragColor = vec4(mix(mix(uLow, uHigh, pow(clamp(d.y / 0.7, 0.0, 1.0), 0.7)), uDiscInk, uDisc.w * (1.0 - smoothstep(uDiscSize - edge, uDiscSize + edge, off))), uAlpha);
#include <colorspace_fragment>
}` }));
    m.frustumCulled = false; m.renderOrder = -9; root.add(m);
    m.onBeforeRender = (_r, scene) => { const fog = (scene as THREE.Scene).fog; if (fog && this.fresh) { fog.color.lerp(this.haze, this.k); this.fresh = false; } };
    const at: number[] = [], rnd = (i: number) => { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
    for (let i = 0; i < 110; i++) { const a = (rnd(i) - 0.5) * 2.6, h = 0.05 + 0.75 * rnd(i + 200) ** 1.4; at.push(100 * Math.cos(h) * Math.cos(a), 100 * Math.sin(h), 100 * Math.cos(h) * Math.sin(a)); }
    const s = this.stars = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(at, 3)), new THREE.PointsMaterial({ color: 0xbfd0ff, size: 1, sizeAttenuation: false, depthTest: false, depthWrite: false, fog: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor }));
    s.frustumCulled = false; s.renderOrder = -8; root.add(s);
  }
  // `k` is how far the dome is in (0 to 1), and `stars` how bright its stars are. A star drawn before what is solid stands behind it.
  frame(eye: THREE.Vector3, to: LensLight, k: number, stars = 0) {
    this.mesh.visible = k > 0; this.k = k; this.fresh = true; this.haze.copy(to.haze); this.low.value.copy(to.low); this.high.value.copy(to.high); this.alpha.value = k;
    this.mesh.position.copy(eye); this.stars.position.copy(eye); this.stars.visible = k * stars > 0.01; (this.stars.material as THREE.PointsMaterial).opacity = 0.8 * k * stars;
  }
  dispose() { for (const m of [this.mesh, this.stars]) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } }
}
// How dark the street's shadows are under this sky.
export const lensShade = (s: MarvelSky) => (1 - s.night) * (1 - 0.75 * Math.max(s.wet, s.snow));
