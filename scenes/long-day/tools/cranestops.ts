// Whether a sky crane has room at a tube stop in Overpost (src/crewcrane.ts). Its sled is broader over a walkway than a
// ship's tube is, so it needs more of the air there. A stop has room where the sled's hull, the arch that carries
// a load out past its tail, and the load on its way down the beam and in at the door touch none of the triangles that the
// town's tiles draw. tools/overposttown.ts asks this of each stand it might give to a crane, and test/airclear.ts plays trips to them.
import * as THREE from "three@0.187.0";
import { cityBatches, kerbDoors } from "../src/city.ts";
import type { CityPlan } from "../src/cityplan.ts";
import { CARGO } from "../src/cargo.ts";
import { CARGO_MODELS } from "../src/cargomodels.ts";
import { doorMouth } from "../src/chores.ts";
import { shipLayout } from "../src/truckspec.ts";
import { CRANE, craneAt, craneChores } from "../src/crewcrane.ts";
import type { CranePlan } from "../src/crewcrane.ts";
import { SHIP_SPECS } from "../src/city-scifi/ship-specs.ts";
import { HOVER, TUBE_SIDE, kerbLaneOf } from "../src/flight.ts";
import { BLOCK } from "../src/grid.ts";
import type { FlownStand } from "./flownstands.ts";

export type AirPart = [string, number, number, number, number, number, number, number?];   // what it is, and its box in the truck's frame: x0, y0, z0, x1, y1, z1, turned by a yaw about its middle
export interface AirPose { x: number; y: number; z: number; h: number }   // a truck's rear axle in the world, and its heading

// The triangles that the town draws near a truck, in the truck's frame.
export function airTriangles(plan: CityPlan, p: AirPose): number[][] {
  const c = Math.cos(p.h), s = -Math.sin(p.h), out: number[][] = [];
  for (let cx = Math.floor((p.x - 26) / BLOCK); cx <= Math.floor((p.x + 26) / BLOCK); cx++) for (let cz = Math.floor((p.z - 26) / BLOCK); cz <= Math.floor((p.z + 26) / BLOCK); cz++) {
    const B = cityBatches(plan, cx, cz, null) as any;
    for (const part of [B.ground, B.solid]) {
      const P = part.view().pos, n = part.mark() * 3;
      for (let i = 0; i < n; i += 9) {
        const q: number[] = [];
        for (let v = 0; v < 9; v += 3) { const wx = P[i + v] + cx * BLOCK - p.x, wz = P[i + v + 2] + cz * BLOCK - p.z; q.push(wx * c + wz * s, P[i + v + 1] - p.y, wx * -s + wz * c); }
        if (Math.max(q[0], q[3], q[6]) > -18 && Math.min(q[0], q[3], q[6]) < 12 && Math.max(q[2], q[5], q[8]) > -3 && Math.min(q[2], q[5], q[8]) < 9 && Math.max(q[1], q[4], q[7]) > -9 && Math.min(q[1], q[4], q[7]) < 6) out.push(q);
      }
    }
  }
  return out;
}
const airTri = new THREE.Triangle(), airBox = new THREE.Box3();
// The first of the triangles that a part touches, or null.
export function airHit(tris: readonly number[][], [, x0, y0, z0, x1, y1, z1, yaw = 0]: AirPart): number[] | null {
  airBox.min.set(x0, y0, z0); airBox.max.set(x1, y1, z1);
  const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, near = Math.hypot(x1 - x0, z1 - z0) / 2, co = Math.cos(yaw), si = Math.sin(yaw);
  for (const w of tris) {
    if (Math.max(w[1], w[4], w[7]) < y0 || Math.min(w[1], w[4], w[7]) > y1 || Math.max(w[0], w[3], w[6]) < mx - near || Math.min(w[0], w[3], w[6]) > mx + near || Math.max(w[2], w[5], w[8]) < mz - near || Math.min(w[2], w[5], w[8]) > mz + near) continue;
    const q = yaw ? w.map((v, i) => { const k = i - i % 3, X = w[k] - mx, Z = w[k + 2] - mz; return i % 3 === 0 ? mx + X * co - Z * si : i % 3 === 2 ? mz + X * si + Z * co : v; }) : w;
    airTri.a.set(q[0], q[1], q[2]); airTri.b.set(q[3], q[4], q[5]); airTri.c.set(q[6], q[7], q[8]);
    if (airBox.intersectsTriangle(airTri)) return w;
  }
  return null;
}

export const SLED_HULL: AirPart[] = [["the sled's deck", -2.75, 0.15, -1.5, 5.4, 1.32, 1.5], ["the sled's pod", 5.4, 0.6, -2.02, 8.65, 3.8, 2.02]];
// A crane's arch and loads at a time of its plan. (A load is left out once it is in the doorway, which it may touch.)
export function craneParts(C: CranePlan, t: number, doorZ: number): AirPart[] {
  const N = craneAt(C, t), out: AirPart[] = [], S = C.size;
  for (const q of N.loads) {
    const hz = (Math.abs(Math.sin(q.yaw)) * S[0] + Math.abs(Math.cos(q.yaw)) * S[2]) / 2;
    if (q.z + hz < doorZ - 0.1) out.push(["the crane's load", q.x - S[0] / 2, Math.max(q.y, C.deck + 0.12), q.z - S[2] / 2, q.x + S[0] / 2, q.y + S[1], q.z + S[2] / 2, q.yaw]);
  }
  if (N.arch.up > 0.05) out.push(["the crane's arch", N.arch.head - 0.5, C.floor + CRANE.up * N.arch.up - 0.3, -1.55, N.arch.x + 0.25, C.floor + CRANE.up * N.arch.up + 0.4, 1.55]);
  return out;
}

// A box ship's hull and, wider, its engines and folded wings, each with 10 cm round it.
const BOX_HULL = SHIP_SPECS.box26.hulls[0];
export const BOX_SHIP: AirPart[] = [["the hull", BOX_HULL.tail - 0.1, BOX_HULL.belly - 0.1, -BOX_HULL.side - 0.1, BOX_HULL.nose1 + 0.1, BOX_HULL.roof + 0.1, BOX_HULL.side + 0.1], ["the engines", SHIP_SPECS.box26.engine!.x0 - 0.1, SHIP_SPECS.box26.engine!.y - SHIP_SPECS.box26.engine!.r - 0.1, -2.05, SHIP_SPECS.box26.engine!.x1 + 0.1, SHIP_SPECS.box26.wing!.y + 0.3, 2.05]];
// Whether a box ship hovering at a stand touches anything.
export function shipBlocked(plan: CityPlan, s: FlownStand): boolean { const tris = airTriangles(plan, standPose(plan, s)); return BOX_SHIP.some((h) => airHit(tris, h)); }
// Where a truck's rear axle is at a tube stop's stand.
export function standPose(plan: CityPlan, s: FlownStand): AirPose {
  const T = plan.flown!, G = plan.graph, e = G.facePt(s.d, s.after, 0), q = G.facePt(s.d, s.after, kerbLaneOf(true) + TUBE_SIDE - Math.abs(G.toStreet(s.d >> 1, e.x, e.z)[1]));   // (as far from the street's middle as the ship is)
  return { x: q.x, z: q.z, h: q.h, y: T.lanes + T.levels[s.block] + HOVER };
}
// What is in a crane's way at a stand, or null where it has room. (A pickup is a drop played backwards, and is in the same way.)
export function craneBlocked(plan: CityPlan, s: FlownStand): string | null {
  const B = plan.graph.blocks[s.block], D = kerbDoors(plan, B.kx, B.kz)[B.sides.indexOf(s.d)];
  if (!D) return "no door";
  const p = standPose(plan, s), tris = airTriangles(plan, p), c = Math.cos(p.h), sn = -Math.sin(p.h), L = shipLayout("flatbed");
  for (const h of SLED_HULL) if (airHit(tris, h)) return h[0];
  for (const cargo of CARGO.filter((q) => q.handling === "flatbed" && q.from.some((f) => f.startsWith("po")))) {
    const { out, deep } = doorMouth(D, cargo.id), wx = D.x + D.nx * out - p.x, wz = D.z + D.nz * out - p.z, door = { x: wx * c + wz * sn, z: wx * -sn + wz * c };
    const size = CARGO_MODELS[cargo.id].size, C = craneChores(L, false, [[L.bedFront - size[0] / 2, L.floor, 0]], size,   // (the foremost load there can be: the arch goes over the whole bed for it)
      door, deep, "crate" as any)[0].fly!.crane!.plan;
    for (let t = 0; t < C.long; t += 0.1) for (const q of craneParts(C, t, door.z)) if (airHit(tris, q)) return q[0];
  }
  return null;
}
