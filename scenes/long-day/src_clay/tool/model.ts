import { hash, noise, outside, type Box, type V3 } from "./field";
import type { Shape, Skin } from "./shapes";

/** Flat vertex and triangle arrays, colours in linear light and glow at 0 or 1. */
export interface Mesh { pos: number[]; nrm: number[]; col: number[]; glow: number[]; idx: number[] }
export type Warp = (x: number, y: number, z: number) => V3;
/** `against` is a shape that this piece is smeared up to: it darkens towards it, for the crease of what is pressed on a wall. */
interface Look { glow?: boolean; only?: "near" | "far"; lumps?: number; against?: Shape }
interface Piece { s: Shape; b: Box; color: V3; glow: boolean; only?: "near" | "far"; lumps: number; seed: number; against?: Shape }

export const linear = (hex: number): V3 => [16, 8, 0].map((s) => { const c = ((hex >> s) & 255) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }) as V3;

/**
 * Bends a whole finished model the way a hand does: it leans, swells in the middle, narrows, twists, and its lines
 * wander. Every piece goes through the same bend, so windows and cornices stay pressed into their wall. The bend
 * fades out at the ground and leaves the footprint in place.
 */
export function hand(h: number, o: { lean?: [number, number]; belly?: number; taper?: number; twist?: number; wander?: number; seed?: number }): Warp {
  const { lean = [0, 0], belly = 0, taper = 0, twist = 0, wander = 0.07, seed = 1 } = o;
  return (x, y, z) => {
    const t = Math.max(0, y / h), k = Math.min(1, Math.max(0, y) / 0.5), s = 1 + belly * Math.sin(Math.PI * Math.min(1, t)) - taper * t, a = twist * t, c = Math.cos(a), n = Math.sin(a);
    const w = (i: number) => wander * k * (noise(x * 0.75 + i * 9.1, y * 0.75, z * 0.75 - i * 5.3, seed + i) + 0.22 * noise(x * 1.6 - i * 3.7, y * 1.6, z * 1.6 + i * 7.9, seed + i + 20));
    return [(x * c + z * n) * s + lean[0] * t ** 1.4 + w(0), y + w(1) * 0.9, (z * c - x * n) * s + lean[1] * t ** 1.4 + w(2)];
  };
}

/** One model as a list of clay pieces, each of one colour. `scale` is its rough size against a building's 1, and `floor` the ground, if it stands on one. */
export class Model {
  pieces: Piece[] = [];
  parts: Record<string, V3> = {};
  /** A building's front door, before the bend: its middle `x`, the face `z` of its leaf, its width and height, and its colours. */
  front?: { x: number; z: number; w: number; h: number; panel: number; frame: number };
  /** A building's solid walls: how wide, high and deep a box about the origin they fill. What stands behind is hidden by it, so the packer cuts it down to what is truly filled (pack.ts `filled`). */
  body?: V3;
  warp: Warp = (x, y, z) => [x, y, z];
  constructor(public tag: string, public budget: [number, number], public seed: number, public scale = 1, public floor: number | null = 0) {}
  /** Repeatable random numbers for whatever is at a place: the same place always rolls the same, whatever else the model holds. */
  dice(...place: number[]): () => number { let n = 0; return () => hash(this.seed, ...place, ++n); }
  add(s: Shape, color: number, o: Look = {}): this {
    const seed = Math.floor(hash(this.seed, color, ...s.b) * 1e6);
    this.pieces.push({ s, b: s.b, color: linear(color), glow: !!o.glow, only: o.only, lumps: 0.03 * this.scale * (o.lumps ?? 1), seed, against: o.against });
    return this;
  }
}

/** Each corner's normal, from the triangles round it by their size, so a bevel shades round and the flat beside it stays flat. */
function normals(pos: number[], idx: number[]): number[] {
  const n = new Array<number>(pos.length).fill(0);
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3, u = [0, 1, 2].map((k) => pos[b + k] - pos[a + k]), w = [0, 1, 2].map((k) => pos[c + k] - pos[a + k]);
    const q = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    for (const v of [a, b, c]) for (let k = 0; k < 3; k++) n[v + k] += q[k];
  }
  for (let v = 0; v < n.length; v += 3) { const l = Math.hypot(n[v], n[v + 1], n[v + 2]) || 1; for (let k = 0; k < 3; k++) n[v + k] /= l; }
  return n;
}

/** Presses lumps and dents into a skin. They hang on the place alone, so the near and far skins bulge alike. */
function pressed(p: Piece, scale: number, { pos, idx }: Skin): Skin {
  const span = Math.min(p.b[3] - p.b[0], p.b[4] - p.b[1], p.b[5] - p.b[2]), a = Math.min(p.lumps, span * 0.06), n = normals(pos, idx), f = 1 / Math.max(0.35 * scale, span * 0.4);
  if (!a) return { pos, idx };
  return { idx, pos: pos.map((v, i) => { const o = i - (i % 3), [x, y, z] = [pos[o] * f, pos[o + 1] * f, pos[o + 2] * f], low = noise(x, y, z, p.seed); return v + n[i] * a * (low + 0.5 * noise(x * 2.3, y * 2.3, z * 2.3, p.seed + 7) - 1.4 * Math.max(0, low - 0.45)); }) };
}

/** Makes one level of a model: its lumps, without the faces no one can see, with its creases darkened, then bent. */
export function bake(m: Model, far: boolean): Mesh {
  const all = m.pieces.filter((p) => p.only !== (far ? "near" : "far")), s = m.scale, reach = 0.34 * s, out: Mesh = { pos: [], nrm: [], col: [], glow: [], idx: [] };
  for (const p of all) {
    const { pos, idx } = pressed(p, s, p.s.skin(far)), under = (m.floor ?? -Infinity) - 0.03 * s;
    for (let i = 1; i < pos.length; i += 3) pos[i] = Math.max(pos[i], under);   // (what stands in the ground ends just under it)
    const n = normals(pos, idx), meets = (q: Piece, r: number) => [0, 1, 2].every((k) => q.b[k] < p.b[k + 3] + r && q.b[k + 3] > p.b[k] - r);
    const near = all.filter((q) => q !== p && meets(q, 0)), lip = all.filter((q) => meets(q, reach)), margin = (far ? 0.05 : 0.012) * s;
    // A triangle goes when one other piece holds its corners and its middle, or when the ground does.
    const kept: number[] = [];
    for (let i = 0; i < idx.length; i += 3) {
      const c = [0, 1, 2].map((k) => [0, 1, 2].map((q) => pos[idx[i + k] * 3 + q]) as V3), at = [...c, [0, 1, 2].map((q) => (c[0][q] + c[1][q] + c[2][q]) / 3) as V3];
      if (c.every((v) => v[1] <= under)) continue;
      if (!near.some((q) => at.every((v) => outside(q.b, ...v) === 0 && q.s.f(...v) < -margin))) kept.push(idx[i], idx[i + 1], idx[i + 2]);
    }
    const bent = pos.slice();
    for (let v = 0; v < pos.length; v += 3) bent.splice(v, 3, ...m.warp(pos[v], pos[v + 1], pos[v + 2]));
    const shade = normals(bent, idx), to = new Map<number, number>();
    for (const v of kept) {
      let k = to.get(v);
      if (k === undefined) {
        to.set(v, k = out.pos.length / 3);
        const o = v * 3, open = openness(m, lip, reach, [pos[o], pos[o + 1], pos[o + 2]], [n[o], n[o + 1], n[o + 2]]) ** (p.glow ? 0.4 : far ? 0.5 : 1)   // (a far wall has only its ends to hold creases, which would darken all of it)
          * (p.against ? 0.42 + 0.58 * Math.min(1, Math.max(0, p.against.f(pos[o], pos[o + 1], pos[o + 2])) / (0.05 * s)) : 1);
        out.pos.push(bent[o], bent[o + 1], bent[o + 2]); out.nrm.push(shade[o], shade[o + 1], shade[o + 2]); out.glow.push(p.glow ? 1 : 0);
        // Clay lets light in, so its hollows go warm and deep, not grey: red falls off slower than blue.
        out.col.push(p.color[0] * open ** 0.85, p.color[1] * open, p.color[2] * open ** 1.1);
      }
      out.idx.push(k);
    }
  }
  return out;
}

/** How open a point is, 0.3 to 1: five steps out along its normal, each asking how much nearer the clay is than the step is long. */
function openness(m: Model, lip: Piece[], reach: number, [x, y, z]: V3, [a, b, c]: V3): number {
  let shut = 0, w = 1;
  for (let i = 1; i <= 5; i++) {
    const h = (reach * i) / 5, X = x + a * h, Y = y + b * h, Z = z + c * h;
    let d = m.floor === null ? h : Math.min(h, Math.max(0, Y - m.floor));
    for (const q of lip) if (outside(q.b, X, Y, Z) < d) d = Math.min(d, q.s.f(X, Y, Z));
    shut += (w * Math.max(0, h - d)) / reach; w *= 0.62;
  }
  return Math.max(0.3, 1 - shut * 0.95);
}
