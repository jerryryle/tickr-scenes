// The lens of the surreal town (tools/view/svdrive.ts): as the truck leaves a town the whole of it is squeezed and swung round behind the camera, and the next
// one comes in the same way from the horizon. compresstown.ts has the movement itself (how=both), as a smooth map from a true place to a drawn one.
//
// The map is the last step of the vertex shader of every material of a district, after everything else the shader does. It takes the vertex's place back from
// gl_Position, moves it and projects it again. A shader that works from true places (the lamps' light, the landmarks) is not disturbed. Two things stay put:
// the road, whose mesh is named "svgr-road", and the works' bare ground, whose shader draws the road and the plain too.
import * as THREE from "three@0.187.0";
import { SVCT_END, SVCT_FLARE } from "./compresstown.ts";
import type { SvctBend } from "./compresstown.ts";
import { SVEL_HALF } from "./stilts.ts";

const SVLE_U = { uSvle: { value: new THREE.Vector4() }, uSvleTo: { value: new THREE.Vector3() }, uSvleEye: { value: new THREE.Vector3() } };   // the movement (0 none, 1 leaving, 2 returning), curve, thin and turn; near, far and down; the eye
const SVLE_GLSL = `
uniform vec4 uSvle; uniform vec3 uSvleTo, uSvleEye;
vec3 svleMap(vec3 p, out float turn) {
  float side = p.z < 0.0 ? -1.0 : 1.0, z = abs(p.z), q = max(0.0, (p.x - uSvleEye.x + ${SVCT_END.toFixed(1)}) / ${(2 * SVCT_END).toFixed(1)}), l = uSvleTo.x + (uSvleTo.y - uSvleTo.x) * q * (uSvle.z + (1.0 - uSvle.z) * q), c = uSvle.y, x = l;
  if (uSvle.x < 1.5) { float a = max(0.0, l - uSvle.w) * c, inner = exp(-(z - ${SVEL_HALF.toFixed(1)}) * c) / c; if (a > 0.0) x = uSvle.w + inner * sin(a); z = ${SVEL_HALF.toFixed(1)} + 1.0 / c - inner * cos(a); turn = side * a; }
  else { float n = clamp((uSvle.w - l) / ${SVCT_FLARE.toFixed(1)}, 0.0, 1.0); z += c * n * n; turn = -side * atan(2.0 * c * n / ${SVCT_FLARE.toFixed(1)}); }
  return vec3(uSvleEye.x + x, max(p.y, -0.2) - uSvleTo.z, side * z);
}
`;
const svleEnd = (soil: boolean) => `
${soil ? "vSvle = vec2(0.0);" : ""}
if (uSvle.x > 0.5) {
  vec3 svleV = vec3(gl_Position.x / projectionMatrix[0][0], gl_Position.y / projectionMatrix[1][1], -gl_Position.w), svleW = svleV * mat3(viewMatrix) + cameraPosition; float svleTurn = 0.0;
  ${soil ? `if (abs(svleW.z) > ${(SVEL_HALF + 0.01).toFixed(2)} && svleW.x < 77.9) {` : "{"}
    vec3 svleTo = svleMap(svleW, svleTurn); ${soil ? "vSvle = vec2(1.0, distance(svleTo, svleW));" : ""} svleV = mat3(viewMatrix) * (svleTo - cameraPosition); gl_Position = projectionMatrix * vec4(svleV, 1.0);
    #ifdef USE_FOG
    vFogDepth = -svleV.z;
    #endif
    #if defined(LAMBERT) && !defined(FLAT_SHADED)
    { vec3 n = vNormal * mat3(viewMatrix); n.xz = mat2(cos(svleTurn), sin(svleTurn), -sin(svleTurn), cos(svleTurn)) * n.xz; vNormal = mat3(viewMatrix) * n; }
    #endif
  }
}
`;
const svleDone = new WeakSet<THREE.Material>();
function svlePatch(m: THREE.Material, soil: boolean) {
  if (svleDone.has(m)) return; svleDone.add(m);
  const prev = m.onBeforeCompile.bind(m), key = m.customProgramCacheKey.bind(m);
  m.onBeforeCompile = (s, r) => {
    prev(s, r); Object.assign(s.uniforms, SVLE_U); if (s.vertexShader.includes("svleMap")) return;   // (some materials call another's, which has it already)
    const end = s.vertexShader.lastIndexOf("}"); s.vertexShader = (soil ? "varying vec2 vSvle;\n" : "") + SVLE_GLSL + s.vertexShader.slice(0, end) + svleEnd(soil) + s.vertexShader.slice(end);
    // (A piece of ground with one edge on the road, which stays, and the other under the lens would be drawn out into a wide wedge, so it is left out and the plain shows there.)
    if (soil) s.fragmentShader = "varying vec2 vSvle;\n" + s.fragmentShader.replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\nif (vSvle.x > 0.001 && vSvle.x < 0.999 && vSvle.y > 0.6 * vSvle.x) discard;");
  };
  m.customProgramCacheKey = () => key() + (soil ? "|svle-soil" : "|svle"); m.needsUpdate = true;
}
// The same shape with every triangle cut until none is longer than `most` m along the ground or `high` m upwards, so that the lens can bow it. Null where nothing is
// that long. The triangles that are short enough stay as they are, and the pieces of the others follow them.
function svleCut(g: THREE.BufferGeometry, most: number, high: number): THREE.BufferGeometry | null {
  const src = g.index ? g.toNonIndexed() : g, names = Object.keys(src.attributes), A = names.map((n) => src.getAttribute(n) as THREE.BufferAttribute), P = A[names.indexOf("position")], n = P.count, keep: number[] = [], long: number[] = [], far2 = most * most;
  for (let i = 0; i < n; i += 3) {
    let big = false; for (let e = 0; e < 3 && !big; e++) { const p = i + e, q = i + (e + 1) % 3, dx = P.getX(p) - P.getX(q), dz = P.getZ(p) - P.getZ(q); big = dx * dx + dz * dz > far2 || Math.abs(P.getY(p) - P.getY(q)) > high; }
    (big ? long : keep).push(i);
  }
  if (!long.length) return null;
  const at = A.map((_, i) => A.slice(0, i).reduce((q, a) => q + a.itemSize, 0)), wide = at[at.length - 1] + A[A.length - 1].itemSize, oP = at[names.indexOf("position")], out: number[] = [];   // (a vertex is all its numbers in one row)
  const get = (i: number) => { const v = new Array<number>(wide); A.forEach((a, j) => { for (let k = 0; k < a.itemSize; k++) v[at[j] + k] = a.getComponent(i, k); }); return v; }, mid = (a: number[], b: number[]) => a.map((q, i) => (q + b[i]) / 2);
  const far = (a: number[], b: number[]) => Math.max(Math.hypot(a[oP] - b[oP], a[oP + 2] - b[oP + 2]), Math.abs(a[oP + 1] - b[oP + 1]) * most / high);
  const cut = (a: number[], b: number[], c: number[]) => {
    const x = far(a, b), y = far(b, c), z = far(c, a), l = Math.max(x, y, z); if (l <= most) { for (const v of [a, b, c]) for (const q of v) out.push(q); return; }
    if (l === x) { const m = mid(a, b); cut(a, m, c); cut(m, b, c); } else if (l === y) { const m = mid(b, c); cut(a, b, m); cut(a, m, c); } else { const m = mid(c, a); cut(a, b, m); cut(m, b, c); }
  };
  for (const i of long) cut(get(i), get(i + 1), get(i + 2));
  const h = new THREE.BufferGeometry(), more = out.length / wide;
  A.forEach((a, j) => {
    const w = a.itemSize, F = new Float32Array((keep.length * 3 + more) * w); let o = 0;
    for (const i of keep) for (let v = 0; v < 3; v++) for (let k = 0; k < w; k++) F[o++] = a.getComponent(i + v, k);
    for (let v = 0; v < more; v++) for (let k = 0; k < w; k++) F[o++] = out[v * wide + at[j] + k];
    h.setAttribute(names[j], new THREE.BufferAttribute(F, w));
  });
  return h;
}
interface SvleMesh { mesh: THREE.Mesh; whole: THREE.BufferGeometry; cut: THREE.BufferGeometry | null; culled: boolean; end: number }
// Puts a district under the lens. `set` gives it the movement, or none, and the eye's place.
export function svleTown(root: THREE.Object3D, say: (s: string) => void) {
  const all: SvleMesh[] = [], from = Date.now(); root.updateMatrixWorld(true); let was = 0, more = 0;
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || o.renderOrder <= -10 || o.name === "svgr-road") return;   // (a sky is far behind everything)
    const m = o.material as THREE.Material, soil = m.customProgramCacheKey().startsWith("svwl-soil"); svlePatch(m, soil);
    const plain = !(o instanceof THREE.BatchedMesh) && !(o instanceof THREE.InstancedMesh), g = o.geometry as THREE.BufferGeometry, still = plain && Object.values(g.attributes).every((a) => (a as THREE.BufferAttribute).usage !== THREE.DynamicDrawUsage);
    if (still && g.getAttribute("position").count > 0) g.computeBoundingBox();
    const cut = still && g.getAttribute("position").count > 0 ? svleCut(g, soil || o.name === "svgr-lots" ? 24 : 10, 10) : null; if (cut) { was += (g.index ?? g.getAttribute("position")).count / 3; more += cut.getAttribute("position").count / 3; }
    all.push({ mesh: o, whole: g, cut, culled: o.frustumCulled, end: still && g.boundingBox ? g.boundingBox.max.x + o.matrixWorld.elements[12] : Infinity });
  });
  say(`svlens: ${all.length} meshes under the lens; those that are cut finer go from ${was} to ${more} triangles, in ${Date.now() - from} ms`);
  let on = false;
  return { set(bend: SvctBend, eye: THREE.Vector3) {
    const b = bend.move ? bend.both : undefined; SVLE_U.uSvle.value.set(b ? bend.move : 0, b?.curve ?? 0, b?.thin ?? 1, b?.turn ?? 0); if (b) { SVLE_U.uSvleTo.value.set(b.near, b.far, b.down); SVLE_U.uSvleEye.value.copy(eye); }
    if (!!b !== on) { on = !!b; for (const q of all) { if (q.cut) q.mesh.geometry = on ? q.cut : q.whole; q.mesh.frustumCulled = on ? false : q.culled; q.mesh.layers.enable(0); } }
    // (What is behind the camera as the town leaves stays behind it.)
    for (const q of all) if (q.end !== Infinity) { if (b && bend.move === 1 && q.end < eye.x - 10) q.mesh.layers.disable(0); else q.mesh.layers.enable(0); }
  } };
}
