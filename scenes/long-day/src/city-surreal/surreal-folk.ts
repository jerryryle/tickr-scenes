// The surreal town's people. Everybody wears a sober coat and a bowler or a cloche, and a few of them are impossible.
// `surrealPerson` dresses the crowd (figure.ts Figures.person), and the town's vignettes (surreal-life.ts) pose people of their
// own with `surrealWalk` or `surrealStand` and draw them with `surrealFigure`.
//
// Limbs, faces and hands are boxes in the crowd's own mesh. What a box cannot show, such as a tapering coat or a round hat, is a
// **shape**: an instanced mesh of its own in the same material, one draw for each shape on show and none for the others
// (`surrealShape`). Whatever is a hole into the noon sky is a box of the shape "sky", whose material finds its picture by the
// direction from the eye, so that every hole shows a part of one sky by day and by night.
//
// A walker's feet are planted a step apart, and each leg bends to reach from the hip to its foot, so a foot on the ground
// stays where it is. A pose is in the person's own frame, for somebody of size 1: forward, up and to the right (m).
import * as THREE from "three@0.187.0";
import type { Body, V3 } from "../bodies.ts";
import type { Figures } from "../figure.ts";
import { Batch, markInstances, packGeometry } from "../geom.ts";
import { CURB_H } from "../grid.ts";

const SUF_PELVIS = 0.86, SUF_NECK = 1.48, SUF_SHOULDER = 1.4;   // m, for size 1: the heights that the body is built about
const SUF_THIGH = 0.42, SUF_SHIN = 0.4, SUF_ANKLE = 0.08, SUF_ARM = 0.29;   // m: the bones, an arm's two being alike
const SUF_STEP = 0.66, SUF_HOLD = 0.58;   // m: a step; the share of a step on each side of a planted foot for which it stays planted
export const SURREAL_STRIDE = SUF_STEP;
export const SURREAL_BIG = 1.17;   // how much larger than life everybody is, so that they are made out from the truck's camera
export const SURREAL_CHALK = 0xe0d9c8, SURREAL_GREEN = 0x7fa83a;   // the town's trim, and the green that only impossible things have
const SUF_SHOE = 0x141416, SUF_GLOVE = 0x2b2624, SUF_WOOD = 0x6b4a2c;

const sufClamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const surrealEase = (v: number) => { const c = sufClamp(v); return c * c * (3 - 2 * c); };
const sufMix = (a: number, b: number, u: number) => a + (b - a) * u;

// ---- the shapes ---------------------------------------------------------------------------------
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
// A box that is a hole into the sky, and a bar of it from a to b.
export const surrealHole = (F: Figures, x: number, y: number, z: number, sx: number, sy: number, sz: number, yaw: number, pitch = 0, roll = 0) => surrealShape(F, "sky", x, y, z, sx, sy, sz, yaw, pitch, 0, roll);
function sufHoleBar(F: Figures, a: V3, b: V3, w: number) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); if (l < 1e-5) return;
  sufM.compose(sufP.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), sufQ.setFromUnitVectors(sufDown, sufD.set((b[0] - a[0]) / l, (b[1] - a[1]) / l, (b[2] - a[2]) / l)), sufS.set(w, l, w)); sufPlace(F, "sky", sufP.x, sufP.z, 0, 1);
}

// ---- the looks ----------------------------------------------------------------------------------
// `head`: "cloth" is covered by a cloth, "none" is a hat that hangs over an open collar, and "straw" is a gardener's straw hat.
// `coat` is the shape's colour, `band` the hat's ribbon. `sky` makes the whole person a hole.
export interface SurrealLook { coat: number; legs: number; band: number; skin: number; hair: number; woman?: boolean; head?: "cloth" | "none" | "straw" | "bare"; sky?: boolean; apron?: number; carry?: "case" | "cane" }
const SUF_COATS = [0x1c1e24, 0x2a2c32, 0x24221f, 0x33353c, 0x2e2622, 0x26303a, 0x4a4038], SUF_GOWNS = [0x5a2a28, 0x4a2a28, 0x26303a, 0x2e2622, 0x444a3e, 0x57483a], SUF_BANDS = [0x3c3e46, 0x3c3e46, 0x35322e, 0x4a4038];
export const surrealMan = (coat: number, o: Partial<SurrealLook> = {}): SurrealLook => ({ coat, legs: 0x2b2c31, band: 0x3c3e46, skin: 0xe0ac86, hair: 0x3a2c22, ...o });
export const surrealWoman = (coat: number, o: Partial<SurrealLook> = {}): SurrealLook => ({ coat, legs: 0x3a3330, band: 0x57483a, skin: 0xe3b795, hair: 0x4a3322, woman: true, ...o });
// The coat, hat and bag of a person of the crowd, picked from their own colours, so that they stay theirs from frame to frame and on a scrub.
function sufLookOf(b: Body): SurrealLook {
  const k = ((b.shirt * 7 + b.pants * 13 + b.skin * 3 + b.hair) >>> 0) % 997, h = Math.imul(k + 1, 2654435761) >>> 0, pick = (a: number[], i: number) => a[(h >>> i) % a.length], bag = (h >>> 17) % 6, child = (b.s ?? 1) < 0.8;
  const o: Partial<SurrealLook> = { skin: b.skin, hair: b.hair, head: child ? "bare" : undefined, carry: child ? undefined : bag === 0 ? "case" : bag === 1 ? "cane" : undefined };
  return (h >>> 7) % 20 < 8 ? surrealWoman(pick(SUF_GOWNS, 3), o) : surrealMan(pick(SUF_COATS, 3), { ...o, band: pick(SUF_BANDS, 11) });
}

// ---- the poses ----------------------------------------------------------------------------------
// Somebody at (x, y, z), the ground under them, facing yaw. `rise` tips their whole frame back: at a right angle they stand on an upright
// surface and face up it. The hips' height, the feet and the hands are for size 1; a foot is its ankle and how far its toe is up.
export interface SurrealPose { x: number; y: number; z: number; yaw: number; rise: number; s: number; hip: number; lean: number; tilt: number; twist: number; turn: number; nod: number; feet: [V3, V3]; toes: [number, number]; hands: [V3, V3] }
export const surrealPose = (): SurrealPose => ({ x: 0, y: 0, z: 0, yaw: 0, rise: 0, s: 1, hip: SUF_PELVIS, lean: 0, tilt: 0, twist: 0, turn: 0, nod: 0, feet: [[0, 0, 0], [0, 0, 0]], toes: [0, 0], hands: [[0, 0, 0], [0, 0, 0]] });
function sufAt(p: SurrealPose, x: number, y: number, z: number, yaw: number, s: number) { p.x = x; p.y = y; p.z = z; p.yaw = yaw; p.s = s; p.rise = p.lean = p.tilt = p.twist = p.turn = p.nod = 0; }
// A hand at the side, the arm swung forward by `a` and a little bent.
function sufSwing(h: V3, i: number, a: number) { const b = a + 0.22 + 0.25 * Math.max(0, a); h[0] = SUF_ARM * (Math.sin(a) + Math.sin(b)); h[1] = SUF_SHOULDER - SUF_ARM * (Math.cos(a) + Math.cos(b)); h[2] = (i ? 1 : -1) * 0.31; }
// Somebody who has walked `d` metres. Foot n is planted n steps along, and moves while the body is over the other one. A walk that begins or
// ends does so with the feet side by side: `from` and `to` say where along (m), and are best a whole number of steps apart. `ground`, for
// somebody on a slope or a stair, is how high the ground is over their own (m) at a distance ahead.
export interface SurrealGait { swing?: number; step?: number; hip?: number; from?: number; to?: number; ground?: (ahead: number) => number }
export function surrealWalk(p: SurrealPose, x: number, y: number, z: number, yaw: number, s: number, d: number, o: SurrealGait = {}) {
  sufAt(p, x, y, z, yaw, s);
  const S = o.step ?? SUF_STEP, w = d / s, hold = SUF_HOLD * S, beat = Math.PI * w / S, lo = (o.from ?? -Infinity) / s, hi = (o.to ?? Infinity) / s;
  // (A foot turns about its ball with the heel up, or about its heel with the toe up.)
  const put = (f: V3, at: number, toe: number) => { const px = toe < 0 ? 0.13 : -0.07, c = Math.cos(toe), n = Math.sin(toe), a = at - w; f[0] = a + px - px * c - SUF_ANKLE * n; f[1] = (o.ground ? o.ground(a * s) / s : 0) - px * n + SUF_ANKLE * c; };
  for (const i of [0, 1] as const) {
    const n = 2 * Math.floor((w + hold - i * S) / (2 * S)) + i, f = p.feet[i], from = n * S, to = from + 2 * S, q = (w - from) / hold; f[2] = (i ? 1 : -1) * 0.085;
    const first = from <= lo + 1e-6, last = to >= hi - 1e-6, heel = first ? 0 : -0.62, toe = last ? 0 : 0.28;   // (level at either end)
    const a = Math.max(from, lo), b = Math.min(to, hi), lift = Math.max(from + hold, lo), land = Math.min(to - hold, hi);
    if (w <= lift || a >= hi - 1e-6) { p.toes[i] = q < 0 ? (from >= hi - 1e-6 || first ? 0 : 0.28 * surrealEase((-q - 0.72) / 0.28)) : a >= hi - 1e-6 ? 0 : heel * surrealEase((q - 0.4) / 0.6); put(f, a, p.toes[i]); continue; }
    const u = sufClamp((w - lift) / Math.max(1e-6, land - lift)), e = surrealEase(u); put(f, a, heel); const [f0, y0] = f; put(f, b, toe);
    const up = f[1] > y0 ? surrealEase(u * 1.7) : surrealEase((u - 0.4) / 0.6); f[0] = sufMix(f0, f[0], e); f[1] = sufMix(y0, f[1], up) + Math.sin(Math.PI * u) * 0.05; p.toes[i] = sufMix(heel, toe, surrealEase(u * 1.15));
  }
  p.hip = (o.hip ?? 0.854) + 0.012 * Math.cos(2 * beat); p.lean = 0.03; p.twist = 0.07 * Math.sin(beat);
  for (const i of [0, 1] as const) sufSwing(p.hands[i], i, (o.swing ?? 0.42) * Math.sin(beat) * (i ? -1 : 1));
}
// Somebody who stands with their feet a little apart, or sits with their hips `seat` high (m, of size 1).
export function surrealStand(p: SurrealPose, x: number, y: number, z: number, yaw: number, s: number, seat = 0) {
  sufAt(p, x, y, z, yaw, s); p.hip = seat || 0.866;
  for (const i of [0, 1] as const) { p.feet[i][0] = seat ? 0.44 : 0; p.feet[i][1] = SUF_ANKLE; p.feet[i][2] = (i ? 1 : -1) * 0.12; p.toes[i] = 0; sufSwing(p.hands[i], i, 0); }
}
// Somebody who turns on the spot, `u` of the way round from `yaw` by `by` radians, in three small steps.
export function surrealTurn(p: SurrealPose, x: number, y: number, z: number, yaw: number, s: number, u: number, by = Math.PI) {
  surrealStand(p, x, y, z, yaw + by * surrealEase(u), s); p.lean = 0.03; const v = u * 3;
  for (const i of [0, 1] as const) { p.feet[i][2] = (i ? 1 : -1) * 0.085; p.feet[i][1] += 0.06 * (Math.max(0, Math.sin(Math.PI * sufClamp(v - i))) + (i ? 0 : Math.max(0, Math.sin(Math.PI * sufClamp(v - 2))))); }
}
// A point of a person's own frame, in the city.
export function surrealPoint(p: SurrealPose, f: number, u: number, r: number): V3 {
  const c = Math.cos(p.yaw), n = Math.sin(p.yaw), C = Math.cos(p.rise), N = Math.sin(p.rise), a = (f * C - u * N) * p.s, k = r * p.s;
  return [p.x + c * a + n * k, p.y + (f * N + u * C) * p.s, p.z - n * a + c * k];
}

// ---- the figures --------------------------------------------------------------------------------
// The joint between two bones of lengths l1 and l2 from a to b, bent toward `way` in the person's frame. A `b` out of reach is brought in to where they reach.
function sufJoint(a: V3, b: V3, l1: number, l2: number, way: V3): V3 {
  let x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2]; const far = Math.hypot(x, y, z) || 1, c = Math.min(far, l1 + l2 - 1e-3); x /= far; y /= far; z /= far;
  if (c < far) { b[0] = a[0] + x * c; b[1] = a[1] + y * c; b[2] = a[2] + z * c; }
  const k = (l1 * l1 - l2 * l2 + c * c) / (2 * c), out = Math.sqrt(Math.max(0, l1 * l1 - k * k)), dot = way[0] * x + way[1] * y + way[2] * z, w = [way[0] - x * dot, way[1] - y * dot, way[2] - z * dot], l = Math.hypot(w[0], w[1], w[2]) || 1;
  return [a[0] + x * k + w[0] / l * out, a[1] + y * k + w[1] / l * out, a[2] + z * k + w[2] / l * out];
}
const sufCopy = (v: V3): V3 => [v[0], v[1], v[2]], SUF_KNEE: V3 = [1, 0, 0];
// Draws a person. `gone` says which places (x, z) nobody is seen at, and `split` carries the body that far ahead of the legs (m). Afterwards the
// figures' handL, handR, head, footL and footR hold where those are.
export function surrealFigure(F: Figures, p: SurrealPose, L: SurrealLook, gone: ((x: number, z: number) => boolean) | null = null, split = 0) {
  const s = p.s, sky = !!L.sky, tip = p.rise - p.lean, C = Math.cos(tip), N = Math.sin(tip), body = p.yaw + p.twist, ahead = split / s;
  const at = (v: V3): V3 => surrealPoint(p, v[0], v[1], v[2]);
  // (A point of the leaning body, `u` up it from the hips, in the person's frame, and in the city.)
  const lean = (f: number, u: number, r: number): V3 => [ahead + f * Math.cos(p.lean) + u * Math.sin(p.lean), p.hip - f * Math.sin(p.lean) + u * Math.cos(p.lean), r + u * Math.sin(p.tilt)];
  const box = (o: V3, sx: number, sy: number, sz: number, yaw: number, pitch: number, color: number) => { if (gone?.(o[0], o[2])) return; if (sky) surrealHole(F, o[0], o[1], o[2], sx * s, sy * s, sz * s, yaw, pitch, -p.tilt); else F.box(o[0], o[1], o[2], sx * s, sy * s, sz * s, yaw, pitch, color, -p.tilt); };
  const bar = (a: V3, b: V3, w: number, color: number) => { if (gone?.((a[0] + b[0]) / 2, (a[2] + b[2]) / 2)) return; if (sky) sufHoleBar(F, a, b, w * s); else F.seg(a[0], a[1], a[2], b[0], b[1], b[2], w * s, color); };
  const on = (f: number, u: number, r: number, sx: number, sy: number, sz: number, color: number) => box(at(lean(f, u - SUF_PELVIS, r)), sx, sy, sz, body, tip, color);
  // The legs, and the shoes.
  for (const i of [0, 1] as const) {
    const hip: V3 = [0, p.hip, (i ? 1 : -1) * 0.095], foot = sufCopy(p.feet[i]), knee = sufJoint(hip, foot, SUF_THIGH, SUF_SHIN, SUF_KNEE), a = at(foot), out = i ? F.footR : F.footL;
    const k = at(knee); bar(at(hip), k, 0.15, L.legs); bar(k, a, 0.125, L.legs); out[0] = a[0]; out[1] = a[1]; out[2] = a[2];
    const c = Math.cos(p.toes[i]), n = Math.sin(p.toes[i]); box(at([foot[0] + 0.05 * c + 0.045 * n, foot[1] + 0.05 * n - 0.045 * c, foot[2]]), 0.27, 0.07, 0.11, p.yaw, p.rise + p.toes[i], SUF_SHOE);
  }
  // The coat, with a shirt front and a tie, or a hole's three steps of coat.
  const hips = at([ahead, p.hip, 0]), hidden = !!gone?.(hips[0], hips[2]);
  if (sky) { on(0, 0.58, 0, 0.42, 0.34, 0.54, 0); on(0, 0.9, 0, 0.35, 0.34, 0.47, 0); on(0, 1.25, 0, 0.32, 0.46, 0.52, 0); }
  else if (!hidden) surrealShape(F, L.woman ? "woman" : "man", hips[0], hips[1], hips[2], s, s, s, body, tip, L.coat, -p.tilt);
  if (L.apron !== undefined) { on(0.17, 0.76, 0, 0.05, 0.52, 0.42, L.apron); on(0.165, 1.18, 0, 0.04, 0.32, 0.26, L.apron); }
  else if (L.woman) on(0, 1.04, 0, 0.3, 0.07, 0.4, SUF_GLOVE);
  else if (!sky) { on(0.145, 1.36, 0, 0.045, 0.24, 0.17, SURREAL_CHALK); on(0.165, 1.33, 0, 0.02, 0.2, 0.05, 0x5a2a28); }
  if (!sky) on(0, 1.5, 0, 0.24, 0.08, 0.24, SURREAL_CHALK);
  // The head and what is on it, about the neck.
  const nk = lean(0, SUF_NECK - SUF_PELVIS, 0), face = p.yaw + p.turn, nodded = p.rise - p.lean * 0.4 - p.nod, hc = Math.cos(p.lean * 0.4 + p.nod), hn = Math.sin(p.lean * 0.4 + p.nod), tc = Math.cos(p.turn), tn = Math.sin(p.turn);
  const top = (f: number, u: number): V3 => { const a = f * hc + u * hn; return at([nk[0] + a * tc, nk[1] + u * hc - f * hn, nk[2] - a * tn]); };
  const hat = (kind: SurrealShape, o: V3, color: number) => { if (!gone?.(o[0], o[2])) surrealShape(F, kind, o[0], o[1], o[2], s, s, s, face, nodded, color, -p.tilt); }, centre = top(0, 0.185);
  if (L.head === "none") { box(at(lean(0, 1.587 - SUF_PELVIS, 0)), 0.16, 0.012, 0.16, body, tip, 0x08080a); hat("bowler", top(0, 0.62), L.band); }
  else if (L.head === "cloth") hat("cloth", top(0, 0), SURREAL_CHALK);
  else {
    box(centre, 0.2, 0.25, 0.19, face, nodded, L.skin); if (sky) { box(top(0, 0.32), 0.52, 0.05, 0.52, face, nodded, 0); box(top(0, 0.43), 0.36, 0.2, 0.36, face, nodded, 0); }
    else {
      box(top(0.115, 0.17), 0.035, 0.055, 0.035, face, nodded, L.skin); box(top(-0.05, L.woman ? 0.17 : 0.21), 0.17, L.woman ? 0.25 : 0.18, 0.21, face, nodded, L.hair);
      if (L.head === "bare") box(top(0, 0.32), 0.22, 0.05, 0.21, face, nodded, L.hair);
      else if (L.head === "straw") { box(top(0, 0.31), 0.5, 0.03, 0.5, face, nodded, 0xb59a68); box(top(0, 0.38), 0.26, 0.12, 0.26, face, nodded, 0xb59a68); box(top(0, 0.345), 0.27, 0.045, 0.27, face, nodded, L.band); }
      else hat(L.woman ? "cloche" : "bowler", top(0, L.woman ? 0.29 : 0.305), L.band);
    }
  }
  F.head[0] = centre[0]; F.head[1] = centre[1]; F.head[2] = centre[2];
  // The arms, whose elbows bend back and out.
  const sleeve = L.apron !== undefined ? SURREAL_CHALK : L.coat, glove = L.woman ? SUF_GLOVE : L.head === "none" ? 0xded6c4 : L.skin;
  for (const i of [0, 1] as const) {
    const k = i ? 1 : -1, sh = lean(0, SUF_SHOULDER - SUF_PELVIS, k * 0.255), h = sufCopy(p.hands[i]); h[0] += ahead;
    const el = sufJoint(sh, h, SUF_ARM, SUF_ARM, [-1, -0.7, k * 0.5]), e = at(el), w = at(h), out = i ? F.handR : F.handL; bar(at(sh), e, 0.13, sleeve); bar(e, w, 0.115, sleeve); box(w, 0.09, 0.12, 0.08, p.yaw, p.rise, glove);
    out[0] = w[0]; out[1] = w[1]; out[2] = w[2];
  }
  // What is carried hangs from the right hand.
  if (L.carry) {
    const [hf, hu, hr] = [p.hands[1][0] + ahead, p.hands[1][1], p.hands[1][2]];
    if (L.carry === "case") { box(at([hf, hu - 0.2, hr]), 0.44, 0.29, 0.11, p.yaw, p.rise, 0x5a3b26); box(at([hf, hu - 0.13, hr]), 0.45, 0.04, 0.12, p.yaw, p.rise, 0x3f2919); }
    else { bar(at([hf, hu, hr]), at([hf + 0.12, hu - 0.72, hr]), 0.055, 0x17181b); box(at([hf, hu + 0.04, hr]), 0.1, 0.04, 0.04, p.yaw, p.rise, SUF_WOOD); }
  }
}

// ---- the crowd ----------------------------------------------------------------------------------
const sufPose = surrealPose(), sufLooks = new Map<string, SurrealLook>();
// A person of the crowd or of a shared vignette (Figures.person), in the town's dress. One who walks (`jig` holds the stride) has their feet planted
// as the town's own people do. Anybody else's limbs are where their body's swings put them.
export function surrealPerson(F: Figures, b: Body) {
  const key = `${b.shirt},${b.pants},${b.skin},${b.hair},${(b.s ?? 1) < 0.8}`; let look = sufLooks.get(key); if (!look) { if (sufLooks.size > 500) sufLooks.clear(); sufLooks.set(key, look = sufLookOf(b)); }
  const p = sufPose, s0 = b.s ?? 1, run = (b.lean ?? 0) > 0.1, arms = b.arms ?? [0, 0], fore = b.fore, y = b.y ?? CURB_H;
  // (The hips' height of somebody who sits or kneels is given in metres, for life size.)
  const s = b.hip === undefined ? s0 * SURREAL_BIG : s0, legs = b.legs ?? [0, 0], walks = b.jig !== undefined && !run && !b.shins;
  if (walks) surrealWalk(p, b.x, y - Math.abs(Math.cos(b.jig!)) * 0.04 * s0, b.z, b.yaw, s, b.jig! / 4.6);
  else {
    surrealStand(p, b.x, y, b.z, b.yaw, s); p.hip = b.hip !== undefined ? b.hip / s : 0.866;
    for (const i of [0, 1] as const) { const k = i ? 1 : -1, o = Math.sin(b.legOut?.[i] ?? 0), t = legs[i], u = b.shins?.[i] ?? t, f = p.feet[i]; f[0] = SUF_THIGH * Math.sin(t) + SUF_SHIN * Math.sin(u); f[1] = p.hip - SUF_THIGH * Math.cos(t) - SUF_SHIN * Math.cos(u); f[2] = k * (0.1 + 0.8 * o); if (b.hip !== undefined || !legs[i]) f[1] = Math.max(f[1], b.hip !== undefined ? 0.02 : SUF_ANKLE); }
  }
  p.lean = b.lean ?? p.lean; p.tilt = b.tilt ?? 0; p.turn = b.turn ?? 0; p.nod = b.nod ?? 0;
  // (An arm that is given a bend, or a stance's own swing, is held there.)
  if (!walks || fore) for (const i of [0, 1] as const) {
    const k = i ? 1 : -1, a = arms[i], e = fore?.[i] ?? a, o = Math.sin(b.armOut?.[i] ?? 0), q = Math.sin(b.foreOut?.[i] ?? b.armOut?.[i] ?? 0), h = p.hands[i];
    if (walks && fore && fore[i] === a) continue;
    h[0] = SUF_ARM * (Math.sin(a) * Math.sqrt(1 - o * o) + Math.sin(e) * Math.sqrt(1 - q * q)); h[1] = SUF_SHOULDER - SUF_ARM * (Math.cos(a) * Math.sqrt(1 - o * o) + Math.cos(e) * Math.sqrt(1 - q * q)); h[2] = k * (0.29 + SUF_ARM * (o + q));
  }
  const busy = !!fore || !walks; if (look.carry && !busy) { const h = p.hands[1]; h[0] = h[0] * 0.45 + 0.03; h[1] = 0.84; }
  surrealFigure(F, p, busy && look.carry ? { ...look, carry: undefined } : look);
  F.head[1] += 0.1 * s;   // (an umbrella that the crowd holds over the head clears the hat)
}
