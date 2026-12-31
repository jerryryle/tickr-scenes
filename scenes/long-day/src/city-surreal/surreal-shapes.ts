// The surreal town's shapes: what its people wear and its scenes hold that a box cannot show. Each is an instanced mesh of its own,
// made the first time that a set of figures draws one (surreal-folk.ts says what they are for).
//
// Figures (figure.ts) draws them for everybody else (`Figures.surreal`). The people and the scenes are part of the street life, which
// runs without drawing (make headless), so they name this file for its types alone.
import * as THREE from "three@0.187.0";
import type { V3 } from "../bodies.ts";
import type { Figures } from "../figure.ts";
import { Batch, markInstances, packGeometry } from "../geom.ts";
import { SUF_PELVIS } from "./surreal-folk.ts";

export type SurrealShape = "man" | "woman" | "bowler" | "cloche" | "cloth" | "puff" | "canopy" | "piano" | "wing" | "cone" | "sky";
// How many of each may be on show at once.
const SUF_ROOM: Record<SurrealShape, number> = { man: 64, woman: 48, bowler: 64, cloche: 48, cloth: 4, puff: 48, canopy: 2, piano: 1, wing: 24, cone: 2, sky: 200 };
type SufFace = [number, number, number];
// A tapering block between two levels, each [height, depth along x, width along z].
function sufTaper(b: Batch, lo: number[], hi: number[], foot = false, top = false) {
  const at = ([y, d, w]: number[], i: number): SufFace => [(i === 1 || i === 2 ? 1 : -1) * d / 2, y, (i < 2 ? -1 : 1) * w / 2], four = (p: SufFace, q: SufFace, r: SufFace, t: SufFace, n: SufFace) => { b.tri(...p, ...q, ...r, 0xffffff, n); b.tri(...p, ...r, ...t, 0xffffff, n); };
  ([[0, 0, -1], [1, 0, 0], [0, 0, 1], [-1, 0, 0]] as SufFace[]).forEach((n, i) => { const k = (i + 1) % 4; four(at(lo, i), at(lo, k), at(hi, k), at(hi, i), n); });
  if (foot) four(at(lo, 0), at(lo, 1), at(lo, 2), at(lo, 3), [0, -1, 0]);
  if (top) four(at(hi, 0), at(hi, 1), at(hi, 2), at(hi, 3), [0, 1, 0]);
}
const SUF_DOME = [[1, 0], [1.02, 0.42], [0.86, 0.76], [0.5, 0.96], [0, 1]] as const, SUF_FELT = 0x6a6a6a;   // (a hat's felt beside its band, whose colour the hat is drawn in)
// Half a bird seen from above, from its head at +x to its tail, in half lengths and half wingspans.
const SUF_EDGE = [[1, 0], [0.96, 0.08], [0.68, 0.11], [0.5, 0.2], [0.56, 0.46], [0.46, 0.76], [0.24, 0.88], [0.06, 0.89], [0, 1]];
const SUF_DRAW: Record<SurrealShape, (b: Batch) => void> = {
  // The two coats, from the hem to the shoulders, their origin between the hips.
  man(b) { const y = (v: number) => v - SUF_PELVIS; sufTaper(b, [y(0.42), 0.46, 0.6], [y(1.02), 0.32, 0.47], true); sufTaper(b, [y(1.02), 0.32, 0.47], [y(1.33), 0.32, 0.56]); sufTaper(b, [y(1.33), 0.32, 0.56], [y(1.49), 0.22, 0.46], false, true); },
  woman(b) { const y = (v: number) => v - SUF_PELVIS; sufTaper(b, [y(0.33), 0.54, 0.64], [y(1.04), 0.28, 0.38], true); sufTaper(b, [y(1.04), 0.28, 0.38], [y(1.32), 0.3, 0.47]); sufTaper(b, [y(1.32), 0.3, 0.47], [y(1.48), 0.21, 0.4], false, true); },
  // The hats, their origin at the brim.
  bowler(b) { b.cyl(0, 0, 0, 0.27, 0.04, SUF_FELT, 12); b.lathe("sufDome", SUF_DOME, 0, 0.01, 0, 0.19, 0.24, SUF_FELT, 12); b.cyl(0, 0.05, 0, 0.198, 0.05, 0xffffff, 12); },
  cloche(b) { b.cyl(0.01, 0, 0, 0.28, 0.035, SUF_FELT, 12); b.lathe("sufCloche", [[1, 0], [0.98, 0.5], [0.75, 0.86], [0, 1]], 0, 0, 0, 0.18, 0.19, SUF_FELT, 12); b.cyl(0, 0.04, 0, 0.186, 0.055, 0xffffff, 12); },
  // A cloth over a whole head, drawn in at the neck and lying on the shoulders, its origin at the neck.
  cloth(b) {
    b.lathe("sufWrap", [[0.5, 0], [0.62, 0.16], [0.94, 0.42], [1, 0.62], [0.86, 0.84], [0.5, 0.97], [0, 1]], 0, 0, 0, 0.15, 0.37, 0xffffff, 9); b.lathe("sufFall", [[1, 0], [0.8, 0.35], [0.36, 1]], 0, -0.13, 0, 0.225, 0.19, 0xffffff, 9);
  },
  // One puff of a cloud, a ball of radius 1 about the origin.
  puff(b) { b.lathe("sufPuff", [[0, 0], [0.6, 0.1], [0.94, 0.33], [1, 0.52], [0.86, 0.76], [0.5, 0.94], [0, 1]], 0, -1, 0, 1, 2, 0xffffff, 10); },
  // An open umbrella of radius 1, its rim at y 0. It has an upper and an under side.
  canopy(b) {
    const p = (i: number, r: number, y: number): SufFace => [Math.cos(i * Math.PI / 4) * r, y, Math.sin(i * Math.PI / 4) * r];
    for (let i = 0; i < 8; i++) for (const [up, c] of [[1, i % 2 ? 0xd8d8d8 : 0xffffff], [-1, 0xffffff]]) { const a = p(i, 1, 0), d = p(i + 1, 1, 0), e = p(i, 0.6, 0.22), f = p(i + 1, 0.6, 0.22), n: SufFace = [0, up, 0]; b.tri(...a, ...d, ...f, c, n); b.tri(...a, ...f, ...e, c, n); b.tri(...e, ...f, 0, 0.33, 0, c, n); }
  },
  // A grand piano in its own colours, its keyboard at +x and its lid open on a stick.
  piano(b) {
    const E = [[1.05, -0.78], [1.05, 0.78], [0.2, 0.78], [-0.35, 0.55], [-0.85, 0.2], [-1.25, 0.05], [-1.5, -0.25], [-1.45, -0.6], [-1.2, -0.78]], C = 0x15161a, lid = ([x, z]: number[]): SufFace => { const w = z + 0.78; return [Math.min(x, 0.75), 1.02 + w * 0.78, -0.78 + w * 0.63]; };
    E.forEach((a, i) => { const c = E[(i + 1) % E.length], n: SufFace = [(a[0] + c[0]) / 2 + 0.2, 0, (a[1] + c[1]) / 2 + 0.2]; b.tri(a[0], 0.6, a[1], c[0], 0.6, c[1], c[0], 1, c[1], C, n); b.tri(a[0], 0.6, a[1], c[0], 1, c[1], a[0], 1, a[1], C, n); });
    for (let i = 1; i + 1 < E.length; i++) {
      const [p, q, r] = [E[0], E[i], E[i + 1]]; b.tri(p[0], 0.6, p[1], q[0], 0.6, q[1], r[0], 0.6, r[1], 0x24252b, [0, -1, 0]); b.tri(p[0], 0.96, p[1], q[0], 0.96, q[1], r[0], 0.96, r[1], 0xa8843e, [0, 1, 0]);
      for (const s of [-1, 1]) { const [u, v, w] = [lid(p), lid(q), lid(r)].map((o) => [o[0], o[1] + s * 0.02, o[2]] as SufFace); b.tri(...u, ...v, ...w, s > 0 ? 0x1d1e24 : 0x3a3b44, [0, s, 0]); }
    }
    b.boxR(0.4, 1.45, 0.5, 0.05, 1, 0.05, C, 0.2, 0, 0); b.box(1.2, 0.72, 0, 0.34, 0.14, 1.56, C); b.box(1.24, 0.81, 0, 0.24, 0.05, 1.3, 0xece6d6);
    for (const [x, z] of [[0.85, -0.6], [0.85, 0.6], [-1.15, -0.4]]) b.cyl(x, 0.3, z, 0.07, 0.6, C, 6);
  },
  // One half of a bird that is a hole into the sky, hinged along its body on the x axis and reaching to +z; the other half is this one mirrored. Both faces are drawn.
  wing(b) {
    const rim = [...SUF_EDGE, ...SUF_EDGE.slice(1).map(([x, z]) => [x - 1, 1 - z])], tris = THREE.ShapeUtils.triangulateShape(rim.map(([x, z]) => new THREE.Vector2(x, z)), []);
    for (const t of tris) for (const s of [-1, 1]) { const [p, q, r] = t.map((i) => [rim[i][0], s * 0.004, rim[i][1]] as SufFace); b.tri(...p, ...q, ...r, 0xffffff, [0, s, 0]); }
  },
  // The air under a lamp: its point at the origin, 1 m down and 1 m in radius at its foot, with the floor it falls on.
  cone(b) { for (let i = 0; i < 28; i++) { const p = (k: number): SufFace => [Math.cos(k * Math.PI / 14), -1, Math.sin(k * Math.PI / 14)], a = p(i), c = p(i + 1); b.tri(0, 0, 0, ...a, ...c, 0xffffff, [a[0], 0, a[2]]); b.tri(0, -1, 0, ...a, ...c, 0xffffff, [0, 1, 0]); } },
  sky(b) { b.box(0, 0, 0, 1, 1, 1, 0xffffff); },
};
let SUF_SKY: THREE.ShaderMaterial | null = null, SUF_AIR: THREE.MeshBasicMaterial | null = null;
// The noon sky with small clouds, by the direction from the eye.
const sufSky = () => SUF_SKY ??= new THREE.ShaderMaterial({
  vertexShader: `varying vec3 vRay; void main() { vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); vRay = w.xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `varying vec3 vRay;
    float skh(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
    float skn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(skh(i), skh(i + vec2(1, 0)), f.x), mix(skh(i + vec2(0, 1)), skh(i + vec2(1, 1)), f.x), f.y); }
    void main() {
      vec3 d = normalize(vRay); vec2 q = vec2(atan(d.z, d.x) * 9.0, d.y * 16.0);
      float n = skn(q) * 0.6 + skn(q * 2.1 + 7.0) * 0.3 + skn(q * 4.3 + 3.0) * 0.1, c = smoothstep(0.52, 0.66, n);
      vec3 sky = mix(vec3(0.62, 0.80, 0.93), vec3(0.27, 0.53, 0.82), clamp(d.y * 2.0 + 0.35, 0.0, 1.0));
      gl_FragColor = vec4(mix(sky, mix(vec3(0.80, 0.84, 0.88), vec3(1.0), smoothstep(0.55, 0.8, n)), c), 1.0);
    }`,
});
// (The lit air of the lamp of the other hour. Its opacity is set each frame that one is drawn: surrealAir.)
const sufAir = () => SUF_AIR ??= new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false, vertexColors: true });
export function surrealAir(opacity: number) { sufAir().opacity = opacity; }

const sufHole = (k: SurrealShape) => k === "sky" || k === "wing";   // (the shapes that are holes into the sky)
interface SufSet { mesh: THREE.InstancedMesh; n: number }
const SUF_SETS = new WeakMap<Figures, Partial<Record<SurrealShape, SufSet>>>();
const sufSets = (F: Figures) => { let s = SUF_SETS.get(F); if (!s) SUF_SETS.set(F, s = {}); return s; };
// Figures.begin and Figures.end_ call these, so that what was drawn last frame goes and what was drawn in this one shows.
export function surrealBegin(F: Figures) { const S = SUF_SETS.get(F); if (S) for (const k in S) S[k as SurrealShape]!.n = 0; }
export function surrealEnd(F: Figures) { const S = SUF_SETS.get(F); if (S) for (const k in S) { const { mesh, n } = S[k as SurrealShape]!; mesh.count = n; mesh.visible = n > 0; if (n) markInstances(mesh); } }
// The instanced mesh of a shape in a set of figures, made the first time that somebody wears it.
function sufSetOf(F: Figures, kind: SurrealShape): SufSet {
  const S = sufSets(F), was = S[kind]; if (was) return was;
  const own = F.mesh.material as THREE.Material, b = new Batch(); SUF_DRAW[kind](b);
  const mesh = new THREE.InstancedMesh(packGeometry(b.build(own)!.geometry), sufHole(kind) ? sufSky() : kind === "cone" ? sufAir() : own, SUF_ROOM[kind]);
  mesh.name = `surreal-${kind}`; mesh.frustumCulled = false; mesh.count = 0; if (kind === "cone") mesh.renderOrder = 3;
  if (!sufHole(kind)) for (let i = 0; i < SUF_ROOM[kind]; i++) mesh.setColorAt(i, sufInk.setHex(0xffffff));
  F.mesh.parent!.add(mesh); return S[kind] = { mesh, n: 0 };
}
const sufInk = new THREE.Color(), sufM = new THREE.Matrix4(), sufQ = new THREE.Quaternion(), sufE = new THREE.Euler(), sufP = new THREE.Vector3(), sufS = new THREE.Vector3(), sufD = new THREE.Vector3(), sufDown = new THREE.Vector3(0, -1, 0), sufSlope: V3 = [0, 0, 0];
// Puts the matrix just composed into a shape's next place, lifted and sheared by a hill town's ground as a box is.
function sufPlace(F: Figures, kind: SurrealShape, x: number, z: number, color: number, bright: number) {
  const s = sufSetOf(F, kind); if (s.n >= SUF_ROOM[kind]) return;
  if (F.drape) { const e = sufM.elements, r = sufSlope; F.drape.at(x, z, r); for (let j = 0; j < 12; j += 4) e[j + 1] += r[1] * e[j] + r[2] * e[j + 2]; e[13] += r[0]; }
  s.mesh.setMatrixAt(s.n, sufM); if (!sufHole(kind)) s.mesh.setColorAt(s.n, sufInk.setHex(color).multiplyScalar(bright)); s.n++;
}
// A shape at (x, y, z), sized along its own axes and turned as Figures.box turns a box. `bright` over 1 keeps a cloud white in the dark.
export function surrealShape(F: Figures, kind: SurrealShape, x: number, y: number, z: number, sx: number, sy: number, sz: number, yaw: number, pitch: number, color: number, roll = 0, bright = 1) {
  sufM.compose(sufP.set(x, y, z), sufQ.setFromEuler(sufE.set(roll, yaw, pitch, "YXZ")), sufS.set(sx, sy, sz)); sufPlace(F, kind, x, z, color, bright);
}
// A bar from a to b that is a hole into the sky.
export function surrealHoleBar(F: Figures, a: V3, b: V3, w: number) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); if (l < 1e-5) return;
  sufM.compose(sufP.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), sufQ.setFromUnitVectors(sufDown, sufD.set((b[0] - a[0]) / l, (b[1] - a[1]) / l, (b[2] - a[2]) / l)), sufS.set(w, l, w)); sufPlace(F, "sky", sufP.x, sufP.z, 0, 1);
}
