// The drawing of a ship's shape (ship.ts): smooth sheets laid over the sections of its hull (ship-hulls.ts), and the mesh whose
// parts move. All of it is in the truck's frame: x forward, y up from the ground its wheels stand on, z to its right.
import * as THREE from "three@0.187.0";
import { Batch } from "../geom.ts";
import type { BatchModel } from "../geom.ts";
import { SHIP_RIDGE, hullAt, shipBelly } from "./ship-hulls.ts";
import type { SHIP_P3, ShipForm } from "./ship-hulls.ts";
import { PO_LOOK } from "./scifi-palette.ts";

// A ship is Ryder's white and red, and the rest of it is the town's metal: SHIP_TRIM its bright fittings, SHIP_PALE the pale ones, SHIP_LINING the hold's
// walls and SHIP_DECK its floor.
export const SHIP_WHITE = 0xf4f4f0, SHIP_RED = 0xce1126, SHIP_LINING = PO_LOOK.metal, SHIP_DECK = PO_LOOK.c.iron, SHIP_DARK = PO_LOOK.hullDark, SHIP_TRIM = PO_LOOK.c.steel, SHIP_PALE = PO_LOOK.c.white, SHIP_STEEL = PO_LOOK.metal, SHIP_COLD = 0x6fc4ee, SHIP_AMBER = 0xffb84a, SHIP_WELL = 0x1a1c24;
export const shipSteps = (a: number, b: number, n: number) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);

// A smooth sheet over a grid of points, facing the side from which its rows run up and its columns run
// right, or the other side with `flip`. `color` paints the cell after row i and column j.
export function shipSheet(b: Batch, G: SHIP_P3[][], color: (i: number, j: number) => number, flip = false) {
  const R = G.length, C = G[0].length, N = G.map((r) => r.map(() => new THREE.Vector3())), a = new THREE.Vector3(), c = new THREE.Vector3(), pos: number[] = [], nrm: number[] = [], col: number[] = [], hue = new THREE.Color();
  const tris = (i: number, j: number): [number, number][] => { const q: [number, number][] = [[i, j], [i, j + 1], [i + 1, j + 1], [i, j], [i + 1, j + 1], [i + 1, j]]; return flip ? q.reverse() : q; };
  for (let i = 0; i + 1 < R; i++) for (let j = 0; j + 1 < C; j++) for (let t = 0, q = tris(i, j); t < 6; t += 3) {
    const [p0, p1, p2] = [0, 1, 2].map((k) => G[q[t + k][0]][q[t + k][1]]);
    a.set(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]); c.set(p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]); a.cross(c);
    for (let k = 0; k < 3; k++) N[q[t + k][0]][q[t + k][1]].add(a);
  }
  N.forEach((r, i) => r.forEach((n, j) => { if (Math.abs(G[i][j][2]) < 1e-6) n.z = 0; n.normalize(); }));   // (the two halves of the hull meet smoothly)
  for (let i = 0; i + 1 < R; i++) for (let j = 0; j + 1 < C; j++) { hue.setHex(color(i, j)); for (const [r, s] of tris(i, j)) { pos.push(...G[r][s]); nrm.push(N[r][s].x, N[r][s].y, N[r][s].z); col.push(hue.r, hue.g, hue.b); } }
  b.stamp({ pos: new Float32Array(pos), nrm: new Float32Array(nrm), col: new Float32Array(col), aux: null, count: pos.length / 3 }, 0, 0, 0, 0);
}
// A piece of the hull's skin over the stations `xs`, from k0 to k1 round it at each, `out` metres off it.
export function shipSkin(b: Batch, F: ShipForm, xs: number[], k0: (x: number) => number, k1: (x: number) => number, n: number, side: number, out: number, color: (i: number, j: number) => number, inside = false) {
  shipSheet(b, xs.map((x) => shipSteps(k0(x), k1(x), n).map((k) => hullAt(F, x, k, side, out))), color, side > 0 !== inside);
}
// A shape turned about a line along x, by [x, radius] pairs from its front back. `wall`: it is cut off flat that far from
// the middle, on its own side.
export function shipTurned(b: Batch, y: number, z: number, prof: [number, number][], color: (i: number) => number, seg = 14, wall = -Infinity) {
  const s = z < 0 ? -1 : 1;
  shipSheet(b, prof.map(([x, r]) => shipSteps(0, 2 * Math.PI, seg).map((a) => [x, y + r * Math.cos(a), s * Math.max(wall, s * z + s * r * Math.sin(a))] as SHIP_P3)), (i) => color(i), true);
}
// A band round a line up y, from radius r0 to r1 and height y0 to y1.
export function shipBand(b: Batch, x: number, y0: number, y1: number, r0: number, r1: number, color: number, seg = 18) {
  shipSheet(b, ([[r0, y0], [r1, y0], [r1, y1], [r0, y1], [r0, y0]] as const).map(([r, y]) => shipSteps(0, 2 * Math.PI, seg).map((a) => [x + r * Math.cos(a), y, r * Math.sin(a)] as SHIP_P3)), () => color, true);
}
// The two flat ends of a length of hull with no nose: at x, facing back (dir -1) or forward (1).
export function shipCap(b: Batch, F: ShipForm, x: number, dir: number, color: (j: number) => number) {
  const mid = (shipBelly(F, x) + F.roof) / 2;
  for (const s of [1, -1]) shipSheet(b, [shipSteps(0, SHIP_RIDGE, SHIP_RIDGE).map((k) => hullAt(F, x, k, s)), shipSteps(0, SHIP_RIDGE, SHIP_RIDGE).map(() => [x, mid, 0] as SHIP_P3)], (_, j) => color(j), s * dir > 0);
}

// All that moves on a ship is in one mesh a material (ShipRig), whose points are worked out afresh for a part that
// has moved. Each such mesh is one draw, and takes no program of its own.
export interface ShipPart { at: number; n: number; m: THREE.Matrix4; pos: Float32Array; nrm: Float32Array }
export class ShipRig {
  private b = new Batch();
  private parts: ShipPart[] = [];
  private n = 0;
  mesh!: THREE.Mesh;
  add(draw: (b: Batch) => void): ShipPart {
    draw(this.b);
    const t = this.b.take(), p = { at: this.n, n: t.count, m: new THREE.Matrix4().makeScale(0, 0, 0), pos: t.pos, nrm: t.nrm };
    this.models.push(t); this.parts.push(p); this.n += t.count;
    return p;
  }
  private models: BatchModel[] = [];
  done(material: THREE.Material) {
    for (const m of this.models) this.b.stamp(m, 0, 0, 0, 0);
    this.models = [];
    this.mesh = this.b.build(material)!; this.mesh.frustumCulled = false;
    for (const p of this.parts) this.write(p);   // (all of it is in the draw until the first is put somewhere, so that a sample of it is a real draw: longday.ts readyItems)
    return this.mesh;
  }
  private range() {
    let i = this.parts.length;
    while (i > 0 && this.parts[i - 1].m.equals(SHIP_NOWHERE)) i--;
    this.mesh.geometry.setDrawRange(0, i ? this.parts[i - 1].at + this.parts[i - 1].n : 0);
  }
  // Put a part where m has it (no size at all hides it).
  // What is hidden after the last part shown is left out of the draw, so a ship adds what it seldom shows last.
  put(p: ShipPart, m: THREE.Matrix4) {
    if (p.m.equals(m)) return;
    const turned = p.m.equals(SHIP_NOWHERE) !== m.equals(SHIP_NOWHERE);
    p.m.copy(m); this.write(p);
    if (turned) this.range();
  }
  hide(p: ShipPart) { this.put(p, SHIP_NOWHERE); }
  write(p: ShipPart) {
    const g = this.mesh.geometry, P = g.attributes.position as THREE.BufferAttribute, N = g.attributes.normal as THREE.BufferAttribute, v = this.v, f = this.f.getNormalMatrix(p.m);
    for (let i = 0; i < p.n; i++) {
      v.fromArray(p.pos, i * 3).applyMatrix4(p.m); P.setXYZ(p.at + i, v.x, v.y, v.z);
      v.fromArray(p.nrm, i * 3).applyMatrix3(f).normalize(); N.setXYZ(p.at + i, v.x, v.y, v.z);
    }
    P.needsUpdate = N.needsUpdate = true;
  }
  private v = new THREE.Vector3(); private f = new THREE.Matrix3();
}
const SHIP_NOWHERE = new THREE.Matrix4().makeScale(0, 0, 0);
