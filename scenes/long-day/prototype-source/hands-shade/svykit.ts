// What the two prototypes share in which what the camera sees is true (svyhand.ts, svyshade.ts): a camera taken through keys, an ordinary house at any bearing, flat ground, people, the truck, and movement along a way.
import * as THREE from "three@0.187.0";
import { Batch } from "../../src/geom.ts";
import { hash2, mulberry32 } from "../../src/rng.ts";
import type { Building } from "../../src/streetbuild.ts";
import { drawDesign } from "../../src/streetbuild.ts";
import { ENTRY } from "../../src/streetdoors.ts";
import { Truck, TruckKit } from "../../src/truck.ts";
import { truckExtents } from "../../src/truckspec.ts";
import type { ViewCtx } from "./subject.ts";
import { SVGR_CAST } from "./svground.ts";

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
  let tris = 0, draws = 0, said = 0;
  return (t: number) => { const i = ctx.renderer.info.render; tris = Math.max(tris, i.triangles); draws = Math.max(draws, i.calls); if (t - said > 2) { said = t; ctx.sys.log(`${name}: to ${t.toFixed(1)} s the peak is ${tris} triangles and ${draws} draws`); } };
}

// A camera's place at a moment: where it is and the point it looks at, both from some moving point, and its field of view.
export interface SvykKey { t: number; off: [number, number, number]; at: [number, number, number]; fov: number }
// A value through the keys with no overshoot (a monotone cubic), at rest at the first key and the last.
export function svykThrough(K: SvykKey[], t: number, get: (k: SvykKey) => number): number {
  let i = 0; while (i + 2 < K.length && t >= K[i + 1].t) i++;
  const slope = (j: number) => { if (j <= 0 || j >= K.length - 1) return 0; const p = K[j].t - K[j - 1].t, q = K[j + 1].t - K[j].t, a = (get(K[j]) - get(K[j - 1])) / p, b = (get(K[j + 1]) - get(K[j])) / q; return a * b <= 0 ? 0 : 3 * (p + q) / ((2 * q + p) / a + (q + 2 * p) / b); };
  const h = K[i + 1].t - K[i].t, u = THREE.MathUtils.clamp((t - K[i].t) / h, 0, 1), a = get(K[i]), b = get(K[i + 1]); return a + (b - a) * u * u * (3 - 2 * u) + h * u * (1 - u) * ((1 - u) * slope(i) - u * slope(i + 1));
}
// The sky, clear at `low` by the horizon and `top` overhead.
export function svykSky(low: number, top: number): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthTest: false, depthWrite: false, uniforms: { uTop: { value: new THREE.Color(top) }, uLow: { value: new THREE.Color(low) } },
    vertexShader: "varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position * 10.0, 1.0); }",
    fragmentShader: "varying vec3 vDir; uniform vec3 uTop; uniform vec3 uLow; void main() { gl_FragColor = vec4(mix(uLow, uTop, smoothstep(0.02, 0.55, normalize(vDir).y)), 1.0);\n#include <colorspace_fragment>\n}",
  }));
  m.frustumCulled = false; m.renderOrder = -10; return m;
}
// Whether two rectangles on the ground, [x, z, the x and z of its first axis, half its length along it, half its depth], cut into each other.
export type SvykPlot = [x: number, z: number, ax: number, az: number, hu: number, hv: number];
export function svykMeet(p: SvykPlot, q: SvykPlot): boolean {
  for (const [ax, az] of [[p[2], p[3]], [-p[3], p[2]], [q[2], q[3]], [-q[3], q[2]]]) {
    const r = (o: SvykPlot) => o[4] * Math.abs(o[2] * ax + o[3] * az) + o[5] * Math.abs(-o[3] * ax + o[2] * az);
    if (Math.abs((p[0] - q[0]) * ax + (p[1] - q[1]) * az) > r(p) + r(q) - 0.05) return false;
  }
  return true;
}
