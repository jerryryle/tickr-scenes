// Rocks beside the country drive (countryworld.ts drawRock, and a pond's shore stones): a boulder
// is an icosphere pushed in and out at each corner, flattened and sunk into the ground, its faces
// in its stone's colour lighter on top, darker beneath, and here and there grown with lichen. A
// rock in the drive's items is a boulder with a few smaller stones round it.
import * as THREE from "three@0.187.0";
import { Batch } from "./geom.ts";

type RkRand = () => number;
const RK_LICHEN = [0x9aa05a, 0xc8b870, 0x7a8a52];
// The icosphere's corners, three to a face (made once). IcosahedronGeometry is built without an
// index, so its positions are read as they are: toNonIndexed() on it logs a warning, which the board
// treats as the scene crashing.
let rkSphere: Float32Array | null = null;
function rkFaces() {
  return rkSphere ??= new THREE.IcosahedronGeometry(1, 1).getAttribute("position").array as Float32Array;
}
function rkShade(c: number, k: number) {
  const r = Math.min(255, ((c >> 16) & 255) * k), g = Math.min(255, ((c >> 8) & 255) * k), b = Math.min(255, (c & 255) * k);
  return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b);
}
function rkMix(a: number, b: number, t: number) {
  const ch = (s: number) => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

// A boulder of radius `rad` at (x, z), its base on the ground at y (no dy), of stone `color`, its
// shape and lichen from `r`; `squat` flattens it (1 round, 0.5 a slab).
export function boulder(b: Batch, x: number, y: number, z: number, rad: number, color: number, r: RkRand, squat = 0.65) {
  const P = rkFaces(), bump = new Map<string, number>();
  const yaw = r() * 6.3, c = Math.cos(yaw), s = Math.sin(yaw), sx = 0.85 + r() * 0.35, sz = 0.85 + r() * 0.35;
  const lichen = RK_LICHEN[Math.floor(r() * RK_LICHEN.length)], lichenOn = r() * 0.5;
  // (Each corner pushed in or out the same for every face that shares it.)
  const at = (i: number): [number, number, number] => {
    const key = `${P[i].toFixed(3)},${P[i + 1].toFixed(3)},${P[i + 2].toFixed(3)}`;
    let k = bump.get(key);
    if (k === undefined) { k = 0.78 + r() * 0.4; bump.set(key, k); }
    const px = P[i] * k * sx, py = P[i + 1] * k * squat, pz = P[i + 2] * k * sz;
    return [x + (c * px + s * pz) * rad, y + (py + squat * 0.55) * rad, z + (-s * px + c * pz) * rad];
  };
  for (let i = 0; i < P.length; i += 9) {
    const ny = (P[i + 1] + P[i + 4] + P[i + 7]) / 3;
    if (ny < -0.75) continue;   // (its underside, in the ground)
    const [A, B, C] = [at(i), at(i + 3), at(i + 6)];
    let col = rkShade(color, 0.86 + 0.12 * ny + 0.12 * r());
    if (ny > 0.35 && r() < lichenOn) col = rkMix(col, lichen, 0.55);
    const cx = (A[0] + B[0] + C[0]) / 3 - x, cy = (A[1] + B[1] + C[1]) / 3 - y - squat * 0.55 * rad, cz = (A[2] + B[2] + C[2]) / 3 - z;
    b.tri(A[0], A[1], A[2], B[0], B[1], B[2], C[0], C[1], C[2], col, [cx, cy, cz]);
  }
}

// A rock as the drive's items have them: a boulder of radius `rad` at `at(0, 0)`, and two or three
// smaller stones half buried round it. (`at(ds, dn)`: the place that far along and across from it,
// and the ground's height there.)
export function rockCluster(b: Batch, rad: number, color: number, r: RkRand, at: (ds: number, dn: number) => [number, number, number]) {
  const [x, y, z] = at(0, 0);
  boulder(b, x, y - rad * 0.12, z, rad, color, r);
  const k = 2 + Math.floor(r() * 2);
  for (let i = 0; i < k; i++) {
    const a = r() * 6.3, d = rad * (1.1 + r() * 0.7), pr = rad * (0.22 + r() * 0.25), [px, py, pz] = at(Math.cos(a) * d, Math.sin(a) * d);
    boulder(b, px, py - pr * 0.15, pz, pr, color, r, 0.5 + r() * 0.3);
  }
}
