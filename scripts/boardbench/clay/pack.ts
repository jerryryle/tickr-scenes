// Reads the model pack (CONTRACT.md, "The pack") and merges placed models into one geometry.
import * as THREE from "three";

export type Lod = { id?: number; verts: number; tris: number; p: Float32Array; n: Int8Array; c: Uint8Array; i: Uint16Array | Uint32Array };
export type Model = { name: string; size: number[]; tags: string[]; lods: Lod[]; parts: Record<string, number[]> };
export type Placed = { lod: Lod; m: THREE.Matrix4; tint?: number[] };

/** Three floats a vertex from the pack's four 16-bit shares of `scale`: a merged street has no one scale of its own. */
function positions(q: Int16Array, scale: number): Float32Array {
  const p = new Float32Array((q.length / 4) * 3);
  for (let v = 0; v < q.length / 4; v++) for (let k = 0; k < 3; k++) p[v * 3 + k] = (q[v * 4 + k] / 32767) * scale;
  return p;
}

export function readPack(json: string, bytes: Uint8Array): Map<string, Model> {
  const bin = new Uint8Array(bytes).buffer;   // (a copy at offset 0: the typed arrays need alignment)
  const out = new Map<string, Model>();
  for (const [name, m] of Object.entries<any>(JSON.parse(json).models)) {
    const lods = m.lods.map((l: any): Lod => ({
      id: l.pos, verts: l.verts, tris: l.tris,   // (parts that repeat share their offsets, and so an id)
      p: positions(new Int16Array(bin, l.pos, l.verts * 4), l.scale), n: new Int8Array(bin, l.nrm, l.verts * 4),
      c: new Uint8Array(bin, l.col, l.verts * 4), i: new Uint16Array(bin, l.idx, l.tris * 3),
    }));
    out.set(name, { name, size: m.size, tags: m.tags ?? [], lods, parts: m.parts ?? {} });
  }
  return out;
}

// Every geometry has the same 20-byte vertex: a position, a normal and a colour whose alpha is how
// much lamp light the vertex takes at night, or 255 on what glows itself.
export function geometry(p: Float32Array, n: Int8Array, c: Uint8Array, i: Uint32Array | Uint16Array) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(p, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(n, 4, true));
  g.setAttribute("color", new THREE.BufferAttribute(c, 4, true));
  g.setIndex(new THREE.BufferAttribute(p.length / 3 < 65536 ? new Uint16Array(i) : i, 1));
  g.computeBoundingSphere();
  return g;
}
export const lodGeometry = (l: Lod) => geometry(l.p, l.n, l.c, l.i);

export function merge(items: Placed[], lamps: number[][] = []): THREE.BufferGeometry {
  let nv = 0, ni = 0;
  for (const { lod } of items) { nv += lod.verts; ni += lod.tris * 3; }
  const p = new Float32Array(nv * 3), n = new Int8Array(nv * 4), c = new Uint8Array(nv * 4), idx = new Uint32Array(ni);
  let v0 = 0, i0 = 0;
  for (const { lod, m, tint } of items) {
    const e = m.elements;
    for (let k = 0; k < lod.verts; k++) {
      const x = lod.p[k * 3], y = lod.p[k * 3 + 1], z = lod.p[k * 3 + 2], o = v0 + k;
      p[o * 3] = e[0] * x + e[4] * y + e[8] * z + e[12];
      p[o * 3 + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
      p[o * 3 + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
      const a = lod.n[k * 4], b = lod.n[k * 4 + 1], d = lod.n[k * 4 + 2];
      n[o * 4] = e[0] * a + e[4] * b + e[8] * d;
      n[o * 4 + 1] = e[1] * a + e[5] * b + e[9] * d;
      n[o * 4 + 2] = e[2] * a + e[6] * b + e[10] * d;
      for (let j = 0; j < 3; j++) c[o * 4 + j] = Math.min(255, lod.c[k * 4 + j] * (tint ? tint[j] : 1));
      c[o * 4 + 3] = lod.c[k * 4 + 3] || lampLight(p[o * 3], p[o * 3 + 1], p[o * 3 + 2], lamps);
    }
    for (let k = 0; k < lod.tris * 3; k++) idx[i0 + k] = lod.i[k] + v0;
    v0 += lod.verts; i0 += lod.tris * 3;
  }
  return geometry(p, n, c, idx);
}

// The light a street lamp throws on a point, 0 to 200 (above 230 a vertex glows itself).
export function lampLight(x: number, y: number, z: number, lamps: number[][]): number {
  let s = 0;
  for (const l of lamps) {
    const d2 = (x - l[0]) ** 2 + ((y - l[1]) * 0.8) ** 2 + (z - l[2]) ** 2;
    if (d2 < 9) s += (1 - d2 / 9) ** 3;
  }
  return Math.min(200, s * 170);
}
