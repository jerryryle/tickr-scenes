// Clay: finished models from the clay asset (tools/claypack.ts), placed by recipes and merged into a mesh for each
// chunk, and the clay finish that any of the scene's materials can take.
//
// 1. A recipe's drawer places a model with placeClay, in the frame being drawn in, as it would draw into a batch.
// 2. clayMeshes merges a tile's models into a mesh for each half of it, a few models at a time. A mesh holds each
//    model twice, near and far, and draws one of the two by how far off the half is.
// 3. applyClay chains the finish onto a material: finger marks, light that soaks a little way in, deeper shade and a
//    pale bloom where light skims an edge. The scene's own lights, fog, lamplight, cut-away and spotlight are
//    patches on the same material, so clay has them all.
// 4. Materials that every town shares, such as the trucks', take the finish gated (applyClay's `gated`): they are drawn
//    with it only while Kneadham's land is near (clayReach), so that no other town pays for it.
import * as THREE from "three@0.187.0";
import { PACKED_CLAY } from "../build/world/clay-packed.ts";
import { PLACED, frameY, toTile } from "./placed.ts";
import { BATCH, materialSpeck } from "./geom.ts";
import type { Batch, BatchModel } from "./geom.ts";
import { NIGHT_GLOW } from "./nightlight.ts";

// ---- the models ---------------------------------------------------------------------------------
// A model at one distance: its counts, the length that its 16-bit positions are shares of, and where each list starts.
interface PackedClayLod { verts: number; tris: number; scale: number; pos: number; nrm: number; col: number; idx: number }
// A building's front door, on the plane of its wall (x and z of its middle, how wide and high it is, and the colours of its
// leaf and frame), and `body`, a box about the model's foot that its walls surely fill.
export interface ClayFront { x: number; z: number; w: number; h: number; panel: number; frame: number }
interface PackedClayModel { size: number[]; lods: PackedClayLod[]; front?: ClayFront; body?: number[]; parts?: Record<string, number[]> }   // (parts: where each moving part of a vehicle turns, whose model is `<name>.<part>`)
export interface PackedClay { asset: string; file: string; models: Record<string, PackedClayModel> }
interface ClayLod { verts: number; tris: number; k: number; pos: Int16Array; nrm: Int8Array; col: Uint8Array; idx: Uint16Array }

export const CLAY_M = 5;   // m to a model's unit
// (The scene is given the asset's bytes when it starts: main.ts. A test or a tool, run in Node with no assets, reads the
// file that the packer wrote, as worlddata.ts does the world's.)
let clayModels: Map<string, ClayLod[]> | null = null;
function clayLods(name: string): ClayLod[] {
  if (!clayModels) {
    const fs = (globalThis as any).process?.getBuiltinModule?.("node:fs");
    if (!fs) throw new Error(`no clay asset ${PACKED_CLAY.asset}: main.ts gives it when the scene starts`);
    useClay(new Uint8Array(fs.readFileSync(PACKED_CLAY.file)));
  }
  const l = clayModels!.get(name);
  if (!l) throw new Error(`no clay model is called ${name}`);
  return l;
}
export function useClay(bytes: Uint8Array) {
  const b = new Uint8Array(bytes).buffer;   // (a copy from offset 0, since the lists need their alignment)
  clayModels = new Map(Object.entries(PACKED_CLAY.models).map(([name, m]) => [name, m.lods.map((l) => ({
    verts: l.verts, tris: l.tris, k: (l.scale / 32767) * CLAY_M,
    pos: new Int16Array(b, l.pos, l.verts * 4), nrm: new Int8Array(b, l.nrm, l.verts * 4), col: new Uint8Array(b, l.col, l.verts * 4), idx: new Uint16Array(b, l.idx, l.tris * 3),
  }))]));
}

// What is known of a model besides its shape: its size, its front door and its body, all in its own units.
export function clayFacts(name: string): PackedClayModel { const m = PACKED_CLAY.models[name]; if (!m) throw new Error(`no clay model is called ${name}`); return m; }
// A model as a batch's (geom.ts Batch.stamp), for what is drawn through one: goods and vehicles. `turn` turns it round y,
// and `lampTag` is the tag that its glowing faces take (atmosphere.ts applyLampGlow).
export function clayModel(name: string, level = 0, turn = 0, lampTag = -3): BatchModel {
  const l = clayLods(name)[level];
  const n = l.tris * 3, pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), col = new Float32Array(n * 3), aux = new Float32Array(n * 3), c = Math.cos(turn), s = Math.sin(turn);
  for (let i = 0; i < n; i++) {
    const a = l.idx[i] * 4, o = i * 3, x = l.pos[a] * l.k, z = l.pos[a + 2] * l.k, nx = l.nrm[a] / 127, nz = l.nrm[a + 2] / 127;
    pos[o] = c * x + s * z; pos[o + 1] = l.pos[a + 1] * l.k; pos[o + 2] = c * z - s * x;
    nrm[o] = c * nx + s * nz; nrm[o + 1] = l.nrm[a + 1] / 127; nrm[o + 2] = c * nz - s * nx;
    const [cr, cg, cb] = [l.col[a] / 255, l.col[a + 1] / 255, l.col[a + 2] / 255], paint = Math.min(cr, cg, cb) > 0.93;
    col[o] = paint ? 1 : cr; col[o + 1] = paint ? 1 : cg; col[o + 2] = paint ? 1 : cb;   // (White is the paint, which takes a vehicle's tint.)
    aux[o + 2] = l.col[a + 3] <= 229 ? -1 : cg < 0.2 ? -4 : lampTag;   // (A red lamp is a tail lamp: atmosphere.ts applyLampGlow.)
  }
  return { pos, nrm, col, aux, count: n };
}
const clayStamps = new Map<string, BatchModel>();
export function stampClay(b: Batch, name: string, x: number, y: number, z: number, yaw = 0, level = 0, paint = 0xffffff) {
  if (BATCH.dry) return;
  const key = `${name}/${level}`; let m = clayStamps.get(key);
  if (!m) clayStamps.set(key, m = clayModel(name, level));
  b.stamp(m, x, y, z, yaw, paint);
}

// ---- placing and merging --------------------------------------------------------------------------
export interface ClayItem { lods: ClayLod[]; x: number; y: number; z: number; rot: number; sx: number; sy: number; sz: number; hue: number }
// The models placed in the tile being drawn (city.ts tileParts empties it, setAside keeps it over a pause).
export const CLAY = { items: [] as ClayItem[] };
// Places a model with its foot at (x, y, z) in the recipe's frame, turned by `rot` and stretched by `s` along its own
// axes. `hue` turns its colours round the colour wheel (radians): creams and greys hardly change.
export function placeClay(name: string, x: number, y: number, z: number, rot: number, s: number | readonly [number, number, number] = 1, hue = 0) {
  if (BATCH.dry) return;
  const lods = clayLods(name);
  const [tx, tz] = toTile(x, z), [sx, sy, sz] = typeof s === "number" ? [s, s, s] : s;
  let r = rot; for (const f of PLACED.frames) r += f.rot;
  CLAY.items.push({ lods, x: tx, y: y + frameY(), z: tz, rot: r, sx, sy, sz, hue });
}

// m from the eye to a half's nearest part: past `near` it draws the far models, and past `small` it leaves out whatever is
// less than CLAY_SMALL m tall, which is then smaller than a pixel or two.
export const CLAY_FAR = { near: 70, small: 170 };
const CLAY_SMALL = 3;
const CLAY_VERTS = 6000;   // merged between one pause and the next
// The tile's models as a mesh for each half of the ground they stand on, cut across its longer side, pausing every
// CLAY_VERTS vertices. (Two, since a draw call costs the board more than the triangles that smaller meshes would save.)
export function* clayMeshes(items: readonly ClayItem[], material: THREE.Material): Generator<void, THREE.Mesh[], void> {
  const out: THREE.Mesh[] = [];
  for (const half of clayCut(items)) if (half.length) out.push(yield* claySteps(clayCut(half), material));
  return out;
}
function clayCut(items: readonly ClayItem[]): [ClayItem[], ClayItem[]] {
  const span = (v: number[]) => [Math.min(...v), Math.max(...v)], X = span(items.map((i) => i.x)), Z = span(items.map((i) => i.z)), wide = X[1] - X[0] > Z[1] - Z[0], mid = wide ? (X[0] + X[1]) / 2 : (Z[0] + Z[1]) / 2;
  const past = (i: ClayItem) => (wide ? i.x : i.z) > mid;
  return [items.filter((i) => !past(i)), items.filter(past)];
}
// A mesh of two quarters, A and B, each drawn near, far or not at all. One draw is one stretch of the index list, so the
// list runs A near, B near, A far, B far, and A near again: any two choices stand side by side in it. The far models under
// CLAY_SMALL m are at the outer ends of the far stretch, where it can stop short of them.
function* claySteps(quarters: [ClayItem[], ClayItem[]], material: THREE.Material): Generator<void, THREE.Mesh, void> {
  const small = ({ lods: [l], sy }: ClayItem) => l.k * 32767 * sy < CLAY_SMALL, [A, B] = quarters, As = A.filter(small), Ab = A.filter((i) => !small(i)), Bs = B.filter(small), Bb = B.filter((i) => !small(i));
  const runs: [readonly ClayItem[], number, number][] = [[A, 0, 0], [B, 0, 1], [As, 1, 0], [Ab, 1, 0], [Bb, 1, 1], [Bs, 1, 1]], tris = (l: readonly ClayItem[], level: number) => l.reduce((n, i) => n + i.lods[level].tris * 3, 0);
  let nv = 0, ni = tris(A, 0);
  for (const [l, level] of runs) for (const { lods } of l) { nv += lods[level].verts; ni += lods[level].tris * 3; }
  const p = new Float32Array(nv * 3), n = new Int8Array(nv * 4), c = new Uint8Array(nv * 4), idx = new Uint32Array(ni), at = [0], boxes = [new THREE.Box3(), new THREE.Box3()], v = new THREE.Vector3();   // (at: where each run starts)
  let v0 = 0, i0 = 0, since = 0;
  for (const [l, level, quarter] of runs) {
    for (const { lods, x, y, z, rot, sx, sy, sz, hue } of l) {
      const { verts, tris: nt, k, pos, nrm, col, idx: ix } = lods[level], cs = Math.cos(rot), sn = Math.sin(rot);
      // (Turning a colour's hue is turning it round the grey axis: this matrix's three different entries.)
      const ch = Math.cos(hue), w = (1 - ch) / 3, q = Math.sin(hue) / Math.sqrt(3), h0 = ch + w, h1 = w - q, h2 = w + q;
      for (let i = 0; i < verts; i++) {
        const a = i * 4, o = (v0 + i) * 3, t = (v0 + i) * 4, px = pos[a] * k * sx, pz = pos[a + 2] * k * sz;
        p[o] = x + cs * px + sn * pz; p[o + 1] = y + pos[a + 1] * k * sy; p[o + 2] = z - sn * px + cs * pz; boxes[quarter].expandByPoint(v.set(p[o], p[o + 1], p[o + 2]));
        let nx = nrm[a] / sx, ny = nrm[a + 1] / sy, nz = nrm[a + 2] / sz; const l = 127 / (Math.hypot(nx, ny, nz) || 1); nx *= l; ny *= l; nz *= l;
        n[t] = cs * nx + sn * nz; n[t + 1] = ny; n[t + 2] = -sn * nx + cs * nz;
        const R = col[a], G = col[a + 1], B = col[a + 2], glow = col[a + 3];
        if (hue && !glow) { c[t] = clayByte(h0 * R + h1 * G + h2 * B); c[t + 1] = clayByte(h2 * R + h0 * G + h1 * B); c[t + 2] = clayByte(h1 * R + h2 * G + h0 * B); } else { c[t] = R; c[t + 1] = G; c[t + 2] = B; }
        c[t + 3] = glow;
      }
      for (let i = 0; i < nt * 3; i++) idx[i0 + i] = ix[i] + v0;
      v0 += verts; i0 += nt * 3;
      if ((since += verts) >= CLAY_VERTS) { since = 0; yield; }
    }
    at.push(i0);
  }
  idx.copyWithin(i0, 0, at[1]);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(p, 3)); g.setAttribute("normal", new THREE.BufferAttribute(n, 4, true)); g.setAttribute("color", new THREE.BufferAttribute(c, 4, true));
  g.setIndex(new THREE.BufferAttribute(nv < 65536 ? new Uint16Array(idx) : idx, 1));
  g.computeBoundingSphere(); g.computeBoundingBox();
  const mesh = new THREE.Mesh(g, material), eye = new THREE.Vector3(), M = new THREE.Matrix4(), view = new THREE.Frustum();
  mesh.onBeforeRender = (_r, _s, camera) => {
    mesh.worldToLocal(eye.setFromMatrixPosition(camera.matrixWorld));
    view.setFromProjectionMatrix(M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(mesh.matrixWorld));
    // (How each quarter is drawn: 0 near, 1 far, 2 far without its small models, -1 not at all.)
    const [a, b] = boxes.map((box) => { const d = view.intersectsBox(box) ? box.distanceToPoint(eye) : -1; return d < 0 ? -1 : d <= CLAY_FAR.near ? 0 : d <= CLAY_FAR.small ? 1 : 2; });
    const aFar = at[a === 2 ? 3 : 2], bFar = at[b === 2 ? 5 : 6];   // (where A's far models start, and where B's end)
    const [from, to] = a < 0 ? (b < 0 ? [0, 0] : b ? [at[4], bFar] : [at[1], at[2]]) : a ? (b < 0 ? [aFar, at[4]] : b ? [aFar, bFar] : [at[1], at[4]]) : b < 0 ? [0, at[1]] : b ? [at[4], ni] : [0, at[2]];
    g.setDrawRange(from, to - from);
  };
  return mesh;
}
const clayByte = (v: number) => (v < 0 ? 0 : v > 255 ? 255 : v);

// ---- the finish -----------------------------------------------------------------------------------
// The marks of fingers, one tile that repeats: broad thumb presses that meet in soft ridges, over slow lumps. Red and
// green hold the slope and blue the height, all about a half. Its mipmaps average the slopes, so the marks fade out
// with distance and never shimmer.
let clayTile: THREE.DataTexture | null = null;
function clayMarks(N = 128) {
  if (clayTile) return clayTile;
  const h = new Float32Array(N * N), T = Math.PI * 2; let seed = 4711;
  const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = (x / N) * T, v = (y / N) * T;
    h[y * N + x] = 0.22 * Math.sin(2 * u + 1.3 * Math.sin(v)) * Math.sin(3 * v + Math.sin(2 * u)) + 0.12 * Math.sin(5 * v + 1.5 * Math.sin(3 * u + 1)) * Math.sin(3 * u - v);
  }
  for (let k = 0; k < 26; k++) {
    const cx = Math.floor(r() * N), cy = Math.floor(r() * N), a = r() * T, rad = (0.09 + r() * 0.09) * N, deep = 0.5 + r() * 0.6, ca = Math.cos(a), sa = Math.sin(a), R = Math.ceil(rad * 2.2);
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
      const p = (i * ca + j * sa) / (rad * 1.35), q = (j * ca - i * sa) / rad, d = p * p + q * q;
      h[((cy + j) & (N - 1)) * N + ((cx + i) & (N - 1))] += deep * (0.42 * Math.exp(-((d - 1.35) ** 2) * 2.2) - Math.exp(-d * d * 1.1));   // (a cup with a soft rim)
    }
  }
  const px = new Uint8Array(N * N * 4), at = (x: number, y: number) => h[(y & (N - 1)) * N + (x & (N - 1))], b = (v: number) => clayByte(Math.round(127.5 + v * 127.5));
  let mean = 0; for (const v of h) mean += v / h.length;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) px.set([b((at(x + 1, y) - at(x - 1, y)) * 2.2), b((at(x, y + 1) - at(x, y - 1)) * 2.2), b((at(x, y) - mean) * 0.5), 255], (y * N + x) * 4);
  clayTile = new THREE.DataTexture(px, N, N); clayTile.wrapS = clayTile.wrapT = THREE.RepeatWrapping; clayTile.magFilter = THREE.LinearFilter; clayTile.minFilter = THREE.LinearMipmapLinearFilter; clayTile.generateMipmaps = true; clayTile.needsUpdate = true;
  return clayTile;
}

// The finish's strengths: the marks' slope and tone, how deep the shade is, and the bloom at a skimmed edge.
const CLAY_RELIEF = "0.9", CLAY_TINT = "0.35", CLAY_DEEP = "0.3", CLAY_BLOOM = "0.45", CLAY_MARK_SIZE = (0.55 / CLAY_M).toFixed(3);
// `glows`: a model's own mesh, whose colour has an alpha that says what is lit from inside after dark.
// `gated`: a material that every town shares, which has the finish, by CLAY_REACH, only in the program that clayGate turns on.
// How deep snow lies on the town's clay, 0 to 1: it settles on whatever faces up.
export const CLAY_SNOW = { value: 0 };
export function applyClay(m: THREE.Material, glows = false, gated = false, snows = false) {
  if (gated) clayGated.push(m);
  const by = gated ? " * uClayOn" : "";
  const prev = m.onBeforeCompile.bind(m), prevKey = m.customProgramCacheKey.bind(m);
  m.onBeforeCompile = (sh, r) => {
    prev(sh, r);
    if (gated && m.defines?.CLAY === undefined) return;
    sh.uniforms.uClayOn = CLAY_REACH; sh.uniforms.uClaySnow = CLAY_SNOW; sh.uniforms.uClayMarks = { value: clayMarks() }; sh.uniforms.uClayNight = NIGHT_GLOW;
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vClayP; varying vec3 vClayN;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvClayP = position; vClayN = normal;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vClayP; varying vec3 vClayN;\nuniform sampler2D uClayMarks; uniform float uClaySnow; uniform float uClayNight; uniform float uClayOn; uniform mat3 normalMatrix;\nvec3 claySoak = vec3(0.0);")
      // (The marks are looked up along the three axes of the object. The clamp on the normal's length is for slivers,
      // where a multisampled pixel reads values from outside the triangle.)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
  vec3 clayM = vClayN / max(length(vClayN), 0.01);
  { vec3 w = clayM * clayM, q = vClayP * ${CLAY_MARK_SIZE};
    vec3 a = texture2D(uClayMarks, q.zy).xyz - 0.5, b = texture2D(uClayMarks, q.xz).xyz - 0.5, c = texture2D(uClayMarks, q.xy).xyz - 0.5;
    normal = normalize(normal - ${CLAY_RELIEF}${by} * (normalMatrix * (vec3(0.0, a.yx) * w.x + vec3(b.x, 0.0, b.y) * w.y + vec3(c.xy, 0.0) * w.z)));
    diffuseColor.rgb = clamp(diffuseColor.rgb, 0.0, 1.0) * (1.0 + ${CLAY_TINT}${by} * (a.z * w.x + b.z * w.y + c.z * w.z));
    ${snows ? "diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.91, 1.0), uClaySnow * smoothstep(0.5, 0.72, clayM.y + 0.5 * a.z * w.y));\n    " : ""}claySoak = (0.05 + 0.3 * diffuseColor.rgb)${gated ? " * uClayOn" : ""};${glows ? "\n    totalEmissiveRadiance += uClayNight * step(0.9, vColor.a) * vec3(1.0, 0.62, 0.24) * 1.5;" : ""} }`)
      // (Light that soaks in reaches a little way round past the edge of the shade, farther in the paler channels.)
      .replace("#include <lights_lambert_pars_fragment>", THREE.ShaderChunk.lights_lambert_pars_fragment
        .replace("float dotNL = saturate( dot( geometryNormal, directLight.direction ) );", "vec3 dotNL = saturate( ( dot( geometryNormal, directLight.direction ) + claySoak ) / ( 1.0 + claySoak ) );"))
      // (Shade in clay is a deeper colour, and light that skims it leaves a pale bloom.)
      .replace("#include <opaque_fragment>", `{ float l = dot(outgoingLight, vec3(0.2126, 0.7152, 0.0722)), f = 1.0 - max(dot(normal, normalize(vViewPosition)), 0.0);
    outgoingLight = max(mix(vec3(l), outgoingLight, 1.0 + ${CLAY_DEEP}${by} * (1.0 - min(l * 1.8, 1.0))), 0.0) + (reflectedLight.directDiffuse / max(diffuseColor.rgb, vec3(0.08))) * (0.02 + f * f * f * ${CLAY_BLOOM} * 0.4)${by}; }
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => prevKey() + `|clay-v2${glows ? "g" : ""}${gated ? "r" : ""}${snows ? "s" : ""}`;
  m.needsUpdate = true;
}

// How far Kneadham's land has reached the trucks (city-putty/putty-theme.ts), 0 to 1, and the materials that have the finish by it.
export const CLAY_REACH = { value: 0 };
const clayGated: THREE.Material[] = [];
const clayWarm: THREE.MeshLambertMaterial[] = [], CLAY_CREAM = new THREE.Color(0xfff0d8);
// Those whose white paint turns to cream clay.
export const clayCream = (...m: THREE.Material[]) => { clayWarm.push(...(m as THREE.MeshLambertMaterial[])); };
export function clayReach(k: number) {
  if (k === CLAY_REACH.value) return;
  CLAY_REACH.value = k;
  for (const m of clayWarm) m.color.setHex(0xffffff).lerp(CLAY_CREAM, k);
  for (const m of clayGated) clayGate(m, k > 0);
}
// Gives a gated material its program with the finish, or the one without. (three.js keeps both, so each compiles once.)
function clayGate(m: THREE.Material, on: boolean) {
  const { CLAY: _, ...others } = m.defines ?? {};
  if ((_ !== undefined) === on) return;
  m.defines = on ? { ...others, CLAY: "" } : others; m.needsUpdate = true;
}
// Stand-ins that compile the gated materials' programs with the finish while the land is still ahead (theme.ts samples): each
// turns its material's gate on for its own draw.
export function claySamples(): THREE.Object3D[] {
  return clayGated.flatMap((m) => [false, true].map((instanced) => {
    const k = materialSpeck(m, instanced);
    k.onBeforeRender = () => clayGate(m, true);
    k.onAfterRender = () => clayGate(m, CLAY_REACH.value > 0);
    return k;
  }));
}
