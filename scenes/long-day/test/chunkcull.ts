// Test: the pieces of chunks chunkcull.ts leaves out of a frame show nothing in it. Each city's chunks round a
// street camera are drawn by a small rasterizer here, at the board's size, each pixel keeping the
// piece in front, and a piece left out that holds a pixel is a fault. The cameras stand over the
// streets at random, VIEWS of them to a city, low as the truck's and high as the high shots.
// It reports what share of the triangles in view is left out, and the time a frame's test takes (which
// fails nothing). The optional args are the cities, by id. First it checks the undersides Batch.build leaves out.
import * as THREE from "three@0.187.0";
import { ChunkCull, chunkSight } from "../src/chunkcull.ts";
import { makeCityChunkBuilder } from "../src/city.ts";
import { cityDress } from "../src/citydress.ts";
import { CityPlan } from "../src/cityplan.ts";
import { CITY_HI, CITY_LO } from "../src/citylimits.ts";
import { Batch } from "../src/geom.ts";
import { BLOCK } from "../src/grid.ts";
import { mulberry32 } from "../src/rng.ts";
import { STYLES } from "../src/styles.ts";
import type { StyleId } from "../src/styles.ts";
import { cityById } from "../src/visits.ts";

const proc = (globalThis as any).process, argv: string[] = proc.argv.slice(2);
const CITIES = argv.length ? argv : ["metro-new-harbor-city", "port-north-harbor", "coastal-seacliff", "desert-red-rock", "mainstreet-willow-creek", "putty-kneadham"];
const VIEWS = 60, W = 384, H = 128, CULL_REACH = 3;
const mat = { ground: new THREE.MeshLambertMaterial(), solid: new THREE.MeshLambertMaterial(), lamp: new THREE.MeshBasicMaterial() };
let faults = 0;

// Draws `root`'s front faces into the depths `z` and the ids `at`, as `id`.
const m = new THREE.Matrix4();
function draw(root: THREE.Object3D, cam: THREE.PerspectiveCamera, z: Float32Array, at: Int16Array, id: number): number {
  let n = 0;
  // (One triangle of screen points, x, y and 1 / distance.)
  const fill = (p: number[], q: number[], r: number[]) => {
    const A = (q[0] - p[0]) * (r[1] - p[1]) - (r[0] - p[0]) * (q[1] - p[1]);
    if (A <= 0) return;
    const x0 = Math.max(0, Math.ceil(Math.min(p[0], q[0], r[0]) - 0.5)), x1 = Math.min(W - 1, Math.floor(Math.max(p[0], q[0], r[0]) - 0.5));
    const y0 = Math.max(0, Math.ceil(Math.min(p[1], q[1], r[1]) - 0.5)), y1 = Math.min(H - 1, Math.floor(Math.max(p[1], q[1], r[1]) - 0.5));
    for (let py = y0; py <= y1; py++) for (let px = x0; px <= x1; px++) {
      const u = px + 0.5, w = py + 0.5, a = ((q[0] - u) * (r[1] - w) - (r[0] - u) * (q[1] - w)) / A, b = ((r[0] - u) * (p[1] - w) - (p[0] - u) * (r[1] - w)) / A, g = 1 - a - b;
      if (a < 0 || b < 0 || g < 0) continue;
      const d = a * p[2] + b * q[2] + g * r[2], k = py * W + px;
      if (d > z[k]) { z[k] = d; at[k] = id; }
    }
  };
  root.traverse((o: any) => {
    if (!o.isMesh || o.isInstancedMesh) return;
    const e = m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).multiply(o.matrixWorld).elements;
    const P = o.geometry.attributes.position.array as Float32Array, ix = o.geometry.index?.array as ArrayLike<number> | undefined, range = o.geometry.drawRange, from = ix ? range.start : 0, c = ix ? Math.min(ix.length, from + range.count) : P.length / 3;   // (a clay mesh holds its models at several distances, and draws a stretch of them: src/clay.ts)
    n += (c - from) / 3;
    for (let i = from; i < c; i += 3) {
      // (Its corners in clip space, cut at the near plane.)
      const t: number[][] = [];
      for (let k = 0; k < 3; k++) { const j = (ix ? ix[i + k] : i + k) * 3, x = P[j], y = P[j + 1], h = P[j + 2]; t.push([e[0] * x + e[4] * y + e[8] * h + e[12], e[1] * x + e[5] * y + e[9] * h + e[13], e[3] * x + e[7] * y + e[11] * h + e[15]]); }
      const out: number[][] = [];
      for (let k = 0; k < 3; k++) {
        const a = t[k], b = t[(k + 1) % 3];
        if (a[2] >= cam.near) out.push(a);
        if ((a[2] >= cam.near) !== (b[2] >= cam.near)) { const f = (cam.near - a[2]) / (b[2] - a[2]); out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, cam.near]); }
      }
      const S = out.map(([x, y, w]) => [(x / w + 1) / 2 * W, (y / w + 1) / 2 * H, 1 / w]);
      for (let k = 2; k < S.length; k++) fill(S[0], S[k - 1], S[k]);
    }
  });
  return n;
}

// Batch.build leaves out a box's underside on the ground. It keeps a raised one's, the whole of a wheel,
// whose lowest facets slope and show from the side, and a triangle of no area.
{
  const left = (draw: (b: Batch) => void, under: number | ((x: number, z: number) => number) = 0.18) => { const b = new Batch(); draw(b); const n = b.view().count; return (n - (b.build(mat.solid, under)?.geometry.attributes.position.count ?? 0)) / 3; };
  const got = [left((b) => b.box(0, 0.5, 0, 1, 1, 1)), left((b) => b.box(0, 1.5, 0, 1, 1, 1)), left((b) => b.cyl(0, 0.5, 0, 0.5, 0.56, 0x1b1b1b, 8, Math.PI / 2)), left((b) => b.tri(0, 0, 0, 0, 0, 1, 0, 0, 2, 0xffffff))];
  // (A batch drawn fine, coarse, fine, coarse: near it is whole, and far off only the coarse boxes are left, whose corners lie beyond x = 5.)
  const b = new Batch(); b.box(0, 0.5, 0, 1, 1, 1); b.fineFrom(0); b.box(9, 0.5, 0, 1, 1, 1); const n0 = b.mark(); b.box(0, 3, 0, 1, 1, 1); b.fineFrom(n0); b.box(9, 3, 0, 1, 1, 1);
  const fine = b.build(mat.solid, 0.18)!, g = fine.geometry, drawn = (x: number) => { (fine as any).onBeforeRender(null, null, { position: new THREE.Vector3(x, 0, 0) }); const n = Math.min(g.drawRange.count, g.attributes.position.count); return `${n / 3} ${Array.from({ length: n }, (_, i) => g.attributes.position.getX(i)).every((v) => v > 5)}`; };
  const seen = [drawn(20), drawn(300)];
  if (String(seen) !== "44 false,22 true") { faults++; console.log(`a batch with fine pieces draws ${seen} near and far, not 44 false,22 true`); }
  if (String(got) !== "2,0,0,0") { faults++; console.log(`undersides left out of a box, a raised box, a wheel and a line: ${got}, not 2,0,0,0`); }
  // (On ground that climbs 1 m in 5 along x: a box sunk into it, and one whose low side stands clear of it.)
  const hill = (x: number) => x / 5 + 0.18, sloped = [left((b) => b.box(0, 0.3, 0, 2, 1, 2), hill), left((b) => b.box(0, 0.6, 0, 2, 1, 2), hill)];
  if (String(sloped) !== "2,0") { faults++; console.log(`undersides left out of a box sunk in a slope and one clear of it: ${sloped}, not 2,0`); }
}

for (const id of CITIES) {
  const F = cityById(id);
  if (!F) throw new Error(`no city ${id}`);
  cityDress(F.id);   // (which puts its own drawers in place: its plan here has the plain style)
  const plan = new CityPlan(F.key, STYLES[F.style as StyleId]), build = makeCityChunkBuilder(plan.style.id === "putty" ? { ...mat, clay: new THREE.MeshLambertMaterial() } : mat, plan), chunks = new Map<string, { obj: THREE.Object3D }>(), rnd = mulberry32(7);
  plan.climate = { season: "summer", weather: "clear", snowCover: false };
  const chunk = (cx: number, cz: number) => {
    const key = `${cx},${cz}`; let c = chunks.get(key);
    if (!c) { const gen = build(cx, cz); let r = gen.next(); while (!r.done) r = gen.next(); const obj = r.value as THREE.Object3D; obj.userData.sight = chunkSight(obj, obj.userData.masses); obj.position.set(cx * BLOCK, 0, cz * BLOCK); obj.updateMatrixWorld(true); chunks.set(key, c = { obj }); }
    return c;
  };
  const cull = new ChunkCull(), cam = new THREE.PerspectiveCamera(40, W / H, 0.3, 240), ball = new THREE.Frustum();
  let all = 0, kept = 0, ms = 0, bad = 0;
  for (let i = 0; i < VIEWS; i++) {
    // (Over a street: on a line between tiles, or near it.)
    const span = CITY_HI - CITY_LO, along = (CITY_LO + rnd() * span) * BLOCK, across = (CITY_LO + Math.floor(rnd() * span)) * BLOCK + (rnd() - 0.5) * 12, x = i % 2 ? along : across, zz = i % 2 ? across : along, up = [2, 3, 6, 13][i % 4];
    const y = plan.ground.at(x, zz) + up, yaw = rnd() * 2 * Math.PI;
    cam.position.set(x, y, zz); cam.lookAt(x + Math.cos(yaw) * 20, y - up * 0.6 + 1, zz + Math.sin(yaw) * 20); cam.updateMatrixWorld(true);
    const list: { obj: THREE.Object3D }[] = [], cx = Math.floor(x / BLOCK), cz = Math.floor(zz / BLOCK);
    for (let a = -CULL_REACH; a <= CULL_REACH; a++) for (let b = -CULL_REACH; b <= CULL_REACH; b++) list.push(chunk(cx + a, cz + b));
    const t0 = performance.now(); for (let k = 0; k < 50; k++) cull.update(cam, list, true); ms += (performance.now() - t0) / 50;
    const depth = new Float32Array(W * H), at = new Int16Array(W * H).fill(-1);
    ball.setFromProjectionMatrix(m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const pieces = list.flatMap((c) => c.obj.children);
    pieces.forEach((o, k) => { let seen = false; o.traverse((c: any) => { if (c.isMesh && ball.intersectsObject(c)) seen = true; }); if (!seen) return; const n = draw(o, cam, depth, at, k); all += n; if (o.visible) kept += n; });
    const n = new Array(pieces.length).fill(0);
    for (const k of at) if (k >= 0) n[k]++;
    // (Lamps and plates lower than 0.4 of a pixel are left out on purpose, though one may hold the middle of a pixel: chunkcull.ts LEAST_PX.)
    const tiny = (o: THREE.Object3D) => o.userData.tall * H / 2 * cam.projectionMatrix.elements[5] / new THREE.Box3().setFromObject(o).distanceToPoint(cam.position) < 0.4;
    pieces.forEach((o, k) => { if (!o.visible && n[k] && !tiny(o)) { bad++; faults++; if (bad < 4) console.log(`FAULT ${id}: view ${i} at ${x.toFixed(1)},${y.toFixed(1)},${zz.toFixed(1)} yaw ${yaw.toFixed(2)}: piece ${o.parent!.children.indexOf(o)} of chunk ${o.parent!.position.x / BLOCK},${o.parent!.position.z / BLOCK} shows ${n[k]} px and was left out`); } });
  }
  console.log(`${id}: ${VIEWS} views, ${bad} faults, ${(100 * (1 - kept / all)).toFixed(0)}% of the triangles in view left out, ${(ms / VIEWS).toFixed(3)} ms a frame`);
}
if (faults) { console.log(`${faults} faults`); proc.exit(1); }
