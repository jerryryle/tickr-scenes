import { MeshoptSimplifier } from "meshoptimizer";
import type { Box, Field } from "./field";

/**
 * Sculpts a solid from its distance function, for shapes that flow into each other. It lays a grid over the box,
 * puts one point in every cell the surface crosses, at the middle of the crossings on the cell's edges, and joins
 * the four cells round every crossed edge (the method called surface nets). Then it takes the mesh down to `target` triangles.
 */
export function melted(f: Field, b: Box, target: number, cells: number): { pos: number[]; idx: number[] } {
  const s = Math.max(b[3] - b[0], b[4] - b[1], b[5] - b[2]) / cells, o = [b[0] - s * 1.5, b[1] - s * 1.5, b[2] - s * 1.5];
  const [nx, ny, nz] = [0, 1, 2].map((k) => Math.ceil((b[k + 3] - b[k]) / s) + 4), step = [1, nx, nx * ny], d = new Float32Array(nx * ny * nz);
  for (let k = 0, i = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let q = 0; q < nx; q++) d[i++] = f(o[0] + q * s, o[1] + j * s, o[2] + k * s);
  const pos: number[] = [], idx: number[] = [], at = new Int32Array(d.length).fill(-1);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const c = i + j * nx + k * nx * ny; let n = 0, x = 0, y = 0, z = 0;
    for (let e = 0; e < 12; e++) {   // (the edge's axis, and the corner it starts from in the other two)
      const a = e >> 2, u = (a + 1) % 3, v = (a + 2) % 3, p = [0, 0, 0]; p[u] = e & 1; p[v] = (e >> 1) & 1;
      const from = c + p[0] * step[0] + p[1] * step[1] + p[2] * step[2], A = d[from], B = d[from + step[a]];
      if (A < 0 === B < 0) continue;
      p[a] = A / (A - B); x += p[0]; y += p[1]; z += p[2]; n++;
    }
    if (n) { at[c] = pos.length / 3; pos.push(o[0] + (i + x / n) * s, o[1] + (j + y / n) * s, o[2] + (k + z / n) * s); }
  }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const c = i + j * nx + k * nx * ny;
    for (let a = 0; a < 3; a++) {
      const A = d[c] < 0; if (A === d[c + step[a]] < 0) continue;
      const u = step[(a + 1) % 3], v = step[(a + 2) % 3], [p, q, r, t] = [at[c - u - v], at[c - v], at[c], at[c - u]];
      idx.push(...(A ? [p, q, r, p, r, t] : [p, r, q, p, t, r]));
    }
  }
  const [kept] = MeshoptSimplifier.simplify(new Uint32Array(idx), new Float32Array(pos), 3, target * 3, 1, ["Prune"]);
  const map = new Map<number, number>(), out: number[] = [];
  const tri = Array.from(kept, (v) => { let n = map.get(v); if (n === undefined) { map.set(v, n = map.size); out.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]); } return n; });
  return { pos: out, idx: tri };
}
