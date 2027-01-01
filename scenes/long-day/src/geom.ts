// Batches many coloured primitives into one untextured mesh with vertex colours, so a whole
// chunk is a single draw call. Vertices are written straight into growable typed arrays from
// cached unit templates: no per-primitive geometry objects, which keeps chunk builds cheap on
// the board's CPU. Coordinates passed in should be chunk-local (see ChunkStreamer); large
// world coordinates baked into vertices would lose float32 precision on the GPU.
// Textured meshes (livery, signs) do not go through Batch.
// Every vertex also carries a vec3 `aAux` attribute (written only when used): facade walls store
// (u, v, tile) for the facade atlas, primitives store `aux` (default (0, 0, -1) = untextured), and
// signal lamps store their timing tag. Materials that ignore it are unaffected.
import * as THREE from "three@0.187.0";
import type { Frame2 } from "./placed.ts";

interface BatchTemplate { pos: Float32Array; nrm: Float32Array; count: number }
const batchTemplates = new Map<string, BatchTemplate>();
function batchTemplate(key: string, make: () => THREE.BufferGeometry): BatchTemplate {
  let t = batchTemplates.get(key);
  if (!t) {
    const src = make();
    const g = src.index ? src.toNonIndexed() : src;
    t = { pos: g.attributes.position.array as Float32Array, nrm: g.attributes.normal.array as Float32Array, count: g.attributes.position.count };
    batchTemplates.set(key, t);
    if (g !== src) src.dispose();
  }
  return t;
}

// A turned shape (Batch.lathe) is the profile turned round y, with smooth normals from the profile's
// slope, and only one triangle a step where the profile meets the axis (three.js's lathe makes two,
// one of them empty).
function latheGeometry(profile: readonly (readonly [number, number])[], seg: number): THREE.BufferGeometry {
  const pos: number[] = [], nrm: number[] = [], n = profile.length;
  // (The profile's normal at each point is its slope's perpendicular, averaged with the next.)
  const pn = profile.map((_, i) => {
    const [a0, b0] = profile[Math.max(0, i - 1)], [a1, b1] = profile[Math.min(n - 1, i + 1)];
    const dx = a1 - a0, dy = b1 - b0, l = Math.hypot(dx, dy) || 1;
    return [dy / l, -dx / l] as const;   // (it points outward, as the profile runs up)
  });
  const P = (i: number, k: number) => { const t = (k / seg) * Math.PI * 2, [r, y] = profile[i]; return [r * Math.sin(t), y, r * Math.cos(t)]; };
  const N = (i: number, k: number) => { const t = (k / seg) * Math.PI * 2, [nr, ny] = pn[i]; return [nr * Math.sin(t), ny, nr * Math.cos(t)]; };
  const v = (i: number, k: number) => { pos.push(...P(i, k)); nrm.push(...N(i, k)); };
  for (let i = 0; i + 1 < n; i++) for (let k = 0; k < seg; k++) {
    if (profile[i][0] > 1e-6) { v(i, k); v(i, k + 1); v(i + 1, k + 1); }
    if (profile[i + 1][0] > 1e-6) { v(i, k); v(i + 1, k + 1); v(i + 1, k); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3));
  return g;
}

// Vertices taken out of a Batch (Batch.take), to stamp copies of into others (Batch.stamp).
export interface BatchModel { pos: Float32Array; nrm: Float32Array; col: Float32Array; aux: Float32Array | null; count: number }

// Dry run: every Batch drops what it is given. For probe builds that only want to know where
// things go (city.ts pavementObstacles), not their geometry.
export const BATCH = { dry: false };
const TRI_PLAIN = { x: 0, y: 0, z: -1 }, TRI_UP = [0, 1, 0] as const;

const FINE_FAR = 110;   // m, unless a material's userData.fineFar has another
export interface Bounds3 { x0: number; y0: number; z0: number; x1: number; y1: number; z1: number }
const NO_VERTS = new Float32Array(0);
// A unit cube with its edges and corners cut back by SOFT_CUT and its normals bent round them, so that it shades as a soft
// lump does. It has 44 triangles.
const SOFT_CUT = 0.2, SOFT_BEND = 0.55;
function softBox(): THREE.BufferGeometry {
  const pos: number[] = [], nrm: number[] = [], idx: number[] = [], S = [-1, 1];
  // (A corner has a vertex on each of the three faces it joins: corner c's on axis a is 3c + a.)
  for (const x of S) for (const y of S) for (const z of S) for (let a = 0; a < 3; a++) {
    const s = [x, y, z], n = s.map((v, i) => v * (i === a ? 1 : SOFT_BEND)), l = Math.hypot(...n);
    pos.push(...s.map((v, i) => v * (i === a ? 0.5 : 0.5 - SOFT_CUT))); nrm.push(...n.map((v) => v / l));
  }
  const at = (s: number[], a: number) => ((s[0] > 0 ? 4 : 0) + (s[1] > 0 ? 2 : 0) + (s[2] > 0 ? 1 : 0)) * 3 + a;
  const tri = (i: number, j: number, k: number) => {
    const p = (v: number) => pos.slice(v * 3, v * 3 + 3), [A, B, C] = [p(i), p(j), p(k)], u = B.map((v, q) => v - A[q]), w = C.map((v, q) => v - A[q]);
    const out = (u[1] * w[2] - u[2] * w[1]) * (A[0] + B[0] + C[0]) + (u[2] * w[0] - u[0] * w[2]) * (A[1] + B[1] + C[1]) + (u[0] * w[1] - u[1] * w[0]) * (A[2] + B[2] + C[2]);
    if (out > 0) idx.push(i, j, k); else idx.push(i, k, j);
  };
  const put = (a: number, va: number, b: number, vb: number, c: number, vc: number) => { const s = [0, 0, 0]; s[a] = va; s[b] = vb; s[c] = vc; return s; };
  for (let a = 0; a < 3; a++) {
    const b = (a + 1) % 3, c = (a + 2) % 3;
    for (const v of S) { const q = ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([m, n]) => at(put(a, v, b, m, c, n), a)); tri(q[0], q[1], q[2]); tri(q[0], q[2], q[3]); }
    for (const m of S) for (const n of S) { const q = [at(put(a, -1, b, m, c, n), b), at(put(a, 1, b, m, c, n), b), at(put(a, 1, b, m, c, n), c), at(put(a, -1, b, m, c, n), c)]; tri(q[0], q[1], q[2]); tri(q[0], q[2], q[3]); }
  }
  for (const x of S) for (const y of S) for (const z of S) { const s = [x, y, z]; tri(at(s, 0), at(s, 1), at(s, 2)); }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3)); g.setIndex(idx);
  return g;
}
export function softCube(material: THREE.Material): THREE.BufferGeometry { const b = new Batch(); b.soft = true; b.box(0, 0, 0, 1, 1, 1, 0xffffff); return b.build(material)!.geometry; }
// Each of a colour's 256 levels as three.js makes it linear.
let LINEAR: Float64Array | null = null;
const linear = () => (LINEAR ??= Float64Array.from({ length: 256 }, (_, i) => new THREE.Color(i * 0x010101).r));
export class Batch {
  private pos = new Float32Array(36 * 3 * 64);
  private nrm = new Float32Array(36 * 3 * 64);
  private col = new Float32Array(36 * 3 * 64);
  private auxArr = new Float32Array(36 * 3 * 64);
  private auxUsed = false;
  // Aux value written with each primitive vertex; set it before emitting (see header).
  readonly aux = new THREE.Vector3(0, 0, -1);
  // Added to the height of every primitive (box, cyl, ...) emitted: the ground under it.
  dy = 0;
  private n = 0; // vertices written
  // Vertex ranges [from, to) that cast no shadow, as flat pairs (unshaded, castIndex).
  private bare: number[] = [];
  // Vertex ranges [from, to) of fine pieces, as flat pairs in order (fineFrom).
  private fine: number[] = [];
  private m = new THREE.Matrix4();
  private nm = new THREE.Matrix3();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private s = new THREE.Vector3();
  private p = new THREE.Vector3();
  private v = new THREE.Vector3();
  private c = new THREE.Color();
  // (The colour c holds, as last given to paint: setting a Color converts it to linear, and runs of
  // primitives share one.)
  private cHex: unknown = NaN;
  private paint(color: number) {
    if (color === this.cHex) return;
    if (typeof color === "number") { const h = this.tones?.get(color) ?? Math.floor(color), L = linear(); this.c.r = L[h >> 16 & 255]; this.c.g = L[h >> 8 & 255]; this.c.b = L[h & 255]; } else this.c.set(color);
    this.cHex = color;
  }

  // What it draws in place of a colour (themebuild.ts ThemeBuild.tones).
  tones: ReadonlyMap<number, number> | null = null;
  // Whether boxes have soft edges, as clay's do (softBox).
  soft = false;
  box(x: number, y: number, z: number, w: number, h: number, d: number, color = 0xffffff, rotY = 0) {
    this.emit(this.soft ? batchTemplate("softBox", softBox) : batchTemplate("box", () => new THREE.BoxGeometry(1, 1, 1)), x, y, z, color, rotY, 0, 0, w, h, d);
  }
  // A box's top alone, for a painted line whose sides are too low to see.
  boxTop(x: number, y: number, z: number, w: number, h: number, d: number, color: number, rotY = 0) {
    this.emit(batchTemplate("boxTop", () => { const g = new THREE.BoxGeometry(1, 1, 1); g.setIndex([...g.index!.array].filter((_, i) => Math.floor(i / 6) === 2)); return g; }), x, y, z, color, rotY, 0, 0, w, h, d);
  }
  // A box without one side (0 +x, 1 -x, 2 its top, 3 its foot, 4 +z, 5 -z), for one that has that side inside
  // another piece or flat on it.
  boxOpen(side: number, x: number, y: number, z: number, w: number, h: number, d: number, color: number, rotY = 0) {
    this.emit(batchTemplate("boxOpen" + side, () => { const g = new THREE.BoxGeometry(1, 1, 1); g.setIndex([...g.index!.array].filter((_, i) => Math.floor(i / 6) !== side)); return g; }), x, y, z, color, rotY, 0, 0, w, h, d);
  }
  // A box's faces in `mask` alone (bit 0 +x, 1 -x, 2 its top, 3 its foot, 4 +z, 5 -z).
  boxFaces(mask: number, x: number, y: number, z: number, w: number, h: number, d: number, color: number) {
    this.emit(batchTemplate("boxFaces" + mask, () => { const g = new THREE.BoxGeometry(1, 1, 1); g.setIndex([...g.index!.array].filter((_, i) => mask >> Math.floor(i / 6) & 1)); return g; }), x, y, z, color, 0, 0, 0, w, h, d);
  }
  // Box with full rotation (radians, XYZ order), for slopes and tilted parts.
  boxR(x: number, y: number, z: number, w: number, h: number, d: number, color: number, rotX: number, rotY: number, rotZ: number) {
    this.emit(this.soft ? batchTemplate("softBox", softBox) : batchTemplate("box", () => new THREE.BoxGeometry(1, 1, 1)), x, y, z, color, rotY, rotX, rotZ, w, h, d);
  }
  // Box from min/max corners, which reads more naturally for panels laid out by edges.
  span(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, color = 0xffffff) {
    this.box((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0), color);
  }
  cyl(x: number, y: number, z: number, r: number, h: number, color: number, seg = 8, rotX = 0, rotZ = 0, rotY = 0) {
    this.emit(batchTemplate("cyl" + seg, () => new THREE.CylinderGeometry(1, 1, 1, seg)), x, y, z, color, rotY, rotX, rotZ, r, h, r);
  }
  // Points up; rotX = Math.PI turns it point down. rotY turns it about its axis; rotZ = -Math.PI / 2 lays it
  // down pointing along x.
  cone(x: number, y: number, z: number, r: number, h: number, color: number, seg = 8, rotX = 0, rotY = 0, rotZ = 0) {
    this.emit(batchTemplate("cone" + seg, () => new THREE.ConeGeometry(1, 1, seg)), x, y, z, color, rotY, rotX, rotZ, r, h, r);
  }
  // An open cylinder (it has no end caps) is for a piece of a chain whose ends are inside its neighbours or
  // under something (whimsy-buildings-town.ts whTube), and has half the triangles of a capped one.
  tubeSeg(x: number, y: number, z: number, r: number, h: number, color: number, seg = 8, rotX = 0, rotZ = 0, rotY = 0) {
    this.emit(batchTemplate("tube" + seg, () => new THREE.CylinderGeometry(1, 1, 1, seg, 1, true)), x, y, z, color, rotY, rotX, rotZ, r, h, r);
  }
  // This makes a turned shape, smooth-shaded: `profile` is [radius, height] pairs from the bottom up (radius 1
  // and height 1 at most), turned round y in `seg` steps, then r across and h up, its foot at y.
  // `key` names the profile (shapes are cached by it).
  lathe(key: string, profile: readonly (readonly [number, number])[], x: number, y: number, z: number, r: number, h: number, color: number, seg = 10, rotY = 0, rotX = 0, rotZ = 0) {
    this.emit(batchTemplate(`lathe:${key}:${seg}`, () => latheGeometry(profile, seg)), x, y, z, color, rotY, rotX, rotZ, r, h, r);
  }
  // A turned shape laid along x, for a streamlined body: `profile` as lathe's, its foot (height 0) at
  // x and its tip `len` ahead, `h` the half-height and `w` the half-width its radius 1 comes to.
  pod(key: string, profile: readonly (readonly [number, number])[], x: number, y: number, z: number, len: number, h: number, w: number, color: number, seg = 14) {
    this.emit(batchTemplate(`lathe:${key}:${seg}`, () => latheGeometry(profile, seg)), x, y, z, color, 0, 0, -Math.PI / 2, h, len, w);
  }
  // A smooth skin over a bending line: `r` is its half width at each of the points `pts` and `col` the colour of each
  // length between two of them, `seg` sides round. Its ends are open. (tubeSeg's chain shows a gap at each bend; this has none.)
  skin(pts: readonly (readonly number[])[], r: (i: number) => number, col: (i: number) => number, seg = 10) {
    const N = pts.length;
    if (BATCH.dry || N < 2) return;
    this.reserve((N - 1) * seg * 6);
    if (this.aux.x !== 0 || this.aux.y !== 0 || this.aux.z !== -1) this.auxUsed = true;
    // (Each point's way on, and two ways across it: the first is carried along the line, so the skin does not twist.)
    const T = new THREE.Vector3(), U = new THREE.Vector3(), V = new THREE.Vector3(), P: number[] = [], Q: number[] = [], out: number[] = [];
    for (let i = 0; i < N; i++) {
      const a = pts[Math.max(0, i - 1)], c = pts[Math.min(N - 1, i + 1)], p = pts[i], slope = r(Math.max(0, i - 1)) - r(Math.min(N - 1, i + 1));
      T.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]); const len = T.length() || 1; T.divideScalar(len);
      if (i === 0) { if (Math.abs(T.z) < 0.9) U.set(0, 0, 1); else U.set(1, 0, 0); }
      U.addScaledVector(T, -U.dot(T)).normalize(); V.crossVectors(T, U);
      for (let k = 0; k <= seg; k++) {
        const g = (k / seg) * Math.PI * 2, x = Math.cos(g), y = Math.sin(g), w = r(i), s = slope / len, h = Math.hypot(1, s);
        const nx = U.x * x + V.x * y, ny = U.y * x + V.y * y, nz = U.z * x + V.z * y;
        P.push(p[0] + nx * w, p[1] + ny * w + this.dy, p[2] + nz * w); Q.push((nx + T.x * s) / h, (ny + T.y * s) / h, (nz + T.z * s) / h);
      }
    }
    for (let i = 0; i + 1 < N; i++) {
      this.paint(col(i));
      for (let k = 0; k < seg; k++) {
        const a = i * (seg + 1) + k, c = a + seg + 1; out.length = 0;
        if (r(i) > 1e-4) out.push(a, a + 1, c + 1); if (r(i + 1) > 1e-4) out.push(a, c + 1, c);
        for (const v of out) {
          const o = this.n * 3;
          for (let j = 0; j < 3; j++) { this.pos[o + j] = P[v * 3 + j]; this.nrm[o + j] = Q[v * 3 + j]; }
          this.col[o] = this.c.r; this.col[o + 1] = this.c.g; this.col[o + 2] = this.c.b;
          this.auxArr[o] = this.aux.x; this.auxArr[o + 1] = this.aux.y; this.auxArr[o + 2] = this.aux.z;
          this.n++;
        }
      }
    }
  }
  // Low-poly ball (tree crowns, bushes): an icosahedron of radius r, squashed by `sy`.
  ico(x: number, y: number, z: number, r: number, color: number, sy = 1, rotY = 0) {
    this.emit(batchTemplate("ico", () => new THREE.IcosahedronGeometry(1, 0)), x, y, z, color, rotY, 0, 0, r, r * sy, r);
  }
  // Gable roof: a triangular prism centred at (x, y, z) with the ridge along local x, `d` wide
  // at the eaves and `h` tall (y is the middle of the height), turned by rotY.
  prism(x: number, y: number, z: number, w: number, h: number, d: number, color: number, rotY = 0) {
    this.emit(batchTemplate("prism", gablePrism), x, y, z, color, rotY, 0, 0, w, h, d);
  }

  // A vertical wall quad from (x0, z0) to (x1, z1), y0..y1, facing (-dz, dx): list a footprint's
  // corners (x0,z1) (x1,z1) (x1,z0) (x0,z0) and every wall faces outward. aux.xy runs from
  // (u0, v0) by `uLen` across and `vLen` up, aux.z = `tile` (see FACADE in facade.ts).
  wall(x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, color: number,
       tile: number, u0: number, uLen: number, v0: number, vLen: number) {
    if (BATCH.dry) return;
    this.reserve(6);
    this.auxUsed = true;
    const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz) || 1;
    const nx = -dz / len, nz = dx / len;
    this.paint(color);
    const { pos, nrm, col, auxArr } = this;
    const corner = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]];
    let o = this.n * 3;
    for (const [s, t] of corner) {
      pos[o] = x0 + dx * s; pos[o + 1] = y0 + (y1 - y0) * t; pos[o + 2] = z0 + dz * s;
      nrm[o] = nx; nrm[o + 1] = 0; nrm[o + 2] = nz;
      col[o] = this.c.r; col[o + 1] = this.c.g; col[o + 2] = this.c.b;
      auxArr[o] = u0 + uLen * s; auxArr[o + 1] = v0 + vLen * t; auxArr[o + 2] = tile;
      o += 3;
    }
    this.n += 6;
  }

  // One flat-shaded triangle facing up (or towards `face`), wound so whatever order its corners
  // come in, as given: no dy.
  // (`tagged`: it carries the batch's aux, as the primitives do; else the untextured default.)
  tri(ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number, color: number, face: readonly [number, number, number] = TRI_UP, tagged = false) {
    if (BATCH.dry) return;
    this.reserve(3);
    const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az;
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = (nx * face[0] + ny * face[1] + nz * face[2] < 0 ? -1 : 1) * (Math.hypot(nx, ny, nz) || 1); nx /= l; ny /= l; nz /= l;
    this.paint(color);
    if (tagged) this.auxUsed = true;
    const o = this.n * 3;
    this.corner(o, ax, ay, az, nx, ny, nz, tagged);
    if (l < 0) { this.corner(o + 3, cx, cy, cz, nx, ny, nz, tagged); this.corner(o + 6, bx, by, bz, nx, ny, nz, tagged); }
    else { this.corner(o + 3, bx, by, bz, nx, ny, nz, tagged); this.corner(o + 6, cx, cy, cz, nx, ny, nz, tagged); }
    this.n += 3;
  }
  // (One of tri's corners, at float offset o.)
  private corner(o: number, x: number, y: number, z: number, nx: number, ny: number, nz: number, tagged: boolean) {
    const A = tagged ? this.aux : TRI_PLAIN, { pos, nrm, col, auxArr } = this;
    pos[o] = x; pos[o + 1] = y; pos[o + 2] = z; nrm[o] = nx; nrm[o + 1] = ny; nrm[o + 2] = nz;
    col[o] = this.c.r; col[o + 1] = this.c.g; col[o + 2] = this.c.b; auxArr[o] = A.x; auxArr[o + 1] = A.y; auxArr[o + 2] = A.z;
  }

  private emit(t: BatchTemplate, x: number, y: number, z: number, color: number,
               rotY: number, rotX: number, rotZ: number, sx: number, sy: number, sz: number) {
    if (BATCH.dry) return;
    this.reserve(t.count);
    this.e.set(rotX, rotY, rotZ); this.q.setFromEuler(this.e);
    this.m.compose(this.p.set(x, y + this.dy, z), this.q, this.s.set(sx, sy, sz));
    this.nm.getNormalMatrix(this.m);
    this.paint(color);
    const { pos, nrm, col, auxArr } = this;
    const ax = this.aux.x, ay = this.aux.y, az = this.aux.z;
    if (ax !== 0 || ay !== 0 || az !== -1) this.auxUsed = true;
    const [m0, m1, m2, , m4, m5, m6, , m8, m9, m10, , m12, m13, m14] = this.m.elements, [n0, n1, n2, n3, n4, n5, n6, n7, n8] = this.nm.elements, { r, g, b } = this.c, P = t.pos, N = t.nrm;
    let o = this.n * 3;
    for (let i = 0, end = t.count * 3; i < end; i += 3, o += 3) {
      const x1 = P[i], y1 = P[i + 1], z1 = P[i + 2], x2 = N[i], y2 = N[i + 1], z2 = N[i + 2];
      pos[o] = m0 * x1 + m4 * y1 + m8 * z1 + m12; pos[o + 1] = m1 * x1 + m5 * y1 + m9 * z1 + m13; pos[o + 2] = m2 * x1 + m6 * y1 + m10 * z1 + m14;
      const u = n0 * x2 + n3 * y2 + n6 * z2, v = n1 * x2 + n4 * y2 + n7 * z2, w = n2 * x2 + n5 * y2 + n8 * z2, k = 1 / (Math.sqrt(u * u + v * v + w * w) || 1);
      nrm[o] = u * k; nrm[o + 1] = v * k; nrm[o + 2] = w * k;
      col[o] = r; col[o + 1] = g; col[o + 2] = b;
      auxArr[o] = ax; auxArr[o + 1] = ay; auxArr[o + 2] = az;
    }
    this.n += t.count;
  }
  private reserve(extra: number) {
    const need = (this.n + extra) * 3;
    if (need <= this.pos.length) return;
    const size = Math.max(need, this.pos.length * 2);
    const grow = (a: Float32Array) => { const b = new Float32Array(size); b.set(a.subarray(0, this.n * 3)); return b; };
    this.pos = grow(this.pos); this.nrm = grow(this.nrm); this.col = grow(this.col); this.auxArr = grow(this.auxArr);
  }

  // What has been emitted so far, as a model to stamp elsewhere (see stamp), and start afresh. With
  // `keep`, only the triangles it returns true for.
  take(keep?: (tri: number) => boolean): BatchModel {
    if (keep) {
      let o = 0;
      for (let i = 0; i < this.n / 3; i++) if (keep(i)) { for (const a of [this.pos, this.nrm, this.col, this.auxArr]) a.copyWithin(o, i * 9, i * 9 + 9); o += 9; }
      this.n = o / 3;
    }
    const k = this.n * 3;
    const m: BatchModel = { pos: this.pos.slice(0, k), nrm: this.nrm.slice(0, k), col: this.col.slice(0, k), aux: this.auxUsed ? this.auxArr.slice(0, k) : null, count: this.n };
    this.n = 0; this.auxUsed = false; this.bare = []; this.fine = [];
    return m;
  }
  // A model (from take) turned by `rotY` and set down at (x, y + dy, z). Pure white in it (paint
  // left for instanceColor) becomes `paint`; its aux tags are kept only with `aux`.
  stamp(m: BatchModel, x: number, y: number, z: number, rotY: number, paint = 0xffffff, aux = true) {
    if (BATCH.dry) return;
    this.reserve(m.count);
    const c = Math.cos(rotY), s = Math.sin(rotY), yy = y + this.dy;
    this.paint(paint);
    const { pos, nrm, col, auxArr } = this, keepAux = aux && !!m.aux;
    if (keepAux) this.auxUsed = true;
    let o = this.n * 3;
    for (let i = 0; i < m.count * 3; i += 3, o += 3) {
      const px = m.pos[i], pz = m.pos[i + 2], nx = m.nrm[i], nz = m.nrm[i + 2];
      pos[o] = x + c * px + s * pz; pos[o + 1] = yy + m.pos[i + 1]; pos[o + 2] = z - s * px + c * pz;
      nrm[o] = c * nx + s * nz; nrm[o + 1] = m.nrm[i + 1]; nrm[o + 2] = -s * nx + c * nz;
      const white = m.col[i] === 1 && m.col[i + 1] === 1 && m.col[i + 2] === 1;
      col[o] = white ? this.c.r : m.col[i]; col[o + 1] = white ? this.c.g : m.col[i + 1]; col[o + 2] = white ? this.c.b : m.col[i + 2];
      if (keepAux) { auxArr[o] = m.aux![i]; auxArr[o + 1] = m.aux![i + 1]; auxArr[o + 2] = m.aux![i + 2]; }
      else { auxArr[o] = 0; auxArr[o + 1] = 0; auxArr[o + 2] = -1; }
    }
    this.n += m.count;
  }

  // Repaint the vertices written since mark n0 whose normal `pick` gives a colour for (the rest keep
  // theirs). The pop-up city paints a card's thin faces white with it (city-popup/popup-kit.ts).
  recolorFrom(n0: number, pick: (nx: number, ny: number, nz: number) => number | null) {
    const N = this.nrm, C = this.col;
    for (let o = n0 * 3; o < this.n * 3; o += 3) {
      const c = pick(N[o], N[o + 1], N[o + 2]);
      if (c === null) continue;
      this.paint(c); C[o] = this.c.r; C[o + 1] = this.c.g; C[o + 2] = this.c.b;
    }
  }
  // A quad whose colour runs from `near` along p0-p1 to `far` along p2-p3, with no tag.
  fade(p0: readonly number[], p1: readonly number[], p2: readonly number[], p3: readonly number[], near: number, far: number) {
    if (BATCH.dry) return;
    this.quad(p0, p1, p2, p3, near, -1);
    this.paint(far);
    for (const k of [4, 2, 1]) this.c.toArray(this.col, (this.n - k) * 3);   // (its corners p2, p2 and p3: quad writes 0, 1, 2, 0, 2, 3)
  }
  // A flat quad p0 p1 p2 p3 (in order round it, facing the side from which they run anticlockwise),
  // its aux running u from 0 at p0 to uLen at p1 and v from 0 at p0 to vLen at p3, aux.z = `tile`.
  quad(p0: readonly number[], p1: readonly number[], p2: readonly number[], p3: readonly number[], color: number, tile: number, uLen = 1, vLen = 1) {
    if (BATCH.dry) return;
    this.reserve(6);
    this.auxUsed = true;
    const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2], vx = p3[0] - p0[0], vy = p3[1] - p0[1], vz = p3[2] - p0[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    this.paint(color);
    const { pos, nrm, col, auxArr } = this, P = [p0, p1, p2, p3], UV = [[0, 0], [uLen, 0], [uLen, vLen], [0, vLen]];
    let o = this.n * 3;
    for (const i of [0, 1, 2, 0, 2, 3]) {
      pos[o] = P[i][0]; pos[o + 1] = P[i][1]; pos[o + 2] = P[i][2]; nrm[o] = nx; nrm[o + 1] = ny; nrm[o + 2] = nz;
      col[o] = this.c.r; col[o + 1] = this.c.g; col[o + 2] = this.c.b; auxArr[o] = UV[i][0]; auxArr[o + 1] = UV[i][1]; auxArr[o + 2] = tile;
      o += 3;
    }
    this.n += 6;
  }

  // A flat convex polygon with its own (u, v) at each corner, its corners anticlockwise from the side it faces. (With tile -1 it carries aux.z.)
  poly(P: readonly (readonly number[])[], uv: readonly (readonly number[])[] | null, color: number, tile = -1) {
    if (BATCH.dry) return;
    this.reserve((P.length - 2) * 3);
    this.auxUsed = true;
    // (Newell's normal, which a corner in line with its neighbours does not spoil.)
    let nx = 0, ny = 0, nz = 0;
    for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; nx += (a[1] - b[1]) * (a[2] + b[2]); ny += (a[2] - b[2]) * (a[0] + b[0]); nz += (a[0] - b[0]) * (a[1] + b[1]); }
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    this.paint(color);
    const { pos, nrm, col, auxArr } = this;
    let o = this.n * 3;
    for (let k = 1; k + 1 < P.length; k++) for (const i of [0, k, k + 1]) {
      pos[o] = P[i][0]; pos[o + 1] = P[i][1] + this.dy; pos[o + 2] = P[i][2]; nrm[o] = nx; nrm[o + 1] = ny; nrm[o + 2] = nz;
      col[o] = this.c.r; col[o + 1] = this.c.g; col[o + 2] = this.c.b; auxArr[o] = uv ? uv[i][0] : 0; auxArr[o + 1] = uv ? uv[i][1] : 0; auxArr[o + 2] = tile === -1 ? this.aux.z : tile;
      o += 3;
    }
    this.n += (P.length - 2) * 3;
  }
  // Darkens the vertices written since mark n0 by their height: times k0 at y0 and below, k1 at y1 and above, and between them in between.
  shadeFrom(n0: number, y0: number, y1: number, k0: number, k1: number) {
    const P = this.pos, C = this.col;
    for (let o = n0 * 3; o < this.n * 3; o += 3) { const k = k0 + (k1 - k0) * Math.max(0, Math.min(1, (P[o + 1] - y0) / (y1 - y0))); C[o] *= k; C[o + 1] *= k; C[o + 2] *= k; }
  }
  // How far lamps at its foot light each tiled vertex written since mark n0: `top` (up to 15) at y0 and below, nothing at y1. The tile's number
  // carries it in steps of 1024, which Overpost's walls read (city-scifi/scifi-walls.ts). What is plain takes the tile `plain` for it.
  footFrom(n0: number, y0: number, y1: number, top: number, plain: number) {
    const P = this.pos, A = this.auxArr;
    for (let i = n0; i < this.n; i++) { const t = A[i * 3 + 2], k = Math.round(top * Math.max(0, Math.min(1, (y1 - P[i * 3 + 1]) / (y1 - y0)))); if (t >= 0) A[i * 3 + 2] = t % 1024 + 1024 * k; else if (t === -1 && k) A[i * 3 + 2] = plain + 1024 * k; }
  }
  // The same for a floor: each vertex by its place on it.
  footBy(n0: number, of: (x: number, z: number) => number) {
    for (let i = n0; i < this.n; i++) if (this.auxArr[i * 3 + 2] >= 0) this.auxArr[i * 3 + 2] = this.auxArr[i * 3 + 2] % 1024 + 1024 * Math.round(of(this.pos[i * 3], this.pos[i * 3 + 2]));
  }
  // The vertices written since mark n0 cast no shadow: the pop-up city draws its cards' shadows from
  // the rest (city-popup/popup-cards.ts PpCards.build).
  unshaded(n0: number) {
    const B = this.bare, k = B.length;
    if (n0 >= this.n) return;
    if (k && B[k - 1] === n0) B[k - 1] = this.n; else B.push(n0, this.n);
  }
  // The vertices written since mark n0 are too small to see from FINE_FAR m: build puts them last in the
  // mesh, which is drawn without them while all of it is farther from the camera than that.
  fineFrom(n0: number) {
    const F = this.fine;
    while (F.length && F[F.length - 2] >= n0) F.length -= 2;
    if (n0 < this.n) F.push(n0, this.n);
  }
  // The seams of the building being drawn (streetblocks.ts sbSeam), each the line [ax, az, bx, bz] at the top of a wall that faces
  // (nx, nz), which is at ya at its one end and at yb at the other, how far the wall goes on past it, and how far behind the line its top is tucked.
  seams: { at: readonly [number, number, number, number]; nx: number; nz: number; ya: number; yb: number; up: number; tuck: number }[] = [];
  // Closes them, once the building is drawn, with the upright walls written since mark n0. A wall whose top lies on a seam or up to 4.5 cm
  // under it, from 5 cm behind its line to 7.5 cm before it, goes on up past it, its top tucked in to `tuck` behind the line. Where such walls
  // leave more than a tenth of a seam open, the walls that stand on it, up to 12 cm to either side of its line, go on down by 15 cm, their feet tucked in.
  // (A tuck of more than 5 cm leans a wall in to the foot of one that stands that far behind it, and moves nothing else.)
  closeSeams(n0: number) {
    const p = this.pos, N = this.nrm, y = [0, 0, 0], t = [0, 0, 0], d = [0, 0, 0];
    for (const { at: [ax, az, bx, bz], nx, nz, ya, yb, up, tuck } of this.seams) {
      const l = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / l, uz = (bz - az) / l, lean = tuck > 0.05; let shut = 0;
      const each = (behind: number, before: number, move: (i: number) => void) => {   // (each wall there; a board under 40 cm wide stays as it is)
        for (let i = n0 * 3; i < this.n * 3; i += 9) {
          if (N[i] * nx + N[i + 2] * nz < 0.99) continue;
          for (let k = 0; k < 3; k++) { const x = p[i + 3 * k] - ax, z = p[i + 3 * k + 2] - az; d[k] = x * nx + z * nz; t[k] = (x * ux + z * uz) / l; y[k] = p[i + 3 * k + 1] - ya - (yb - ya) * t[k]; }
          const lo = Math.min(...t), hi = Math.max(...t); if (Math.min(...d) > -behind && Math.max(...d) < before && hi > 0.02 && lo < 0.98 && (hi - lo) * l > 0.4) move(i);
        }
      }, shift = (i: number, k: number, inn: number, dy: number) => { p[i + 3 * k] -= nx * inn; p[i + 3 * k + 1] += dy; p[i + 3 * k + 2] -= nz * inn; };
      each(lean ? tuck + 0.001 : 0.05, 0.075, (i) => {
        if (Math.max(...y) > 0.004 || Math.min(...y) > (lean ? -0.1 : -0.35)) return; const h = [1, 4, 7].map((k) => p[i + k]), top = [0, 1, 2].filter((k) => y[k] > -0.045 && h[k] > Math.min(...h) + 0.01);   // (a moulding under 35 cm high stays as it is where no wall leans, and so does the foot of a gable)
        if (top.length === 2) shut += Math.min(1, Math.max(t[top[0]], t[top[1]])) - Math.max(0, Math.min(t[top[0]], t[top[1]]));
        for (const k of top) shift(i, k, lean ? d[k] + tuck : Math.max(0, d[k]) + tuck, up - y[k]);
      });
      if (shut < 0.9 && !lean) each(0.12, 0.12, (i) => { if (Math.min(...y) > -0.045 && Math.max(...y) > 0.35) for (let k = 0; k < 3; k++) if (y[k] < 0.045) shift(i, k, tuck, -0.15 - y[k]); });
    }
    this.seams = [];
  }
  // Of the fine vertices written since mark n0, the triangles that face (nx, nz) and whose smallest height is
  // `high` m or more are fine no longer: from afar the back of a gable or a cupola would be missing.
  coarseToward(n0: number, nx: number, nz: number, high: number) {
    const F = this.fine, p = this.pos, out: number[] = [];
    for (let i = 0; i < F.length; i += 2) {
      if (F[i] < n0) { out.push(F[i], F[i + 1]); continue; }
      for (let v = F[i]; v < F[i + 1]; v += 3) {
        const k = v * 3, ax = p[k + 3] - p[k], ay = p[k + 4] - p[k + 1], az = p[k + 5] - p[k + 2], bx = p[k + 6] - p[k], by = p[k + 7] - p[k + 1], bz = p[k + 8] - p[k + 2];
        const x = ay * bz - az * by, z = ax * by - ay * bx;
        if (!(x * nx + z * nz > 0)) { if (out.length && out[out.length - 1] === v) out[out.length - 1] = v + 3; else out.push(v, v + 3); continue; }
        const y = az * bx - ax * bz, area = Math.hypot(x, y, z), long = Math.max(Math.hypot(ax, ay, az), Math.hypot(bx, by, bz), Math.hypot(bx - ax, by - ay, bz - az));
        if (x * nx + z * nz > 0.3 * area && area >= high * long) continue;   // (`area` is twice the triangle's)
        if (out.length && out[out.length - 1] === v) out[out.length - 1] = v + 3; else out.push(v, v + 3);
      }
    }
    this.fine = out;
  }
  // Moves the fine vertices behind the others, and returns how many the others are.
  private fineLast(): number {
    const F = [...this.fine, this.n, this.n], of = (a: Float32Array) => {
      const out = new Float32Array(this.n * 3); let o = 0;
      for (let i = 0, at = 0; i < F.length; at = F[i + 1], i += 2) { out.set(a.subarray(at * 3, F[i] * 3), o); o += (F[i] - at) * 3; }
      near = o / 3;
      for (let i = 0; i < F.length; i += 2) { out.set(a.subarray(F[i] * 3, F[i + 1] * 3), o); o += (F[i + 1] - F[i]) * 3; }
      a.set(out);
    };
    let near = 0;
    for (const a of [this.pos, this.nrm, this.col, this.auxArr]) of(a);
    return near;
  }
  // The vertices that cast a shadow, as an index into the batch, or null when every vertex does.
  castIndex(): Uint32Array | null {
    const B = this.bare;
    if (!B.length) return null;
    let bare = 0;
    for (let i = 0; i < B.length; i += 2) bare += B[i + 1] - B[i];
    const out = new Uint32Array(this.n - bare);
    let o = 0, v = 0;
    for (let i = 0; i <= B.length; i += 2) { const end = i < B.length ? B[i] : this.n; for (; v < end; v++) out[o++] = v; if (i < B.length) v = B[i + 1]; }
    return out;
  }
  get empty() { return this.n === 0; }
  get vertexCount() { return this.n; }
  // Vertices written so far (a mark for transformFrom).
  mark() { return this.n; }
  // The bounds of the vertices written since mark n0; null with none.
  boundsFrom(n0: number): Bounds3 | null {
    if (this.n <= n0) return null;
    const b: Bounds3 = { x0: Infinity, y0: Infinity, z0: Infinity, x1: -Infinity, y1: -Infinity, z1: -Infinity }, p = this.pos;
    for (let i = n0 * 3; i < this.n * 3; i += 3) {
      if (p[i] < b.x0) b.x0 = p[i]; if (p[i] > b.x1) b.x1 = p[i];
      if (p[i + 1] < b.y0) b.y0 = p[i + 1]; if (p[i + 1] > b.y1) b.y1 = p[i + 1];
      if (p[i + 2] < b.z0) b.z0 = p[i + 2]; if (p[i + 2] > b.z1) b.z1 = p[i + 2];
    }
    return b;
  }
  // Scale the vertices written since mark n0 by k about (cx, cy, cz) (normals keep: the scale is uniform).
  scaleFrom(n0: number, k: number, cx: number, cy: number, cz: number) {
    const P = this.pos;
    for (let o = n0 * 3; o < this.n * 3; o += 3) { P[o] = cx + (P[o] - cx) * k; P[o + 1] = cy + (P[o + 1] - cy) * k; P[o + 2] = cz + (P[o + 2] - cz) * k; }
  }
  // Put the vertices written since mark n0 into frame f (positions and normals).
  transformFrom(n0: number, f: Frame2) {
    // (The frame's fields read once: frames come in several shapes, so each read is a lookup.)
    const c = Math.cos(f.rot), s = Math.sin(f.rot), ox = f.ox, oz = f.oz, P = this.pos, N = this.nrm;
    for (let o = n0 * 3, end = this.n * 3; o < end; o += 3) {
      const x = P[o], z = P[o + 2], nx = N[o], nz = N[o + 2];
      P[o] = ox + c * x + s * z; P[o + 2] = oz - s * x + c * z;
      N[o] = c * nx + s * nz; N[o + 2] = -s * nx + c * nz;
    }
  }
  // Lift the vertices written since mark n0 by oy, and each by drape at its own (x, z) (a hill
  // town's ground: city.ts inFrame, before transformFrom). Positions only: a drape shears, so
  // what stands upright stays upright.
  liftFrom(n0: number, oy: number, drape?: (x: number, z: number) => number) {
    const P = this.pos, end = this.n * 3;
    if (!drape) { const y = oy + 0; for (let o = n0 * 3; o < end; o += 3) P[o + 1] += y; return; }
    for (let o = n0 * 3; o < end; o += 3) P[o + 1] += oy + drape(P[o], P[o + 2]);
  }
  // Cut what was written since mark n0 at each plane x = c (axis 0) or z = c (axis 2) that crosses
  // it, `cuts` ascending, so that a drape bent at those planes follows the bend. Two triangles in a
  // row that make one flat quad, every attribute affine over it (a box's face, a wall), are cut as
  // the quad: each piece is fanned from its first corner, its corners' attributes interpolated along
  // the cut edges. The triangles facing straight down with no corner above `under` (the undersides
  // of what lies on the ground, never seen) are left out.
  splitFrom(n0: number, axis: 0 | 2, cuts: readonly number[], under = -Infinity) {
    if (!cuts.length || this.n === n0) return;
    const k0 = n0 * 3, k1 = this.n * 3, E = 1e-4;
    const src = [this.pos.slice(k0, k1), this.nrm.slice(k0, k1), this.col.slice(k0, k1), this.auxArr.slice(k0, k1)];
    const count = this.n - n0;
    this.n = n0;
    // (A vertex is a slot of V, its 12 attributes: position, normal, colour, aux. Slots 0 to 5 hold
    // a triangle and the next, and the vertices a cut makes follow; a polygon is a list of slots.
    // Each cut adds at most 4 vertices and a polygon 1, a parallelogram being convex; twice that is
    // room.)
    const NV = 6 + 8 * cuts.length, NP = 8 + 2 * cuts.length, V = new Float64Array(12 * NV);
    let nv = 6, cur = new Int32Array(NP), up = new Int32Array(NP), np = 0;
    const low = new Int32Array(NP);
    const load = (slot: number, i: number) => {
      const o = i * 3, w = slot * 12;
      for (let a = 0; a < 4; a++) { const A = src[a]; V[w + a * 3] = A[o]; V[w + a * 3 + 1] = A[o + 1]; V[w + a * 3 + 2] = A[o + 2]; }
    };
    const same = (a: number, b: number) => V[a * 12] === V[b * 12] && V[a * 12 + 1] === V[b * 12 + 1] && V[a * 12 + 2] === V[b * 12 + 2];
    // (A new slot on edge (a, b) where it crosses the plane at c.)
    const cross = (a: number, b: number, c: number) => {
      const wa = a * 12, wb = b * 12, w = nv * 12, t = (c - V[wa + axis]) / (V[wb + axis] - V[wa + axis]);
      for (let j = 0; j < 12; j++) { const x = V[wa + j]; V[w + j] = x + (V[wb + j] - x) * t; }
      return nv++;
    };
    // (The part of polygon p (n slots) on one side of the plane at c, below it or above, into out;
    // its length.)
    const clip = (p: Int32Array, n: number, c: number, below: boolean, out: Int32Array) => {
      let m = 0;
      for (let i = 0; i < n; i++) {
        const a = p[i], b = p[(i + 1) % n], ya = V[a * 12 + axis], yb = V[b * 12 + axis], da = below ? c - ya : ya - c, db = below ? c - yb : yb - c;
        if (da >= 0) out[m++] = a;
        if ((da > 0 && db < 0) || (da < 0 && db > 0)) out[m++] = cross(a, b, c);
      }
      return m;
    };
    const arr = [this.pos, this.nrm, this.col, this.auxArr];
    const put = (v: number) => {
      const o = this.n * 3, w = v * 12;
      for (let a = 0; a < 4; a++) { const A = arr[a]; A[o] = V[w + a * 3]; A[o + 1] = V[w + a * 3 + 1]; A[o + 2] = V[w + a * 3 + 2]; }
      this.n++;
    };
    const emit = (p: Int32Array, n: number) => {
      if (n < 3) return;
      this.reserve(3 * (n - 2));
      arr[0] = this.pos; arr[1] = this.nrm; arr[2] = this.col; arr[3] = this.auxArr;
      for (let i = 1; i + 1 < n; i++) { put(p[0]); put(p[i]); put(p[i + 1]); }
    };
    // (Triangles 0-2 and 3-5 as one quad into cur, in the first's winding, or false: the second
    // has two of the first's corners, the edge between them reversed, and its third corner's
    // attributes are what the first's give it affinely.)
    const quad = () => {
      for (let i = 0; i < 3; i++) {
        const p = i, q = (i + 1) % 3, r = (i + 2) % 3;
        for (let j = 0; j < 3; j++) {
          if (!same(3 + j, q) || !same(3 + (j + 1) % 3, p)) continue;
          const w = 3 + (j + 2) % 3;
          // (w = p + q - r for every attribute: a parallelogram, affine across it.)
          for (let k = 0; k < 12; k++) if (Math.abs(V[p * 12 + k] + V[q * 12 + k] - V[r * 12 + k] - V[w * 12 + k]) > 1e-5) return false;
          cur[0] = r; cur[1] = p; cur[2] = w; cur[3] = q;
          return true;
        }
      }
      return false;
    };
    const down = () => {
      const ux = V[12] - V[0], uy = V[13] - V[1], uz = V[14] - V[2], vx = V[24] - V[0], vy = V[25] - V[1], vz = V[26] - V[2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      return ny < -0.999 * Math.hypot(nx, ny, nz) && Math.max(V[1], V[13], V[25]) <= under;
    };
    for (let t = 0; t + 2 < count; t += 3) {
      load(0, t); load(1, t + 1); load(2, t + 2);
      if (down()) continue;
      nv = 6;
      let q = false;
      if (t + 5 < count) { load(3, t + 3); load(4, t + 4); load(5, t + 5); q = quad(); }
      if (q) { np = 4; t += 3; } else { cur[0] = 0; cur[1] = 1; cur[2] = 2; np = 3; }
      let lo = Infinity, hi = -Infinity;
      for (let i = 0; i < np; i++) { const y = V[cur[i] * 12 + axis]; lo = Math.min(lo, y); hi = Math.max(hi, y); }
      for (const c of cuts) {
        if (c <= lo + E || c >= hi - E) continue;
        emit(low, clip(cur, np, c, true, low));
        np = clip(cur, np, c, false, up);
        const sw = cur; cur = up; up = sw;
      }
      emit(cur, np);
    }
  }
  // The vertices written so far, in place: no copy, so read it before the batch is built or
  // written to again. `aux` is null when no wall was written.
  view(): { pos: Float32Array; nrm: Float32Array; col: Float32Array; aux: Float32Array | null; count: number } {
    const k = this.n * 3;
    return { pos: this.pos.subarray(0, k), nrm: this.nrm.subarray(0, k), col: this.col.subarray(0, k), aux: this.auxUsed ? this.auxArr.subarray(0, k) : null, count: this.n };
  }
  // Takes out the triangles written since mark n0 that `gone` picks by the place of their first number in
  // `pos`. What stays moves down a run at a time.
  private drop(n0: number, gone: (i: number) => boolean) {
    const end = this.n * 3; let o = n0 * 3, from = o;
    const keep = (to: number) => { if (o !== from) for (const a of [this.pos, this.nrm, this.col, this.auxArr]) a.copyWithin(o, from, to); o += to - from; from = to + 9; };
    for (let i = from; i < end; i += 9) if (gone(i)) keep(i);
    keep(end);
    this.n = o / 3;
  }
  // Takes out the triangles written since mark n0 that lie wholly inside the ball ico(x, y, z, r, colour, sy)
  // drew, where nothing sees them. (0.79: the largest sphere inside an icosahedron of radius 1.)
  dropInside(n0: number, x: number, y: number, z: number, r: number, sy = 1) {
    const { pos } = this, q = r * 0.79, cy = y + this.dy, inside = (k: number) => ((pos[k] - x) / q) ** 2 + ((pos[k + 1] - cy) / (q * sy)) ** 2 + ((pos[k + 2] - z) / q) ** 2 < 1;
    this.drop(n0, (i) => inside(i) && inside(i + 3) && inside(i + 6));
  }
  // Overpost's moving parts (city-scifi/moving.ts): each the vertices [from, to), in order. The triangle at `carrier` has no area and holds the
  // part's place and the way it goes.
  moving: { from: number; to: number; carrier: number; kind: number; amount: number; turns: number; phase: number }[] = [];
  // Takes them out of the batch, each with its own vertices.
  takeMoving() {
    const M = this.moving, p = this.pos, of = (a: Float32Array, m: { from: number; to: number }) => a.slice(m.from * 3, m.to * 3);
    if (!M.length) return [];
    const out = M.map((m) => { const c = m.carrier * 3; return { ...m, count: m.to - m.from, at: [p[c], p[c + 1], p[c + 2]], dir: [p[c + 3] - p[c], p[c + 4] - p[c + 1], p[c + 5] - p[c + 2]], pos: of(p, m), nrm: of(this.nrm, m), col: of(this.col, m), aux: of(this.auxArr, m) }; });
    const left = (v: number) => { let gone = 0; for (const m of M) gone += Math.max(0, Math.min(v, m.to) - m.from); return v - gone; };
    for (const R of [this.fine, this.bare]) { let o = 0; for (let i = 0; i < R.length; i += 2) { const a = left(R[i]), b = left(R[i + 1]); if (b > a) { R[o++] = a; R[o++] = b; } } R.length = o; }
    let k = 0;
    this.drop(0, (i) => { while (k < M.length && i >= M[k].to * 3) k++; return k < M.length && i >= M[k].from * 3; });
    this.moving = [];
    return out;
  }
  // Drops the arrays once a mesh has its own copy: a finished chunk's hooks can keep its batches in reach
  // for as long as it stands. The next piece written makes new ones (reserve).
  private letGo() { this.pos = this.nrm = this.col = this.auxArr = NO_VERTS; }
  // `under` leaves out the faces that look straight down from no higher than that: an eye above them
  // never sees them, and most lie on the ground. It is a height, or on uneven ground the height at (x, z),
  // and then no corner of a face left out is above it.
  build(material: THREE.Material, under: number | ((x: number, z: number) => number) = -Infinity): THREE.Mesh | null {
    let near = this.fine.length ? this.fineLast() : 0;   // (before any face is left out: the ranges are of all of them)
    if (under !== -Infinity) {
      const { pos } = this, coarse = near * 3, at = (k: number) => pos[k + 1] <= (under as (x: number, z: number) => number)(pos[k], pos[k + 2]);
      this.drop(0, (i) => {
        // (Flat and wound to face down. A wheel's lowest facets slope, and show from the side. One of no
        // area, along the edge of a ground piece, may cover a pixel where two pieces meet.)
        const y = pos[i + 1];
        const out = Math.abs(pos[i + 4] - y) < 1e-4 && Math.abs(pos[i + 7] - y) < 1e-4 && (pos[i + 5] - pos[i + 2]) * (pos[i + 6] - pos[i]) - (pos[i + 3] - pos[i]) * (pos[i + 8] - pos[i + 2]) < -1e-6
          && (typeof under === "number" ? y <= under : at(i) && at(i + 3) && at(i + 6));
        if (out && i < coarse) near -= 3;
        return out;
      });
    }
    if (this.n === 0) { this.letGo(); return null; }
    const g = new THREE.BufferGeometry();
    const k = this.n * 3;
    g.setAttribute("position", new THREE.BufferAttribute(this.pos.slice(0, k), 3));
    g.setAttribute("normal", new THREE.BufferAttribute(this.nrm.slice(0, k), 3));
    g.setAttribute("color", new THREE.BufferAttribute(this.col.slice(0, k), 3));
    if (this.auxUsed) g.setAttribute("aAux", new THREE.BufferAttribute(this.auxArr.slice(0, k), 3));
    g.boundingSphere = sphereOf(g.attributes.position.array as Float32Array);
    this.n = 0; this.auxUsed = false; this.bare = []; this.letGo();
    const mesh = new THREE.Mesh(g, material);
    if (this.fine.length) {
      this.fine = [];
      const at = new THREE.Vector3(), { center, radius } = g.boundingSphere!, far = (material.userData.fineFar as number | undefined) ?? FINE_FAR;
      mesh.onBeforeRender = (_r, _s, camera) => g.setDrawRange(0, at.copy(center).applyMatrix4(mesh.matrixWorld).distanceTo(camera.position) - radius > far ? near : Infinity);
    }
    return mesh;
  }
}

// What three.js's computeBoundingSphere finds, without a Vector3 for each vertex.
function sphereOf(p: Float32Array): THREE.Sphere {
  let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity, far = 0;
  for (let i = 0; i < p.length; i += 3) {
    const x = p[i], y = p[i + 1], z = p[i + 2];
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z;
  }
  const cx = (x0 + x1) * 0.5, cy = (y0 + y1) * 0.5, cz = (z0 + z1) * 0.5;
  for (let i = 0; i < p.length; i += 3) { const x = cx - p[i], y = cy - p[i + 1], z = cz - p[i + 2], d = x * x + y * y + z * z; if (d > far) far = d; }
  return new THREE.Sphere(new THREE.Vector3(cx, cy, cz), Math.sqrt(far));
}

// Unit triangular prism (ridge along x, base 1 wide in z, y from -0.5 to 0.5), flat-shaded.
function gablePrism(): THREE.BufferGeometry {
  // Cross-section corners as (z, y); faces are listed loosely and then wound outward by checking
  // each face normal against the direction from the prism's centroid.
  const A = [-0.5, -0.5], B = [0.5, -0.5], C = [0, 0.5];
  const faces = [
    [[0.5, A], [0.5, B], [0.5, C]], [[-0.5, A], [-0.5, B], [-0.5, C]],
    [[-0.5, B], [0.5, B], [0.5, C]], [[-0.5, B], [0.5, C], [-0.5, C]],
    [[-0.5, A], [0.5, A], [0.5, C]], [[-0.5, A], [0.5, C], [-0.5, C]],
  ] as [number, number[]][][];
  const v: number[] = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
  const centroid = new THREE.Vector3(0, -1 / 6, 0);
  for (const f of faces) {
    const [p, q, r] = f.map(([x, [z, y]]) => new THREE.Vector3(x, y, z));
    n.crossVectors(b.subVectors(q, p), c.subVectors(r, p));
    a.copy(p).add(q).add(r).divideScalar(3).sub(centroid);
    const tri = n.dot(a) >= 0 ? [p, q, r] : [p, r, q];
    for (const t of tri) v.push(t.x, t.y, t.z);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
  g.computeVertexNormals();
  return g;
}

// Textured quads with explicit UV rectangles, merged into one geometry (one draw call per
// material). Used for livery panels and screens. A quad faces +z before `rotY` is applied, and
// its texture reads correctly from the side it faces.
export interface Quad { x: number; y: number; z: number; w: number; h: number; rotY?: number; u0?: number; v0?: number; u1?: number; v1?: number }
export function quadGeometry(quads: Quad[]): THREE.BufferGeometry {
  const pos = new Float32Array(quads.length * 18), nrm = new Float32Array(quads.length * 18), uv = new Float32Array(quads.length * 12);
  quads.forEach((q, i) => {
    const r = q.rotY ?? 0, c = Math.cos(r), s = Math.sin(r);
    const ax = c * q.w / 2, az = -s * q.w / 2, hy = q.h / 2;  // half-extent along the quad's local x (rotated) and y
    const nx = s, nz = c;                                     // local +z rotated
    const u0 = q.u0 ?? 0, v0 = q.v0 ?? 0, u1 = q.u1 ?? 1, v1 = q.v1 ?? 1;
    const corners = [[-1, -1, u0, v0], [1, -1, u1, v0], [1, 1, u1, v1], [-1, -1, u0, v0], [1, 1, u1, v1], [-1, 1, u0, v1]];
    corners.forEach(([sx, sy, u, v], k) => {
      const o = i * 18 + k * 3;
      pos[o] = q.x + sx * ax; pos[o + 1] = q.y + sy * hy; pos[o + 2] = q.z + sx * az;
      nrm[o] = nx; nrm[o + 1] = 0; nrm[o + 2] = nz;
      uv[i * 12 + k * 2] = u; uv[i * 12 + k * 2 + 1] = v;
    });
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(nrm, 3));
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  g.computeBoundingSphere();
  return g;
}

// A speck of a material drawn with this geometry's vertex layout (instanced, with per-instance
// colours, if `instanced`; with none if it is "plain"), far under the ground: in the setup precompile, and drawn once (then
// hidden), so that shader and layout are compiled and warm from the start and the first time the
// real thing is drawn isn't a long frame, which on a board shows as the truck skipping ahead. (A
// material hidden at the start, as the sea's lights by day, is drawn the first time it shows.) The
// geometry is shared, not copied: pass one that lives as long as `parent`.
export function keepWarm(parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, instanced: boolean | "plain" = false): THREE.Mesh {
  const k = speck(geometry, material, instanced);
  k.onAfterRender = () => { k.visible = false; };
  parent.add(k);
  return k;
}
// An instanced mesh refilled this frame: its first `count` instances go to the GPU. (three.js sends
// the whole buffer of a mesh marked without a range, and a crowd's is sized for thousands while it
// draws tens.) A mesh with none is hidden, since three.js sets up a draw for it all the same.
export function markInstances(m: THREE.InstancedMesh) {
  m.visible = m.count > 0;
  if (!m.visible) return;
  m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, m.count * 16); m.instanceMatrix.needsUpdate = true;
  if (m.instanceColor) { m.instanceColor.clearUpdateRanges(); m.instanceColor.addUpdateRange(0, m.count * 3); m.instanceColor.needsUpdate = true; }
}
// The speck keepWarm draws, in no parent: also a stand-in for Engine.sampleAhead (theme.ts samples).
export function speck(geometry: THREE.BufferGeometry, material: THREE.Material, instanced: boolean | "plain" = false): THREE.Mesh {
  const k = instanced ? new THREE.InstancedMesh(geometry, material, 1) : new THREE.Mesh(geometry, material);
  if (k instanceof THREE.InstancedMesh) { k.setMatrixAt(0, new THREE.Matrix4()); if (instanced !== "plain") k.setColorAt(0, new THREE.Color(0xffffff)); }
  k.position.y = -60; k.scale.setScalar(1e-3); k.frustumCulled = false;
  return k;
}
// keepWarm for a material alone, on a small box of a Batch's vertex layout (shared by all of them).
let warmBox: THREE.BufferGeometry | null = null;
export function keepMaterialWarm(parent: THREE.Object3D, material: THREE.Material, instanced: boolean | "plain" = false): THREE.Mesh {
  const k = materialSpeck(material, instanced);
  k.onAfterRender = () => { k.visible = false; };
  parent.add(k);
  return k;
}
// Gives a shader that reads one texture in its vertex shader, `texture`, a second read of it that is never taken. The board's driver compiles
// a program's vertex shader again when the last vertex shader that read textures read another number of them (docs/board-performance.md, "5. Draw a new program for the first time only where a hitch is hidden"),
// and a THREE.BatchedMesh's reads two, so every vertex shader here that reads any reads two.
export function pairVertexTexture(sh: { uniforms: Record<string, unknown>; vertexShader: string }, texture: { value: THREE.Texture | null }) {
  sh.uniforms.uVertexPair = texture;
  sh.vertexShader = sh.vertexShader.replace("void main() {", "uniform highp sampler2D uVertexPair;\nvoid main() {")
    .replace("#include <fog_vertex>", "if (modelMatrix[3].w < 0.5) gl_Position += texelFetch(uVertexPair, ivec2(0), 0);   // (w is always 1)\n#include <fog_vertex>");
}
// A speck of a material on that box, in no parent.
export function materialSpeck(material: THREE.Material, instanced: boolean | "plain" = false): THREE.Mesh {
  if (!warmBox) { const b = new Batch(); b.box(0, 0, 0, 1, 1, 1, 0xffffff); warmBox = b.build(material)!.geometry; warmBox.userData.shared = true; }
  return speck(warmBox, material, instanced);
}

// ---- coarse models ----
// A model for far off: its triangles with every vertex moved to the first one of its colour in the same cell of a grid
// of COARSE_CELL, less those that come out with no area. (Its colours are kept apart so that a panel stays in front of
// what it is laid on.) It takes and gives positions and colours three to a vertex, unindexed, and `keep` is the old
// vertices the new ones were, whose other attributes they take. It pauses after every PACK_VERTS vertices.
const COARSE_CELL = 0.15, COARSE_PX = 1 / 256;   // m, and how much of the picture's height a cell is at most where the model is drawn (half a pixel)
export function* coarseSteps(pos: ArrayLike<number>, col: ArrayLike<number> | null): Generator<void, { pos: Float32Array; keep: Uint32Array }, void> {
  const n = pos.length / 3, first = new Map<number, number>(), hues = new Map<string, number>(), at = new Uint32Array(n), keep: number[] = [];
  const cell = (v: number) => Math.floor(v / COARSE_CELL) + 1024;   // (eleven bits: a model is within 150 m of its origin)
  let hue = 0;
  for (let v = 0, o = 0; v < n; v++, o += 3) {
    if (v && v % PACK_VERTS === 0) yield;
    if (col && (v === 0 || col[o] !== col[o - 3] || col[o + 1] !== col[o - 2] || col[o + 2] !== col[o - 1])) {
      const c = `${col[o]},${col[o + 1]},${col[o + 2]}`;
      hue = hues.get(c) ?? hues.size;
      hues.set(c, hue);
    }
    const key = ((hue * 2048 + cell(pos[o])) * 2048 + cell(pos[o + 1])) * 2048 + cell(pos[o + 2]);
    let f = first.get(key);
    if (f === undefined) first.set(key, (f = v));
    at[v] = f;
    if (v % 3 === 2 && at[v - 2] !== at[v - 1] && at[v - 1] !== f && at[v - 2] !== f) keep.push(v - 2, v - 1, v);
  }
  const out = new Float32Array(keep.length * 3);
  keep.forEach((v, i) => { for (let c = 0; c < 3; c++) out[i * 3 + c] = pos[at[v] * 3 + c]; });
  return { pos: out, keep: Uint32Array.from(keep) };
}
// Vertices `keep` of an attribute `w` wide.
export function pickVertices(src: ArrayLike<number>, w: number, keep: Uint32Array): Float32Array {
  const out = new Float32Array(keep.length * w);
  keep.forEach((v, i) => { for (let c = 0; c < w; c++) out[i * w + c] = src[v * w + c]; });
  return out;
}
// Whether what is `d` metres from the camera is far enough off for its coarse model.
export function coarseAt(camera: THREE.Camera, d: number): boolean { return COARSE_CELL * camera.projectionMatrix.elements[5] / 2 < COARSE_PX * d; }

// ---- packed vertices ----
// Packs a finished geometry in place, so that the GPU reads fewer bytes for the same picture: the normal becomes
// four signed bytes and the colour, if it has one, three 16-bit fractions of one. (Their stride is four: three.js
// gives a colour attribute of four parts a program of its own. They are not half floats, because the board's driver
// has no vertex format of three of those: docs/board-performance.md, "Primitives". A mesh with a colour over 1 keeps
// its colours in full floats.) The position stays in full floats, which chunkcull.ts and occlusion.ts read, and so
// does every other attribute (a facade's aAux, where the rounding of a half float shows, or a livery's uv). A vertex
// equal to one of the last WELD_BACK kept is shared through an index, which takes a box's face from six vertices to
// four. The index has the old vertices' count and order, so a draw range (Batch.fineFrom) still holds.
// It pauses after every PACK_VERTS vertices (a chunk's build: city.ts); packGeometry packs at once.
const WELD_BACK = 6, PACK_VERTS = 6000;
export function* packSteps(g: THREE.BufferGeometry): Generator<void, void, void> {
  const { position, normal, color, aAux, ...others } = g.attributes;
  const pos = position.array, nrm = normal.array, aux = aAux?.array as Float32Array | undefined, n = position.count; let col = color?.array as Float32Array | undefined;
  if (col) for (let i = 0; i < col.length; i++) if (col[i] > 1) { others.color = color; col = undefined; break; }
  const index = n > 65535 ? new Uint32Array(n) : new Uint16Array(n), from = new Uint32Array(n);
  const more = Object.entries(others).map(([name, a]) => ({ name, w: a.itemSize, src: a.array }));
  let kept = 0;
  // (What is shared is found first, by the old vertices, and then each kept one is written once.)
  for (let v = 0, o = 0; v < n; v++, o += 3) {
    if (v && v % PACK_VERTS === 0) yield;
    const x = pos[o], y = pos[o + 1], z = pos[o + 2];
    let same = -1;
    for (let j = kept - 1, last = Math.max(0, kept - WELD_BACK); j >= last; j--) {
      const q = from[j] * 3;
      if (pos[q] !== x || pos[q + 1] !== y || pos[q + 2] !== z || nrm[q] !== nrm[o] || nrm[q + 1] !== nrm[o + 1] || nrm[q + 2] !== nrm[o + 2]) continue;
      if (col && (col[q] !== col[o] || col[q + 1] !== col[o + 1] || col[q + 2] !== col[o + 2])) continue;
      if (aux && (aux[q] !== aux[o] || aux[q + 1] !== aux[o + 1] || aux[q + 2] !== aux[o + 2])) continue;
      if (more.length && !more.every(({ w, src }) => { for (let c = 0; c < w; c++) if (src[from[j] * w + c] !== src[v * w + c]) return false; return true; })) continue;
      same = j; break;
    }
    if (same < 0) { same = kept; from[kept++] = v; }
    index[v] = same;
  }
  yield;
  const P = new Float32Array(kept * 3), N = new Int8Array(kept * 4), C = new Uint16Array(col ? kept * 4 : 0), A = aux && new Float32Array(kept * 3);
  let r = NaN, gr = NaN, b = NaN, R = 0, G = 0, B = 0;
  for (let k = 0, p = 0, t = 0; k < kept; k++, p += 3, t += 4) {
    const o = from[k] * 3;
    P[p] = pos[o]; P[p + 1] = pos[o + 1]; P[p + 2] = pos[o + 2];
    N[t] = Math.round(nrm[o] * 127); N[t + 1] = Math.round(nrm[o + 1] * 127); N[t + 2] = Math.round(nrm[o + 2] * 127);
    if (col) {
      if (col[o] !== r || col[o + 1] !== gr || col[o + 2] !== b) { r = col[o]; gr = col[o + 1]; b = col[o + 2]; R = Math.round(r * 65535); G = Math.round(gr * 65535); B = Math.round(b * 65535); }
      C[t] = R; C[t + 1] = G; C[t + 2] = B;
    }
    if (A) { A[p] = aux[o]; A[p + 1] = aux[o + 1]; A[p + 2] = aux[o + 2]; }
  }
  g.setAttribute("position", new THREE.BufferAttribute(P, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(N, 4, true));
  if (col) g.setAttribute("color", new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(C, 4), 3, 0, true));
  if (A) g.setAttribute("aAux", new THREE.BufferAttribute(A, 3));
  for (const { name, w, src } of more) { const out = new Float32Array(kept * w); for (let k = 0; k < kept; k++) for (let c = 0; c < w; c++) out[k * w + c] = src[from[k] * w + c]; g.setAttribute(name, new THREE.BufferAttribute(out, w)); }
  g.setIndex(new THREE.BufferAttribute(index, 1));
}
export function packGeometry(g: THREE.BufferGeometry): THREE.BufferGeometry { for (const _ of packSteps(g)); return g; }
