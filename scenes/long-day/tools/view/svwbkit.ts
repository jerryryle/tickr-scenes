// What the buildings of the surreal town's works district are made from (tools/view/svwbuild.ts): curved sheets with smooth
// normals, boxes that are cut finely enough to bend, a warp that bends whatever was built, wall fittings and ground shadows.
import * as THREE from "three@0.187.0";
import type { Batch } from "../../src/geom.ts";

export type SvwbP = [number, number, number];
export const svwbClamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const svwbEase = (x: number) => { const t = svwbClamp(x); return t * t * (3 - 2 * t); };
const svwbSub = (a: SvwbP, b: SvwbP): SvwbP => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const svwbCross = (a: SvwbP, b: SvwbP): SvwbP => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const svwbDot = (a: SvwbP, b: SvwbP) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const svwbUnit = (a: SvwbP): SvwbP => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// A surface of nu by nv cells through at(u, v), u and v from 0 to 1, smooth-shaded. It faces the way that u's direction crossed with v's
// points, or the other way with `way` true, or whichever of the two is nearer to `way` as a direction. It carries the batch's aux.
export function svwbSheet(b: Batch, nu: number, nv: number, at: (u: number, v: number) => SvwbP, color: number | ((u: number, v: number) => number), way: boolean | SvwbP = false) {
  const W = nu + 1, P: SvwbP[] = [], N: SvwbP[] = [], id = (i: number, j: number) => j * W + i, C = (x: number, n: number) => Math.max(0, Math.min(n, x));
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(at(i / nu, j / nv));
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const du = (k: number) => svwbSub(P[id(C(i + 1, nu), k)], P[id(C(i - 1, nu), k)]), dv = svwbSub(P[id(i, C(j + 1, nv))], P[id(i, C(j - 1, nv))]);
    let d = du(j); if (Math.hypot(...d) < 1e-6) d = du(j ? j - 1 : 1);   // (a pole, whose whole row is one point)
    N.push(svwbUnit(svwbCross(d, dv)));
  }
  const mid = N[id(nu >> 1, nv >> 1)], flip = typeof way === "boolean" ? way : svwbDot(mid, way) < 0, from = b.mark(), order: number[] = [];
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const c = typeof color === "number" ? color : color((i + 0.5) / nu, (j + 0.5) / nv), q = [id(i, j), id(i + 1, j), id(i + 1, j + 1), id(i, j + 1)];
    for (const t of [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]) {
      const [x, y, z] = flip ? [t[0], t[2], t[1]] : t, f = svwbCross(svwbSub(P[y], P[x]), svwbSub(P[z], P[x])); if (Math.hypot(...f) < 1e-8) continue;
      b.tri(...P[x], ...P[y], ...P[z], c, f, true); order.push(x, y, z);
    }
  }
  const v = b.view(); order.forEach((k, i) => { const s = flip ? -1 : 1, n = N[k]; v.nrm.set([n[0] * s, n[1] * s, n[2] * s], (from + i) * 3); });
}
// A box between two corners whose faces are cut into cells of at most `step` m. `mask` has a bit for each face drawn: +x, -x, +y, -y, +z, -z.
export function svwbBox(b: Batch, p: SvwbP, q: SvwbP, color: number, step = Infinity, mask = 63) {
  const lo = p.map((x, i) => Math.min(x, q[i])), hi = p.map((x, i) => Math.max(x, q[i]));
  for (let k = 0; k < 3; k++) for (const neg of [0, 1]) {
    if (!(mask >> (k * 2 + neg) & 1)) continue;
    const a = (k + 1) % 3, c = (k + 2) % 3, n = (i: number) => Math.max(1, Math.ceil((hi[i] - lo[i]) / step - 1e-6));
    svwbSheet(b, n(a), n(c), (u, v) => { const r: SvwbP = [0, 0, 0]; r[k] = neg ? lo[k] : hi[k]; r[a] = lo[a] + (hi[a] - lo[a]) * u; r[c] = lo[c] + (hi[c] - lo[c]) * v; return r; }, color, neg === 1);
  }
}
// Moves every vertex since mark m to f of its place, and turns its normal with the surface.
export function svwbWarp(b: Batch, m: number, f: (x: number, y: number, z: number) => SvwbP) {
  const v = b.view(), e = 0.02;
  for (let o = m * 3; o < v.count * 3; o += 3) {
    const p: SvwbP = [v.pos[o], v.pos[o + 1], v.pos[o + 2]], n: SvwbP = [v.nrm[o], v.nrm[o + 1], v.nrm[o + 2]];
    const t1 = svwbUnit(svwbCross(Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], n)), t2 = svwbCross(n, t1);
    const go = (t: SvwbP, s: number) => f(p[0] + t[0] * s, p[1] + t[1] * s, p[2] + t[2] * s), at = f(...p);
    const N = svwbUnit(svwbCross(svwbSub(go(t1, e), go(t1, -e)), svwbSub(go(t2, e), go(t2, -e))));
    v.pos.set(at, o); v.nrm.set(N, o);
  }
}
// Paints the low sun's modelling into the vertices since mark m, since the board has no shadows: what faces back along the road is bright, what faces on is dark.
const SVWB_SUN = svwbUnit([-0.8, 0.5, 0]);
export function svwbBake(b: Batch, m = 0) {
  const v = b.view();
  for (let o = m * 3; o < v.count * 3; o += 3) {
    const l = v.nrm[o] * SVWB_SUN[0] + v.nrm[o + 1] * SVWB_SUN[1], k = l > 0 ? 0.8 + 0.34 * l : 0.8 + 0.3 * l;
    for (let j = 0; j < 3; j++) v.col[o + j] = Math.min(1, v.col[o + j] * k);
  }
}
// What `draw` adds lights after dark, in the facade material's tags (src/facade.ts): -5 is a window's amber, and -6 shows its own colour as by day.
export const svwbLit = (b: Batch, on: boolean, draw: () => void, tag = -5) => { if (on) b.aux.set(0, 0, tag); draw(); b.aux.set(0, 0, -1); };
// A ball, or an egg or a cushion with different half sizes.
export function svwbBall(b: Batch, c: SvwbP, r: SvwbP, color: number, nu = 12, nv = 7) {
  svwbSheet(b, nu, nv, (u, v) => { const a = u * Math.PI * 2, e = (v - 0.5) * Math.PI; return [c[0] + r[0] * Math.cos(e) * Math.cos(a), c[1] + r[1] * Math.sin(e), c[2] + r[2] * Math.cos(e) * Math.sin(a)]; }, color, true);
}
export const svwbBar = (b: Batch, p: SvwbP, q: SvwbP, r0: number, r1: number, color: number, seg = 6) => b.skin([p, q], (i) => i ? r1 : r0, () => color, seg);

// A wall to fit windows and doors to: u along it, y up, and o out of it.
export class SvwbWall {
  constructor(readonly b: Batch, readonly at: (u: number, y: number, o: number) => SvwbP, readonly out: SvwbP, readonly step = Infinity) {}
  // The front of a building on side s (-1 left, 1 right), u from x0 on, `z` m from the road's middle.
  static front(b: Batch, s: number, x0: number, step?: number, z = 9.4) { return new SvwbWall(b, (u, y, o) => [x0 + u, y, s * (z - o)], [0, 0, -s], step); }
  // Its flank that faces back along the road, u from the front into the lot.
  static flank(b: Batch, s: number, x0: number, step?: number, z = 9.4) { return new SvwbWall(b, (u, y, o) => [x0 - o, y, s * (z + u)], [-1, 0, 0], step); }
  box(u0: number, u1: number, y0: number, y1: number, o0: number, o1: number, c: number) {
    const k = this.out[0] ? 0 : 2, back = this.out[k] < 0 ? 0 : 1; svwbBox(this.b, this.at(u0, y0, o0), this.at(u1, y1, o1), c, this.step, 63 & ~(1 << k * 2 + back));
  }
  // Half a disc standing on (u, y), or a whole one with `all`.
  disc(u: number, y: number, r: number, o: number, c: number, all = false) { svwbSheet(this.b, all ? 20 : 10, 1, (p, q) => { const a = p * Math.PI * (all ? 2 : 1); return this.at(u + Math.cos(a) * r * q, y + Math.sin(a) * r * q, o); }, c, this.out); }
  // A window with its foot at y: surround, glass, `cols` by `rows` panes and a sill.
  win(u: number, y: number, w: number, h: number, L: { lit?: boolean; arch?: boolean; cols?: number; rows?: number; trim: number; bar?: number; glass?: number }) {
    const { cols = 2, rows = 2, trim, bar = trim, glass = 0x38424a } = L, a = u - w / 2, e = u + w / 2, k = 0.2;
    this.box(a - k, e + k, y - 0.05, y + h + (L.arch ? 0 : k), 0, 0.12, trim); if (L.arch) this.disc(u, y + h, w / 2 + k, 0.12, trim);
    svwbLit(this.b, !!L.lit, () => { this.box(a, e, y, y + h, 0.12, 0.15, glass); if (L.arch) this.disc(u, y + h, w / 2, 0.16, glass); });
    for (let i = 1; i < cols; i++) { const x = a + w * i / cols; this.box(x - 0.05, x + 0.05, y, y + h + (L.arch && cols === 2 ? w / 2 : 0), 0.15, 0.2, bar); }
    for (let i = 1; i < rows + (L.arch ? 1 : 0); i++) { const v = y + h * i / rows; this.box(a, e, v - 0.05, v + 0.05, 0.15, 0.2, bar); }
    this.box(a - k - 0.1, e + k + 0.1, y - 0.22, y, 0, 0.32, trim);
  }
  // A panelled door with its foot at y, a step and a light over it.
  door(u: number, y: number, w: number, h: number, ink: number, trim: number, light = true) {
    const a = u - w / 2, e = u + w / 2; this.box(a - 0.24, e + 0.24, y, y + h + 0.95, 0, 0.16, trim); this.box(a, e, y, y + h, 0.16, 0.2, ink); this.box(a - 0.45, e + 0.45, y + h + 0.95, y + h + 1.12, 0, 0.45, trim);
    for (const i of [0.28, 0.72]) for (const [p, q] of [[0.08, 0.42], [0.5, 0.92]]) this.box(a + w * (i - 0.16), a + w * (i + 0.16), y + h * p, y + h * q, 0.2, 0.24, 0x4c5a52);
    svwbLit(this.b, light, () => this.box(a, e, y + h + 0.15, y + h + 0.75, 0.16, 0.2, 0x5a6066)); this.box(a - 0.4, e + 0.4, y - 0.2, y + 0.1, 0, 0.7, trim);
  }
}
// A crutch from its foot to its padded head: a shaft that parts into two, with a grip between them. Its head lies along x, or along z with `turn`.
export function svwbCrutch(b: Batch, foot: SvwbP, head: SvwbP, wide: number, r: number, turn = false, wood = 0xdcc298) {
  const at = (t: number, k: number): SvwbP => { const p = foot.map((a, i) => a + (head[i] - a) * t) as SvwbP; p[turn ? 2 : 0] += k; return p; };
  svwbBar(b, foot, at(0.42, 0), r * 0.95, r * 1.15, wood, 8); svwbBar(b, foot, at(0.035, 0), r * 1.6, r * 1.5, 0x3a342c, 8);
  for (const k of [-1, 1]) { svwbBar(b, at(0.36, 0), at(0.6, k * wide * 0.42), r * 0.9, r * 0.85, wood); svwbBar(b, at(0.6, k * wide * 0.42), at(0.985, k * wide * 0.5), r * 0.85, r * 0.8, wood); }
  svwbBar(b, at(0.66, -wide * 0.45), at(0.66, wide * 0.45), r * 0.75, r * 0.75, wood);
  b.skin([-0.66, -0.6, -0.3, 0, 0.3, 0.6, 0.66].map((k) => { const p = at(1, k * wide); p[1] -= k * k * r * 0.9 - r * 0.5; return p; }), (i) => i === 0 || i === 6 ? 0 : r * 1.9, () => 0x6a3a2c, 8);
}

// ---- The shadows on the ground ----
// The still meshes' own shadows as a picture of the ground, from triangles thrown along the low sun. One picture holds each place once, so shadows that overlap are no darker.
export function svwbShade(meshes: THREE.Mesh[], cast: [number, number], tone: { color: number; opacity: number }): THREE.Mesh {
  const X0 = -62, Z0 = -110, S = 0.25, W = 1600, H = 880, D = new Uint8Array(W * H * 2);
  for (const m of meshes) {
    m.updateMatrix(); const p = m.geometry.getAttribute("position"), v = new THREE.Vector3(), q: number[] = [0, 0, 0, 0, 0, 0];
    for (let i = 0; i + 2 < p.count; i += 3) {
      for (let k = 0; k < 3; k++) { v.fromBufferAttribute(p, i + k).applyMatrix4(m.matrix); const y = Math.max(0, v.y - 0.15); q[k * 2] = (v.x + cast[0] * y - X0) / S; q[k * 2 + 1] = (v.z + cast[1] * y - Z0) / S; }
      const [ax, ay, bx, by, cx, cy] = q, area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax); if (Math.abs(area) < 1e-3) continue;
      // (A texel counts when its middle is within 0.6 of a texel of the triangle, so that a thin pole's shadow has no gaps.)
      const edge = (x0: number, y0: number, x1: number, y1: number) => { const l = Math.hypot(x1 - x0, y1 - y0) || 1, s = Math.sign(area); return (x: number, y: number) => ((x1 - x0) * (y - y0) - (y1 - y0) * (x - x0)) / l * s > -0.6; }, E = [edge(ax, ay, bx, by), edge(bx, by, cx, cy), edge(cx, cy, ax, ay)];
      for (let y = Math.max(0, Math.floor(Math.min(ay, by, cy))); y <= Math.min(H - 1, Math.ceil(Math.max(ay, by, cy))); y++) for (let x = Math.max(0, Math.floor(Math.min(ax, bx, cx))); x <= Math.min(W - 1, Math.ceil(Math.max(ax, bx, cx))); x++) if (E.every((e) => e(x + 0.5, y + 0.5))) D[(y * W + x) * 2 + 1] = 255;
    }
  }
  const tex = new THREE.DataTexture(D, W, H, THREE.RGFormat); tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
  const pos: number[] = [], uv: number[] = [], X1 = X0 + W * S;
  for (const [z0, z1, y] of [[Z0, -9, 0.145], [-9, -6, 0.165], [-6, 6, 0.02], [6, 9, 0.165], [9, -Z0, 0.145]]) for (const [x, z] of [[X0, z0], [X0, z1], [X1, z1], [X0, z0], [X1, z1], [X1, z0]]) { pos.push(x, y, z); uv.push((x - X0) / S / W, (z - Z0) / S / H); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: tone.color, alphaMap: tex, transparent: true, opacity: tone.opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  mesh.renderOrder = 1; mesh.name = "svwb-shade"; return mesh;
}
