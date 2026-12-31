// What the surreal town's two camera-truth prototypes share (svyshort.ts, svywall.ts): an ordinary house at any bearing, flat ground, planting with its shadows, people, the truck, and materials whose haze goes by a chosen scale.
import * as THREE from "three@0.187.0";
import { Batch } from "../../src/geom.ts";
import { hash2, mulberry32 } from "../../src/rng.ts";
import type { Building } from "../../src/streetbuild.ts";
import { drawDesign } from "../../src/streetbuild.ts";
import { ENTRY } from "../../src/streetdoors.ts";
import { Truck, TruckKit } from "../../src/truck.ts";
import { truckExtents } from "../../src/truckspec.ts";
import type { ViewCtx } from "./subject.ts";
import { SVGR_CAST, SVGR_SHADE, SvgrShade, svgrLamp, svgrLampLight, svgrPaved, svgrPaving, svgrTree } from "./svground.ts";

export const SVYK_WALLS: Record<string, number> = { r: 0x8d6a5e, w: 0xb0a898, p: 0xcfc4ac, b: 0x7f8a94, o: 0xb59a68, u: 0x63504a };
const SVYK_DOORS = [0x26362f, 0x5a2a28, 0x2f333a], SVYK_ROOFS = [0x43484f, 0x4b5057, 0x3e4147];
export type SvykHouse = [type: string, wall: string, floors: number, w: number];
let SVYK_N = 0;
// Draws a house whose front has its middle at (x, z) and faces the way (nx, nz).
export function svykHouse(s: Batch, [type, wall, floors, w]: SvykHouse, x: number, z: number, nx: number, nz: number, ends: Building["flank"] = ["party", "party"], d = 9.6) {
  const m = s.mark(), h = (q: number) => hash2(++SVYK_N, 5, 13, q), model = Math.floor(h(2) * 1000), back = type === "backrow", rot = Math.atan2(-nx, -nz), c = Math.cos(rot), k = Math.sin(rot);
  const b: Building = { side: 0, a0: -w / 2, a1: w / 2, n0: 0, d, type, year: 1910, floors, model, mat: wall === "r" || wall === "u" ? "brick" : "stucco", wall: SVYK_WALLS[wall], trim: 0xe0d9c8, accent: SVYK_DOORS[Math.floor(h(3) * 3)], roof: SVYK_ROOFS[Math.floor(h(4) * 3)],
    door: w * 0.25, flank: ends, shop: 0, done: back ? ["far"] : [], entry: back ? undefined : h(5) < 0.6 ? [ENTRY.recess, 3, 2, 0.7] : [ENTRY.stoop, 2, 1, 0.35] };
  drawDesign(b, new Batch(), s, mulberry32(model));
  s.transformFrom(m, { ox: x - c * 9 - k * 18, oz: z + k * 9 - c * 18, rot });
}
// A flat ring round (0, 0) between two radii, or a disc from 0, at height y. `skip` leaves out the pieces it picks by the middle's place.
export function svykRing(b: Batch, r0: number, r1: number, y: number, ink: number, skip?: (x: number, z: number) => boolean, n = 96) {
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2, c = (i + 1) / n * Math.PI * 2, m = (a + c) / 2, r = (r0 + r1) / 2; if (skip?.(Math.cos(m) * r, Math.sin(m) * r)) continue;
    const P = (q: number, e: number) => [Math.cos(q) * e, y, Math.sin(q) * e] as const;
    b.tri(...P(a, r1), ...P(c, r1), ...P(c, r0), ink); if (r0 > 0) b.tri(...P(a, r1), ...P(c, r0), ...P(a, r0), ink);
  }
}
// A flat rectangle at height y, cut into lengths so that no triangle is very long.
export function svykFlat(b: Batch, x0: number, z0: number, x1: number, z1: number, y: number, ink: number, step = 40) {
  for (let x = x0; x < x1 - 1e-6; x += step) for (let z = z0; z < z1 - 1e-6; z += step) { const p = Math.min(x1, x + step), q = Math.min(z1, z + step); b.tri(x, y, z, p, y, z, p, y, q, ink); b.tri(x, y, z, p, y, q, x, y, q, ink); }
}
// A person in a dark coat and a hat, at the origin and facing +z. Sitting, the seat is 0.46 m up.
export function svykPerson(b: Batch, sit: boolean, coat = 0x2f333a, dx = 0, dz = 0) {
  const skin = 0xc9a58a, y = sit ? 0.46 : 0.82;
  if (sit) { for (const k of [-0.11, 0.11]) { b.box(dx + k, y + 0.08, dz + 0.24, 0.17, 0.17, 0.52, 0x3b3a3d); b.box(dx + k, y - 0.2, dz + 0.46, 0.14, 0.52, 0.15, 0x3b3a3d); b.box(dx + k, 0.05, dz + 0.54, 0.13, 0.1, 0.28, 0x1d1c1e); } }
  else { for (const k of [-0.1, 0.1]) { b.box(dx + k, 0.42, dz, 0.16, 0.84, 0.18, 0x3b3a3d); b.box(dx + k, 0.05, dz + 0.05, 0.14, 0.1, 0.3, 0x1d1c1e); } b.box(dx, 0.75, dz, 0.46, 0.5, 0.3, coat); }
  b.box(dx, y + 0.34, dz, 0.46, 0.62, 0.28, coat); b.box(dx, y + 0.5, dz + 0.145, 0.12, 0.28, 0.02, 0xe8e2d4);
  for (const k of [-1, 1]) { b.box(dx + k * 0.29, y + 0.36, dz, 0.13, 0.56, 0.17, coat); if (sit) b.box(dx + k * 0.24, y + 0.16, dz + 0.2, 0.12, 0.12, 0.38, coat); }
  b.cyl(dx, y + 0.7, dz, 0.07, 0.12, skin, 8); b.ico(dx, y + 0.86, dz, 0.15, skin, 1.15); b.cyl(dx, y + 0.97, dz, 0.24, 0.03, 0x22242a, 14); b.cyl(dx, y + 1.05, dz, 0.15, 0.16, 0x22242a, 14);
}
// The Ryder truck, its underside closed.
export function svykTruck(ctx: ViewCtx) {
  const kit = new TruckKit(), truck = new Truck(kit, "box16"), E = truckExtents("box16"), under = new Batch();
  under.boxTop((E.front + E.rear) / 2, 0.03, 0, E.front - E.rear, 0.02, 2.4, 0x2e3033); truck.root.add(under.build(ctx.mats.solid)!);
  return { kit, truck, E, pose(x: number, z: number, heading: number, gone: number, v: number, t: number, curve = 0) { kit.paintLiveries(); truck.setPose(x, z, heading); truck.steer = Math.atan(curve * 4); truck.distance = gone; truck.speed = v; truck.update(0, t); } };
}
// A smooth way through points on the ground: the place and the heading (Truck's) at `a` metres along it.
export function svykWay(P: [number, number][]) {
  const c = new THREE.CatmullRomCurve3(P.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, "centripetal"); c.arcLengthDivisions = 600; const len = c.getLength();
  const at = (a: number) => { const u = THREE.MathUtils.clamp(a / len, 0, 1), p = c.getPointAt(u), d = c.getTangentAt(u); return { x: p.x, z: p.z, yaw: Math.atan2(-d.z, d.x) }; };
  return { len, at, curve: (a: number) => { let q = at(a + 0.6).yaw - at(a - 0.6).yaw; q -= Math.round(q / Math.PI / 2) * Math.PI * 2; return q / 1.2; } };
}
// The convex hull of points on the ground, as a fan that is rewritten every frame.
export class SvykHull {
  mesh: THREE.Mesh; private pos: THREE.BufferAttribute;
  constructor(mat: THREE.Material, private y: number, private most = 24) {
    const g = new THREE.BufferGeometry(); this.pos = new THREE.BufferAttribute(new Float32Array(most * 9), 3).setUsage(THREE.DynamicDrawUsage); g.setAttribute("position", this.pos);
    const N = new Float32Array(most * 9); for (let i = 1; i < N.length; i += 3) N[i] = 1; g.setAttribute("normal", new THREE.BufferAttribute(N, 3)); this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false;
  }
  set(P: number[][]) {
    const S = [...P].sort((a, b) => a[0] - b[0] || a[1] - b[1]), turn = (o: number[], a: number[], b: number[]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const half = (Q: number[][]) => { const H: number[][] = []; for (const p of Q) { while (H.length > 1 && turn(H[H.length - 2], H[H.length - 1], p) <= 0) H.pop(); H.push(p); } H.pop(); return H; };
    const H = [...half(S), ...half(S.reverse())]; let n = 0;
    for (let i = 1; i + 1 < H.length && n < this.most * 3; i++) for (const q of [H[0], H[i + 1], H[i]]) this.pos.setXYZ(n++, q[0], this.y, q[1]);
    this.mesh.geometry.setDrawRange(0, n); this.pos.needsUpdate = true;
  }
}
export const svykCast = (x: number, y: number, z: number) => [x + SVGR_CAST[0] * y, z + SVGR_CAST[1] * y];
// Logs the peak of triangles and draws over the clip.
export function svykCount(ctx: ViewCtx, name: string) {
  let tris = 0, draws = 0, said = 0;   // (`more` is what a frame draws besides its last render)
  return (t: number, more: { triangles: number; calls: number } = { triangles: 0, calls: 0 }) => { const i = ctx.renderer.info.render; tris = Math.max(tris, i.triangles + more.triangles); draws = Math.max(draws, i.calls + more.calls); if (t - said > 2) { said = t; ctx.sys.log(`${name}: to ${t.toFixed(1)} s the peak is ${tris} triangles and ${draws} draws`); } };
}

// A material of its own like `from`, whose haze goes by the distance divided by `far.value`, and which is cut by `cut` when that is given.
export function svykFar(from: THREE.Material, far: { value: number }, cut?: THREE.Plane[]): THREE.Material {
  const m = from.clone(), prev = from.onBeforeCompile, key = from.customProgramCacheKey; if (cut) m.clippingPlanes = cut;
  m.onBeforeCompile = (sh, r) => { prev.call(from, sh, r); sh.uniforms.uSvykFar = far; sh.vertexShader = sh.vertexShader.replace("#include <common>", "uniform float uSvykFar;\n#include <common>").replace("#include <fog_vertex>", "#ifdef USE_FOG\nvFogDepth = -mvPosition.z / uSvykFar;\n#endif"); };
  m.customProgramCacheKey = () => key.call(from) + "|svykfar"; return m;
}
// Shadows on level ground, gathered into one mesh. Each is the convex hull of the points [x, y, z] of a thing, thrown along the ground.
export class SvykShades {
  private pos: number[] = []; private none = new SvgrShade();
  poly(H: number[][], y: number) { for (let i = 1; i + 1 < H.length; i++) for (const q of [H[0], H[i + 1], H[i]]) this.pos.push(q[0], y, q[1]); }
  cast(P: number[][], y = 0.17, floor = 0) { this.poly(svykHull(P.map(([a, b, c]) => svykCast(a, b - floor, c))), y); }
  tree(b: Batch, x: number, z: number, h: number, y = 0.17, turn = 0.35) { svgrTree(b, this.none, x, z || 0.001, h, 0.66, turn); const r = h * 0.22; this.cast([[x, 0, z - 0.1], [x, 0, z + 0.1], [x, h * 0.5, z - r], [x, h * 0.5, z + r], [x, h * 0.72, z - r * 0.8], [x, h * 0.72, z + r * 0.8], [x, h, z]], y); }
  lamp(b: Batch, x: number, z: number, y = 0.17) { svgrLamp(b, this.none, x, z); this.cast([[x, 0, z - 0.12], [x, 0, z + 0.12], [x, 5, z - 0.2], [x, 5, z + 0.2]], y); }
  build(): THREE.Mesh { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3)); const m = new THREE.Mesh(g, SVGR_SHADE); m.renderOrder = 1; return m; }
}
export function svykHull(P: number[][]): number[][] {
  const S = [...P].sort((a, b) => a[0] - b[0] || a[1] - b[1]), turn = (o: number[], a: number[], b: number[]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (Q: number[][]) => { const H: number[][] = []; for (const p of Q) { while (H.length > 1 && turn(H[H.length - 2], H[H.length - 1], p) <= 0) H.pop(); H.push(p); } H.pop(); return H; };
  return [...half(S), ...half(S.reverse())];
}
let SVYK_SETTS: THREE.DataTexture | null = null, SVYK_FLAGS: THREE.DataTexture | null = null;
// Paving from pieces [x0, z0, x1, z1, y, turn, shade], cut into lengths of at most 50 m: the road's setts or the pavement's flags.
export function svykPaved(rects: number[][], road: boolean): THREE.Mesh {
  const out: number[][] = [], S = 50; for (const [x0, z0, x1, z1, y, turn = 0, k = 1] of rects) for (let x = x0; x < x1 - 1e-6; x += S) for (let z = z0; z < z1 - 1e-6; z += S) out.push([x, z, Math.min(x1, x + S), Math.min(z1, z + S), y, turn, k]);
  return road ? svgrPaved(out, 6, SVYK_SETTS ??= svgrPaving(12, 8, 3, 46), 0x6b6b69) : svgrPaved(out, 5.4, SVYK_FLAGS ??= svgrPaving(4, 4, 3, 34), 0xb0ab9b);
}
// The hull of the truck's shadow as it stands at the origin with the heading `yaw`, for SvykHull.
export const svykTruckShade = (E: { front: number; rear: number }, x: number, z: number, yaw: number, y = 0): number[][] => { const c = Math.cos(yaw), s = Math.sin(yaw), P: number[][] = []; for (const [a, h] of [[E.rear, 0.3], [E.front, 0.3], [E.rear, 3.5], [E.front - 1.6, 3.5], [E.front - 0.3, 2.3]]) for (const k of [-1.15, 1.15]) P.push(svykCast(x + c * a + s * k, h + y, z - s * a + c * k)); return P; };
export const svykMix = THREE.MathUtils.lerp, svykStep = THREE.MathUtils.smootherstep;
// A value through keys [t, v] on a smooth curve that does not overshoot.
export function svykThrough(K: readonly (readonly number[])[], t: number, j = 1): number {
  let i = 0; while (i + 2 < K.length && t >= K[i + 1][0]) i++;
  const slope = (n: number) => { if (n <= 0 || n >= K.length - 1) return 0; const a = (K[n][j] - K[n - 1][j]) / (K[n][0] - K[n - 1][0]), b = (K[n + 1][j] - K[n][j]) / (K[n + 1][0] - K[n][0]); return a * b <= 0 ? 0 : 2 * a * b / (a + b); };
  const h = K[i + 1][0] - K[i][0], u = THREE.MathUtils.clamp((t - K[i][0]) / h, 0, 1), a = K[i][j], b = K[i + 1][j]; return a + (b - a) * u * u * (3 - 2 * u) + h * u * (1 - u) * ((1 - u) * slope(i) - u * slope(i + 1));
}
const SVYK_LIT = new WeakSet<THREE.Material>();
// The viewer's shared materials with the town's own glass, set once.
export function svykMats(ctx: ViewCtx) { const solid = ctx.mats.solid, facade = ctx.mats.facade(); for (const m of [solid, facade]) if (!SVYK_LIT.has(m)) { SVYK_LIT.add(m); svgrLampLight(m); } return { solid, facade }; }
