// What the surreal town's houses of strange geometry (svxsides.ts, svxarch.ts) share: a street laid out from pieces, rows of ordinary houses, people who walk, and the truck on a curved way.
import * as THREE from "three@0.187.0";
import type { Building } from "../../src/streetbuild.ts";
import type { ViewCtx } from "./subject.ts";
import type { SvpeLook, SvpePart } from "./svpeople.ts";
import type { SvpaHouse } from "./svpara.ts";
import { Batch } from "../../src/geom.ts";
import { CURB_H } from "../../src/grid.ts";
import { Truck, TruckKit } from "../../src/truck.ts";
import { truckExtents } from "../../src/truckspec.ts";
import { svgrPaved, svgrPaving } from "./svground.ts";
import { svpaHouse } from "./svpara.ts";
import { svpeDraw, svpePose, svpeRoute, svpeShapes, svpeWalk } from "./svpeople.ts";

export const svxClamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const svxMix = (a: number, b: number, u: number) => a + (b - a) * u;
export const svxEase = (v: number) => { const c = svxClamp(v); return c * c * c * (c * (6 * c - 15) + 10); };
export const svxTris = (o: THREE.Object3D) => { let n = 0; o.traverse((m) => { if (m instanceof THREE.Mesh && !(m instanceof THREE.BatchedMesh)) n += ((m.geometry as THREE.BufferGeometry).index ?? m.geometry.attributes.position).count / 3; }); return n; };

// ---- The ground ----
// Level pieces [x0, z0, x1, z1, y, turn, shade] as svgrPaved takes them, cut so that none is longer than 50 m.
const svxCut = (R: number[][]) => R.flatMap(([x0, z0, x1, z1, ...rest]) => { const n = Math.ceil((x1 - x0) / 50), m = Math.ceil((z1 - z0) / 50); return Array.from({ length: n * m }, (_, i) => { const a = i % n, b = Math.floor(i / n); return [x0 + (x1 - x0) * a / n, z0 + (z1 - z0) * b / m, x0 + (x1 - x0) * (a + 1) / n, z0 + (z1 - z0) * (b + 1) / m, ...rest]; }); });
export function svxGround(root: THREE.Object3D, road: number[][], walks: number[][]) {
  const a = svgrPaved(svxCut(road), 6, svgrPaving(12, 8, 3, 46), 0x6b6b69), b = svgrPaved(svxCut(walks), 5.4, svgrPaving(4, 4, 3, 34), 0xb0ab9b); a.name = "svx-road"; b.name = "svx-walks"; root.add(a, b);
}

// ---- Houses ----
// Draws a house with the middle of its front at (x, z), its front turned to `face`.
const SVX_TURN = { "-z": 0, "+z": Math.PI, "-x": Math.PI / 2, "+x": -Math.PI / 2 };
export type SvxFace = keyof typeof SVX_TURN;
// The ends of a house that is turned to `face`, given which of them looks along (x, z).
export const svxEnds = (face: SvxFace, x: number, z: number, that: Building["flank"][0], other: Building["flank"][0]): Building["flank"] => Math.cos(SVX_TURN[face]) * x - Math.sin(SVX_TURN[face]) * z > 0 ? [other, that] : [that, other];
export function svxHouse(s: Batch, h: SvpaHouse, x: number, z: number, face: SvxFace, o: { d?: number; ends?: Building["flank"]; done?: string[]; door?: number } = {}) {
  const m = svpaHouse(s, h, 0, 1, { front: 9.4, ...o }), rot = SVX_TURN[face], c = Math.cos(rot), n = Math.sin(rot); s.transformFrom(m, { ox: x - n * 9.4, oz: z - c * 9.4, rot }); return m;
}
// A row of houses along the line from (x0, z0) to (x1, z1), whose fronts are turned to `face`. The list goes round again until the row is full.
export function svxRow(s: Batch, list: SvpaHouse[], x0: number, z0: number, x1: number, z1: number, face: SvxFace, o: { d?: number; done?: string[]; ends?: Building["flank"] } = {}) {
  const long = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / long, uz = (z1 - z0) / long, lots: SvpaHouse[] = []; let sum = 0;
  for (let i = 0; sum + list[i % list.length][3] * 0.5 < long; i++) { const h = list[i % list.length]; lots.push(h); sum += h[3]; }
  const k = long / sum, r = SVX_TURN[face], on = ux * Math.cos(r) - uz * Math.sin(r) > 0; let at = 0;   // (`on`: the row runs the way the houses' own fronts are measured)
  lots.forEach(([type, wall, floors, w], i) => {
    const a = i ? "party" : o.ends?.[0] ?? "gap", b = i < lots.length - 1 ? "party" : o.ends?.[1] ?? "gap", mid = at + w * k / 2; at += w * k;
    svxHouse(s, [type, wall, floors, w * k], x0 + ux * mid, z0 + uz * mid, face, { d: o.d, done: o.done, ends: on ? [a, b] : [b, a] });
  });
}
export const SVX_LIST: SvpaHouse[] = [["plainterrace", "r", 2, 6.6], ["lowhouse", "p", 2, 6.2], ["leadmansard", "w", 2, 6.8], ["crowstepgable", "u", 2, 6.4], ["plainterrace", "o", 3, 6.2], ["lowhouse", "b", 2, 6], ["orielhouse", "w", 3, 6.6], ["plainterrace", "u", 2, 6.4], ["lowhouse", "r", 2, 6.2], ["tallhouse", "b", 3, 5.6]];
export const SVX_BACK: SvpaHouse[] = [..."rwuprbuwor"].map((c, i) => ["backrow", c, i % 4 ? 2 : 3, 6.8]);

// ---- People ----
export interface SvxWalker { look: SvpeLook; way: [number, number][]; pace: number; from: number; size?: number; ground?: number }
export function svxFolk(ctx: ViewCtx, list: SvxWalker[]): { mesh: THREE.BatchedMesh; frame(t: number): void } {
  const mat = ctx.mats.solid, shapes = list.map((w) => svpeShapes(w.look, mat)), pose = svpePose(), parts = Object.keys(shapes[0]) as SvpePart[], all = shapes.flatMap((g) => parts.map((k) => g[k]));
  const mesh = new THREE.BatchedMesh(all.length, all.reduce((n, g) => n + g.getAttribute("position").count, 0), 0, mat); mesh.sortObjects = false; mesh.frustumCulled = false; for (const g of all) mesh.addInstance(mesh.addGeometry(g));
  const ways = list.map((w) => ({ ...svpeRoute(w.way), ground: () => w.ground ?? CURB_H }));
  return { mesh, frame(t) { list.forEach((w, i) => { svpeWalk(pose, ways[i], w.from + w.pace * t, (w.size ?? 1) * 1.17); svpeDraw(pose, (w.size ?? 1) * 1.17, (k, m) => { mesh.setMatrixAt(i * parts.length + parts.indexOf(k), m); }); }); } };
}

// ---- Ways ----
// A smooth way through points [x, z], and the place `d` metres along it. Before its first point and past its last it goes straight on.
export interface SvxWay { long: number; at(d: number): [x: number, z: number]; near(x: number, z: number): number }
export function svxWay(pts: [number, number][]): SvxWay {
  const c = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, "centripetal"), n = Math.max(1200, pts.length * 12), P = Array.from({ length: n + 1 }, (_, i) => c.getPoint(i / n)), D = [0]; for (let i = 1; i <= n; i++) D.push(D[i - 1] + P[i].distanceTo(P[i - 1]));
  return {
    long: D[n], near(x, z) { let b = 0, m = Infinity; P.forEach((p, i) => { const q = Math.hypot(p.x - x, p.z - z); if (q < m) { m = q; b = i; } }); return D[b]; },
    at(d) { let a = 0, b = n; while (b - a > 1) { const m = (a + b) >> 1; if (D[m] <= d) a = m; else b = m; } const u = (d - D[a]) / (D[b] - D[a]), p = P[a], q = P[b]; return [p.x + (q.x - p.x) * u, p.z + (q.z - p.z) * u]; },
  };
}
// The Ryder truck on a way.
export function svxTruck(way: SvxWay) {
  const kit = new TruckKit(), truck = new Truck(kit, "box16"), E = truckExtents("box16"), under = new Batch();
  under.boxTop((E.front + E.rear) / 2, 0.03, 0, E.front - E.rear, 0.02, 2.4, 0x2e3033); truck.root.add(under.build(new THREE.MeshLambertMaterial({ vertexColors: true }))!);
  return { truck, kit, E, pose(d: number, t: number, v: number) { const [x, z] = way.at(d), [a, c] = way.at(d - 0.6), [e, f] = way.at(d + 2.4); kit.paintLiveries(); truck.setPose(x, z, -Math.atan2(f - c, e - a)); truck.distance = d; truck.speed = v; truck.headlights = false; truck.update(0, t); } };
}

// Logs the most triangles and draws that a frame had.
export function svxCount(ctx: ViewCtx, name: string) {
  let tris = 0, calls = 0, at = 0, said = -1;
  return (t: number) => { const i = ctx.renderer.info.render; if (i.triangles > tris) { tris = i.triangles; at = t; } calls = Math.max(calls, i.calls); if (Math.floor(t) !== said) { said = Math.floor(t); if (tris) ctx.sys.log(`${name}: ${t.toFixed(1)} s: most so far ${tris} triangles (at ${at.toFixed(2)} s) and ${calls} draws`); } };
}
