// Everything that stands or hangs in a flown town, as triangles that a box can be held against: for the layout of its
// tubes (tools/overposttubes.ts) and the check of what flies through it (test/movercross.ts). Moving parts of buildings
// are taken as they are first drawn.
import * as THREE from "three@0.187.0";
import { makeCityChunkBuilder } from "../src/city.ts";
import type { CityPlan } from "../src/cityplan.ts";
import { CITY_HI, CITY_LO } from "../src/citylimits.ts";
import { BLOCK, RING } from "../src/grid.ts";

const SOLID_CELL = 6;   // m: the side of a cell triangles are looked up by
// Whether anything is in the box from (x0, y0, z0) to (x1, y1, z1), its heights over the land.
export type TownSolid = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => boolean;
// The same, whether a point is inside a building (whether the first wall it looks at, three ways round of four, shows it its
// back), and how far along the line from a to b the first thing in its way is, or null.
export type TownWalls = TownSolid & { inside(x: number, y: number, z: number): boolean; first(a: readonly number[], b: readonly number[]): number | null };
export function townSolid(plan: CityPlan): TownWalls {
  plan.climate = { season: "autumn", weather: "clear", snowCover: false };
  const mat = { ground: new THREE.MeshLambertMaterial(), solid: new THREE.MeshLambertMaterial(), lamp: new THREE.MeshBasicMaterial() };
  const build = makeCityChunkBuilder(mat, plan), tris: number[] = [], cells = new Map<string, number[]>(), v = new THREE.Vector3(), key = (x: number, y: number, z: number) => `${x},${y},${z}`, cell = (a: number) => Math.floor(a / SOLID_CELL);
  for (let cx = CITY_LO - RING; cx <= CITY_HI + RING; cx++) for (let cz = CITY_LO - RING; cz <= CITY_HI + RING; cz++) {
    const gen = build(cx, cz); let r = gen.next(); while (!r.done) r = gen.next();
    const obj = r.value; if (!obj) continue;
    obj.position.set(cx * BLOCK, 0, cz * BLOCK); obj.updateMatrixWorld(true);
    obj.traverse((o: any) => {
      if (!o.isMesh || o.isInstancedMesh) return;
      const P = o.geometry.attributes.position, ix = o.geometry.index, n = ix ? ix.count : P.count;
      for (let c = 0; c + 2 < n; c += 3) {
        const t: number[] = []; let y1 = -Infinity;
        for (let k = 0; k < 3; k++) { v.fromBufferAttribute(P, ix ? ix.getX(c + k) : c + k).applyMatrix4(o.matrixWorld); t.push(v.x, v.y, v.z); y1 = Math.max(y1, v.y); }
        if (y1 < 4) continue;
        const id = tris.length / 9; tris.push(...t);
        const lo = [0, 1, 2].map((d) => cell(Math.min(t[d], t[3 + d], t[6 + d]))), hi = [0, 1, 2].map((d) => cell(Math.max(t[d], t[3 + d], t[6 + d])));
        for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) { const k = key(x, y, z), l = cells.get(k); if (l) l.push(id); else cells.set(k, [id]); }
      }
    });
    obj.traverse((o: any) => o.geometry?.dispose?.());
  }
  const box = new THREE.Box3(), T = new THREE.Triangle();
  const ray = new THREE.Ray(), hit = new THREE.Vector3(), out = new THREE.Vector3();
  const inside = (x: number, y: number, z: number) => {
    let open = 0;
    for (const [dx, dz] of [[1, 0.03], [-1, 0.03], [0.03, 1], [0.03, -1]]) {
      ray.origin.set(x, y, z); ray.direction.set(dx, 0.01, dz).normalize(); let near = Infinity, back = false;
      for (let s = 0; s < 48 && s < near + SOLID_CELL; s += SOLID_CELL / 2) for (const i of cells.get(key(cell(x + ray.direction.x * s), cell(y + ray.direction.y * s), cell(z + ray.direction.z * s))) ?? []) {
        T.a.fromArray(tris, 9 * i); T.b.fromArray(tris, 9 * i + 3); T.c.fromArray(tris, 9 * i + 6);
        if (ray.intersectTriangle(T.a, T.b, T.c, false, hit)) { const d = hit.distanceTo(ray.origin); if (d < near) { near = d; back = T.getNormal(out).dot(ray.direction) > 0; } }
      }
      if (!back && ++open > 1) return false;
    }
    return true;
  };
  const first = (a: readonly number[], b: readonly number[]) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), lo = [0, 1, 2].map((d) => cell(Math.min(a[d], b[d]))), hi = [0, 1, 2].map((d) => cell(Math.max(a[d], b[d]))); let near = Infinity;
    ray.origin.set(a[0], a[1], a[2]); ray.direction.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
    for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) for (const i of cells.get(key(x, y, z)) ?? []) {
      T.a.fromArray(tris, 9 * i); T.b.fromArray(tris, 9 * i + 3); T.c.fromArray(tris, 9 * i + 6);
      if (ray.intersectTriangle(T.a, T.b, T.c, false, hit)) near = Math.min(near, hit.distanceTo(ray.origin));
    }
    return near <= len ? near : null;
  };
  const hits = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => {
    box.min.set(x0, y0, z0); box.max.set(x1, y1, z1);
    for (let x = cell(x0); x <= cell(x1); x++) for (let y = cell(y0); y <= cell(y1); y++) for (let z = cell(z0); z <= cell(z1); z++) for (const i of cells.get(key(x, y, z)) ?? []) {
      T.a.fromArray(tris, 9 * i); T.b.fromArray(tris, 9 * i + 3); T.c.fromArray(tris, 9 * i + 6); if (box.intersectsTriangle(T)) return true;
    }
    return false;
  };
  return Object.assign(hits, { inside, first });
}
