// What the four marvels that change the shape of a street share (marvel-plain.ts, marvel-sun.ts, marvel-rolling.ts and marvel-upright.ts): the lens, which
// moves the vertices of a street as they are drawn, the street that it moves, and the light round them.
//
// The street belongs to the marvel, so nothing of the town needs the lens. All of it is in the marvel's frame (marvels.ts), and each mesh of it lies at the
// marvel's root with no turn or place of its own. A lamp's pool of light stays where the lamp stood before the lens moved it.
import * as THREE from "three@0.187.0";
import type { Building } from "../streetbuild.ts";
import type { MarvelMats, MarvelSky } from "./marvel-show.ts";
import { LAMP_SITES } from "../atmosphere.ts";
import { Batch } from "../geom.ts";
import { CURB_H } from "../grid.ts";
import { mulberry32 } from "../rng.ts";
import { drawDesign } from "../streetbuild.ts";
import { ENTRY } from "../streetdoors.ts";
import { frontPt } from "../shapes.ts";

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
const lensApply = (when: string) => `
  if (uLensA.x > 0.5 && ${when}) {
    vec3 lensP = transformed, lensN = objectNormal; lensBend(lensP, lensN);
    mvPosition = modelViewMatrix * vec4(lensP, 1.0); gl_Position = projectionMatrix * mvPosition; vViewPosition = -mvPosition.xyz; vNormal = normalize(normalMatrix * lensN);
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
function lensPaving(): THREE.DataTexture {
  const N = 256, D = new Uint8Array(N * N * 4), noise = (a: number, b: number) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
  const course = (i: number, j: number, rows: number, n: number, spread: number) => {
    const row = Math.floor(j / N * rows), u = i / N * n + (row % 2) / 2, fj = (j / N * rows - row) * N / rows, fi = (u - Math.floor(u)) * N / n;
    return fj < 3 || fi < 3 ? 113 : 255 * ((255 - spread * noise(row + 3, Math.floor(u) % n + 7)) / 255) ** 2.2;
  };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const o = (j * N + i) * 4; D[o] = course(i, j, 12, 8, 46); D[o + 1] = course(i, j, 4, 4, 34); D[o + 2] = 0; D[o + 3] = 255; }
  const t = new THREE.DataTexture(D, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}
export class Lens {
  readonly houses: THREE.MeshLambertMaterial;   // the facades' material, and everything else that stands in the street
  readonly ground: THREE.MeshLambertMaterial;   // the paving's (LensGround)
  readonly shade = { value: 1 };                // how dark the shadows on the ground are, 0 to 1
  private readonly a = { value: new THREE.Vector4() }; private readonly b = { value: new THREE.Vector4() }; private readonly paving = { value: lensPaving() };
  constructor(mats: MarvelMats) {
    const bend = (s: THREE.WebGLProgramParametersWithUniforms, when = "true") => {
      s.uniforms.uLensA = this.a; s.uniforms.uLensB = this.b;
      s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\n${LENS_GLSL}`).replace(/\}\s*$/, lensApply(when));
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
  // The street curls up from `at` on, on radius `r`. `low` is how far its roofs are kept under the middle of the curl (0 to 1).
  roll(at: number, r: number, low: number) { this.a.value.set(3, at, r, low); }
  dispose() { this.houses.dispose(); this.ground.dispose(); this.paving.value.dispose(); }
}

// ---- the ground ----
const LENS_SETTS = 6, LENS_FLAGS = 5.4;   // m: how much of the road and of the pavement the picture covers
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
    for (const [z0, z1, y, color, kind] of [[-6, 6, 0, LENS_INK.road, 5], [6.3, 9, CURB_H, LENS_INK.flag, 6], [-9, -6.3, CURB_H, LENS_INK.flag, 6]]) {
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
export const LENS_INK = { road: 0x6b6b69, gutter: 0x535351, flag: 0xb0ab9b, kerb: 0xc0baa9, lot: 0x6d6b5a, iron: 0x2b3034, glass: 0xd8d2bc, leaf: 0x6f7d5a, leafDark: 0x5c6a4c, rim: 0x87906c, bark: 0x55483a, soil: 0x54483a };
const LENS_WALLS: [Building["mat"], number][] = [["brick", 0x8d6a5e], ["stucco", 0xb0a898], ["stucco", 0xcfc4ac], ["stucco", 0x7f8a94], ["stucco", 0xb59a68], ["brick", 0x63504a]];
const LENS_DOORS = [0x26362f, 0x5a2a28, 0x2f333a], LENS_ROOFS = [0x43484f, 0x4b5057, 0x3e4147], LENS_TRIM = 0xe0d9c8;
// The houses of a row, [type, storeys, width]: ordinary ones of the Rows. No two neighbours are alike.
const LENS_HOUSES: [string, number, number][] = [["plainterrace", 2, 6.6], ["lowhouse", 2, 6.2], ["leadmansard", 2, 6.8], ["lowhouse", 2, 6], ["crowstepgable", 2, 6.4], ["plainterrace", 2, 6.2], ["orielhouse", 3, 6.6], ["lowhouse", 2, 6.4]];
const LENS_BACKS = [32, 45, 59, 72], LENS_ROWS = 3;   // m from the road's middle: the fronts of the rows behind, and how many a street has
const LENS_FRONT = 9.4;            // m from the road's middle: the fronts of the street's own houses
const LENS_LAMP_Y = 4.7;           // m: a lantern's middle over the pavement
const LENS_PLOT = 48;              // m: the length of street in one mesh

// Draws a house with the middle of its front at (x, z), its front turned towards the road's middle (`in`) or away from it.
export function lensHouse(b: Batch, rnd: () => number, type: string, floors: number, w: number, x: number, z: number, way: 1 | -1, ends: Building["flank"] = ["party", "party"]) {
  const wall = LENS_WALLS[Math.floor(rnd() * LENS_WALLS.length)], model = Math.floor(rnd() * 1000), m = b.mark(), plain = type === "backrow";
  const B: Building = { side: 0, a0: -w / 2, a1: w / 2, n0: 0, d: 9.6, type, year: 1910, floors, model, mat: wall[0], wall: wall[1], trim: LENS_TRIM, accent: LENS_DOORS[Math.floor(rnd() * 3)], roof: LENS_ROOFS[Math.floor(rnd() * 3)],
    door: w * 0.25, flank: way > 0 ? ends : [ends[1], ends[0]], shop: 0, done: [], entry: plain ? undefined : rnd() < 0.6 ? [ENTRY.recess, 3, 2, 0.7] : [ENTRY.stoop, 2, 1, 0.35] };
  drawDesign(B, new Batch(), b, mulberry32(model));
  // (A drawer puts the middle of the front at its own frame's `frontPt`, facing -z.)
  const [u, v] = frontPt(0, 0, 0); b.transformFrom(m, way > 0 ? { ox: x - u, oz: z - v, rot: 0 } : { ox: x + u, oz: z + v, rot: Math.PI }); b.liftFrom(m, CURB_H);
}
// A tree: a leaf on its stalk, `h` high, which faces back along the road.
export function lensTree(b: Batch, g: LensGround, x: number, z: number, h: number, turn = 0.35) {
  const s = Math.sign(z), I = LENS_INK, N = [-Math.cos(turn), -s * Math.sin(turn)], A = [-N[1], N[0]], T = 0.34, y0 = h * 0.29, H = h - y0, half = H * 0.33, wide = (t: number) => 3.03 * Math.pow(t, 0.56) * Math.pow(1 - t, 1.2) * half;
  const at = (u: number, y: number, d: number) => { const e = d - 0.2 * Math.abs(u); return [x + A[0] * u + N[0] * e, y + CURB_H, z + A[1] * u + N[1] * e]; };
  const four = (p: number[], q: number[], r: number[], t: number[], ink: number, f: [number, number, number]) => { b.tri(p[0], p[1], p[2], q[0], q[1], q[2], r[0], r[1], r[2], ink, f); b.tri(p[0], p[1], p[2], r[0], r[1], r[2], t[0], t[1], t[2], ink, f); };
  const n = 9, front: [number, number, number] = [N[0], 0, N[1]], back: [number, number, number] = [-N[0], 0, -N[1]];
  for (let i = 0; i < n; i++) {
    const a = i / n, c = (i + 1) / n, ya = y0 + a * H, yc = y0 + c * H, ua = wide(a), uc = wide(c);
    for (const k of [-1, 1]) {
      const ink = k === 1 ? I.leaf : I.leafDark;
      four(at(0, ya, T / 2), at(k * ua, ya, T / 2), at(k * uc, yc, T / 2), at(0, yc, T / 2), ink, front); four(at(0, ya, -T / 2), at(k * ua, ya, -T / 2), at(k * uc, yc, -T / 2), at(0, yc, -T / 2), ink, back);
      four(at(k * ua, ya, T / 2), at(k * ua, ya, -T / 2), at(k * uc, yc, -T / 2), at(k * uc, yc, T / 2), I.rim, [A[0] * k, a < 0.4 ? -0.6 : 0.6, A[1] * k]);
    }
    g.shadow([at(-ua, ya - CURB_H, 0), at(ua, ya - CURB_H, 0), at(uc, yc - CURB_H, 0), at(-uc, yc - CURB_H, 0)]);
  }
  for (const [d, f] of [[T / 2 + 0.05, front], [-T / 2 - 0.05, back]] as [number, [number, number, number]][]) {
    const w = 0.21 * h / 7;
    for (const k of [-1, 1]) four(at(0, y0, d), at(k * w * 0.9, y0, d), at(k * 0.03, y0 + H * 0.96, d), at(0, y0 + H * 0.96, d), I.bark, f);
    for (let i = 0; i < 5; i++) for (const k of [-1, 1]) { const a = 0.09 + i * 0.155, c = Math.min(0.95, a + 0.2 - i * 0.012), u = wide(c) * 0.9, v = w * (1 - i * 0.1); four(at(0, y0 + a * H - v / 2, d), at(k * u, y0 + c * H - v * 0.2, d), at(k * u, y0 + c * H + v * 0.2, d), at(0, y0 + a * H + v / 2, d), I.bark, f); }
  }
  b.lathe("lensTrunk", [[1, 0], [0.62, 0.12], [0.5, 0.5], [0.46, 1]], x, CURB_H, z, 0.36 * h / 7, y0 + 0.25, I.bark, 8);
  g.shadow([[x - 0.2, 0, z], [x + 0.2, 0, z], [x + 0.2, y0, z], [x - 0.2, y0, z]]); b.box(x, CURB_H + 0.02, z, 1.2, 0.06, 1.2, I.soil);
}
export function lensLamp(b: Batch, g: LensGround, x: number, z: number) {
  const I = LENS_INK, y = CURB_H, top = LENS_LAMP_Y, r0 = 0.25, r1 = 0.4, h = 0.8, g0 = top - 0.42;
  b.lathe("lensLamp", [[1, 0], [1, 0.05], [0.62, 0.07], [0.62, 0.2], [0.8, 0.22], [0.36, 0.26], [0.3, 0.9], [0.5, 0.93], [0.3, 0.96], [0.5, 1]], x, y, z, 0.24, top - 0.45, I.iron, 7);
  b.box(x, y + top - 0.85, z, 0.07, 0.07, 1.0, I.iron);
  b.aux.set(0, 0, -2); b.lathe("lensGlass", [[r0 / r1, 0], [1, 1]], x, y + g0, z, r1 * Math.SQRT2 * 0.97, h, I.glass, 4, Math.PI / 4); b.aux.set(0, 0, -1);
  for (const [i, k] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.skin([[x + i * r0, y + g0, z + k * r0], [x + i * r1, y + g0 + h, z + k * r1]], () => 0.045, () => I.iron, 4);
  b.box(x, y + g0, z, 0.6, 0.08, 0.6, I.iron); b.box(x, y + g0 + h, z, 0.96, 0.08, 0.96, I.iron); b.cone(x, y + g0 + h + 0.2, z, 0.64, 0.34, I.iron, 4, 0, Math.PI / 4);
  g.shadow([[x - 0.09, 0, z], [x + 0.09, 0, z], [x + 0.09, g0, z], [x - 0.09, g0, z]]); g.shadow([[x - 0.3, g0, z], [x + 0.3, g0, z], [x + 0.45, g0 + h + 0.3, z], [x - 0.45, g0 + h + 0.3, z]]);
}

export interface LensPlot { mesh: THREE.Mesh; x0: number; x1: number }
export interface LensStreet { root: THREE.Group; road: THREE.Mesh; plots: LensPlot[]; lamps: number[] }
export interface LensStreetPlan { x0: number; x1: number; backs?: number; trees?: boolean; lots?: number }   // (`backs`: how many rows stand behind each side; `lots`: how far from the road's middle the ground goes)
// The street from x0 to x1 with its houses, the rows behind them, trees and lamps, in meshes LENS_PLOT m long. The road is a mesh of its own.
export function* lensStreet(lens: Lens, seed: number, P: LensStreetPlan): Generator<void, LensStreet, void> {
  const root = new THREE.Group(), rnd = mulberry32(seed * 7919 + 13), plots: LensPlot[] = [], lamps: number[] = [], I = LENS_INK, K = 0.3, backs = P.backs ?? LENS_ROWS, lots = P.lots ?? 72, long = P.x1 - P.x0, n = Math.max(1, Math.round(long / LENS_PLOT)), step = long / n;
  const put = (mesh: THREE.Mesh | null, x0: number, x1: number) => { if (mesh) { root.add(mesh); plots.push({ mesh, x0, x1 }); } };
  // (Each row goes along the whole street, and a house belongs to the plot that its middle is in.)
  const row = (list: [string, number, number][]) => { const out: [string, number, number, number][] = []; let x = P.x0, i = Math.floor(rnd() * list.length); while (x < P.x1 - 0.5) { const [type, floors, w] = list[i++ % list.length], left = P.x1 - x, wide = left < w * 1.6 ? left : w; if (wide > 8.4) { out.push([type, floors, wide / 2, x + wide / 4], [list[i % list.length][0], floors, wide / 2, x + wide * 0.75]); break; } out.push([type, floors, wide, x + wide / 2]); x += wide; } return out; };
  const shuffled = () => { const L = [...LENS_HOUSES]; for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; } return L; };
  const fronts = [-1, 1].map(() => row(shuffled())), behind = LENS_BACKS.slice(0, backs).flatMap((z, r) => [-1, 1].map((side) => ({ z: z * side, way: (r % 2 ? side : -side) as 1 | -1, list: row([["backrow", 2, 6.8], ["backrow", 3, 6.4], ["backrow", 2, 6]]) })));
  const paved = new LensGround(), things: { x: number; z: number; lamp: boolean }[] = [];
  for (let x = P.x0 + 5, i = 0; x < P.x1 - 3; x += 10, i++) for (const s of [-1, 1]) things.push({ x, z: s * 6.75, lamp: (i + (s > 0 ? 1 : 0)) % 2 === 0 });
  for (let i = 0; i < n; i++) {
    const a = P.x0 + i * step, c = a + step, within = (x: number) => x >= a && x < c, b = new Batch(), far = new Batch(), g = new LensGround();
    paved.lay(a, -5.55, c, 5.55, 0, I.road, 1); for (const s of [-1, 1]) { paved.lay(a, s < 0 ? -6 : 5.55, c, s < 0 ? -5.55 : 6, 0, I.gutter, 1); g.lay(a, s < 0 ? -9.6 : 6 + K, c, s < 0 ? -6 - K : 9.6, CURB_H, I.flag, 2); g.lay(a, s < 0 ? -6 - K : 6, c, s < 0 ? -6 : 6 + K, CURB_H + 0.005, I.kerb, 0); g.curb(a, c, s * 6, -0.2, CURB_H + 0.005, I.kerb); g.lay(a, s < 0 ? -lots : 9.6, c, s < 0 ? -9.6 : lots, CURB_H - 0.03, I.lot, 0); }
    for (const [k, list] of fronts.entries()) for (const [type, floors, w, x] of list) if (within(x)) lensHouse(b, rnd, type, floors, w, x, (k ? 1 : -1) * LENS_FRONT, k ? 1 : -1);
    if (P.trees !== false) for (const q of things) if (within(q.x)) { if (q.lamp) { lensLamp(b, g, q.x, q.z); lamps.push(q.x, CURB_H + LENS_LAMP_Y, q.z); } else lensTree(b, g, q.x, q.z, 7); }
    put(b.build(lens.houses, 0), a, c); yield;
    for (const R of behind) for (const [type, floors, w, x] of R.list) if (within(x)) lensHouse(far, rnd, type, floors, w, x, R.z, R.way);
    put(far.build(lens.houses, 0), a, c); put(g.build(lens.ground), a, c); yield;
  }
  const road = paved.build(lens.ground); root.add(road);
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
