// What the surreal town's two squares of strange geometry share (tools/view/svxinout.ts and svxsizes.ts): rows of ordinary houses, paving, flat shadows, the truck on a
// path of its own and a camera that goes smoothly from one place to the next.
import * as THREE from "three@0.187.0";
import type { Building } from "../../src/streetbuild.ts";
import type { ViewCtx } from "./subject.ts";
import { Batch } from "../../src/geom.ts";
import { hash2, mulberry32 } from "../../src/rng.ts";
import { drawDesign } from "../../src/streetbuild.ts";
import { ENTRY } from "../../src/streetdoors.ts";
import { Truck, TruckKit } from "../../src/truck.ts";
import { truckExtents } from "../../src/truckspec.ts";
import { SVGR_CAST, SvgrShade, svgrPaved } from "./svground.ts";

export type SvxkP = [number, number, number];
const SVXK_WALLS: Record<string, number> = { r: 0x8d6a5e, w: 0xb0a898, p: 0xcfc4ac, b: 0x7f8a94, o: 0xb59a68, u: 0x63504a };
const SVXK_DOORS = [0x26362f, 0x5a2a28, 0x2f333a], SVXK_ROOFS = [0x43484f, 0x4b5057, 0x3e4147], SVXK_CHALK = 0xe0d9c8;

// ---- The houses ----
export type SvxkLot = [type: string, wall: string, floors: number, w: number];
export type SvxkEnd = Building["flank"][0];
let SVXK_N = 0;   // (counts the houses drawn, so that each has a look of its own)
export const svxkReset = () => { SVXK_N = 0; };
// (With `alike` every house of the row has the look of that number.) Draws lots side by side from the point (x, z). `turn` is the row's: at 0 it runs towards +x and faces -z, and at a quarter turn it runs towards -z and faces -x.
export function svxkRow(s: Batch, x: number, z: number, turn: number, lots: SvxkLot[], ends: [SvxkEnd, SvxkEnd], d = 9.6, alike?: number) {
  const c = Math.cos(turn), n = Math.sin(turn), f = { ox: x - c * 9 - n * 18, oz: z + n * 9 - c * 18, rot: turn }; let a = 0;
  lots.forEach(([type, wall, floors, w], i) => {
    const m = s.mark(), h = (q: number) => alike === undefined ? hash2(++SVXK_N, i, 7, q) : hash2(alike, 1, 7, q), a0 = a, a1 = a + w; a = a1;
    const corner = type === "cornerterrace", flank: Building["flank"] = [i ? "party" : ends[0], i < lots.length - 1 ? "party" : ends[1]], street = flank.indexOf("street"), model = Math.floor(h(2) * 1000);
    const b: Building = { side: 0, a0, a1, n0: 0, d: corner ? 10.2 : d, type, year: 1910, floors, model, mat: wall === "r" || wall === "u" ? "brick" : "stucco", wall: SVXK_WALLS[wall], trim: SVXK_CHALK, accent: SVXK_DOORS[Math.floor(h(3) * 3)], roof: SVXK_ROOFS[Math.floor(h(4) * 3)],
      door: corner ? (street === 1 ? a0 + 1.65 : a1 - 1.65) : h(1) < 0.5 ? a0 + w * 0.25 : a1 - w * 0.25, flank, shop: 0, done: type === "backrow" ? ["far"] : [], entry: type === "backrow" ? undefined : [ENTRY.recess, 3, 2, 0.7] };
    drawDesign(b, new Batch(), s, mulberry32(model)); s.transformFrom(m, f);
  });
}

// ---- The ground ----
// Level paving as svgrPaved lays it, cut into pieces of at most 40 m.
export function svxkPave(rects: number[][], size: number, tex: THREE.Texture, color: number): THREE.Mesh {
  const out: number[][] = [];
  for (const [x0, z0, x1, z1, ...rest] of rects) { const n = Math.ceil((x1 - x0) / 40), m = Math.ceil((z1 - z0) / 40); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) out.push([x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * j / m, x0 + (x1 - x0) * (i + 1) / n, z0 + (z1 - z0) * (j + 1) / m, ...rest]); }
  return svgrPaved(out, size, tex, color);
}
// Shadows on one level floor.
export class SvxkShade extends SvgrShade {
  private flat: number[] = [];
  constructor(private readonly y: number) { super(); }
  override cast(P: number[][]) { const f = P.map(([x, y, z]) => [x + SVGR_CAST[0] * y, z + SVGR_CAST[1] * y]); for (let k = 1; k + 1 < f.length; k++) for (const q of [f[0], f[k], f[k + 1]]) this.flat.push(q[0], this.y + 0.015, q[1]); }
  override build(mat: THREE.Material): THREE.Mesh[] {
    if (!this.flat.length) return []; const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(this.flat, 3)); const m = new THREE.Mesh(g, mat); m.renderOrder = 1; return [m];
  }
}

// ---- The truck ----
// A place on a path: where the rear axle is, the heading (as Truck.heading: 0 towards +x and growing towards -z) and how sharply it turns to the left (1/m).
export interface SvxkAt { x: number; z: number; yaw: number; bend: number }
// A path of straights and bends: it starts at (x, z), and each leg is a length and the angle it turns through to the left (rad).
export function svxkPath(x: number, z: number, yaw: number, legs: [len: number, turn: number][]): (d: number) => SvxkAt {
  return (d) => {
    let X = x, Z = z, Y = yaw, left = d;
    for (let i = 0; i < legs.length; i++) {
      const [len, turn] = legs[i], last = i === legs.length - 1, u = last || left < len ? left : len, k = turn / len;
      if (Math.abs(k) < 1e-9) { X += Math.cos(Y) * u; Z -= Math.sin(Y) * u; } else { const Y1 = Y + k * u; X += (Math.sin(Y1) - Math.sin(Y)) / k; Z += (Math.cos(Y1) - Math.cos(Y)) / k; Y = Y1; }
      left -= u; if (last || left <= 0) return { x: X, z: Z, yaw: Y, bend: k };
    }
    return { x: X, z: Z, yaw: Y, bend: 0 };
  };
}
export function svxkTruck(ctx: ViewCtx) {
  const kit = new TruckKit(), truck = new Truck(kit, "box16"), E = truckExtents("box16"), under = new Batch();
  under.boxTop((E.front + E.rear) / 2, 0.03, 0, E.front - E.rear, 0.02, 2.4, 0x2e3033); truck.root.add(under.build(ctx.mats.solid)!);
  return { root: truck.root, pose(p: SvxkAt, gone: number, v: number, t: number, night: number) { kit.paintLiveries(); truck.setPose(p.x, p.z, p.yaw); truck.steer = Math.atan(p.bend * 4); truck.distance = gone; truck.speed = v; truck.headlights = night > 0; truck.update(0, t); } };
}

// ---- The camera ----
// Values that pass through each key [time, ...values] without a jump in speed, and are still at the first and the last.
export function svxkKeys(keys: number[][], t: number): number[] {
  const n = keys.length; if (t <= keys[0][0]) return keys[0].slice(1); if (t >= keys[n - 1][0]) return keys[n - 1].slice(1);
  let i = 0; while (t > keys[i + 1][0]) i++;
  const a = keys[i], b = keys[i + 1], h = b[0] - a[0], u = (t - a[0]) / h, slope = (k: number, j: number) => {
    if (k === 0 || k === n - 1) return 0;
    const p = keys[k - 1], q = keys[k], r = keys[k + 1], s0 = (q[j] - p[j]) / (q[0] - p[0]), s1 = (r[j] - q[j]) / (r[0] - q[0]);
    return s0 * s1 <= 0 ? 0 : 2 * s0 * s1 / (s0 + s1);   // (the harmonic mean, which never overshoots a key)
  };
  return a.slice(1).map((v, j0) => { const j = j0 + 1, u2 = u * u, u3 = u2 * u; return v * (2 * u3 - 3 * u2 + 1) + b[j] * (3 * u2 - 2 * u3) + h * (slope(i, j) * (u3 - 2 * u2 + u) + slope(i + 1, j) * (u3 - u2)); });
}
// The triangles and the draws of the last frame, logged as the highest so far each time they rise by a twentieth.
export function svxkCount(ctx: ViewCtx, name: string): () => void {
  let tris = 0, calls = 0; return () => { const r = ctx.renderer.info.render; if (r.triangles > tris * 1.05 || r.calls > calls * 1.05) { tris = Math.max(tris, r.triangles); calls = Math.max(calls, r.calls); ctx.sys.log(`${name}: at most ${calls} draws and ${tris} triangles in a frame so far`); } };
}
