// The trucks' storybook cartoon shape (truck.ts makeToon) is soft, rounded and chunky. Each truck's
// shells (cab, hood, box or trailer) are boxes; here each is a region whose edges are rounded off
// (toonRound: a rounded box's, a radius of its own on each side, none where the box meets
// something that stays square, the floor or the cab's cowl) and whose big faces are puffed out a
// little, and the cab is made taller and the hood shorter. The parts' long faces are first cut
// into strips across the bands that curve (toonSlice), so they can bend; what is near a shell (a
// lamp, a mirror, a handle) moves with it. The result is a morph target, its normals worked out
// afresh, so the rounding shades as curves and fades in and out with `toon`.
import * as THREE from "three@0.187.0";
import type { Steps } from "./slices.ts";

const clamp = THREE.MathUtils.clamp, smoothstep = THREE.MathUtils.smoothstep;

export interface ToonRegion {
  x0: number; x1: number; y0: number; y1: number; hw: number;      // these give the shell's box (z runs from -hw to hw)
  top: number; bottom: number; front: number; back: number; side: number;   // these are the rounding's radius on each side (0 is square)
  frontFrom?: number;    // the front is rounded only above this height (a cab's is rounded above its hood)
  pillow: number;        // this is how far its sides and top are puffed out at their middles (as a fraction)
  reach?: number;        // this is how far behind x0 a part still moves with it (0.02 unless given)
}
// toonNear says whether a point is near enough a region to move with it (its own parts and what is on them).
function toonNear(R: ToonRegion, x: number, y: number, z: number) {
  return x >= R.x0 - (R.reach ?? 0.02) && x < R.x1 + 0.05 && y > R.y0 - 0.05 && y < R.y1 + 0.3 && Math.abs(z) < R.hw + 0.7;
}
export function regionAt(regions: readonly ToonRegion[], p: THREE.Vector3): ToonRegion | null {
  for (const R of regions) if (toonNear(R, p.x, p.y, p.z)) return R;
  return null;
}

// toonRound moves a point of a region's to where the rounded, puffed shell has it. In the rounding,
// within a band a radius deep along each rounded side, the point's place in the band (0 at its start, 1 at the
// face) on each axis is a vector d; a corner of the box (d on two or three axes) is pulled in onto
// a quarter circle (or sphere) by scaling d from its largest component to its length, so a slab's
// inner and outer faces stay nested.
export function toonRound(R: ToonRegion, p: THREE.Vector3) {
  const fr = R.frontFrom === undefined ? R.front : R.front * smoothstep(p.y, R.frontFrom - 0.05, R.frontFrom + 0.25);
  const ax = band(p.x, R.x0, R.x1, R.back, fr), ay = band(p.y, R.y0, R.y1, R.bottom, R.top), az = band(p.z, -R.hw, R.hw, R.side, R.side);
  // (What stands out past a face, a mirror or a lamp, moves as the face under it does: the corner
  // is worked out for its foot on the face and the rest carried out as it was.)
  const cx = clamp(ax.d, -1, 1), cy = clamp(ay.d, -1, 1), cz = clamp(az.d, -1, 1);
  const inf = Math.max(Math.abs(cx), Math.abs(cy), Math.abs(cz)), l2 = Math.hypot(cx, cy, cz);
  if (l2 > 1e-9 && inf < l2 - 1e-9) {
    const f = inf / l2;
    p.x = ax.q + (cx * f + ax.d - cx) * ax.r; p.y = ay.q + (cy * f + ay.d - cy) * ay.r; p.z = az.q + (cz * f + az.d - cz) * az.r;
  }
  // The puffing moves the sides out and the top up, most at their middles and not at all at their edges.
  if (R.pillow > 0) {
    const ux = clamp((p.x - R.x0) / (R.x1 - R.x0), 0, 1), uy = clamp((p.y - R.y0) / (R.y1 - R.y0), 0, 1), uz = clamp((p.z + R.hw) / (2 * R.hw), 0, 1);
    const bell = (u: number) => 1 - (2 * u - 1) ** 2;
    p.z *= 1 + R.pillow * bell(ux) * bell(uy);
    p.y = R.y0 + (p.y - R.y0) * (1 + R.pillow * 0.6 * bell(ux) * bell(uz));
  }
  return p;
}
// band gives a coordinate's place in a rounded side's band: d (0 at the band's start, 1 at the face, more
// past it), its start q and its radius r; d is 0 outside the bands.
function band(v: number, lo: number, hi: number, rLo: number, rHi: number) {
  if (rHi > 1e-4 && v > hi - rHi) return { d: (v - (hi - rHi)) / rHi, q: hi - rHi, r: rHi };
  if (rLo > 1e-4 && v < lo + rLo) return { d: (v - (lo + rLo)) / rLo, q: lo + rLo, r: rLo };
  return { d: 0, q: v, r: 0 };
}

// toonCuts says where to cut a region's parts so its rounding and puffing can bend them: strips across
// each rounded band (three unless `strips` gives where each starts, as fractions of the band), and every
// metre or so along its faces.
export function toonCuts(R: ToonRegion, strips: readonly number[] = [0, 0.35, 0.7]): [number[], number[], number[]] {
  const bands = (lo: number, hi: number, rLo: number, rHi: number, step: number) => {
    const c: number[] = [];
    for (const f of strips) { if (rHi > 0) c.push(hi - rHi * (1 - f)); if (rLo > 0) c.push(lo + rLo * (1 - f)); }
    const n = Math.max(1, Math.round((hi - lo) / step));
    for (let i = 1; i < n; i++) c.push(lo + (hi - lo) * i / n);
    return c;
  };
  return [bands(R.x0, R.x1, R.back, R.front, 1.0), bands(R.y0, R.y1, R.bottom, R.top, 0.9), bands(-R.hw, R.hw, R.side, R.side, 0.8)];
}

// toonSlice copies a (non-indexed, or made so) geometry with its triangles cut by planes across one axis
// of the frame `at` maps its vertices into (every attribute interpolated); the copy keeps those whose
// middle is near enough a region `keep` says. When no triangle is cut, a non-indexed geometry comes
// back itself. (A cartoon truck's build is mostly this, run on every part for every region and axis:
// the copy goes straight into typed arrays, a vertex only made an object where a triangle is cut.)
// It yields every SLICE_TRIS triangles, so a large part's slicing spreads over frames (slices.ts).
const SLICE_TRIS = 2048;
export function* toonSlice(g: THREE.BufferGeometry, at: (i: number, out: THREE.Vector3) => THREE.Vector3, axis: 0 | 1 | 2, cuts: number[], keep: (c: THREE.Vector3) => boolean): Steps<THREE.BufferGeometry> {
  const sorted = [...cuts].sort((a, b) => a - b);
  const tmp = new THREE.Vector3(), c = new THREE.Vector3(), ts = [0, 0, 0];
  // The triangle at i: its vertices' places along the axis (ts) and its middle (c), and the cuts
  // through it that are kept.
  const cutsThrough = (i: number) => {
    c.set(0, 0, 0);
    for (let k = 0; k < 3; k++) { at(i + k, tmp); ts[k] = tmp.getComponent(axis); c.add(tmp); }
    c.multiplyScalar(1 / 3);
    const lo = Math.min(ts[0], ts[1], ts[2]), hi = Math.max(ts[0], ts[1], ts[2]);
    return keep(c) ? sorted.filter((t) => t > lo + 1e-4 && t < hi - 1e-4) : [];
  };
  if (!g.index) {
    const n = g.getAttribute("position").count;
    let cut = false;
    for (let i = 0; i + 2 < n && !cut; i += 3) { cut = cutsThrough(i).length > 0; if (i % (3 * SLICE_TRIS) === 3 * SLICE_TRIS - 3) yield; }
    if (!cut) return g;
  }
  const src = g.index ? g.toNonIndexed() : g, names = Object.keys(src.attributes);
  const attrs = names.map((n) => src.getAttribute(n) as THREE.BufferAttribute), sizes = attrs.map((a) => a.itemSize);
  const count = src.getAttribute("position").count;
  // (Each attribute's copy, grown as it fills: a cut triangle makes more than one.)
  let out = sizes.map((n) => new Float32Array(Math.max(count, 3) * n));
  const used = sizes.map(() => 0);
  const room = (j: number, n: number) => {
    if (used[j] + n <= out[j].length) return;
    const b = new Float32Array(Math.max(out[j].length * 2, used[j] + n)); b.set(out[j]); out[j] = b;
  };
  type V = { t: number; a: number[] };
  const vert = (i: number, t: number): V => {
    const a: number[] = [];
    for (let j = 0; j < attrs.length; j++) for (let k = 0; k < sizes[j]; k++) a.push(attrs[j].getComponent(i, k));
    return { t, a };
  };
  const lerp = (p: V, q: V, t: number): V => { const f = (t - p.t) / (q.t - p.t); return { t, a: p.a.map((v, i) => v + (q.a[i] - v) * f) }; };
  const clip = (poly: V[], t: number, above: boolean) => {
    const r: V[] = [];
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i], q = poly[(i + 1) % poly.length], pin = above ? p.t >= t : p.t <= t, qin = above ? q.t >= t : q.t <= t;
      if (pin) r.push(p);
      if (pin !== qin) r.push(lerp(p, q, t));
    }
    return r;
  };
  const emit = (v: V) => {
    let o = 0;
    for (let j = 0; j < sizes.length; j++) { room(j, sizes[j]); for (let k = 0; k < sizes[j]; k++) out[j][used[j]++] = v.a[o + k]; o += sizes[j]; }
  };
  for (let i = 0; i + 2 < count; i += 3) {
    if (i % (3 * SLICE_TRIS) === 3 * SLICE_TRIS - 3) yield;
    const inside = cutsThrough(i);
    if (!inside.length) {   // (the triangle as it is: a plain attribute's values read straight from its array)
      for (let j = 0; j < attrs.length; j++) {
        const A = attrs[j], n = sizes[j];
        room(j, 3 * n);
        if (!A.normalized && !(A as any).isInterleavedBufferAttribute) { out[j].set(A.array.subarray(i * n, (i + 3) * n), used[j]); used[j] += 3 * n; }
        else for (let k = 0; k < 3; k++) for (let e = 0; e < n; e++) out[j][used[j]++] = A.getComponent(i + k, e);
      }
      continue;
    }
    const tri = [vert(i, ts[0]), vert(i + 1, ts[1]), vert(i + 2, ts[2])];
    const bounds = [Math.min(ts[0], ts[1], ts[2]), ...inside, Math.max(ts[0], ts[1], ts[2])];
    for (let s = 0; s + 1 < bounds.length; s++) {
      const poly = clip(clip(tri, bounds[s], true), bounds[s + 1], false);
      for (let j = 1; j + 1 < poly.length; j++) { emit(poly[0]); emit(poly[j]); emit(poly[j + 1]); }
    }
  }
  const r = new THREE.BufferGeometry();
  names.forEach((n, j) => r.setAttribute(n, new THREE.BufferAttribute(out[j].slice(0, used[j]), sizes[j])));
  if (src !== g) src.dispose();   // (no bounding sphere: three works it out when it first needs it)
  return r;
}

// faceNormals writes the flat normals of a non-indexed triangle list's positions into `out` (where a
// triangle has shrunk to nothing, it writes `fallback`'s).
export function faceNormals(pos: Float32Array, fallback: ArrayLike<number>, out: Float32Array) {
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i + 8 < pos.length; i += 9) {
    a.set(pos[i + 3] - pos[i], pos[i + 4] - pos[i + 1], pos[i + 5] - pos[i + 2]);
    b.set(pos[i + 6] - pos[i], pos[i + 7] - pos[i + 1], pos[i + 8] - pos[i + 2]);
    c.crossVectors(a, b);
    const l = c.length();
    for (let k = 0; k < 3; k++) {
      const o = i + k * 3;
      if (l > 1e-10) { out[o] = c.x / l; out[o + 1] = c.y / l; out[o + 2] = c.z / l; }
      else { out[o] = fallback[o]; out[o + 1] = fallback[o + 1]; out[o + 2] = fallback[o + 2]; }
    }
  }
  return out;
}
