// What stands and walks on the bare plain between the quarters of Otherwise (marvel-plain.ts and marvel-sun.ts): the elephants on stilts, which carry
// small houses across the road, and the plain's tenants, who are far apart. They and their shadows are two batched meshes (PlainCast).
//
// An elephant's pose is a pure function of how far it has walked and of nothing else. Its stride is over twice the road's width, and its phases are set so
// that every foot lands beside the road and is lifted clear over it. Nothing has to time the traffic.
import * as THREE from "three@0.187.0";
import { lensMaterial, lensSoft } from "./marvel-lens.ts";
import { Batch } from "../geom.ts";
import { hash2 } from "../rng.ts";

const plainMod = (a: number, n: number) => ((a % n) + n) % n;
export const PLAIN_SAND = 0xf3e6c8, PLAIN_TAR = 0x66666a, PLAIN_ROAD = 4.6;   // the plain's colour, its road's, and the half width of the road that is clear of sand (m)
export const PLAIN_HAZE = [220, 1000];   // m: where the plain's haze begins, and where it hides everything
const PLAIN_FADE = [90, 300];            // m from the camera over which a shadow fades into the ground

// ---- the things and their shadows ----
// The same shapes twice: as they are, and flattened on to the ground along the light. The shadows' material is opaque, the colour of the ground in shade,
// so shadows that cross do not darken twice.
export class PlainCast {
  private readonly shapes = new Map<string, { g: THREE.BufferGeometry; live: boolean; dark: boolean }>(); private readonly uses: { shape: string; live: number; dark: number }[] = [];
  live!: THREE.BatchedMesh; dark!: THREE.BatchedMesh; readonly tint: THREE.Color;
  private readonly mat: THREE.MeshLambertMaterial; private readonly shade = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  private readonly cut = { value: new THREE.Vector4(0, 0, 1e9, 1e9) }; private readonly to = new THREE.Vector3();
  private readonly sandDark = { value: new THREE.Color() }; private readonly roadDark = { value: new THREE.Color() }; private readonly sandLit = { value: new THREE.Color() }; private readonly roadLit = { value: new THREE.Color() };
  private readonly flat = new THREE.Matrix4(); private readonly M = new THREE.Matrix4(); private readonly lit = new THREE.Color(); private readonly low = new THREE.Color();
  // The things stand in the plain's haze whatever the scene's is, so that they do not fade in while the street's draws back.
  constructor(solid: THREE.Material) {
    this.mat = lensMaterial(solid, "plain-cast", (s) => {
      s.uniforms.uPlainCut = this.cut;
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vPlainAt;").replace("#include <project_vertex>", "#include <project_vertex>\nvPlainAt = (batchingMatrix * vec4(transformed, 1.0)).xz;")
        .replace("vec3 ln = objectNormal;", "vec3 ln = objectNormal;\n#ifdef USE_BATCHING\nlw = batchingMatrix * lw; ln = mat3(batchingMatrix) * ln;\n#endif");   // (atmosphere.ts applyLampLight asks where a point is, which it works out for instances alone)
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec4 uPlainCut; varying vec2 vPlainAt;")
        .replace("#include <fog_fragment>", `#ifdef USE_FOG\ngl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, smoothstep(${PLAIN_HAZE[0].toFixed(1)}, ${PLAIN_HAZE[1].toFixed(1)}, vFogDepth));\n#endif`)
        .replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\nvec2 plainOff = vPlainAt - uPlainCut.xy; if (abs(plainOff.y) > plainOff.x * (plainOff.y < 0.0 ? uPlainCut.z : uPlainCut.w)) discard;");
    });
    this.tint = this.mat.color;
    const { shade } = this;
    shade.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { uSandDark: this.sandDark, uRoadDark: this.roadDark, uSandLit: this.sandLit, uRoadLit: this.roadLit });
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying float vAcross; varying float vOff;").replace("#include <project_vertex>", "#include <project_vertex>\nvAcross = (batchingMatrix * vec4(transformed, 1.0)).z; vOff = length(mvPosition.xyz);");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vAcross; varying float vOff; uniform vec3 uSandDark, uRoadDark, uSandLit, uRoadLit;").replace("#include <color_fragment>", `float away = smoothstep(${PLAIN_FADE[0].toFixed(1)}, ${PLAIN_FADE[1].toFixed(1)}, vOff); diffuseColor.rgb = abs(vAcross) < ${PLAIN_ROAD.toFixed(2)} ? mix(uRoadDark, uRoadLit, away) : mix(uSandDark, uSandLit, away);`);
    };
    shade.customProgramCacheKey = () => "plain-shade";
  }
  // One more thing of the shape `name`, which `draw` draws the first time it is asked for. `kind` "shadow" is a shadow with nothing that casts it, and "lit" is a thing without one.
  add(name: string, draw: (b: Batch) => void, kind: "both" | "shadow" | "lit" = "both"): number {
    let s = this.shapes.get(name);
    if (!s) {
      const b = new Batch(); draw(b); const g = b.build(this.mat)!.geometry;
      if (!g.getAttribute("aAux")) { const a = new Float32Array(g.getAttribute("position").count * 3); for (let i = 2; i < a.length; i += 3) a[i] = -1; g.setAttribute("aAux", new THREE.BufferAttribute(a, 3)); }
      this.shapes.set(name, s = { g, live: false, dark: false });
    }
    if (kind !== "shadow") s.live = true; if (kind !== "lit") s.dark = true;
    return this.uses.push({ shape: name, live: kind === "shadow" ? -1 : 0, dark: kind === "lit" ? -1 : 0 }) - 1;
  }
  build(root: THREE.Object3D) {
    const make = (which: "live" | "dark", mat: THREE.Material) => {
      let n = 0; for (const s of this.shapes.values()) if (s[which]) n += s.g.getAttribute("position").count;
      const B = new THREE.BatchedMesh(this.uses.filter((u) => u[which] >= 0).length, n, 0, mat), ids = new Map<string, number>(); B.sortObjects = false; B.frustumCulled = false;
      for (const [k, s] of this.shapes) if (s[which]) ids.set(k, B.addGeometry(s.g)); for (const u of this.uses) if (u[which] >= 0) u[which] = B.addInstance(ids.get(u.shape)!); root.add(B); return B;
    };
    this.live = make("live", this.mat); this.dark = make("dark", this.shade); this.dark.perObjectFrustumCulled = false;
    for (const s of this.shapes.values()) s.g.dispose();
  }
  // Shadows fall away from the sun, and are as dark as `deep` (0 to 1), on sand of the colour `sand` and a road of the colour `road`.
  // `also` is light on the ground that these shadows do not stop.
  light(sun: THREE.DirectionalLight, hemi: THREE.HemisphereLight, deep: number, sand: THREE.Color, road: THREE.Color, also: THREE.Color) {
    const L = this.to.copy(sun.position).sub(sun.target.position).normalize(); this.flat.set(1, -L.x / L.y, 0, 0, 0, 0, 0, 0.07, 0, -L.z / L.y, 1, 0, 0, 0, 0, 1);
    const low = this.low.copy(hemi.color).multiplyScalar(hemi.intensity / Math.PI).add(also), lit = this.lit.copy(sun.color).multiplyScalar(sun.intensity * L.y / Math.PI).add(low);
    this.sandLit.value.copy(sand).multiply(lit); this.roadLit.value.copy(road).multiply(lit); lit.lerp(low, deep); this.sandDark.value.copy(sand).multiply(lit); this.roadDark.value.copy(road).multiply(lit);
  }
  // Nothing is drawn farther from the line ahead of the eye than `left` and `right` m for each metre ahead of it.
  clip(x: number, z: number, left: number, right: number) { this.cut.value.set(x, z, left, right); }
  put(id: number, m: THREE.Matrix4, dark = m) { const u = this.uses[id]; if (u.live >= 0) this.live.setMatrixAt(u.live, m); if (u.dark >= 0) this.dark.setMatrixAt(u.dark, this.M.multiplyMatrices(this.flat, dark)); }
  show(id: number, on: boolean) { const u = this.uses[id]; if (u.live >= 0) this.live.setVisibleAt(u.live, on); if (u.dark >= 0) this.dark.setVisibleAt(u.dark, on); }
  dispose() { this.live.dispose(); this.dark.dispose(); this.mat.dispose(); this.shade.dispose(); }
}

// ---- the elephants ----
export const ELEPHANT_SPEED = 2.1;   // m/s: an elephant
const ELEPHANT_STRIDE = 20, ELEPHANT_DUTY = 0.62;   // m, the share of a stride a foot stands
const ELEPHANT_HIP = 28, ELEPHANT_HX = 3.2, ELEPHANT_HZ = 1.45, ELEPHANT_LIFT = 5.8;   // m: the hips' height, their places on the body, a foot's lift
const ELEPHANT_LEG = [7.6, 6.4, 5.9, 5.2, 3.9];                   // m: a leg's five pieces, hip to ankle
const ELEPHANT_ANKLE = 0.8;   // m: the foot's height
// How far each piece leans forward for one unit of folding. A leg bends one way in a long curve: the thigh swings
// forward, the knee leads, and the shank and foot trail under it. A hind leg bends a little higher up than a fore leg.
const ELEPHANT_FOLD = [[0.92, 0.72, -0.02, -0.72, -0.88], [0.78, 0.9, 0.3, -0.66, -0.98]];
// Each foot: hind or fore, its side, and its phase, so that it lands 5 m from the road's middle. The hind foot
// lands first and the fore foot of the same side 0.18 of a stride after it.
const ELEPHANT_FEET = [[-1, -1, 0], [1, -1, 0.5], [-1, 1, 0.5], [1, 1, 0]].map(([fore, side, half]) => ({ fore, side, phase: (fore * ELEPHANT_HX + ELEPHANT_DUTY * ELEPHANT_STRIDE / 2 - 5) / ELEPHANT_STRIDE + half }));
const ELEPHANT_TRUNK = 8;

const ELEPHANT_SKIN = 0x7d7770, ELEPHANT_SHANK = 0x6a645e, ELEPHANT_KNUCKLE = 0x57514c, ELEPHANT_STRAP = 0xb9842c, ELEPHANT_QUILT = 0x2f4a63;
const elephantBarrel = [[0, 0], [0.42, 0.02], [0.74, 0.1], [0.93, 0.24], [1, 0.42], [0.99, 0.6], [0.9, 0.78], [0.66, 0.92], [0.34, 0.985], [0, 1]] as const;
const elephantRound = [[0, 0], [0.55, 0.1], [0.9, 0.3], [1, 0.5], [0.9, 0.7], [0.55, 0.9], [0, 1]] as const;

// A flat strap round the body at x, `w` wide, over an ellipse about height `cy`.
function elephantGirth(b: Batch, x: number, w: number, cy: number, ry: number, rz: number, color: number) {
  const N = 14, at = (i: number, s: number) => { const a = i / N * Math.PI * 2; return [x + s * w / 2, cy + Math.cos(a) * ry, Math.sin(a) * rz]; };
  for (let i = 0; i < N; i++) b.poly([at(i, 1), at(i, -1), at(i + 1, -1), at(i + 1, 1)], null, color);
}
// A lit window or a door on a house's wall: `face` 0 +x, 1 -x, 2 +z, 3 -z.
function elephantPane(b: Batch, face: number, along: number, y: number, out: number, w: number, h: number, color: number, lit = false) {
  if (lit) b.aux.z = -2;
  if (face < 2) b.box((face ? -1 : 1) * out, y, along, 0.12, h, w, color); else b.box(along, y, (face === 3 ? -1 : 1) * out, w, h, 0.12, color);
  b.aux.z = -1;
}
// The three small buildings the elephants carry, standing on y 0: a gabled cottage, a signal cabin, a town house.
function elephantLoad(b: Batch, kind: number) {
  const GLASS = 0x39424a;
  if (kind === 0) {
    b.box(0, 1.5, 0, 4.4, 3, 3.4, 0xe6dcc6); b.prism(0, 3.75, 0, 4.9, 1.7, 4.1, 0x8c4534); b.box(-1.4, 4.6, 0.5, 0.6, 1.6, 0.6, 0x9a5a44);
    for (const f of [2, 3]) { elephantPane(b, f, -1.3, 1.7, 1.7, 0.9, 1.1, GLASS, true); elephantPane(b, f, 1.3, 1.7, 1.7, 0.9, 1.1, GLASS); elephantPane(b, f, 0, 1.05, 1.7, 0.9, 2.1, 0x3d5a48); }
    for (const f of [0, 1]) elephantPane(b, f, 0, 1.8, 2.2, 1, 1.1, GLASS, f === 0);
  } else if (kind === 1) {
    b.box(0, 1.1, 0, 3.6, 2.2, 3, 0x96584a); b.box(0, 2.95, 0, 4.4, 1.5, 3.6, 0xe9e2cf); b.box(0, 3.05, 0, 4.46, 0.85, 3.66, GLASS);
    for (const x of [-2.2, -0.75, 0.75, 2.2]) for (const z of [-1.82, 1.82]) b.box(x, 3.05, z, 0.16, 0.9, 0.12, 0xe9e2cf);
    b.prism(0, 4.15, 0, 5.1, 0.9, 4.4, 0x46505a); elephantPane(b, 2, 0.9, 1, 1.5, 0.8, 1.8, 0x2c3f52); elephantPane(b, 3, -0.9, 1, 1.5, 0.8, 1.8, 0x2c3f52);
    b.aux.z = -2; b.box(0.75, 3.05, 1.85, 1.2, 0.7, 0.05, GLASS); b.box(-1.5, 3.05, -1.85, 1.2, 0.7, 0.05, GLASS); b.aux.z = -1;
  } else {
    b.box(0, 2.5, 0, 3.3, 5, 3, 0xc3c9c2); b.box(0, 5.1, 0, 3.7, 0.35, 3.4, 0x6c7470); b.box(0.9, 5.7, -0.8, 0.5, 1, 0.5, 0x7a5a4c);
    for (const f of [0, 1, 2, 3]) for (const y of [1.6, 3.8]) for (const s of [-0.75, 0.75]) elephantPane(b, f, s, y, f < 2 ? 1.65 : 1.5, 0.7, 1.15, GLASS, (f + (y > 2 ? 1 : 0) + (s > 0 ? 1 : 0)) % 3 === 0);
  }
}
// The body with its harness and load, about the middle of its four hips.
function elephantBody(b: Batch, kind: number) {
  b.pod("elephantBarrel", elephantBarrel, -5, 1.5, 0, 9.8, 2.55, 2.2, ELEPHANT_SKIN, 14);
  b.pod("elephantRound", elephantRound, -3.6, 0.35, 0, 6.6, 1.75, 1.75, 0x6f6963, 12);          // (the belly's sag)
  for (const x of [-ELEPHANT_HX, ELEPHANT_HX]) for (const z of [-1, 1]) b.lathe("elephantRound", elephantRound, x, -1.6, z * 1.25, 1.15, 4.4, ELEPHANT_SKIN, 10);
  b.pod("elephantRound", elephantRound, 2.7, 2.1, 0, 3, 1.6, 1.35, ELEPHANT_SKIN, 10);                // (the neck)
  // The harness: two girths, a breast strap, and a quilted removal blanket under a timber pallet.
  elephantGirth(b, -1.5, 0.45, 1.4, 2.72, 2.33, ELEPHANT_STRAP); elephantGirth(b, 1.7, 0.45, 1.4, 2.72, 2.33, ELEPHANT_STRAP);
  for (const z of [-1, 1]) { b.box(0.1, 2.6, z * 2.0, 5.4, 1.9, 0.5, ELEPHANT_QUILT); b.box(0.1, 1.62, z * 2.02, 5.45, 0.22, 0.54, 0xd9cfb8); b.box(3, 1.9, z * 1.9, 2.8, 0.35, 0.3, ELEPHANT_STRAP); }
  b.box(0.1, 3.75, 0, 5.4, 0.5, 4.2, ELEPHANT_QUILT);
  for (const z of [-1.7, 0, 1.7]) b.box(0.1, 4.15, z, 5.6, 0.35, 0.4, 0x6e5238);
  b.box(0.1, 4.42, 0, 5.8, 0.2, 4.3, 0xa07a50);
  b.dy = 4.52; elephantLoad(b, kind); b.dy = 0;
}
// The head about the neck's pivot, its tusks short and its brow high.
function elephantHead(b: Batch) {
  b.pod("elephantRound", elephantRound, -0.7, 0.5, 0, 3.4, 1.75, 1.4, ELEPHANT_SKIN, 12);
  b.lathe("elephantRound", elephantRound, 0.75, 0.6, 0, 1.15, 2.1, ELEPHANT_SKIN, 10);
  b.lathe("elephantRound", elephantRound, 1.7, -1.7, 0, 0.75, 2.6, ELEPHANT_SKIN, 10);
  for (const z of [-1, 1]) {
    b.box(1.75, 0.75, z * 1.02, 0.28, 0.28, 0.16, 0x15120f);
    b.skin([[1.7, -0.9, z * 0.6], [2.4, -1.7, z * 0.75], [3.3, -2.0, z * 0.8]], (i) => [0.2, 0.17, 0.03][i], () => 0xf1ead6, 6);
  }
}
// One ear, hung from its root at the origin, reaching back (-x) and down; both faces are drawn.
function elephantEar(b: Batch) {
  const E = [[0, 1.1], [-0.9, 1.5], [-2.1, 1.0], [-2.5, -0.2], [-2.0, -1.5], [-1.0, -2.3], [-0.3, -1.3]];
  b.poly(E.map(([x, y]) => [x, y, 0.09]), null, 0x68625c); b.poly([...E].reverse().map(([x, y]) => [x, y, -0.09]), null, 0x8d7c73);
}
// Piece k of a leg, from its joint at the origin down -y, with the knuckle at its top.
function elephantPiece(b: Batch, k: number) {
  const L = ELEPHANT_LEG[k];
  if (k === 0) b.skin([[0, 1, 0], [0, -0.6, 0], [0, -2.2, 0], [0, -L, 0]], (i) => [1.0, 0.95, 0.5, 0.31][i], () => ELEPHANT_SKIN, 8);
  else { b.skin([[0, 0, 0], [0, -L * 0.25, 0], [0, -L, 0]], (i) => [0.4, 0.27, 0.36][i], () => ELEPHANT_SHANK, 7); b.lathe("elephantRound", elephantRound, 0, -0.75, 0, 0.47, 1.5, ELEPHANT_KNUCKLE, 8); }
}
function elephantFoot(b: Batch) {
  b.lathe("elephantRound", elephantRound, 0, -0.5, 0, 0.45, 1, ELEPHANT_KNUCKLE, 8);
  b.lathe("elephantFoot", [[1, 0], [0.98, 0.25], [0.7, 0.7], [0.42, 1]], 0, -ELEPHANT_ANKLE, 0, 0.85, ELEPHANT_ANKLE, ELEPHANT_SKIN, 10);
  for (const a of [-0.6, 0, 0.6]) b.box(Math.cos(a) * 0.8, -ELEPHANT_ANKLE + 0.16, Math.sin(a) * 0.8, 0.16, 0.26, 0.3, 0xd8cfbc, -a);
}
function elephantTrunkPiece(b: Batch) { b.skin([[0, 0.12, 0], [0, -1.08, 0]], (i) => [0.5, 0.43][i], () => ELEPHANT_SKIN, 8); b.tubeSeg(0, -0.5, 0, 0.485, 0.14, 0x625c56, 8); }
function elephantTail(b: Batch) { b.skin([[0, 0, 0], [-0.35, -1.6, 0], [-0.3, -3.2, 0]], (i) => [0.2, 0.12, 0.08][i], () => ELEPHANT_SKIN, 5); b.lathe("elephantRound", elephantRound, -0.3, -4.1, 0, 0.24, 1.1, 0x2c2825, 6); }

// Where foot k stands or swings when the body has walked `s` m from the road's middle: its place along the
// walk, its height and how far it is through its swing (0 while it stands).
function elephantFootAt(s: number, k: number): [number, number, number] {
  const F = ELEPHANT_FEET[k], u = s / ELEPHANT_STRIDE + F.phase, n = Math.floor(u), w = u - n, stand = (n - F.phase) * ELEPHANT_STRIDE + F.fore * ELEPHANT_HX + ELEPHANT_DUTY * ELEPHANT_STRIDE / 2;
  if (w < ELEPHANT_DUTY) return [stand, 0, 0];
  const q = (w - ELEPHANT_DUTY) / (1 - ELEPHANT_DUTY), r = (1 - Math.cos(Math.PI * 2 * q)) / 2;
  // (It is over the height of a truck by the time it reaches one, and stays level from there, so the leg folds slowly.)
  return [stand + ELEPHANT_STRIDE * q * q * (3 - 2 * q), ELEPHANT_LIFT * (1 - (1 - r) ** 2.5), q];
}
// Parts of one elephant in the order elephantPose gives their matrices, by the name of their shape.
const ELEPHANT_PARTS: string[] = ["body", "head", "ear", "ear", "tail", ...Array(ELEPHANT_TRUNK).fill("trunk"), ...[0, 1, 2, 3].flatMap(() => ["leg0", "leg1", "leg2", "leg3", "leg4", "foot"])];
const elephantQ = new THREE.Quaternion(), elephantE = new THREE.Euler(), elephantA = new THREE.Vector3(), elephantB = new THREE.Vector3(), elephantC = new THREE.Vector3(), elephantOne = new THREE.Vector3(1, 1, 1);
const elephantBodyM = new THREE.Matrix4(), elephantHeadM = new THREE.Matrix4(), elephantTmp = new THREE.Matrix4(), elephantHipP = new THREE.Vector3(), elephantDn = new THREE.Vector3(), elephantFw = new THREE.Vector3(), elephantSd = new THREE.Vector3(), elephantJ = new THREE.Vector3();
// An elephant's pose in its walk's own frame (+x the way it walks, the road's middle at x 0), from how far it
// has walked (`s`) and its own number (`seed`): a matrix for each of ELEPHANT_PARTS.
function elephantPose(s: number, seed: number, out: THREE.Matrix4[]) {
  const g = s / ELEPHANT_STRIDE * Math.PI * 2, slow = g * 0.5 + seed * 2.1;
  // The body sways over the side that stands, dips a little at each of the two landings of a side, and nods.
  elephantBodyM.compose(elephantA.set(s, ELEPHANT_HIP + 0.22 * Math.sin(2 * g + 0.4), 0.55 * Math.sin(g + 0.9)), elephantQ.setFromEuler(elephantE.set(0.045 * Math.sin(g + 0.5), 0.02 * Math.sin(g), 0.018 * Math.sin(2 * g), "YXZ")), elephantOne);
  out[0].copy(elephantBodyM);
  const at = (parent: THREE.Matrix4, to: THREE.Matrix4, x: number, y: number, z: number, rx: number, ry: number, rz: number) => to.compose(elephantA.set(x, y, z), elephantQ.setFromEuler(elephantE.set(rx, ry, rz, "YXZ")), elephantOne).premultiply(parent);
  at(elephantBodyM, elephantHeadM, 5.1, 2.5, 0, 0, 0.1 * Math.sin(slow), -0.05 + 0.06 * Math.sin(2 * g - 0.7)); out[1].copy(elephantHeadM);
  for (const [i, k] of [[2, -1], [3, 1]] as const) at(elephantHeadM, out[i], 0.35, 0.5, k * 1.2, 0, k * (0.5 + 0.16 * Math.sin(2 * g + seed + k * 0.3)), 0);
  at(elephantBodyM, out[4], -4.75, 2.2, 0, 0.22 * Math.sin(g + 1), 0, 0);
  // The trunk hangs from the brow as a chain, and each piece swings a little behind the one over it.
  elephantTmp.copy(elephantHeadM).multiply(elephantBodyM.clone().makeTranslation(2.0, -1.0, 0));
  for (let k = 0; k < ELEPHANT_TRUNK; k++) {
    const c = 1 - k * 0.075, r = k === 0 ? 0.25 : -0.055 + 0.035 * Math.sin(2 * g - k * 0.45) + (k > 5 ? 0.3 : 0);
    elephantQ.setFromEuler(elephantE.set(0.03 * Math.sin(g - k * 0.4), 0, r));
    elephantTmp.multiply(out[5 + k].makeRotationFromQuaternion(elephantQ)); out[5 + k].copy(elephantTmp).scale(elephantC.set(c, 1, c));
    elephantTmp.multiply(elephantHeadM.clone().makeTranslation(0, -1, 0));
  }
  // The legs: five stiff pieces from the hip to the ankle, folded as much as the way between them asks.
  for (let k = 0; k < 4; k++) {
    const F = ELEPHANT_FEET[k], [fx, fy, q] = elephantFootAt(s, k), p = ELEPHANT_FOLD[F.fore > 0 ? 1 : 0], o = 5 + ELEPHANT_TRUNK + k * 6;
    elephantHipP.set(F.fore * ELEPHANT_HX, 0, F.side * ELEPHANT_HZ).applyMatrix4(elephantBodyM); elephantB.set(fx, fy + ELEPHANT_ANKLE, F.side * ELEPHANT_HZ);
    elephantDn.copy(elephantB).sub(elephantHipP); const D = elephantDn.length(); elephantDn.divideScalar(D);
    elephantSd.set(1, 0, 0).cross(elephantDn).normalize(); elephantFw.copy(elephantDn).cross(elephantSd).normalize();
    let lo = 0, hi = 1.8, X = 0, Y = 0;
    for (let n = 0; n < 22; n++) { const a = (lo + hi) / 2; X = 0; Y = 0; for (let j = 0; j < 5; j++) { X += ELEPHANT_LEG[j] * Math.sin(p[j] * a); Y += ELEPHANT_LEG[j] * Math.cos(p[j] * a); } if (Math.hypot(X, Y) > D) lo = a; else hi = a; }
    const turn = Math.atan2(X, Y), fold = (lo + hi) / 2; elephantJ.copy(elephantHipP);
    for (let j = 0; j < 5; j++) {
      const b = p[j] * fold - turn; elephantA.copy(elephantDn).multiplyScalar(Math.cos(b)).addScaledVector(elephantFw, Math.sin(b));   // (the piece's way down)
      elephantB.copy(elephantA).negate(); elephantC.crossVectors(elephantB, elephantSd).normalize();
      out[o + j].makeBasis(elephantC, elephantB, elephantA.crossVectors(elephantC, elephantB)).setPosition(elephantJ); elephantJ.addScaledVector(elephantB, -ELEPHANT_LEG[j]);
    }
    out[o + 5].makeRotationZ(-0.75 * Math.sin(Math.PI * q) * (1 - 0.55 * q) * (q > 0 ? 1 : 0)).setPosition(fx, fy + ELEPHANT_ANKLE, F.side * ELEPHANT_HZ);
  }
}

// Where an elephant walks: its road's place along the street (x), the way it goes across (1: towards z more), and its place across at time 0.
export interface ElephantWalk { x: number; dir: 1 | -1; kind: number; z0: number }
export const elephantAcross = (w: ElephantWalk, t: number) => w.z0 + w.dir * ELEPHANT_SPEED * t;
export class ElephantHerd {
  private readonly ids: number[][]; private readonly pose = Array.from({ length: ELEPHANT_PARTS.length }, () => new THREE.Matrix4()); private readonly W = new THREE.Matrix4(); private readonly M = new THREE.Matrix4(); private readonly D = new THREE.Matrix4(); private readonly wide = new THREE.Matrix4();
  constructor(private readonly cast: PlainCast, readonly walks: readonly ElephantWalk[]) {
    const draw = (n: string, kind: number): ((b: Batch) => void) => n === "body" ? (b) => elephantBody(b, kind) : n === "head" ? elephantHead : n === "ear" ? elephantEar : n === "tail" ? elephantTail : n === "trunk" ? elephantTrunkPiece : n === "foot" ? elephantFoot : (b) => elephantPiece(b, Number(n.slice(3)));
    this.ids = walks.map((w) => ELEPHANT_PARTS.map((n) => cast.add(`elephant-${n}${n === "body" ? w.kind : ""}`, draw(n, w.kind))));
  }
  hide(i: number) { for (const id of this.ids[i]) this.cast.show(id, false); }
  // Shows elephant i as it is at time t. `moved` carries it off from its walk.
  frame(i: number, t: number, eye: THREE.Vector3, moved: THREE.Matrix4 | null) {
    const w = this.walks[i], { W, M, D, wide, cast, pose } = this, z = elephantAcross(w, t); elephantPose(w.dir * z, i, pose); W.makeRotationY(-w.dir * Math.PI / 2).setPosition(w.x, 0, 0); if (moved) W.premultiply(moved);
    // (A leg's shadow is widened with its distance, so that it stays wider than a pixel and does not break into dots.)
    const w1 = Math.max(1, Math.min(3.2, Math.hypot(w.x - eye.x, eye.z) / 65)); wide.makeScale(w1, 1, w1);
    for (let k = 0; k < pose.length; k++) { M.multiplyMatrices(W, pose[k]); D.copy(M); if (k >= 5 + ELEPHANT_TRUNK) D.multiply(wide); cast.show(this.ids[i][k], true); cast.put(this.ids[i][k], M, D); }
  }
}

// ---- people ----
const tenantClamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const tenantP = new THREE.Vector3(), tenantS = new THREE.Vector3(), tenantQ = new THREE.Quaternion(), tenantE = new THREE.Euler(), tenantX = new THREE.Vector3(), tenantY = new THREE.Vector3(), tenantZ = new THREE.Vector3();
// A thing's matrix: its place, its turn about y, its tilt (nose up), its roll and its size.
function tenantSet(m: THREE.Matrix4, x: number, y: number, z: number, yaw = 0, tilt = 0, roll = 0, s = 1): THREE.Matrix4 { return m.compose(tenantP.set(x, y, z), tenantQ.setFromEuler(tenantE.set(roll, yaw, tilt, "YXZ")), tenantS.set(s, s, s)); }
// The matrix of a part that hangs from `a` down towards `b`, its front towards `front`. `long` stretches it along its length.
function tenantBone(m: THREE.Matrix4, a: THREE.Vector3, b: THREE.Vector3, front: THREE.Vector3, s: number, long = s): THREE.Matrix4 {
  tenantY.subVectors(a, b).normalize(); tenantX.copy(front).addScaledVector(tenantY, -front.dot(tenantY)); if (tenantX.lengthSq() < 1e-6) tenantX.set(tenantY.y, -tenantY.x, 0.01); tenantX.normalize(); tenantZ.crossVectors(tenantX, tenantY);
  return m.makeBasis(tenantX, tenantY, tenantZ).scale(tenantS.set(s, long, s)).setPosition(a);
}
type TenantLevel = readonly [y: number, deep: number, wide: number];
function tenantTaper(b: Batch, lo: TenantLevel, hi: TenantLevel, color: number, foot = false, top = false) {
  const at = ([y, d, w]: TenantLevel, sx: number, sz: number): [number, number, number] => [sx * d / 2, y, sz * w / 2];
  const face = (p: number[], q: number[], r: number[], s: number[], n: [number, number, number]) => { b.tri(p[0], p[1], p[2], q[0], q[1], q[2], r[0], r[1], r[2], color, n); b.tri(p[0], p[1], p[2], r[0], r[1], r[2], s[0], s[1], s[2], color, n); };
  for (const s of [-1, 1]) { face(at(lo, s, -1), at(lo, s, 1), at(hi, s, 1), at(hi, s, -1), [s, 0, 0]); face(at(lo, -1, s), at(lo, 1, s), at(hi, 1, s), at(hi, -1, s), [0, 0, s]); }
  if (foot) face(at(lo, -1, -1), at(lo, 1, -1), at(lo, 1, 1), at(lo, -1, 1), [0, -1, 0]); if (top) face(at(hi, -1, -1), at(hi, 1, -1), at(hi, 1, 1), at(hi, -1, 1), [0, 1, 0]);
}
const TENANT_PELVIS = 0.86, TENANT_THIGH = 0.42, TENANT_SHIN = 0.4, TENANT_HEEL = 0.08, TENANT_ARM = 0.29, TENANT_STEP = 0.68;   // m, for somebody of size 1
const TENANT_BODY = ["torso", "head", "thigh", "thigh", "shin", "shin", "shoe", "shoe", "upper", "upper", "fore", "fore"] as const;
// The parts of a man in a coat and a bowler hat, in the order of TENANT_BODY (left before right).
function tenantMan(cast: PlainCast, coat: number, kind: "both" | "shadow" | "lit" = "both"): number[] {
  const legs = 0x2f2d2b, hat = 0x171717, skin = 0xd9a680, draw: Record<string, (b: Batch) => void> = {
    torso: (b) => { const y = (v: number) => v - TENANT_PELVIS; tenantTaper(b, [y(0.42), 0.4, 0.5], [y(1.02), 0.28, 0.42], coat, true); tenantTaper(b, [y(1.02), 0.28, 0.42], [y(1.33), 0.28, 0.48], coat); tenantTaper(b, [y(1.33), 0.28, 0.48], [y(1.48), 0.2, 0.42], coat, false, true); b.box(0.13, y(1.36), 0, 0.035, 0.22, 0.13, 0xe0d9c8); },
    head: (b) => { b.box(0, 0.05, 0, 0.12, 0.12, 0.12, skin); b.box(0.005, 0.185, 0, 0.2, 0.23, 0.19, skin); b.box(-0.045, 0.19, 0, 0.165, 0.18, 0.21, 0x3a2c22); b.cyl(0, 0.305, 0, 0.23, 0.035, hat, 8); b.lathe("tenantHat", [[1, 0], [1.02, 0.42], [0.8, 0.82], [0, 1]], 0, 0.315, 0, 0.16, 0.2, hat, 8); },
    thigh: (b) => tenantTaper(b, [-TENANT_THIGH - 0.02, 0.135, 0.13], [0.03, 0.17, 0.16], legs), shin: (b) => tenantTaper(b, [-TENANT_SHIN - 0.02, 0.115, 0.11], [0.03, 0.135, 0.13], legs), shoe: (b) => b.box(0.05, -0.04, 0, 0.27, 0.08, 0.11, 0x141416),
    upper: (b) => tenantTaper(b, [-TENANT_ARM - 0.03, 0.12, 0.115], [0.05, 0.14, 0.13], coat, true, true), fore: (b) => { tenantTaper(b, [-TENANT_ARM + 0.06, 0.11, 0.105], [0.03, 0.12, 0.115], coat, true); b.box(0, -TENANT_ARM, 0, 0.085, 0.12, 0.07, skin); } };
  return TENANT_BODY.map((k) => cast.add(`man-${k}-${coat}`, draw[k], kind));
}
interface TenantPose { s: number; base: number; hip: THREE.Vector3; yaw: number; lean: number; feet: THREE.Vector3[]; pitch: number[]; hands: THREE.Vector3[] }
const tenantPose: TenantPose = { s: 1, base: 0, hip: new THREE.Vector3(), yaw: 0, lean: 0, feet: [new THREE.Vector3(), new THREE.Vector3()], pitch: [0, 0], hands: [new THREE.Vector3(), new THREE.Vector3()] };
// A point in a person's own frame, for one of size 1: forward, up from their ground, and to the right.
function tenantLocal(p: TenantPose, f: number, y: number, r: number, out: THREE.Vector3) { const c = Math.cos(p.yaw), n = Math.sin(p.yaw); return out.set(p.hip.x + (c * f + n * r) * p.s, p.base + y * p.s, p.hip.z + (c * r - n * f) * p.s); }
type TenantPath = (d: number) => [x: number, z: number, yaw: number];
// Somebody `d` metres along a path on the sand.
function tenantWalk(p: TenantPose, path: TenantPath, d: number, s: number, swing: number) {
  const S = TENANT_STEP * s, hold = 0.58, beat = Math.PI * d / S; let [x, z, yaw] = path(d); p.s = s; p.yaw = yaw; p.lean = 0.04; p.base = 0; p.hip.set(x, (0.854 + 0.012 * Math.cos(2 * beat)) * s, z);
  for (const i of [0, 1]) {
    const u = (d / S - i + hold) / 2, n = Math.floor(u), w = (u - n) * 2, q = w < 2 * hold ? 0 : (w - 2 * hold) / (2 - 2 * hold), side = (i ? 1 : -1) * 0.09 * s; [x, z, yaw] = path((2 * n + i) * S + 2 * S * lensSoft(q));
    p.pitch[i] = q ? -0.7 * (1 - q) + 0.25 * q : -0.7 * lensSoft((w / (2 * hold) - 0.8) / 0.2) + 0.25 * lensSoft(1 - w / 0.2);
    p.feet[i].set(x + Math.sin(yaw) * side, (TENANT_HEEL + (q ? 0.07 * Math.sin(Math.PI * q) : 0) + 0.1 * Math.max(0, -p.pitch[i])) * s, z + Math.cos(yaw) * side);
    const a = swing * Math.sin(beat + (i ? Math.PI : 0)), b = a + 0.25 + 0.2 * Math.max(0, a); tenantLocal(p, TENANT_ARM * (Math.sin(a) + Math.sin(b)), 1.4 - TENANT_ARM * (Math.cos(a) + Math.cos(b)), (i ? 1 : -1) * 0.3, p.hands[i]);
  }
}
// Somebody who sits, their hips at (x, y, z).
function tenantSit(p: TenantPose, x: number, y: number, z: number, yaw: number, s: number) { p.s = s; p.base = y - 0.6 * s; p.yaw = yaw; p.lean = 0; p.hip.set(x, y, z); for (const i of [0, 1]) { p.pitch[i] = -0.1; tenantLocal(p, 0.46, 0.24, (i ? 1 : -1) * 0.13, p.feet[i]); } }
const tenantU = new THREE.Vector3(), tenantT = new THREE.Vector3(), tenantH = new THREE.Vector3(), tenantK = new THREE.Vector3(), tenantF = new THREE.Vector3(), tenantPole = new THREE.Vector3(), tenantM = new THREE.Matrix4(), tenantTorso = new THREE.Matrix4();
// The joint between two bones of length l1 and l2 from a to b, bent towards `pole`. When b is out of reach it is brought in.
function tenantJoint(a: THREE.Vector3, b: THREE.Vector3, l1: number, l2: number, pole: THREE.Vector3, out: THREE.Vector3) {
  const u = tenantU.subVectors(b, a), far = u.length(), c = tenantClamp(far, Math.abs(l1 - l2) + 0.01, l1 + l2 - 1e-3); u.divideScalar(far || 1); if (c < far) b.copy(a).addScaledVector(u, c);
  const along = (l1 * l1 - l2 * l2 + c * c) / (2 * c), off = Math.sqrt(Math.max(0, l1 * l1 - along * along)); tenantT.copy(pole).addScaledVector(u, -pole.dot(u)).normalize(); return out.copy(a).addScaledVector(u, along).addScaledVector(tenantT, off);
}
function tenantPut(p: TenantPose, ids: number[], cast: PlainCast) {
  const s = p.s, F = tenantF.set(Math.cos(p.yaw), 0, -Math.sin(p.yaw)), T = tenantTorso.copy(tenantSet(tenantM, p.hip.x, p.hip.y, p.hip.z, p.yaw, -p.lean, 0, s)); cast.put(ids[0], T);
  tenantH.set(0, 1.48 - TENANT_PELVIS, 0).applyMatrix4(T); cast.put(ids[1], tenantSet(tenantM, tenantH.x, tenantH.y, tenantH.z, p.yaw, -p.lean * 0.4, 0, s));
  for (const i of [0, 1]) {
    const k = i ? 1 : -1, hip = tenantH.set(p.hip.x + Math.sin(p.yaw) * k * 0.095 * s, p.hip.y, p.hip.z + Math.cos(p.yaw) * k * 0.095 * s), knee = tenantJoint(hip, p.feet[i], TENANT_THIGH * s, TENANT_SHIN * s, F, tenantK);
    cast.put(ids[2 + i], tenantBone(tenantM, hip, knee, F, s)); cast.put(ids[4 + i], tenantBone(tenantM, knee, p.feet[i], F, s)); cast.put(ids[6 + i], tenantSet(tenantM, p.feet[i].x, p.feet[i].y, p.feet[i].z, p.yaw, p.pitch[i], 0, s));
    const sh = tenantH.set(0, 1.4 - TENANT_PELVIS, k * 0.25).applyMatrix4(T), pole = tenantPole.set(-F.x + Math.sin(p.yaw) * k * 0.5, -0.7, -F.z + Math.cos(p.yaw) * k * 0.5), el = tenantJoint(sh, p.hands[i], TENANT_ARM * s, TENANT_ARM * s, pole, tenantK);
    cast.put(ids[8 + i], tenantBone(tenantM, sh, el, F, s)); cast.put(ids[10 + i], tenantBone(tenantM, el, p.hands[i], F, s));
  }
}

// ---- the tenants ----
// Each stands about (x, z) and is drawn at time t. `side` is the side of the road it is on.
export interface PlainTenant { x: number; ids: number[]; frame(t: number): void }
type TenantMaker = (cast: PlainCast, x: number, z: number, side: number, seed: number) => PlainTenant;
const TENANT_INK = { wood: 0x8a7055, woodDark: 0x5c4632, bronze: 0x4a4234, rust: 0x7a4632, chalk: 0xe0d9c8, brass: 0xb59a68, iron: 0x2b3034, black: 0x17181b, cloth: 0xf1ebdc };
const TENANT_TAU = Math.PI * 2, tenantN = new THREE.Matrix4(), tenantO = new THREE.Matrix4(), tenantA = new THREE.Vector3(), tenantB = new THREE.Vector3(), tenantC = new THREE.Vector3(), tenantSideways = new THREE.Vector3(1, 0, 0.3);
const tenantRod = (color: number) => (b: Batch) => b.tubeSeg(0, -0.5, 0, 1, 1, color, 6);
// Something that stands still, drawn about its own foot.
const tenantStill = (name: string, draw: (b: Batch) => void, yaw = 0): TenantMaker => (cast, x, z, side) => { const id = cast.add(name, draw); return { x, ids: [id], frame() { cast.put(id, tenantSet(tenantN, x, 0, z, side * yaw)); } }; };
// A chair with legs 7 m long, and a man on it who reads his newspaper.
const tenantChair: TenantMaker = (cast, x, z) => {
  const H = 7.2, I = TENANT_INK, S = 1.5, chair = cast.add("chair", (b) => {
    for (const dx of [-0.85, 0.85]) for (const dz of [-0.8, 0.8]) { const foot = [dx * 2.35, 0, dz * 2.12], top = [dx, H + (dx > 0 ? 2.7 : 0), dz], mid = [dx, H, dz]; b.skin(dx > 0 ? [foot, mid, top] : [foot, top], () => 0.1, () => I.woodDark, 5); }
    b.box(0, H, 0, 1.9, 0.16, 1.8, I.wood); for (const y of [1.0, 1.7, 2.4]) b.box(0.85, H + y, 0, 0.08, 0.34, 1.6, I.woodDark); for (const y of [2.6, 5]) { const k = 1 + (1 - y / H) * 1.3; b.box(-0.85 * k, y, 0, 0.08, 0.09, 1.7 * k, I.woodDark); b.box(0.85 * k, y, 0, 0.08, 0.09, 1.7 * k, I.woodDark); }
  }), man = tenantMan(cast, 0x5a4a3c), pages = [-1, 1].map((s) => cast.add(`page${s}`, (q) => { q.box(0, 0, s * 0.2, 0.012, 0.58, 0.4, I.chalk); for (let i = 0; i < 4; i++) q.box(-0.01, 0.16 - i * 0.12, s * 0.2, 0.008, 0.045, 0.3, 0x6e6a60); q.box(-0.01, 0.245, s * 0.2, 0.008, 0.06, 0.32, I.black); }));
  return { x, ids: [chair, ...man, ...pages], frame(t) {
    const p = tenantPose; cast.put(chair, tenantSet(tenantN, x, 0, z)); tenantSit(p, x + 0.35, H + 0.18 * S, z, Math.PI, S); p.lean = -0.06;
    for (const i of [0, 1]) tenantLocal(p, 0.46 + 0.13 * Math.sin(t * 1.6 + i * Math.PI), 0.02, (i ? 1 : -1) * 0.13, p.feet[i]);
    const flick = lensSoft(1 - Math.abs(plainMod(t, 5) - 0.6) / 0.6); for (const i of [0, 1]) tenantLocal(p, 0.44, 0.9, (i ? 1 : -1) * 0.3 * (1 - (i ? flick * 0.8 : 0)), p.hands[i]); tenantPut(p, man, cast);
    tenantLocal(p, 0.46, 0.94, 0, tenantA); for (const i of [0, 1]) cast.put(pages[i], tenantSet(tenantN, tenantA.x, tenantA.y, tenantA.z, Math.PI + (i ? 1 : -1) * (0.22 + (i ? flick * 1.1 : 0)), 0, 0, S));
  } };
};
// A door key 13 m high in a keyhole, which four men turn by its bars.
const tenantKey: TenantMaker = (cast, x, z) => {
  const C = 0x8a6a48, D = TENANT_INK.bronze, S = 1.5, R = 4.6, turn = 0.21, up = 1.12 * S;
  const key = cast.add("key", (q) => { q.tubeSeg(0, 4, 0, 0.52, 8.4, C, 10); q.skin(Array.from({ length: 21 }, (_, i) => [0, 10.6 + 2.5 * Math.sin(i / 20 * TENANT_TAU), 3.1 * Math.cos(i / 20 * TENANT_TAU)]), () => 0.48, () => C, 7); for (const y of [0.5, 2.6, 7.4, 8]) q.cyl(0, y, 0, 0.82, 0.4, D, 10); for (const a of [0, 1]) q.box(0, up, 0, a ? 0.2 : 11.6, 0.2, a ? 11.6 : 0.2, TENANT_INK.wood); });
  const hole = cast.add("keyhole", (b) => { b.cyl(0, 0.02, 0, 3.0, 0.06, D, 24); b.cyl(0, 0.04, 0, 1.15, 0.06, 0x0c0b0b, 16); b.box(-1.5, 0.045, 0, 1.8, 0.06, 0.9, 0x0c0b0b); }, "lit"), men = [0, 1, 2, 3].map((i) => tenantMan(cast, i % 2 ? 0x4a4038 : 0x2a2c33));
  return { x, ids: [key, hole, ...men.flat()], frame(t) {
    cast.put(key, tenantSet(tenantN, x, 0, z, -turn * t)); cast.put(hole, tenantSet(tenantN, x, 0, z)); const p = tenantPose;
    // (Each walks the circle a little behind his bar, both hands on it.)
    men.forEach((ids, i) => { const at = i * Math.PI / 2, q = turn * t + at; tenantWalk(p, (d) => { const a = d / R + at - 0.13; return [x + Math.cos(a) * R, z + Math.sin(a) * R, -(a + Math.PI / 2)]; }, turn * R * t, S, 0); p.lean = 0.28; for (const k of [0, 1]) { const r = R + (k ? -1 : 1) * 0.3; p.hands[k].set(x + Math.cos(q) * r, up, z + Math.sin(q) * r); } tenantPut(p, ids, cast); });
  } };
};
// A table laid for two, whose cloth runs down and out until it is the sand.
const tenantTable = tenantStill("table", (b) => {
  const HX = 1.7, HZ = 3.4, H = 1.75, N = 40, I = TENANT_INK, R: [number, number, number, number][] = [[0, H, 0, 0xf1ebdc], [0.12, H - 0.06, 0.02, 0xf1ebdc], [0.34, H * 0.5, 0.12, 0xf1ebdc], [0.7, 0.3, 0.2, 0xf1ebdc], [1.25, 0.04, 0.2, 0xf1ebdc], [3.2, 0.03, 0.5, 0xf2eada], [6.5, 0.015, 0.9, 0xf3e8d0]];
  const at = (k: number, i: number): [number, number, number] => { const a = (i % N) / N * TENANT_TAU, [o, y, f] = R[k], q = Math.max(Math.abs(Math.cos(a)) / HX, Math.abs(Math.sin(a)) / HZ), run = o + f * 0.6 * (Math.sin(a * 13 + k * 0.5) + 0.5 * Math.sin(a * 7 + k)); return [Math.cos(a) / q + Math.cos(a) * run, y, Math.sin(a) / q + Math.sin(a) * run]; };
  for (let k = 0; k + 1 < R.length; k++) for (let i = 0; i < N; i++) { const p = at(k, i), q = at(k, i + 1), r = at(k + 1, i + 1), s = at(k + 1, i), face: [number, number, number] = k < 3 ? [p[0], 0.3, p[2]] : [0, 1, 0], ink = k > 0 && k < 5 && i % 3 === 0 ? 0xd4ccbb : R[k][3]; b.tri(...p, ...q, ...r, ink, face); b.tri(...p, ...r, ...s, ink, face); }
  b.box(0, H - 0.02, 0, HX * 2, 0.05, HZ * 2, I.cloth);
  for (const s of [-1, 1]) { b.cyl(0, H + 0.04, s * 2.5, 0.5, 0.05, 0xcfc4ac, 12); b.lathe("tenantGoblet", [[0.7, 0], [0.12, 0.1], [0.12, 0.5], [0.9, 0.62], [1, 1]], -0.7, H, s * 1.7, 0.13, 0.6, 0x9aa0a0, 7); b.lathe("tenantStick", [[1, 0], [0.9, 0.1], [0.25, 0.2], [0.25, 0.9], [0.6, 1]], 0, H, s * 1.15, 0.24, 0.8, I.brass, 7); b.cyl(0, H + 1.2, s * 1.15, 0.07, 0.8, 0xece6d6, 6); b.aux.set(0, 0, -2); b.lathe("tenantFlame", [[0.5, 0], [1, 0.3], [0, 1]], 0, H + 1.62, s * 1.15, 0.09, 0.36, 0xf0c060, 6); b.aux.set(0, 0, -1); }
  b.lathe("tenantDish", [[1, 0], [1, 0.12], [0.94, 0.4], [0.7, 0.75], [0.12, 0.94], [0.14, 1]], 0, H, 0, 0.75, 0.85, 0x8f979a, 12);
  for (const s of [-1, 1]) { const z = s * 4.9; b.box(0, 1.0, z, 1.0, 0.14, 1.0, I.rust); for (const dx of [-0.42, 0.42]) { b.box(dx, 0.5, z - s * 0.42, 0.1, 1, 0.1, I.woodDark); b.box(dx, 1.9, z + s * 0.44, 0.1, 3.8, 0.1, I.woodDark); } for (const y of [1.9, 2.5, 3.1, 3.6]) b.box(0, y, z + s * 0.44, 0.9, 0.2, 0.06, I.woodDark); }
});
// A front door at the head of its own stair, with no house behind it.
const tenantDoor = tenantStill("stairdoor", (b) => {
  const I = TENANT_INK, n = 9, rise = 0.42, run = 0.62;
  for (let i = 0; i < n; i++) b.box(-(n - i) * run, (i + 1) * rise / 2, 0, run, (i + 1) * rise, 3, i % 2 ? 0xc0baa9 : 0xb0ab9b);
  const y = n * rise; b.box(0.9, y / 2, 0, 1.8, y, 3, 0xb0ab9b); for (const s of [-1, 1]) { b.box(0.9, y + 1.9, s * 1.0, 0.45, 3.8, 0.42, I.chalk); for (let i = 1; i < n; i += 2) b.box(-(n - i) * run, (i + 1) * rise + 0.55, s * 1.4, 0.07, 1.1, 0.07, I.iron); b.skin([[-(n - 0.5) * run, 1.4 + rise, s * 1.4], [0, y + 1.3, s * 1.4]], () => 0.05, () => I.iron, 5); }
  b.box(0.9, y + 3.95, 0, 0.5, 0.4, 2.9, I.chalk); b.box(0.9, y + 4.25, 0, 0.8, 0.2, 3.2, I.chalk); b.box(0.9, y + 1.85, 0, 0.12, 3.7, 1.6, 0x26362f); for (const p of [0.95, 2.75]) for (const s of [-1, 1]) b.box(0.84, y + p, s * 0.38, 0.12, 1.4, 0.56, 0x34483f); b.box(0.78, y + 1.8, -0.6, 0.12, 0.14, 0.14, I.brass);
}, 0.35);
// A ladder to a hatch, which is ajar.
const tenantLadder = tenantStill("ladder", (b) => {
  const I = TENANT_INK, H = 30, lean = 5, w = 0.75; for (const s of [-1, 1]) b.skin([[-lean, 0, s * w], [0, H, s * w]], () => 0.11, () => I.wood, 5); for (let y = 0.8; y < H; y += 0.9) b.box(-lean * (1 - y / H), y, 0, 0.12, 0.12, w * 2, I.woodDark);
  const Y = H + 0.3; for (const s of [-1, 1]) { b.box(0, Y, s * 1.7, 3.8, 0.35, 0.4, I.chalk); b.box(s * 1.7, Y, 0, 0.4, 0.35, 3.8, I.chalk); } b.boxR(1.4, Y - 1.5, 0, 0.16, 3.1, 3.0, 0x26362f, 0, 0, 0.18); b.box(0, Y + 0.12, 0, 3.4, 0.05, 3.4, 0x14161a);
}, 0.15);
// A cloud that sags on a crutch.
const tenantCloud: TenantMaker = (cast, x, z, side) => {
  const crutch = cast.add("crutch", (b) => { const I = TENANT_INK; b.skin([[0, 0, 0], [0, 6.2, 0]], () => 0.13, () => I.wood, 6); for (const s of [-1, 1]) b.skin([[0, 6, 0], [0, 7.4, s * 0.55], [0, 9.4, s * 0.8]], () => 0.11, () => I.wood, 5); b.skin([[0, 9.2, -1.1], [0, 9.6, 0], [0, 9.2, 1.1]], () => 0.2, () => I.rust, 6); });
  const cloud = cast.add("cloud", (b) => { for (const [cx, cy, cz, r, sy] of [[0, 0.6, 0, 2.4, 0.8], [2.6, 0.9, 0.9, 2.9, 0.8], [5.6, 0.1, 0.2, 2.6, 0.75], [8.2, -1.4, -0.3, 1.9, 0.7], [-2.6, -0.1, -0.5, 2.1, 0.75], [-4.9, -1.5, 0.2, 1.6, 0.7], [2.9, 2.4, -0.7, 2.1, 0.8]]) b.lathe("tenantPuff", [[0, 0], [0.55, 0.08], [0.88, 0.27], [1, 0.5], [0.88, 0.73], [0.55, 0.92], [0, 1]], cx, cy - r * sy, cz, r, 2 * r * sy, 0xf6f7f6, 14); });
  return { x, ids: [crutch, cloud], frame(t) { cast.put(crutch, tenantSet(tenantN, x, 0, z, side * 1.1)); cast.put(cloud, tenantSet(tenantN, x, 11 + 0.18 * Math.sin(t * 0.7), z, side * 1.1, 0.02 * Math.sin(t * 0.5))); } };
};
// A man who rows a boat round on the sand, which leaves a wake.
const tenantBoat: TenantMaker = (cast, x, z, _side, seed) => {
  const R = 12.5, S = 1.7, turn = 1.5 / R, I = TENANT_INK, start = hash2(seed, 3) * TENANT_TAU, boat = cast.add("boat", (b) => {
    const st = [[-2.0, 0.42, 0.62], [-1.2, 0.62, 0.56], [0, 0.7, 0.54], [1.1, 0.52, 0.6], [1.8, 0.24, 0.72], [2.3, 0.02, 0.86]], edge = (i: number, s: number, k: number): [number, number, number] => { const [px, w, y] = st[i]; return k === 0 ? [px, y, s * w] : k === 1 ? [px * 0.97, y * 0.45, s * w * 0.9] : [px * 0.9, -0.1, s * w * 0.35]; };
    for (let i = 0; i + 1 < st.length; i++) for (const s of [-1, 1]) for (const k of [0, 1]) for (const f of [1, -1]) { const n: [number, number, number] = [0, k ? -0.4 * f : 0, s * f], C = [edge(i, s, k), edge(i + 1, s, k), edge(i + 1, s, k + 1), edge(i, s, k + 1)], ink = f < 0 ? 0x6e5a42 : k ? 0x4a3a2c : 0x8a4a38; for (const v of C) v[2] += f < 0 ? -0.02 * s : 0; b.tri(...C[0], ...C[1], ...C[2], ink, n); b.tri(...C[0], ...C[2], ...C[3], ink, n); }
    b.box(-1.98, 0.25, 0, 0.06, 0.72, 0.8, 0x8a4a38); b.box(0, 0.06, 0, 3, 0.04, 0.8, 0x6e5a42); for (const px of [-1.55, 0.1]) b.box(px, 0.34, 0, 0.32, 0.05, 1.2, I.wood); for (let i = 0; i + 1 < st.length; i++) for (const s of [-1, 1]) b.skin([[st[i][0], st[i][2], s * st[i][1]], [st[i + 1][0], st[i + 1][2], s * st[i + 1][1]]], () => 0.035, () => I.chalk, 4);
  });
  const wake = cast.add("wake", (b) => {
    for (const s of [-1, 1]) for (let i = 0; i < 18; i++) { const at = (a: number, k: number, y: number): [number, number, number] => { const r = R + s * (0.5 + a * 2.3) + k * 0.55 * (1 + a * 0.4); return [Math.cos(-a) * r, y, Math.sin(-a) * r]; }, high = (a: number) => 0.55 * Math.max(0, 1 - a / 2) + 0.02, a = -0.12 + 2.02 * i / 18, c = a + 2.02 / 18; for (const k of [-1, 1]) { b.tri(...at(a, 0, high(a)), ...at(c, 0, high(c)), ...at(c, k, 0.005), 0xe9d9b4, [0, 1, 0]); b.tri(...at(a, 0, high(a)), ...at(c, k, 0.005), ...at(a, k, 0.005), 0xe9d9b4, [0, 1, 0]); } }
    for (let k = 1; k < 7; k++) { const a = 0.18 + k * 0.17, w = 0.4 + a * 1.9; b.boxR(Math.cos(-a) * R, 0, Math.sin(-a) * R, w * 1.7, 0.16 * (1 - a / 2), 0.5, 0xe9d9b4, 0, a, 0); }
  }), man = tenantMan(cast, 0xb0a898), oars = [0, 1].map(() => cast.add("oar", (b) => { b.tubeSeg(0, -0.42, 0, 0.022, 0.84, I.wood, 5); b.box(0, -0.9, 0, 0.03, 0.26, 0.12, I.chalk); })), up = new THREE.Vector3(0, 1, 0);
  return { x, ids: [boat, wake, ...man, ...oars], frame(t) {
    const a = turn * t + start, yaw = -(a + Math.PI / 2), beat = plainMod(t / 2.8, 1), pull = beat < 0.45, sweep = pull ? 0.6 - 1.2 * lensSoft(beat / 0.45) : -0.6 + 1.2 * lensSoft((beat - 0.45) / 0.55), dip = pull ? Math.sin(Math.PI * tenantClamp(beat / 0.45)) : 0, p = tenantPose;
    const M = tenantSet(tenantO, x + Math.cos(a) * R, -0.1 + 0.05 * Math.sin(t * 1.1), z + Math.sin(a) * R, yaw, 0.03 + 0.03 * Math.sin(beat * TENANT_TAU), 0.03 * Math.sin(t * 0.9), S); cast.put(boat, M); cast.put(wake, tenantSet(tenantN, x, 0, z, -(a - 0.16)));
    tenantA.set(0.1, 0.4, 0).applyMatrix4(M); tenantSit(p, tenantA.x, tenantA.y + 0.17, tenantA.z, yaw + Math.PI, 1.45); p.lean = 0.12 + 0.35 * sweep;
    for (const i of [0, 1]) { const k = i ? -1 : 1, lock = tenantA.set(-0.35, 0.62, k * 0.7).applyMatrix4(M), blade = tenantB.set(-0.35 + 1.5 * Math.sin(sweep), pull ? 0.12 - 0.2 * dip : 0.62, k * (0.7 + 1.5 * Math.cos(sweep))).applyMatrix4(M), hand = tenantC.copy(lock).lerp(blade, -0.36); p.hands[i].copy(hand); cast.put(oars[i], tenantBone(tenantN, hand, blade, up, 1.7, hand.distanceTo(blade) * 1.12)); }
    tenantPut(p, man, cast);
  } };
};
// The shadows of three men, each five times a man's size, who walk over the plain. Nobody casts them.
const tenantNobody: TenantMaker = (cast, x, z, side, seed) => {
  const men = [0, 1, 2].map(() => tenantMan(cast, 0, "shadow")), from = hash2(seed, 5) * 40;
  return { x, ids: men.flat(), frame(t) { men.forEach((ids, i) => { tenantWalk(tenantPose, (d) => [x + i * 9 - 9, z + side * (d - 45), -side * Math.PI / 2], 25 + from * 0.3 + i * 7 + 2.6 * t, 5, 0.6); tenantPut(tenantPose, ids, cast); }); } };
};
// A man rides a bicycle round on the sand, and the shadow under his wheels is of a man on a galloping horse, far bigger than he is.
const tenantCyclist: TenantMaker = (cast, x, z, _side, seed) => {
  const R = 11, S = 2.3, pace = 4.4, H = 4, I = TENANT_INK, start = hash2(seed, 7) * TENANT_TAU, frame = cast.add("bicycle", (b) => { const p = (...q: number[][]) => { for (let i = 0; i + 1 < q.length; i++) b.skin([q[i], q[i + 1]], () => 0.024, () => 0x5a2a28, 4); }; p([-0.5, 0.36, 0], [0, 0.32, 0], [-0.17, 0.88, 0], [-0.5, 0.36, 0]); p([0, 0.32, 0], [0.38, 0.76, 0], [-0.13, 0.78, 0]); p([0.55, 0.36, 0], [0.36, 0.98, 0]); p([0.36, 0.98, -0.24], [0.36, 0.98, 0.24]); b.box(-0.19, 0.92, 0, 0.28, 0.06, 0.16, I.black); }, "lit");
  const wheels = [0, 1].map(() => cast.add("wheel", (b) => { b.skin(Array.from({ length: 15 }, (_, i) => [Math.cos(i / 14 * TENANT_TAU) * 0.33, Math.sin(i / 14 * TENANT_TAU) * 0.33, 0]), () => 0.028, () => I.black, 4); for (let i = 0; i < 4; i++) b.boxR(0, 0, 0, 0.64, 0.012, 0.012, 0x7f8a94, 0, 0, i * Math.PI / 4); }, "lit"));
  const man = tenantMan(cast, 0x2a2c33, "lit"), rods = Array.from({ length: 22 }, () => cast.add("shaderod", tenantRod(0), "shadow"));
  return { x, ids: [frame, ...wheels, ...man, ...rods], frame(t) {
    const a = start + pace * t / R, yaw = -(a + Math.PI / 2), px = x + R * Math.cos(a), pz = z + R * Math.sin(a), M = tenantSet(tenantO, px, 0, pz, yaw, 0, -0.09, S), p = tenantPose; cast.put(frame, M);
    for (const k of [0, 1]) cast.put(wheels[k], tenantTorso.multiplyMatrices(M, tenantSet(tenantN, k ? 0.55 : -0.5, 0.36, 0, 0, -pace * t / (0.36 * S))));
    tenantA.set(-0.17, 1.02, 0).applyMatrix4(M); tenantSit(p, tenantA.x, tenantA.y, tenantA.z, yaw, S * 0.95); p.lean = 0.2; const c = pace * t / (0.95 * S);
    for (const k of [0, 1]) { const q = c + k * Math.PI; p.feet[k].set(0.16 * Math.cos(-q) - 0.05, 0.42 + 0.16 * Math.sin(-q), (k ? 1 : -1) * 0.12).applyMatrix4(M); p.hands[k].set(0.36, 1.02, (k ? 1 : -1) * 0.22).applyMatrix4(M); }
    tenantPut(p, man, cast);
    const g = t * 1.25, G = tenantSet(tenantO, px, 0.08 * Math.max(0, Math.sin(g * TENANT_TAU)) * H, pz, yaw, 0.06 * Math.sin(t * TENANT_TAU * 1.25), 0, H); let n = 0;
    const part = (x0: number, y0: number, x1: number, y1: number, r: number) => cast.put(rods[n++], tenantBone(tenantN, tenantA.set(x0, y0, 0).applyMatrix4(G), tenantB.set(x1, y1, 0).applyMatrix4(G), tenantSideways, r * H, tenantA.distanceTo(tenantB)));
    part(-0.75, 1.22, 0.7, 1.26, 0.28); part(0.55, 1.35, 1.1, 2.0, 0.16); part(1.02, 2.0, 1.5, 1.7, 0.1); part(1.02, 2.05, 1, 2.2, 0.03); part(-0.85, 1.35, -1.35, 1.2 + 0.1 * Math.sin(g * 9), 0.08); part(-1.35, 1.2, -1.6, 0.85, 0.06);
    for (const [hx, lead] of [[0.5, 0], [0.42, 0.14], [-0.68, 0.5], [-0.6, 0.62]]) { const u = (g + lead) * TENANT_TAU, s1 = 0.75 * Math.sin(u), s2 = s1 - 0.9 * Math.max(0, Math.cos(u)), kx = hx + 0.55 * Math.sin(s1), ky = 1.1 - 0.55 * Math.cos(s1); part(hx, 1.1, kx, ky, 0.09); part(kx, ky, kx + 0.58 * Math.sin(s2), Math.max(0.02, ky - 0.58 * Math.cos(s2)), 0.05); }
    part(-0.05, 1.5, 0.08, 2.15, 0.17); part(0.12, 2.3, 0.14, 2.62, 0.11); part(0, 2.52, 0.28, 2.52, 0.05); part(0.05, 2.05, 0.5, 1.7, 0.05); part(-0.02, 1.45, 0.2, 0.95, 0.08);
    while (n < rods.length) part(0, 0, 0, 0.01, 0.001);
  } };
};
const PLAIN_TENANTS: TenantMaker[] = [tenantChair, tenantDoor, tenantLadder, tenantCloud, tenantKey, tenantTable, tenantBoat, tenantNobody, tenantCyclist];
// One tenant for each of `places` ([x, z] on the plain), no two alike, picked by the seed.
export function plainTenants(cast: PlainCast, seed: number, places: readonly (readonly [number, number])[]): PlainTenant[] {
  const order = PLAIN_TENANTS.map((make, i) => ({ make, k: hash2(seed, i, 17) })).sort((a, b) => a.k - b.k);
  return places.map(([x, z], i) => order[i % order.length].make(cast, x, z, Math.sign(z), seed + i));
}
