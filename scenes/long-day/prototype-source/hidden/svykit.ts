// What the two prototypes of "what the camera sees is true" share (svyhide.ts, svyarch.ts): a street laid out from pieces, rows of ordinary houses, people, the truck on its way, and a camera on smooth keys.
import * as THREE from "three@0.187.0";
import type { Building } from "../../src/streetbuild.ts";
import type { ViewCtx } from "./subject.ts";
import type { SvpeLook, SvpePart } from "./svpeople.ts";
import type { SvpaHouse } from "./svpara.ts";
import { Batch } from "../../src/geom.ts";
import { CURB_H } from "../../src/grid.ts";
import { Truck, TruckKit } from "../../src/truck.ts";
import { truckExtents } from "../../src/truckspec.ts";
import type { SvgrShade } from "./svground.ts";
import { SVGR_CAST, svgrPaved, svgrPaving } from "./svground.ts";
import { svpaHouse } from "./svpara.ts";
import { svpeDraw, svpePose, svpeRoute, svpeShapes, svpeWalk } from "./svpeople.ts";

export const svykClamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const svykMix = (a: number, b: number, u: number) => a + (b - a) * u;
export const svykEase = (v: number) => { const c = svykClamp(v); return c * c * c * (c * (6 * c - 15) + 10); };
export const svykTris = (o: THREE.Object3D) => { let n = 0; o.traverse((m) => { if (m instanceof THREE.Mesh && !(m instanceof THREE.BatchedMesh)) n += ((m.geometry as THREE.BufferGeometry).index ?? m.geometry.attributes.position).count / 3; }); return n; };

// ---- The ground ----
// Level pieces [x0, z0, x1, z1, y, turn, shade] as svgrPaved takes them, cut so that none is longer than 50 m.
const svykCut = (R: number[][]) => R.flatMap(([x0, z0, x1, z1, ...rest]) => { const n = Math.ceil((x1 - x0) / 50), m = Math.ceil((z1 - z0) / 50); return Array.from({ length: n * m }, (_, i) => { const a = i % n, b = Math.floor(i / n); return [x0 + (x1 - x0) * a / n, z0 + (z1 - z0) * b / m, x0 + (x1 - x0) * (a + 1) / n, z0 + (z1 - z0) * (b + 1) / m, ...rest]; }); });
export function svykGround(root: THREE.Object3D, road: number[][], walks: number[][]) {
  const a = svgrPaved(svykCut(road), 6, svgrPaving(12, 8, 3, 46), 0x6b6b69), b = svgrPaved(svykCut(walks), 5.4, svgrPaving(4, 4, 3, 34), 0xb0ab9b); a.name = "svyk-road"; b.name = "svyk-walks"; root.add(a, b);
}

// ---- Houses ----
// Draws a house with the middle of its front at (x, z), its front turned to `face`.
const SVYK_TURN = { "-z": 0, "+z": Math.PI, "-x": Math.PI / 2, "+x": -Math.PI / 2 };
export type SvykFace = keyof typeof SVYK_TURN;
// The ends of a house that is turned to `face`, given which of them looks along (x, z).
export const svykEnds = (face: SvykFace, x: number, z: number, that: Building["flank"][0], other: Building["flank"][0]): Building["flank"] => Math.cos(SVYK_TURN[face]) * x - Math.sin(SVYK_TURN[face]) * z > 0 ? [other, that] : [that, other];
export function svykHouse(s: Batch, h: SvpaHouse, x: number, z: number, face: SvykFace, o: { d?: number; ends?: Building["flank"]; done?: string[]; door?: number } = {}) {
  const m = svpaHouse(s, h, 0, 1, { front: 9.4, ...o }), rot = SVYK_TURN[face], c = Math.cos(rot), n = Math.sin(rot); s.transformFrom(m, { ox: x - n * 9.4, oz: z - c * 9.4, rot }); return m;
}
// A row of houses along the line from (x0, z0) to (x1, z1), whose fronts are turned to `face`. The list goes round again until the row is full.
export function svykRow(s: Batch, list: SvpaHouse[], x0: number, z0: number, x1: number, z1: number, face: SvykFace, o: { d?: number; done?: string[]; ends?: Building["flank"] } = {}) {
  const long = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / long, uz = (z1 - z0) / long, lots: SvpaHouse[] = []; let sum = 0;
  for (let i = 0; sum + list[i % list.length][3] * 0.5 < long; i++) { const h = list[i % list.length]; lots.push(h); sum += h[3]; }
  const k = long / sum, r = SVYK_TURN[face], on = ux * Math.cos(r) - uz * Math.sin(r) > 0; let at = 0;   // (`on`: the row runs the way the houses' own fronts are measured)
  lots.forEach(([type, wall, floors, w], i) => {
    const a = i ? "party" : o.ends?.[0] ?? "gap", b = i < lots.length - 1 ? "party" : o.ends?.[1] ?? "gap", mid = at + w * k / 2; at += w * k;
    svykHouse(s, [type, wall, floors, w * k], x0 + ux * mid, z0 + uz * mid, face, { d: o.d, done: o.done, ends: on ? [a, b] : [b, a] });
  });
}
export const SVYK_LIST: SvpaHouse[] = [["plainterrace", "r", 2, 6.6], ["lowhouse", "p", 2, 6.2], ["leadmansard", "w", 2, 6.8], ["crowstepgable", "u", 2, 6.4], ["plainterrace", "o", 3, 6.2], ["lowhouse", "b", 2, 6], ["orielhouse", "w", 3, 6.6], ["plainterrace", "u", 2, 6.4], ["lowhouse", "r", 2, 6.2], ["tallhouse", "b", 3, 5.6]];
export const SVYK_BACK: SvpaHouse[] = [..."rwuprbuwor"].map((c, i) => ["backrow", c, i % 4 ? 2 : 3, 6.8]);

// ---- People ----
export interface SvykWalker { look: SvpeLook; way: [number, number][]; pace: number; from: number; size?: number; ground?: number }
export function svykFolk(ctx: ViewCtx, list: SvykWalker[]): { mesh: THREE.BatchedMesh; frame(t: number): void } {
  const mat = ctx.mats.solid, shapes = list.map((w) => svpeShapes(w.look, mat)), pose = svpePose(), parts = Object.keys(shapes[0]) as SvpePart[], all = shapes.flatMap((g) => parts.map((k) => g[k]));
  const mesh = new THREE.BatchedMesh(all.length, all.reduce((n, g) => n + g.getAttribute("position").count, 0), 0, mat); mesh.sortObjects = false; mesh.frustumCulled = false; for (const g of all) mesh.addInstance(mesh.addGeometry(g));
  const ways = list.map((w) => ({ ...svpeRoute(w.way), ground: () => w.ground ?? CURB_H }));
  return { mesh, frame(t) { list.forEach((w, i) => { svpeWalk(pose, ways[i], w.from + w.pace * t, (w.size ?? 1) * 1.17); svpeDraw(pose, (w.size ?? 1) * 1.17, (k, m) => { mesh.setMatrixAt(i * parts.length + parts.indexOf(k), m); }); }); } };
}

// ---- Ways ----
// A smooth way through points [x, z], and the place `d` metres along it. Before its first point and past its last it goes straight on.
export interface SvykWay { long: number; at(d: number): [x: number, z: number]; near(x: number, z: number): number }
export function svykWay(pts: [number, number][]): SvykWay {
  const c = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, "centripetal"), n = Math.max(1200, pts.length * 12), P = Array.from({ length: n + 1 }, (_, i) => c.getPoint(i / n)), D = [0]; for (let i = 1; i <= n; i++) D.push(D[i - 1] + P[i].distanceTo(P[i - 1]));
  return {
    long: D[n], near(x, z) { let b = 0, m = Infinity; P.forEach((p, i) => { const q = Math.hypot(p.x - x, p.z - z); if (q < m) { m = q; b = i; } }); return D[b]; },
    at(d) { let a = 0, b = n; while (b - a > 1) { const m = (a + b) >> 1; if (D[m] <= d) a = m; else b = m; } const u = (d - D[a]) / (D[b] - D[a]), p = P[a], q = P[b]; return [p.x + (q.x - p.x) * u, p.z + (q.z - p.z) * u]; },
  };
}
// The Ryder truck on a way.
export function svykTruck(way: SvykWay) {
  const kit = new TruckKit(), truck = new Truck(kit, "box16"), E = truckExtents("box16"), under = new Batch();
  under.boxTop((E.front + E.rear) / 2, 0.03, 0, E.front - E.rear, 0.02, 2.4, 0x2e3033); truck.root.add(under.build(new THREE.MeshLambertMaterial({ vertexColors: true }))!);
  return { truck, kit, E, pose(d: number, t: number, v: number) { const [x, z] = way.at(d), [a, c] = way.at(d - 0.6), [e, f] = way.at(d + 2.4); kit.paintLiveries(); truck.setPose(x, z, -Math.atan2(f - c, e - a)); truck.distance = d; truck.speed = v; truck.headlights = false; truck.update(0, t); } };
}

// Logs the most triangles and draws that a frame had.
export function svykCount(ctx: ViewCtx, name: string) {
  let tris = 0, calls = 0, at = 0, said = -1;
  return (t: number) => { const i = ctx.renderer.info.render; if (i.triangles > tris) { tris = i.triangles; at = t; } calls = Math.max(calls, i.calls); if (Math.floor(t) !== said) { said = Math.floor(t); if (tris) ctx.sys.log(`${name}: ${t.toFixed(1)} s: most so far ${tris} triangles (at ${at.toFixed(2)} s) and ${calls} draws`); } };
}

// ---- The camera ----
// A camera's place at time t, as offsets from a point that moves along the road, and the point it looks at, as offsets too.
export type SvykKey = [t: number, ex: number, ey: number, ez: number, ax: number, ay: number, az: number, fov: number];
// The keys' values at time t, on a smooth curve that never goes past a key (a monotone cubic).
export function svykThrough(K: SvykKey[], t: number): number[] {
  let i = 0; while (i + 2 < K.length && t >= K[i + 1][0]) i++;
  const h = K[i + 1][0] - K[i][0], u = svykClamp((t - K[i][0]) / h);
  const slope = (j: number, c: number) => { if (j <= 0 || j >= K.length - 1) return 0; const a = (K[j][c] - K[j - 1][c]) / (K[j][0] - K[j - 1][0]), b = (K[j + 1][c] - K[j][c]) / (K[j + 1][0] - K[j][0]); return a * b <= 0 ? 0 : 2 * a * b / (a + b); };
  return [1, 2, 3, 4, 5, 6, 7].map((c) => { const a = K[i][c], b = K[i + 1][c]; return a + (b - a) * u * u * (3 - 2 * u) + h * u * (1 - u) * ((1 - u) * slope(i, c) - u * slope(i + 1, c)); });
}

// ---- Shadows of single things ----
// The outline of points on the ground, in order round it.
export function svykHull(P: number[][]): number[][] {
  const S = [...P].sort((a, b) => a[0] - b[0] || a[1] - b[1]), turn = (o: number[], a: number[], b: number[]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (Q: number[][]) => { const H: number[][] = []; for (const p of Q) { while (H.length > 1 && turn(H[H.length - 2], H[H.length - 1], p) <= 0) H.pop(); H.push(p); } H.pop(); return H; };
  return [...half(S), ...half(S.reverse())];
}
// Casts the shadow of a solid whose corners are P ([x, y, z], y over the ground).
export const svykCast = (sh: SvgrShade, P: number[][]) => sh.cast(svykHull(P.map(([x, y, z]) => [x + SVGR_CAST[0] * y, z + SVGR_CAST[1] * y])).map(([x, z]) => [x, 0, z]));
// The truck's shadow, a child of the truck, for a truck that drives along x.
export function svykTruckShade(mat: THREE.Material): THREE.Mesh {
  const P: number[][] = []; for (const [x0, x1, y0, y1, w] of [[-1.7, 3.2, 0.3, 3.25, 1.15], [3.2, 5.1, 0.3, 2.75, 1.05]]) for (const x of [x0, x1]) for (const y of [y0, y1]) for (const z of [-w, w]) P.push([x + SVGR_CAST[0] * y, z + SVGR_CAST[1] * y]);
  const H = svykHull(P), pos: number[] = []; for (let i = 1; i + 1 < H.length; i++) for (const q of [H[0], H[i + 1], H[i]]) pos.push(q[0], 0.03, q[1]);
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); const m = new THREE.Mesh(g, mat); m.renderOrder = 1; return m;
}

// ---- Someone who stands still ----
// A person in a coat and a hat at (x, z), their feet at y, who faces `yaw` (0 is +z).
export function svykStand(b: Batch, x: number, z: number, yaw: number, coat = 0x23252b, y = CURB_H, tall = 1) {
  const q = new Batch(), skin = 0xd9a680; for (const k of [-0.11, 0.11]) { q.box(k, 0.44, 0, 0.17, 0.84, 0.2, 0x2b2c31); q.box(k, 0.05, 0.05, 0.15, 0.1, 0.32, 0x17181b); }
  q.box(0, 1.08, 0, 0.52, 0.98, 0.32, coat); q.box(0, 1.4, 0.165, 0.13, 0.26, 0.02, 0xe8e2d4); for (const k of [-0.32, 0.32]) { q.box(k, 1.16, 0, 0.13, 0.72, 0.18, coat); q.box(k, 0.76, 0, 0.1, 0.12, 0.12, skin); }
  q.cyl(0, 1.6, 0, 0.07, 0.12, skin, 8); q.ico(0, 1.76, 0, 0.16, skin, 1.15); q.cyl(0, 1.86, 0, 0.26, 0.04, 0x131417, 14); q.cyl(0, 1.95, 0, 0.16, 0.18, 0x131417, 14);
  const m = q.take(); for (let i = 0; i < m.pos.length; i++) m.pos[i] *= tall; b.stamp(m, x, y, z, yaw);
}
// A copy of a material that is cut by planes. It keeps the first one's own data, since a facade material's picture is set later through that.
export function svykClip(m: THREE.Material, planes: THREE.Plane[]): THREE.Material { const c = m.clone(); c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey; c.userData = m.userData; c.clippingPlanes = planes; return c; }
