import { writeFileSync } from "node:fs";
import { MeshoptSimplifier } from "meshoptimizer";
import type { V3 } from "./field";
import { bake, type Mesh, type Model } from "./model";

interface Lod { verts: number; tris: number; scale: number; pos: number; nrm: number; col: number; idx: number }
interface Entry { size: number[]; tags: string[]; lods: Lod[]; parts?: Record<string, number[]>; front?: Model["front"]; body?: number[] }

/**
 * The far mesh of a building, a tree or a lamp again with DISTANT of its triangles, for when it is a few pixels tall. The simplifier weighs the
 * colours and the light of the windows as it does the shape, so that the ones that show longest go last.
 */
const DISTANT = 0.4;
function distant(m: Mesh): Mesh {
  const n = m.pos.length / 3, attr = new Float32Array(n * 4);
  for (let v = 0; v < n; v++) { for (let k = 0; k < 3; k++) attr[v * 4 + k] = m.col[v * 3 + k]; attr[v * 4 + 3] = m.glow[v] * 2; }
  const [kept] = MeshoptSimplifier.simplifyWithAttributes(new Uint32Array(m.idx), new Float32Array(m.pos), 3, attr, 4, [0.3, 0.3, 0.3, 0.3], null, Math.floor(m.idx.length * DISTANT / 3) * 3, 1, ["Prune"]);
  const map = new Map<number, number>(), out: Mesh = { pos: [], nrm: [], col: [], glow: [], idx: [] };
  for (const v of kept) {
    let k = map.get(v);
    if (k === undefined) { map.set(v, k = map.size); for (let q = 0; q < 3; q++) { out.pos.push(m.pos[v * 3 + q]); out.nrm.push(m.nrm[v * 3 + q]); out.col.push(m.col[v * 3 + q]); } out.glow.push(m.glow[v]); }
    out.idx.push(k);
  }
  return out;
}

/**
 * The largest box within `body` that every level of a model fills, seen level from all round, since the scene hides what stands behind it.
 * It is undefined for a model that fills none, such as a yard of balls. Each view is cut into ROWS and COLUMNS over the box, and a column is filled as far up as its first cell that shows no clay in the middle.
 */
const WAYS = 16, COLUMNS = 64, ROWS = 64;
function filled([w, h, d]: V3, lods: Mesh[]): number[] | undefined {
  const up = new Float64Array(COLUMNS / 2).fill(ROWS);   // (how high each column is filled, at worst, by how far it is from the middle)
  for (const { pos, idx } of lods) for (let a = 0; a < WAYS; a++) {
    const c = Math.cos((a * Math.PI) / WAYS), s = Math.sin((a * Math.PI) / WAYS), half = Math.abs((w / 2) * c) + Math.abs((d / 2) * s), clay = new Uint8Array(COLUMNS * ROWS);
    for (let i = 0; i < idx.length; i += 3) {
      const [p, q, r] = [0, 1, 2].map((k) => { const v = idx[i + k] * 3; return [((pos[v] * c + pos[v + 2] * s) / half + 1) * (COLUMNS / 2), (pos[v + 1] / h) * ROWS]; });
      const area = (q[0] - p[0]) * (r[1] - p[1]) - (r[0] - p[0]) * (q[1] - p[1]); if (!area) continue;
      const side = (m: number[], n: number[], x: number, y: number) => ((n[0] - m[0]) * (y - m[1]) - (n[1] - m[1]) * (x - m[0])) / area >= 0;
      const [x0, y0] = [0, 1].map((k) => Math.max(0, Math.floor(Math.min(p[k], q[k], r[k])))), [x1, y1] = [0, 1].map((k) => Math.min(k ? ROWS : COLUMNS, Math.ceil(Math.max(p[k], q[k], r[k]))));
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (side(p, q, x + 0.5, y + 0.5) && side(q, r, x + 0.5, y + 0.5) && side(r, p, x + 0.5, y + 0.5)) clay[y * COLUMNS + x] = 1;
    }
    for (let x = 0; x < COLUMNS; x++) { let y = 0; while (y < ROWS && clay[y * COLUMNS + x]) y++; const from = x < COLUMNS / 2 ? COLUMNS / 2 - 1 - x : x - COLUMNS / 2; up[from] = Math.min(up[from], y); }
  }
  // (Of the boxes that are as wide as so many columns and as high as the lowest of those, the one that hides the most.)
  let best = [0, 0], low = ROWS;
  up.forEach((y, k) => { low = Math.min(low, y); if ((k + 1) * low > best[0] * best[1]) best = [k + 1, low]; });
  const [n, y] = [best[0] / (COLUMNS / 2), best[1] / ROWS];
  if (n && y) return [w * n, h * y, d * n].map((v) => +v.toFixed(3));
}

/**
 * Writes models into a pack, and counts what each one costs. claypack.json lists each model's Entry by name, with its near level first in
 * `lods`, then the far one, and then the distant one where it has one. A Lod gives byte offsets into claypack.bin, each a multiple of 4:
 *   pos  Int16 x 4 a corner, the fourth 0. A coordinate is its share of 32767, times the level's `scale`, in clay units.
 *   nrm  Int8 x 4 a corner, normalized, the fourth 0.
 *   col  Uint8 x 4 a corner, normalized. RGB is linear light, the colour times the baked creases. A is 255 on what glows at night, or else 0.
 *   idx  Uint16 x 3 a triangle.
 * A moving part is a model of its own named `<parent>.<part>`, with its pivot at the origin, and the parent's `parts` says where each goes.
 */
export class Pack {
  private chunks: Uint8Array[] = []; private size = 0; private begun = performance.now();
  models: Record<string, Entry> = {}; rows: Record<string, object> = {};

  private put(a: Int8Array | Uint8Array | Int16Array | Uint16Array): number {
    const at = this.size, n = (a.byteLength + 3) & ~3, b = new Uint8Array(n);
    b.set(new Uint8Array(a.buffer, a.byteOffset, a.byteLength)); this.chunks.push(b); this.size += n;
    return at;
  }
  /** Positions are 16-bit shares of the level's largest coordinate, one scale for all three axes. */
  private lod(m: Mesh): Lod {
    const n = m.pos.length / 3, scale = m.pos.reduce((a, v) => Math.max(a, Math.abs(v)), 1e-6), pos = new Int16Array(n * 4), nrm = new Int8Array(n * 4), col = new Uint8Array(n * 4);
    if (n > 65535) throw new Error(`${n} corners do not fit 16-bit indices`);
    for (let v = 0; v < n; v++) {
      for (let k = 0; k < 3; k++) { pos[v * 4 + k] = Math.round((m.pos[v * 3 + k] / scale) * 32767); nrm[v * 4 + k] = Math.round(m.nrm[v * 3 + k] * 127); col[v * 4 + k] = Math.round(Math.min(1, m.col[v * 3 + k]) * 255); }
      col[v * 4 + 3] = m.glow[v] * 255;
    }
    return { verts: n, tris: m.idx.length / 3, scale, pos: this.put(pos), nrm: this.put(nrm), col: this.put(col), idx: this.put(new Uint16Array(m.idx)) };
  }
  add(name: string, m: Model): void {
    const far = bake(m, true);
    const lods = [bake(m, false), far, ...(m.tag === "building" || name.startsWith("tree") || name === "lamp" ? [distant(far)] : [])];
    this.meshes(name, m.tag, lods, m.budget, m.parts);
    // (The door is where the bend leaves it.)
    if (m.front) { const f = m.front, [x, , z] = m.warp(f.x, f.h / 2, f.z); this.models[name].front = { ...f, x: +x.toFixed(3), z: +z.toFixed(3) }; }
    if (m.body) this.models[name].body = filled(m.body, lods);
    if (m.tag === "building" && !(m.front && m.body)) console.warn(`${name} does not say where its ${m.front ? "walls are (Model.body)" : "front door is (Model.front)"}`);
  }
  /** One model under two names, stored once. */
  same(name: string, of: string): void { this.models[name] = this.models[of]; }
  /** A near and a far mesh as they are. */
  meshes(name: string, tag: string, lods: Mesh[], budget: number[] = [Infinity, Infinity], parts: Record<string, number[]> = {}): void {
    const before = this.size, span = [0, 1, 2].map((k) => { const v = lods[0].pos.filter((_, i) => i % 3 === k); return +(Math.max(...v) - Math.min(...v)).toFixed(3); });
    this.models[name] = { size: span, tags: [tag], lods: lods.map((l) => this.lod(l)), ...(Object.keys(parts).length && { parts }) };
    const [a, b] = lods.map((l) => l.idx.length / 3);
    this.rows[name] = { near: a, far: b, distant: lods[2] ? lods[2].idx.length / 3 : "", KB: +((this.size - before) / 1000).toFixed(1), over: a > budget[0] || b > budget[1] ? `over ${budget}` : "" };
  }
  save(dir: string): void {
    const bin = new Uint8Array(this.size); let at = 0;
    for (const c of this.chunks) { bin.set(c, at); at += c.length; }
    writeFileSync(`${dir}/claypack.bin`, bin); writeFileSync(`${dir}/claypack.json`, JSON.stringify({ models: this.models }, null, 1));
    console.table(this.rows);
    console.log(`pack ${(this.size / 1e6).toFixed(2)} MB, ${((performance.now() - this.begun) / 1000).toFixed(1)} s`);
  }
}
export const ready = MeshoptSimplifier.ready;
