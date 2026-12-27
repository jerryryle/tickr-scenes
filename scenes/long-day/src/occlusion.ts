// What stands between the camera and what it films, for the camera director (director.ts): a coarse
// height map of everything tall in the streamed world (buildings, trees, poles, parked trucks,
// the country road's scenery), in 2 m cells, kept per chunk or road segment as they are built.
// A line of sight is sampled against it, so a shot can be chosen (and nudged) to see the driver
// and the truck without the see-through spotlight (cutaway.ts) having to cut through much.
//
// In a hill town (ground.ts) a chunk's field also holds the ground under each cell, taken once a
// cell after its tall parts are mapped, and a cell's tall parts count only where they stand
// HF_MIN_Y over that ground. A line of sight is then blocked by the ground too, so a hill or a
// terrace's edge hides what is behind it, and a kerb or a bench on a raised street is not a wall.
//
// What stands in a cell blocks from the ground up to its height. What hangs over the ground (a
// viaduct's deck, a crane's boom) is mapped apart from it, from its underside to its top, where its
// drawer says so (decor.ts overhead) and everywhere in a city's landmarks (citymovers.ts CityMark).
// The director keeps its cameras out of what hangs and under it with the truck (director.ts hung).
import * as THREE from "three@0.187.0";
import type { Ground } from "./ground.ts";

let OCCLUSION_TRIS = new Float64Array(5 * 16384);   // (add: each triangle's box and top, kept from one call to the next)
const HF_CELL = 2;
const HF_TILE = 60;                // lookup tiles
const HF_MIN_Y = 0.9;              // lower things (kerbs, sidewalks, low walls) never block a view
// (g: a hill town's ground under each cell, null in a flat city.)
// (low, top: the underside and top of what hangs over each cell, Infinity and 0 where nothing does; null in a field with nothing hanging.)
interface HeightField { x0: number; z0: number; nx: number; nz: number; h: Float32Array; g: Float32Array | null; low: Float32Array | null; top: Float32Array | null; tiles: number[]; tag: string }
// Where something hangs over the ground, in its object's own frame; `open` is what is seen through.
export interface Overhead { x0: number; z0: number; x1: number; z1: number; open: boolean }
// A truck or other solid box that moves (checked as an oriented box).
export interface OccluderBox { x: number; z: number; h: number; ax0: number; ax1: number; hw: number; top: number }

export class OcclusionMap {
  private byTile = new Map<number, HeightField[]>();
  private tileKey(tx: number, tz: number) { return (tx + 32768) * 65536 + (tz + 32768); }

  // Map the tall parts of `obj` (its meshes, except in `skip` materials) once it is placed at (ox, oz).
  // In a hill town (`ground` not flat) the map covers the whole `size` m square of a city chunk
  // at (ox, oz), so its ground blocks where nothing tall stands, and each cell takes the highest
  // point of each triangle over it (clipTop) instead of the triangle's top: a pavement's side along a
  // climbing street is as high over each cell as it is there, not as high as its uphill end.
  // `over`: where what hangs is mapped apart from what stands: these rectangles, or everywhere.
  add(obj: THREE.Object3D, ox: number, oz: number, skip: THREE.Material[], tag = "", ground: Ground | null = null, size = 0, over: readonly Overhead[] | "all" | null = null): HeightField | null {
    obj.updateMatrixWorld(true);
    const hill = !!ground && !ground.flat;
    let tris = OCCLUSION_TRIS, nt = 0; const clip: number[] = [], hang: number[] = [];   // (clip: a hill town's triangles over more than one cell, their corners; hang: the hanging ones')
    let x0 = hill ? ox : Infinity, z0 = hill ? oz : Infinity, x1 = hill ? ox + size : -Infinity, z1 = hill ? oz + size : -Infinity;
    const m = new THREE.Matrix4(), inv = new THREE.Matrix4().copy(obj.matrixWorld).invert(), v = new THREE.Vector3();
    obj.traverse((o: any) => {
      if (!o.isMesh || o.isInstancedMesh || skip.includes(o.material)) return;
      const pos = o.geometry?.attributes?.position;
      if (!pos) return;
      m.multiplyMatrices(inv, o.matrixWorld);   // in obj's own frame
      // (An indexed geometry, such as the pop-up city's cards, names its triangles' corners by index.)
      const ident = m.equals(IDENT4), a = pos.array as Float32Array, ix = o.geometry.index?.array as ArrayLike<number> | undefined;
      const corners = ix ? ix.length : pos.count;
      for (let c = 0; c + 2 < corners; c += 3) {
        let ty0 = Infinity, ty1 = -Infinity, tx0 = Infinity, tx1 = -Infinity, tz0 = Infinity, tz1 = -Infinity;
        for (let k = 0; k < 3; k++) {
          const j = (ix ? ix[c + k] : c + k) * 3;
          let x = a[j], y = a[j + 1], z = a[j + 2];
          if (!ident) { v.set(x, y, z).applyMatrix4(m); x = v.x; y = v.y; z = v.z; }
          if (y < ty0) ty0 = y; if (y > ty1) ty1 = y; if (x < tx0) tx0 = x; if (x > tx1) tx1 = x; if (z < tz0) tz0 = z; if (z > tz1) tz1 = z;
          if (hill || over) CORNER[3 * k] = x + ox, CORNER[3 * k + 1] = y, CORNER[3 * k + 2] = z + oz;
        }
        // (The ground is never below 0, so a triangle under HF_MIN_Y is low over it in a hill town too.)
        if (ty1 < HF_MIN_Y || tx1 - tx0 > 80 || tz1 - tz0 > 80) continue;
        if (tag === "road" && Math.hypot(tx1 - tx0, tz1 - tz0) > WIRE_LEN && sliver(a, ix, c)) continue;
        if (over && ty0 >= HANG_MIN_Y + (hill ? ground!.at((tx0 + tx1) / 2 + ox, (tz0 + tz1) / 2 + oz) : 0)) {
          if (over !== "all" && over.some((r) => r.open && tx0 >= r.x0 && tx1 <= r.x1 && tz0 >= r.z0 && tz1 <= r.z1)) continue;
          if (over === "all" || over.some((r) => !r.open && tx1 > r.x0 && tx0 < r.x1 && tz1 > r.z0 && tz0 < r.z1)) {
            // (A cable hides nothing.)
            if (Math.hypot(tx1 - tx0, tz1 - tz0) > WIRE_LEN && sliver(a, ix, c)) continue;
            for (let k = 0; k < 9; k++) hang.push(CORNER[k]);
            x0 = Math.min(x0, tx0 + ox); z0 = Math.min(z0, tz0 + oz); x1 = Math.max(x1, tx1 + ox); z1 = Math.max(z1, tz1 + oz);
            continue;
          }
        }
        if (hill && (Math.floor(tx1 / HF_CELL) > Math.floor(tx0 / HF_CELL) + 1 || Math.floor(tz1 / HF_CELL) > Math.floor(tz0 / HF_CELL) + 1)) for (let k = 0; k < 9; k++) clip.push(CORNER[k]);
        else { if (nt + 5 > tris.length) { OCCLUSION_TRIS = new Float64Array(2 * tris.length); OCCLUSION_TRIS.set(tris); tris = OCCLUSION_TRIS; } tris[nt] = tx0 + ox; tris[nt + 1] = tz0 + oz; tris[nt + 2] = tx1 + ox; tris[nt + 3] = tz1 + oz; tris[nt + 4] = ty1; nt += 5; }
        if (tx0 + ox < x0) x0 = tx0 + ox; if (tz0 + oz < z0) z0 = tz0 + oz; if (tx1 + ox > x1) x1 = tx1 + ox; if (tz1 + oz > z1) z1 = tz1 + oz;
      }
    });
    if (!nt && !clip.length && !hang.length && !hill) return null;
    x0 = Math.floor(x0 / HF_CELL) * HF_CELL; z0 = Math.floor(z0 / HF_CELL) * HF_CELL;
    const nx = Math.ceil((x1 - x0) / HF_CELL) + 1, nz = Math.ceil((z1 - z0) / HF_CELL) + 1;
    if (nx * nz > 40000) return null;
    const h = new Float32Array(nx * nz);
    for (let i = 0; i < nt; i += 5) {
      const i0 = Math.floor((tris[i] - x0) / HF_CELL), i1 = Math.floor((tris[i + 2] - x0) / HF_CELL);
      const k0 = Math.floor((tris[i + 1] - z0) / HF_CELL), k1 = Math.floor((tris[i + 3] - z0) / HF_CELL), top = tris[i + 4];
      for (let k = k0; k <= k1; k++) for (let j = i0; j <= i1; j++) { const c = k * nx + j; if (top > h[c]) h[c] = top; }
    }
    let g: Float32Array | null = null;
    if (hill) {
      for (let i = 0; i < clip.length; i += 9) clipTop(clip, i, x0, z0, nx, h);
      // The ground, once a cell at its middle; what stands under HF_MIN_Y over it is not tall.
      g = new Float32Array(nx * nz);
      for (let k = 0, c = 0; k < nz; k++) for (let j = 0; j < nx; j++, c++) {
        const y = g[c] = ground!.at(x0 + (j + 0.5) * HF_CELL, z0 + (k + 0.5) * HF_CELL);
        if (h[c] < y + HF_MIN_Y) h[c] = 0;
      }
    }
    let low: Float32Array | null = null, top: Float32Array | null = null;
    if (hang.length) {
      low = new Float32Array(nx * nz).fill(Infinity); top = new Float32Array(nx * nz);
      for (let i = 0; i < hang.length; i += 9) clipTop(hang, i, x0, z0, nx, top, low);
    }
    const f: HeightField = { x0, z0, nx, nz, h, g, low, top, tiles: [], tag };
    this.place(f);
    return f;
  }
  private place(f: HeightField) {
    const tx0 = Math.floor(f.x0 / HF_TILE), tz0 = Math.floor(f.z0 / HF_TILE);
    const tx1 = Math.floor((f.x0 + f.nx * HF_CELL) / HF_TILE), tz1 = Math.floor((f.z0 + f.nz * HF_CELL) / HF_TILE);
    for (let tz = tz0; tz <= tz1; tz++) for (let tx = tx0; tx <= tx1; tx++) {
      const key = this.tileKey(tx, tz);
      let l = this.byTile.get(key);
      if (!l) this.byTile.set(key, (l = []));
      l.push(f); f.tiles.push(key);
    }
    if (f.top) this.hanging++;
  }
  remove(f: HeightField | null | undefined) {
    if (!f || !f.tiles.length) return;
    if (f.top) this.hanging--;
    for (const key of f.tiles) { const l = this.byTile.get(key); if (l) { const i = l.indexOf(f); if (i >= 0) l.splice(i, 1); if (!l.length) this.byTile.delete(key); } }
    f.tiles = [];
  }
  // Put back a field taken out with remove() (a chunk back from ChunkStreamer's cache).
  restore(f: HeightField | null | undefined) { if (f && !f.tiles.length) this.place(f); }
  // Move the fields tagged `tag` by (dx, dz) (the road's scenery when the world is rebased).
  shift(tag: string, dx: number, dz: number) {
    const fs = new Set<HeightField>();
    for (const l of this.byTile.values()) for (const f of l) if (f.tag === tag) fs.add(f);
    for (const f of fs) { this.remove(f); f.x0 += dx; f.z0 += dz; this.place(f); }
  }
  clear(tag?: string) { for (const l of [...this.byTile.values()]) for (const f of [...l]) if (tag === undefined || f.tag === tag) this.remove(f); }

  // How high what stands at (x, z) reaches (in a hill town, the ground itself where nothing tall
  // stands there): a line of sight lower than this is blocked.
  heightAt(x: number, z: number): number { return this.cell(x, z, 0); }
  // The ground under (x, z) in a hill town (0 in a flat city): what heightAt measures a tower from.
  groundAt(x: number, z: number): number { return this.cell(x, z, 1); }
  // Whether something is at height y over (x, z): what stands there, what hangs there, or the ground.
  private solidAt(x: number, y: number, z: number): boolean {
    const l = this.byTile.get(this.tileKey(Math.floor(x / HF_TILE), Math.floor(z / HF_TILE)));
    if (l) for (const f of l) {
      const j = Math.floor((x - f.x0) / HF_CELL), k = Math.floor((z - f.z0) / HF_CELL);
      if (j < 0 || k < 0 || j >= f.nx || k >= f.nz) continue;
      const c = k * f.nx + j;
      if (f.h[c] > y || (f.g && f.g[c] > y) || (f.top && f.top[c] > y && f.low![c] <= y)) return true;
    }
    return false;
  }
  // How far above or below height y the nearest tall thing over (x, z) is; Infinity with none there.
  private gapAt(x: number, y: number, z: number): number {
    const l = this.byTile.get(this.tileKey(Math.floor(x / HF_TILE), Math.floor(z / HF_TILE)));
    let best = Infinity;
    if (l) for (const f of l) {
      const j = Math.floor((x - f.x0) / HF_CELL), k = Math.floor((z - f.z0) / HF_CELL);
      if (j < 0 || k < 0 || j >= f.nx || k >= f.nz) continue;
      const c = k * f.nx + j, h = f.h[c];
      if (h >= HF_MIN_Y) best = Math.min(best, Math.max(0, y - h));
      if (f.top && f.top[c] > 0) best = Math.min(best, Math.max(0, y - f.top[c], f.low![c] - y));
    }
    return best;
  }

  // How many fields in the scene have something hanging in them: 0 in a town with nothing overhead.
  hanging = 0;
  // The highest a camera at (x, y, z) may stand with nothing hanging against it: y, or HANG_CLEAR
  // under what hangs there when y is in it or within HANG_CLEAR of it.
  under(x: number, y: number, z: number): number {
    const l = this.hanging ? this.byTile.get(this.tileKey(Math.floor(x / HF_TILE), Math.floor(z / HF_TILE))) : undefined;
    let best = y;
    if (l) for (const f of l) {
      if (!f.top) continue;
      const j = Math.floor((x - f.x0) / HF_CELL), k = Math.floor((z - f.z0) / HF_CELL);
      if (j < 0 || k < 0 || j >= f.nx || k >= f.nz) continue;
      const c = k * f.nx + j;
      if (f.top[c] > 0 && y < f.top[c] + HANG_CLEAR) best = Math.min(best, f.low![c] - HANG_CLEAR);
    }
    return best;
  }
  // Whether something hangs across the line from a to b, or (`posts`) what holds it up stands across
  // it: a tall thing in a cell something hangs over.
  hangsAcross(a: THREE.Vector3, b: THREE.Vector3, posts = false): boolean {
    const n = Math.ceil(a.distanceTo(b));
    for (let i = 0; i <= n; i++) {
      const u = i / Math.max(1, n), x = a.x + (b.x - a.x) * u, y = a.y + (b.y - a.y) * u, z = a.z + (b.z - a.z) * u;
      const l = this.byTile.get(this.tileKey(Math.floor(x / HF_TILE), Math.floor(z / HF_TILE)));
      if (l) for (const f of l) {
        if (!f.top) continue;
        const j = Math.floor((x - f.x0) / HF_CELL), k = Math.floor((z - f.z0) / HF_CELL), c = k * f.nx + j;
        if (j < 0 || k < 0 || j >= f.nx || k >= f.nz || f.top[c] === 0) continue;
        if ((f.top[c] > y && f.low![c] <= y) || (posts && f.h[c] > Math.max(y, HANG_MIN_Y + (f.g ? f.g[c] : 0)))) return true;
      }
    }
    return false;
  }
  // (what: 0 heightAt, 1 groundAt; the highest over the fields covering the cell.)
  private cell(x: number, z: number, what: number): number {
    const l = this.byTile.get(this.tileKey(Math.floor(x / HF_TILE), Math.floor(z / HF_TILE)));
    if (!l) return 0;
    let best = 0;
    for (const f of l) {
      const j = Math.floor((x - f.x0) / HF_CELL), k = Math.floor((z - f.z0) / HF_CELL);
      if (j < 0 || k < 0 || j >= f.nx || k >= f.nz) continue;
      const c = k * f.nx + j, g = f.g ? f.g[c] : 0, hh = what === 1 ? g : Math.max(g, f.h[c], f.top ? f.top[c] : 0);
      if (hh > best) best = hh;
    }
    return best;
  }

  // Roughly how far `p` is from the nearest mapped tall thing (each sample a column from the
  // ground to its height), up to `r`: a camera kept this clear has no wall or tree crown against
  // its lens. (The ground of a hill town is left to the camera's clamp: longday.ts confine.)
  clearance(p: THREE.Vector3, r: number): number {
    let best = r;
    for (let x = Math.floor(p.x - r); x <= Math.ceil(p.x + r); x++) for (let z = Math.floor(p.z - r); z <= Math.ceil(p.z + r); z++) {
      const dy = this.gapAt(x + 0.5, p.y, z + 0.5);
      if (dy === Infinity) continue;
      const dh = Math.max(0, Math.hypot(p.x - x - 0.5, p.z - z - 0.5) - 0.5);
      best = Math.min(best, Math.hypot(dh, dy));
    }
    return best;
  }

  // How much of the line from `a` to `b` is hidden (0 clear .. 1 hidden all along), ignoring the
  // last `skipEnd` metres (what is filmed stands there) and `skipStart` at the camera.
  blocked(a: THREE.Vector3, b: THREE.Vector3, boxes: OccluderBox[] = [], skipEnd = 0.7, skipStart = 0.5): number {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, L = Math.hypot(dx, dy, dz);
    if (L < skipEnd + skipStart + 0.5) return 0;
    const step = Math.max(0.8, L / 120);
    let n = 0, hit = 0;
    for (let s = skipStart; s < L - skipEnd; s += step) {
      const u = s / L, x = a.x + dx * u, y = a.y + dy * u, z = a.z + dz * u;
      n++;
      if (this.solidAt(x, y, z)) { hit++; continue; }
      for (const o of boxes) {
        if (y > o.top) continue;
        const rx = x - o.x, rz = z - o.z, fx = Math.cos(o.h), fz = -Math.sin(o.h);
        const al = rx * fx + rz * fz, ac = rx * fz - rz * fx;
        if (al > o.ax0 && al < o.ax1 && Math.abs(ac) < o.hw) { hit++; break; }
      }
    }
    return n ? Math.min(1, hit * step / 6) : 0;   // six metres of obstruction counts as fully hidden
  }
}
const HANG_MIN_Y = 4;     // m over the ground: a triangle that reaches lower than this is mapped as standing on it
const HANG_CLEAR = 0.6;   // m a camera keeps from what hangs, as it does under a freeway's deck (longday.ts confine)
const IDENT4 = new THREE.Matrix4();
// A power line's wires along a country road hide nothing, so they are left out of its map: a
// triangle over WIRE_LEN metres long and under WIRE_W wide. (Mapped by their triangles' bounds, they
// would stand as a wall 8 m high. A city's wires stay in its map.)
const WIRE_LEN = 8, WIRE_W = 0.1;
// Whether the triangle whose corners start at `c` is under WIRE_W wide across its longest side.
function sliver(a: ArrayLike<number>, ix: ArrayLike<number> | undefined, c: number): boolean {
  const [i, j, k] = [0, 1, 2].map((q) => (ix ? ix[c + q] : c + q) * 3);
  const ux = a[j] - a[i], uy = a[j + 1] - a[i + 1], uz = a[j + 2] - a[i + 2], vx = a[k] - a[i], vy = a[k + 1] - a[i + 1], vz = a[k + 2] - a[i + 2];
  const longest = Math.max(Math.hypot(ux, uy, uz), Math.hypot(vx, vy, vz), Math.hypot(vx - ux, vy - uy, vz - uz));
  return Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) < WIRE_W * longest;
}
const CORNER = new Float64Array(9);   // (add's: a triangle's corners in the map's frame)
// Clip triangle `i` of `t` (its corners x, y, z) to each cell its square spans, and raise the cell
// to the triangle's highest point over it (the highest corner of what is left of it there), and with
// `low` lower that to its lowest.
const CA = new Float64Array(27), CB = new Float64Array(27);
function clipTop(t: number[], i: number, x0: number, z0: number, nx: number, h: Float32Array, low: Float32Array | null = null) {
  let ax = Infinity, bx = -Infinity, az = Infinity, bz = -Infinity;
  for (let k = 0; k < 9; k += 3) { ax = Math.min(ax, t[i + k]); bx = Math.max(bx, t[i + k]); az = Math.min(az, t[i + k + 2]); bz = Math.max(bz, t[i + k + 2]); }
  const i0 = Math.floor((ax - x0) / HF_CELL), i1 = Math.floor((bx - x0) / HF_CELL), k0 = Math.floor((az - z0) / HF_CELL), k1 = Math.floor((bz - z0) / HF_CELL);
  for (let k = k0; k <= k1; k++) for (let j = i0; j <= i1; j++) {
    for (let q = 0; q < 9; q++) CA[q] = t[i + q];
    let n = 3;
    const cx = x0 + j * HF_CELL, cz = z0 + k * HF_CELL;
    n = clipPlane(CA, n, CB, 0, 1, cx); n = clipPlane(CB, n, CA, 0, -1, -cx - HF_CELL);
    n = clipPlane(CA, n, CB, 2, 1, cz); n = clipPlane(CB, n, CA, 2, -1, -cz - HF_CELL);
    let top = -Infinity;
    for (let q = 0; q < n; q++) if (CA[q * 3 + 1] > top) top = CA[q * 3 + 1];
    const c = k * nx + j;
    if (n && top > h[c]) h[c] = top;
    if (low) for (let q = 0; q < n; q++) if (CA[q * 3 + 1] < low[c]) low[c] = CA[q * 3 + 1];
  }
}
// The polygon of `n` corners in `a` where s * p[axis] >= c (Sutherland-Hodgman), into `b`; its corner count.
function clipPlane(a: Float64Array, n: number, b: Float64Array, axis: number, s: number, c: number): number {
  let m = 0;
  for (let q = 0; q < n; q++) {
    const p = q * 3, r = ((q + 1) % n) * 3, dp = s * a[p + axis] - c, dr = s * a[r + axis] - c;
    if (dp >= 0) { b[m * 3] = a[p]; b[m * 3 + 1] = a[p + 1]; b[m * 3 + 2] = a[p + 2]; m++; }
    if ((dp < 0 && dr > 0) || (dp > 0 && dr < 0)) {
      const u = dp / (dp - dr);
      b[m * 3] = a[p] + (a[r] - a[p]) * u; b[m * 3 + 1] = a[p + 1] + (a[r + 1] - a[p + 1]) * u; b[m * 3 + 2] = a[p + 2] + (a[r + 2] - a[p + 2]) * u; m++;
    }
  }
  return m;
}
export const OCCLUSION = new OcclusionMap();
