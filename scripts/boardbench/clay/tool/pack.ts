import { writeFileSync } from "node:fs";
import { MeshoptSimplifier } from "meshoptimizer";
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

/** Writes models into the pack that CONTRACT.md describes, and counts what each one costs. */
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
    this.meshes(name, m.tag, [bake(m, false), far, ...(m.tag === "building" || name.startsWith("tree") || name === "lamp" ? [distant(far)] : [])], m.budget, m.parts);
    // (The door is where the bend leaves it.)
    if (m.front) { const f = m.front, [x, , z] = m.warp(f.x, f.h / 2, f.z); this.models[name].front = { ...f, x: +x.toFixed(3), z: +z.toFixed(3) }; }
    if (m.body) this.models[name].body = m.body;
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
