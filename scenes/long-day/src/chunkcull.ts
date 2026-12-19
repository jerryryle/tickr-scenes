// Leaves out the city chunks that stand wholly behind buildings or out of view (longday.ts, just
// before each frame is drawn). In a street the nearest buildings hide most of the town round it, and
// the GPU still transforms every triangle of a chunk that is only behind a wall.
//
// The test looks across the view from the camera's eye: for each of SIGHT_LINES directions it keeps
// how steeply the buildings so far hide what is behind them, nearest first, and a chunk is hidden
// when all it holds lies lower than that all the way across it. A building is a box from the ground
// to its walls' top (placed.ts solidMass), which hides everything behind it lower than its top.
// A chunk is its bounds, cut into squares of CHUNK_CELL m with a height each, so a tower in one
// corner doesn't show the whole chunk. A slit between two buildings narrower than half a pixel is
// taken as closed.
//
// The squares are held against the top, bottom and sides of the view too, which three.js tests with
// one ball round the whole chunk: from a high shot looking down, the balls of the far chunks reach
// into view and the chunks don't. The test starts afresh each frame from the camera and the chunks.
//
// The walls in front of the truck, or of a spotlit driver, are cut away (cutaway.ts), so in those
// directions a building nearer than they are hides nothing.
import * as THREE from "three@0.187.0";
import { cutSpans } from "./cutaway.ts";
import type { CutSpan } from "./cutaway.ts";

const CHUNK_CELL = 12;       // m
const CHUNK_SLACK = 0.6;     // m round what a chunk holds: a flag's cloth and water move in their shaders
const SIGHT_LINES = 768;     // across the view, two to a pixel
const SIGHT_STEP = 4;        // m: buildings and chunks are taken in order of distance in steps of this
const SIGHT_FAR = 480;       // m: no chunk is streamed so far off
const SIGHT_MARGIN = 0.003;  // how much lower than a roof line a chunk must lie, as a slope (half a pixel)
const EYE_CLEAR = 0.7;       // m: with the eye nearer a building's walls than this, or inside it, every chunk is shown (the near plane cuts it open)

// What a chunk holds, in its own frame: the cells' corners and tops, flat [x0, z0, x1, z1, top, ...]
// with the bounds of them all first; and its buildings, flat [x, z of four corners, top, ...].
// (low: the lowest height of any of it.)
export interface ChunkSight { cells: Float32Array; low: number; masses: Float32Array }

export function chunkSight(root: THREE.Object3D, masses: readonly number[]): ChunkSight {
  root.updateMatrixWorld(true);
  const tris: number[] = [], m = new THREE.Matrix4(), inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), v = new THREE.Vector3(), box = new THREE.Box3();
  let X0 = Infinity, Z0 = Infinity, X1 = -Infinity, Z1 = -Infinity, low = Infinity;
  const put = (x0: number, z0: number, x1: number, z1: number, top: number) => {
    tris.push(x0, z0, x1, z1, top);
    if (x0 < X0) X0 = x0; if (z0 < Z0) Z0 = z0; if (x1 > X1) X1 = x1; if (z1 > Z1) Z1 = z1;
  };
  root.traverse((o: any) => {
    const pos = o.geometry?.attributes?.position;
    if (!pos) return;
    m.multiplyMatrices(inv, o.matrixWorld);
    if (o.isInstancedMesh) { o.computeBoundingBox(); box.copy(o.boundingBox).applyMatrix4(m); put(box.min.x, box.min.z, box.max.x, box.max.z, box.max.y); low = Math.min(low, box.min.y); return; }
    const a = pos.array as Float32Array, ix = o.geometry.index?.array as ArrayLike<number> | undefined, n = ix ? ix.length : pos.count, e = m.elements;
    for (let c = 0; c < n; c += 3) {
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, top = -Infinity;
      for (let k = c; k < c + 3 && k < n; k++) {
        const j = (ix ? ix[k] : k) * 3, px = a[j], py = a[j + 1], pz = a[j + 2];
        const x = e[0] * px + e[4] * py + e[8] * pz + e[12], y = e[1] * px + e[5] * py + e[9] * pz + e[13], z = e[2] * px + e[6] * py + e[10] * pz + e[14];
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; if (y > top) top = y; if (y < low) low = y;
      }
      put(x0, z0, x1, z1, top);
    }
  });
  if (!tris.length) return { cells: new Float32Array(0), low: 0, masses: new Float32Array(masses) };
  X0 -= CHUNK_SLACK; Z0 -= CHUNK_SLACK; X1 += CHUNK_SLACK; Z1 += CHUNK_SLACK;
  const nx = Math.max(1, Math.ceil((X1 - X0) / CHUNK_CELL)), nz = Math.max(1, Math.ceil((Z1 - Z0) / CHUNK_CELL)), top = new Float32Array(nx * nz).fill(-Infinity);
  for (let i = 0; i < tris.length; i += 5) {
    const i0 = Math.floor((tris[i] - CHUNK_SLACK - X0) / CHUNK_CELL), i1 = Math.min(nx - 1, Math.floor((tris[i + 2] + CHUNK_SLACK - X0) / CHUNK_CELL));
    const k0 = Math.floor((tris[i + 1] - CHUNK_SLACK - Z0) / CHUNK_CELL), k1 = Math.min(nz - 1, Math.floor((tris[i + 3] + CHUNK_SLACK - Z0) / CHUNK_CELL));
    for (let k = k0; k <= k1; k++) for (let j = i0; j <= i1; j++) if (tris[i + 4] > top[k * nx + j]) top[k * nx + j] = tris[i + 4];
  }
  const out: number[] = [X0, Z0, X1, Z1, Math.max(...top) + CHUNK_SLACK];
  for (let k = 0; k < nz; k++) for (let j = 0; j < nx; j++) if (top[k * nx + j] > -Infinity)
    out.push(X0 + j * CHUNK_CELL, Z0 + k * CHUNK_CELL, Math.min(X1, X0 + (j + 1) * CHUNK_CELL), Math.min(Z1, Z0 + (k + 1) * CHUNK_CELL), top[k * nx + j] + CHUNK_SLACK);
  return { cells: new Float32Array(out), low: low - CHUNK_SLACK, masses: new Float32Array(masses) };
}

interface SightChunk { obj: THREE.Object3D }
const SIGHT_STEPS = Math.ceil(SIGHT_FAR / SIGHT_STEP);

export class ChunkCull {
  private line = new Float32Array(SIGHT_LINES);       // the steepest slope hidden in each direction, so far
  private dir = new THREE.Vector3(); private eye = new THREE.Vector3();
  private fx = 1; private fz = 0; private half = 1;   // the view: its heading, and the tangent it reaches either side
  private up = 0; private down = 0;                   // (and the slopes of its top and bottom edges)
  // The walls (each the two ends' place across the view and 1 / distance, and the roof's height over the
  // eye) and the chunks, in lists by distance: `next` links them, from the head of each step.
  // (Arrays kept from frame to frame, which grow when a frame needs more.)
  private walls = new Float32Array(5 * 1024); private wallHead = new Int32Array(SIGHT_STEPS); private wallNext = new Int32Array(1024); private nWalls = 0;
  private list: THREE.Object3D[] = []; private chunkHead = new Int32Array(SIGHT_STEPS); private chunkNext = new Int32Array(256);
  private cuts: CutSpan[] = [];
  private facing = [0, 0, 0, 0];

  // Show each chunk that could be seen from `camera` and hide the rest. `on` false shows them all.
  update(camera: THREE.PerspectiveCamera, chunks: Iterable<SightChunk>, on: boolean) {
    const list = this.list;
    let n = 0;
    for (const c of chunks) { c.obj.visible = true; if (c.obj.userData.sight) list[n++] = c.obj; }
    list.length = n;
    if (!on || !this.aim(camera)) return;
    if (n > this.chunkNext.length) this.chunkNext = new Int32Array(2 * n);
    this.wallHead.fill(-1); this.chunkHead.fill(-1); this.nWalls = 0;
    this.line.fill(-Infinity);
    for (let i = 0; i < n; i++) {
      const o = list[i], S = o.userData.sight as ChunkSight, ox = o.position.x - this.eye.x, oz = o.position.z - this.eye.z;
      for (let k = 0; k < S.masses.length; k += 9) if (!this.mass(S.masses, k, ox, oz, o.position.y)) return;
      // (A chunk round the eye, or reaching behind it, is in view.)
      const at = S.cells.length ? Math.floor(this.nearest(S.cells, 0, ox, oz) / SIGHT_STEP) : -1;
      if (at >= 1 && at < SIGHT_STEPS) { this.chunkNext[i] = this.chunkHead[at]; this.chunkHead[at] = i; }
    }
    // (A new chunk's triangles go to the GPU the first time it is drawn. One hidden chunk a frame is drawn
    // for that, so the turn of a corner that brings several into view doesn't send them all at once.)
    let send = true;
    for (let d = 1; d < SIGHT_STEPS; d++) {
      // (The walls that end before this step starts, then the chunks that start in it.)
      for (let w = this.wallHead[d - 1]; w >= 0; w = this.wallNext[w]) this.raise(w * 5);
      for (let i = this.chunkHead[d]; i >= 0; i = this.chunkNext[i]) {
        const o = list[i];
        if (this.seen(o)) { o.userData.sent = true; continue; }
        if (send && !o.userData.sent) { send = false; o.userData.sent = true; continue; }
        o.visible = false;
      }
    }
  }

  private aim(camera: THREE.PerspectiveCamera): boolean {
    const e = this.eye.setFromMatrixPosition(camera.matrixWorld), d = this.dir;
    camera.getWorldDirection(d);
    const flat = Math.hypot(d.x, d.z);
    if (flat < 0.5) return false;   // (looking down steeply: the roofs hide little)
    this.fx = d.x / flat; this.fz = d.z / flat; this.half = 0; this.up = -Infinity; this.down = Infinity;
    for (const x of [-1, 1]) for (const y of [-1, 1]) {
      d.set(x, y, 0.5).unproject(camera).sub(e);
      const f = d.x * this.fx + d.z * this.fz, s = d.z * this.fx - d.x * this.fz;
      if (f < 0.2 * Math.abs(s)) return false;
      this.half = Math.max(this.half, Math.abs(s / f)); this.up = Math.max(this.up, d.y / f); this.down = Math.min(this.down, d.y / f);
    }
    this.cuts = cutSpans(camera, this.fx, this.fz);
    return true;
  }

  // The distance ahead of the nearest of the corners of the rectangle at C[k].
  private nearest(C: Float32Array, k: number, ox: number, oz: number) {
    const a = (C[k] + ox) * this.fx, b = (C[k + 2] + ox) * this.fx, c = (C[k + 1] + oz) * this.fz, d = (C[k + 3] + oz) * this.fz;
    return Math.min(a, b) + Math.min(c, d);
  }

  // A building's walls that make its outline against what is behind it: with its roof over the eye
  // the walls facing the eye, else the far ones (the roof hides as far as its far edge). False with
  // the eye inside it.
  private mass(M: Float32Array, k: number, ox: number, oz: number, oy: number): boolean {
    const rise = M[k + 8] + oy - this.eye.y, { fx, fz } = this;
    let turn = 0, near = -Infinity;
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4, ax = M[k + 2 * i], az = M[k + 2 * i + 1];
      turn += ax * M[k + 2 * j + 1] - az * M[k + 2 * j];
    }
    const sign = turn < 0 ? -1 : 1, facing = this.facing;
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4, ax = M[k + 2 * i] + ox, az = M[k + 2 * i + 1] + oz, ux = M[k + 2 * j] + ox - ax, uz = M[k + 2 * j + 1] + oz - az, L = Math.hypot(ux, uz);
      if (L < 1e-3) return true;
      facing[i] = sign * (uz * -ax - ux * -az) / L;   // (how far outside this wall the eye is)
      if (facing[i] > near) near = facing[i];
    }
    if (near < EYE_CLEAR) return rise < 0;
    for (let i = 0; i < 4; i++) {
      if ((facing[i] > 0) !== (rise > 0)) continue;
      const j = (i + 1) % 4;
      let ax = M[k + 2 * i] + ox, az = M[k + 2 * i + 1] + oz, bx = M[k + 2 * j] + ox, bz = M[k + 2 * j + 1] + oz;
      let fa = ax * fx + az * fz, fb = bx * fx + bz * fz;
      if (fa < 0.5 && fb < 0.5) continue;
      if (fa < 0.5) { const t = (0.5 - fa) / (fb - fa); ax += (bx - ax) * t; az += (bz - az) * t; fa = 0.5; }
      if (fb < 0.5) { const t = (0.5 - fb) / (fa - fb); bx += (ax - bx) * t; bz += (az - bz) * t; fb = 0.5; }
      const at = Math.floor(Math.max(fa, fb) / SIGHT_STEP);
      if (at >= SIGHT_STEPS) continue;
      const ua = (az * fx - ax * fz) / fa, ub = (bz * fx - bx * fz) / fb, n = this.nWalls;
      if (Math.max(ua, ub) < -this.half || Math.min(ua, ub) > this.half) continue;
      if (n === this.wallNext.length) { const w = this.walls, x = this.wallNext; (this.walls = new Float32Array(10 * n)).set(w); (this.wallNext = new Int32Array(2 * n)).set(x); }
      const W = this.walls, q = n * 5, left = ua < ub;
      W[q] = left ? ua : ub; W[q + 1] = 1 / (left ? fa : fb); W[q + 2] = left ? ub : ua; W[q + 3] = 1 / (left ? fb : fa); W[q + 4] = rise;
      this.wallNext[n] = this.wallHead[at]; this.wallHead[at] = n; this.nWalls++;
    }
    return true;
  }
  private raise(w: number) {
    // (1 / distance runs evenly across the view along a straight wall.)
    const W = this.walls, u0 = W[w], g0 = W[w + 1], u1 = W[w + 2], g1 = W[w + 3], rise = W[w + 4], step = 2 * this.half / SIGHT_LINES, first = -this.half + step / 2;
    const i0 = Math.max(0, Math.ceil((u0 - first) / step)), i1 = Math.min(SIGHT_LINES - 1, Math.floor((u1 - first) / step)), dg = (g1 - g0) / Math.max(1e-9, u1 - u0), L = this.line;
    for (let i = i0; i <= i1; i++) {
      const u = first + i * step, g = g0 + (u - u0) * dg, s = rise * g;
      if (s > L[i] && !this.cut(u, g)) L[i] = s;
    }
  }
  private cut(u: number, g: number) {
    for (const c of this.cuts) if (u > c.u0 && u < c.u1 && g * c.far > 1) return true;
    return false;
  }

  private seen(o: THREE.Object3D): boolean {
    const C = (o.userData.sight as ChunkSight).cells;
    if (!this.shows(C, 0, o)) return false;
    for (let k = 5; k < C.length; k += 5) if (this.shows(C, k, o)) return true;
    return false;
  }
  // Whether the box on the rectangle at C[k], up to its top, could show in any direction in view.
  private shows(C: Float32Array, k: number, o: THREE.Object3D): boolean {
    const ox = o.position.x - this.eye.x, oz = o.position.z - this.eye.z, rise = C[k + 4] + o.position.y - this.eye.y, { fx, fz } = this;
    let u0 = Infinity, u1 = -Infinity, g0 = Infinity, g1 = 0;
    for (let i = 0; i < 4; i++) {
      const x = C[k + (i & 1 ? 2 : 0)] + ox, z = C[k + (i & 2 ? 3 : 1)] + oz, g = 1 / (x * fx + z * fz), u = (z * fx - x * fz) * g;
      if (u < u0) u0 = u; if (u > u1) u1 = u; if (g < g0) g0 = g; if (g > g1) g1 = g;
    }
    const foot = (o.userData.sight as ChunkSight).low + o.position.y - this.eye.y, top = rise * (rise > 0 ? g1 : g0);
    if (foot * (foot > 0 ? g0 : g1) > this.up || top < this.down) return false;
    const s = top + SIGHT_MARGIN, step = 2 * this.half / SIGHT_LINES, L = this.line;
    const i0 = Math.max(0, Math.floor((u0 + this.half) / step) - 1), i1 = Math.min(SIGHT_LINES - 1, Math.floor((u1 + this.half) / step) + 1);
    for (let i = i0; i <= i1; i++) if (L[i] < s) return true;
    return false;
  }
}
