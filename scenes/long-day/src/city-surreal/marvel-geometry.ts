// What the marvels of strange geometry (`pieces`, `sides`, `turning` and `longer`) are built from: paved ground, baked shadows, trees and lamps, rows of
// houses, and their light at night. Everything is in the marvel's own frame (marvels.ts).
import * as THREE from "three@0.187.0";
import type { MarvelLook, MarvelSky } from "./marvel-show.ts";
import type { Building } from "../streetbuild.ts";
import type { StreetRun } from "./marvel-street.ts";
import { LAMP_SITES } from "../atmosphere.ts";
import { shade } from "../colour.ts";
import { Batch } from "../geom.ts";
import { CURB_H } from "../grid.ts";
import { SURREAL_DOORS, SURREAL_INK, SURREAL_ROOFS } from "../kit/surreal.ts";
import { CS, CT, setCityStyle } from "../palette.ts";
import { hash2, mulberry32 } from "../rng.ts";
import { drawDesign } from "../streetbuild.ts";
import { ENTRY } from "../streetdoors.ts";
import { STYLES } from "../styles.ts";
import { MARVEL_LANE } from "./marvels.ts";
import { mgMix } from "./marvel-geometry-path.ts";
import { drawLots, drawPavement, drawRoad, drawStreetLamp, drawStreetTree, LAMP_TALL, ROAD_HALF, STREET_INK, streetParts, WALK_BACK } from "./marvel-street.ts";
import { SURREAL_FLAGS_LAID, SURREAL_SETTS_LAID, surrealFacades, surrealGround } from "./surreal-walls.ts";

export const MG_ROAD = ROAD_HALF, MG_WALL = WALK_BACK + 0.4;   // m from an ordinary street's middle to its kerbs and to the fronts of its houses
export type MgPoint = [x: number, z: number];

// ---- The ground ----
// The three kinds of ground: setts on the roads, flags on the pavements, and plain earth. All are in the town's own ground material (surreal-walls.ts), whose stones lie by the metres that each corner carries.
export type MgKind = "setts" | "flags" | "earth";
const mgLaid = (): Record<MgKind, [tag: number, ink: number]> => ({ setts: [SURREAL_SETTS_LAID, STREET_INK.road], flags: [SURREAL_FLAGS_LAID, STREET_INK.flag], earth: [-1, STREET_INK.lot] }), MG_PICTURE = 6;   // (m: what the picture of the stones covers)
export interface MgLay { turn?: boolean; round?: boolean; shade?: number; ink?: number }
type MgAngle = number | ((r: number) => number);
// Level ground, all in one mesh. `off` is where its frame's origin is in the marvel's, so that its stones lie in step with the street's.
export class MgGround {
  readonly batch = new Batch();
  constructor(private readonly off: MgPoint = [0, 0]) {}
  private lay(kind: MgKind, y: number, P: MgPoint[], at: MgPoint[], o: MgLay) {
    const [tag, ink] = mgLaid()[kind], Q = P.map(([x, z]) => [x, y, z]), up = (P[1][0] - P[0][0]) * (P[2][1] - P[0][1]) - (P[1][1] - P[0][1]) * (P[2][0] - P[0][0]) < 0, uv = kind === "earth" ? null : at.map((q) => [...q]);
    if (!up) { Q.reverse(); uv?.reverse(); } this.batch.poly(Q, uv, shade(o.ink ?? ink, o.shade ?? 1), tag);
  }
  // A rectangle. Its stones lie as on a street along x, or on one along z with `turn`.
  rect(kind: MgKind, x0: number, z0: number, x1: number, z1: number, y: number, o: MgLay = {}) {
    if (x1 - x0 < 1e-3 || z1 - z0 < 1e-3) return;
    const n = Math.ceil((x1 - x0) / 30), m = Math.ceil((z1 - z0) / 30);
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      const a = mgMix(x0, x1, i / n), b = mgMix(x0, x1, (i + 1) / n), c = mgMix(z0, z1, j / m), d = mgMix(z0, z1, (j + 1) / m), P: MgPoint[] = [[a, d], [b, d], [b, c], [a, c]];
      this.lay(kind, y, P, P.map(([x, z]) => o.turn ? [z + this.off[1], x + this.off[0]] : [x + this.off[0], z + this.off[1]]), o);
    }
  }
  // The ground between two circles about (cx, cz), from the angle a0 to a1 (degrees from the north, by the east), either of which may go by the radius. With `round` its stones go round.
  ring(kind: MgKind, [cx, cz]: MgPoint, r0: number, r1: number, a0: MgAngle, a1: MgAngle, y: number, o: MgLay = {}) {
    const f = (a: MgAngle, r: number) => typeof a === "number" ? a : a(r), n = Math.max(1, Math.ceil(Math.max(Math.abs(f(a1, r1) - f(a0, r1)), Math.abs(f(a1, r0) - f(a0, r0))) / 3)), m = Math.max(1, Math.round((r1 - r0) / 2)), once = Math.round(Math.PI * (r0 + r1) / MG_PICTURE) * MG_PICTURE;
    const at = (i: number, j: number): [MgPoint, MgPoint] => { const r = mgMix(r0, r1, j / m), a = mgMix(f(a0, r), f(a1, r), i / n), [x, z] = mgPolar(r, a); return [[cx + x, cz + z], o.round ? [a / 360 * once, r] : [cx + x + this.off[0], cz + z + this.off[1]]]; };
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const Q = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]; this.lay(kind, y, Q.map((q) => q[0]), Q.map((q) => q[1]), o); }
  }
  build(): THREE.Mesh { const m = this.batch.build(surrealGround())!; m.name = "marvel-ground"; return m; }
}
// The place r m from the middle at `a` degrees from the north (-z), by the east.
export const mgPolar = (r: number, a: number): MgPoint => [r * Math.sin(a * Math.PI / 180), -r * Math.cos(a * Math.PI / 180)];
// A kerb round the outer edge of a road, on the circle r, from the angle a0 to a1.
export function mgKerb(b: Batch, r: number, a0: number, a1: number) {
  const n = Math.ceil((a1 - a0) / 3), G = CURB_H + 0.012, c = STREET_INK.kerb;
  for (let i = 0; i < n; i++) { const p = mgMix(a0, a1, i / n), q = mgMix(a0, a1, (i + 1) / n), [ax, az] = mgPolar(r, p), [bx, bz] = mgPolar(r, q), [cx, cz] = mgPolar(r + 0.3, q), [dx, dz] = mgPolar(r + 0.3, p), I: [number, number, number] = [-ax, 0, -az]; b.tri(ax, G, az, bx, G, bz, cx, G, cz, c); b.tri(ax, G, az, cx, G, cz, dx, G, dz, c); b.tri(ax, 0, az, bx, 0, bz, bx, G, bz, c, I); b.tri(ax, 0, az, bx, G, bz, ax, G, az, c, I); }
}
// An ordinary street's ground from x0 to x1, and the ground under its houses `deep` m from its middle on either side.
export function mgStreet(G: MgGround, x0: number, x1: number, deep = 69) {
  drawRoad(G.batch, x0, x1); for (const s of [-1, 1] as const) { drawPavement({ ground: G.batch }, s, x0, x1); if (deep > WALK_BACK) drawLots(G.batch, s, x0, x1, 30, deep - WALK_BACK); }
}
// An ordinary street with everything on it, a part at a time: the same as the town's own.
export function* mgRows(G: MgGround, walls: Batch, lit: number[], x0: number, x1: number, seed: number, ends: StreetRun["ends"]) { yield* streetParts({ ground: G.batch, walls, lamps: lit }, { x0, x1, seed, ends }); }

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
// The outline of points on the ground.
export function mgHull(P: MgPoint[]): MgPoint[] {
  const S = [...P].sort((a, b) => a[0] - b[0] || a[1] - b[1]), half = (L: MgPoint[]) => { const H: MgPoint[] = []; for (const p of L) { while (H.length > 1 && (H[H.length - 1][0] - H[H.length - 2][0]) * (p[1] - H[H.length - 2][1]) - (H[H.length - 1][1] - H[H.length - 2][1]) * (p[0] - H[H.length - 2][0]) <= 0) H.pop(); H.push(p); } H.pop(); return H; };
  return [...half(S), ...half(S.reverse())];
}
// A level face inside the outline of a few points, which may change each frame.
export class MgHull {
  readonly mesh: THREE.Mesh; private readonly pos: THREE.BufferAttribute;
  constructor(mat: THREE.Material, private readonly y: number, most = 24) {
    const g = new THREE.BufferGeometry(), N = new Float32Array(most * 9); for (let i = 1; i < N.length; i += 3) N[i] = 1;
    this.pos = new THREE.BufferAttribute(new Float32Array(most * 9), 3).setUsage(THREE.DynamicDrawUsage); g.setAttribute("position", this.pos); g.setAttribute("normal", new THREE.BufferAttribute(N, 3)); this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false;
  }
  set(P: MgPoint[]) { const H = mgHull(P); let n = 0; for (let i = 1; i + 1 < H.length; i++) for (const q of [H[0], H[i + 1], H[i]]) this.pos.setXYZ(n++, q[0], this.y, q[1]); this.mesh.geometry.setDrawRange(0, n); this.pos.needsUpdate = true; }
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
// One of the town's trees, `h` high, which faces back along the street and a little towards its middle, and its shadow.
export function mgTree(b: Batch, sh: MgShade, x: number, z: number, h = 7, wide = 0.66, turn = 0.35, s = Math.sign(z)) {
  drawStreetTree(b, x, CURB_H, z, h, Math.PI + s * turn, wide); const y0 = h * 0.29, H = h - y0, n = 6, at = (i: number) => 3.03 * Math.pow(i / n, 0.56) * Math.pow(1 - i / n, 1.2) * H * wide / 2, A = [s * Math.sin(turn), -Math.cos(turn)], P = (i: number, k: number) => [x + A[0] * k * at(i), y0 + H * i / n, z + A[1] * k * at(i)];
  for (let i = 0; i < n; i++) sh.cast([P(i, -1), P(i, 1), P(i + 1, 1), P(i + 1, -1)]); sh.post(x, z, [[0, 0.5], [y0, 0.34]]);
}
// One of the town's lamps, and its shadow. Its light's place goes into `lit`, for mgLit.
export function mgLamp(b: Batch, sh: MgShade, lit: number[], x: number, z: number) {
  const g0 = LAMP_TALL - 0.42; drawStreetLamp(b, x, CURB_H, z); lit.push(x, CURB_H + LAMP_TALL, z);
  sh.post(x, z, [[0, 0.4], [1.1, 0.3], [1.2, 0.16], [g0, 0.16]]); sh.post(x, z, [[g0, 0.55], [g0 + 0.8, 0.95], [g0 + 1.2, 0.1]]);
}
// A bench beside an ordinary street, which faces it.
export function mgBench(b: Batch, sh: MgShade, x: number, z: number) {
  const iron = STREET_INK.iron, wood = SURREAL_INK.wood, s = Math.sign(z), y = CURB_H; for (const dx of [-0.8, 0.8]) { b.box(x + dx, y + 0.22, z, 0.08, 0.44, 0.5, iron); b.box(x + dx, y + 0.66, z + s * 0.24, 0.08, 0.5, 0.08, iron); }
  for (const dz of [-0.16, 0.08]) b.box(x, y + 0.47, z + dz * s, 2, 0.07, 0.2, wood); for (const h of [0.66, 0.86]) b.box(x, y + h, z + s * 0.2, 2, 0.14, 0.06, wood);
  sh.cast([[x - 1, 0, z - 0.25], [x + 1, 0, z - 0.25], [x + 1, 0, z + 0.25], [x - 1, 0, z + 0.25]]); sh.cast([[x - 1, 0.1, z + 0.22 * s], [x + 1, 0.1, z + 0.22 * s], [x + 1, 0.92, z + 0.22 * s], [x - 1, 0.92, z + 0.22 * s]]);
}

// ---- The houses ----
// They are in the town's material for walls that nothing cuts away, since the truck is seen here as the marvel shows it.
export const mgWalls = () => surrealFacades()[1];
const MG_WALLS: Record<string, number> = { r: SURREAL_INK.rose, w: SURREAL_INK.grey, p: SURREAL_INK.putty, b: SURREAL_INK.blue, o: SURREAL_INK.ochre, u: SURREAL_INK.umber };
export type MgHouse = [type: string, wall: string, floors: number, w: number];
export interface MgHow { ends?: Building["flank"]; d?: number; seed?: number }
// The rows' ordinary houses, and the plain ones of the rows behind them.
export const MG_ROW: MgHouse[] = [["plainterrace", "r", 2, 6.6], ["lowhouse", "p", 2, 6.2], ["leadmansard", "w", 2, 6.8], ["crowstepgable", "u", 2, 6.4], ["plainterrace", "o", 3, 6.2], ["lowhouse", "b", 2, 6], ["orielhouse", "w", 3, 6.6], ["plainterrace", "u", 2, 6.4], ["lowhouse", "r", 2, 6.2], ["tallhouse", "b", 3, 5.6]];
export const MG_BACK: MgHouse[] = [..."rwuprbuwor"].map((c, i) => ["backrow", c, i % 4 ? 2 : 3, 6.8]);
// Draws a house whose front has its middle at (x, z) and faces the way (nx, nz). `ends` says what each end wall meets, the one towards (-nz, nx) last.
export function mgHouse(s: Batch, [type, wall, floors, w]: MgHouse, x: number, z: number, nx: number, nz: number, o: MgHow = {}): number {
  const m = s.mark(), h = (q: number) => hash2(Math.round(x * 10) + (o.seed ?? 0), Math.round(z * 10), 23, q), model = Math.floor(h(2) * 1000), back = type === "backrow", rot = Math.atan2(-nx, -nz), c = Math.cos(rot), k = Math.sin(rot);
  const b: Building = { side: 0, a0: -w / 2, a1: w / 2, n0: 0, d: o.d ?? (back ? 9 : 9.6), type, year: 1910, floors, model, mat: wall === "r" || wall === "u" ? "brick" : "stucco", wall: MG_WALLS[wall], trim: SURREAL_INK.chalk, accent: SURREAL_DOORS[Math.floor(h(3) * 3)], roof: SURREAL_ROOFS[Math.floor(h(4) * 3)],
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
// Sets the shadows for the hour and the weather, each frame.
export function mgSky(sky: MarvelSky) { MG_SHADE.opacity = mgMix(mgMix(0.38, 0.14, Math.max(sky.wet, sky.snow)), 0.1, sky.night); mgSoftNight.value = sky.night; }
// Puts the marvel's camera where the town's follow camera stands behind a truck whose rear axle is at x on an ordinary street.
export function mgFollow(x: number, look: MarvelLook) { look.eye.set(x - 12.8, 13, MARVEL_LANE); look.aim.set(x + 24, 0, 3); look.fov = 50; }
export function mgDispose(root: THREE.Object3D) { root.traverse((o) => { LAMP_SITES.delete(o); if (o instanceof THREE.BatchedMesh || o instanceof THREE.InstancedMesh) o.dispose(); if (o instanceof THREE.Mesh) (o.geometry as THREE.BufferGeometry).dispose(); }); }
