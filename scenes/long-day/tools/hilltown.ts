// What the tools and tests know about a hill town (docs/long-day-cities.md, "Hill towns"): its limits, the
// ground its buildings cover, its lots and stops, and how its height field is read along a wall. A hill
// town's files are edited by hand, and test/hilltowns.ts checks them.
import type { CityPlan } from "../src/cityplan.ts";
import type { CityGraph, CBlock } from "../src/citygraph.ts";
import { lotFace } from "../src/cityfile.ts";
import type { Ground } from "../src/ground.ts";
import type { Recipe } from "../src/contents.ts";
import { facilityAt, RENTAL_LOTS } from "../src/facilities.ts";
import { CLASS_MODELS, deliverableBlocks, stopGoals } from "../src/journey.ts";
import type { GoalClass } from "../src/journey.ts";
import type { DriverProbes } from "../src/cityprobes.ts";
import type { TruckModel } from "../src/truckspec.ts";
import { FOOTING_MIN, kerbDoors, LOT_BUILDINGS, parkedObstacles, pavementObstacles } from "../src/city.ts";
import { frontRect } from "../src/citykit.ts";
import { frameApply } from "../src/placed.ts";

export const HILL_PEAK = 70;     // every junction stays at or under this (m); the blimp flies over it (ambient.ts)
export const HILL_GRADE = 0.25;  // the steepest grade a street may have (ground.ts maxRise)
// The ground along a building's walls lies at most WALL_GAP under its base or its footing's (city.ts
// footingOf), and at most BURY_MAX over its base (m).
export const WALL_GAP = FOOTING_MIN, BURY_MAX = 1.2;

// The corners in the world of a building that fronts a street, brought in by `inset` m: one with a history
// (`bldg`) or a rules' building (LOT_BUILDINGS). Null for any other recipe.
export function buildingQuad(r: Recipe, inset = 0): [number, number][] | null {
  if (!r.at || typeof r.side !== "number" || r.side < 0) return null;
  let q = r.rect as number[] | undefined;
  if (r.k === "bldg") { const b = frontRect(r.side, r.a0 as number, r.a1 as number, r.n0 as number, (r.n0 as number) + (r.d as number)); q = [b.x0, b.z0, b.x1, b.z1]; }
  else if (!LOT_BUILDINGS.has(r.k)) return null;
  if (!q) return null;
  const fr = { ox: r.at[0], oz: r.at[1], rot: r.at[2] }, [x0, z0, x1, z1] = [q[0] + inset, q[1] + inset, q[2] - inset, q[3] - inset];
  return ([[x0, z0], [x1, z0], [x1, z1], [x0, z1]] as const).map(([x, z]) => frameApply(fr, x, z) as [number, number]);
}
// A lot of a block whose file lists its lots: along face f from a0 to a1, d deep from the pavement's back.
export interface GroundLot { f: number; a0: number; a1: number; d: number }
// A plan's lots by block id.
export function lotMap(P: CityPlan): Map<number, GroundLot[]> {
  const out = new Map<number, GroundLot[]>();
  for (const B of P.graph.blocks) {
    const own = P.fileLots(B.id);
    if (own?.length) out.set(B.id, own.map((L) => ({ f: lotFace(L), a0: L.a0, a1: L.a1, d: L.depth })));
  }
  return out;
}

// Whether block B stands on a plateau: its junctions, and the far ends of every street at them,
// all at one height (test/hills.ts check 3, test/hilltowns.ts check 2).
export function isPlateau(G: CityGraph, B: CBlock, y: (n: number) => number): boolean {
  const ns = new Set<number>();
  for (const f of B.faces) { const st = G.streets[f >> 1]; for (const n of [st.n0, st.n1]) { ns.add(n); for (const a of G.nodes[n].arms) { ns.add(G.streets[a.street].n0); ns.add(G.streets[a.street].n1); } } }
  return new Set([...ns].map(y)).size === 1;
}
// What the driver knows of a city's blocks as the scene gives it (cityprobes.ts).
export const cityProbes: DriverProbes = { doors: kerbDoors, pavement: pavementObstacles, parked: parkedObstacles };
// The stops a city's blocks offer: each deliverable block's goal class and its goals' faces, by stop
// kind and truck ("kerb <model>", "swap <from> <to>"), and the deliverable and tractor-served keys.
export type StopTable = { keys: string[]; tractor: string[]; goals: Map<string, { cls: GoalClass | null; faces: number[] }> };
const STOP_TRUCKS: TruckModel[] = [...CLASS_MODELS, "tractor"];
export function stopTable(P: CityPlan, probes: DriverProbes, ground: Ground): StopTable {
  const D = deliverableBlocks(P, ground), goals = new Map<string, { cls: GoalClass | null; faces: number[] }>();
  const key = ([x, z]: [number, number]) => `${x},${z}`;
  for (const [kx, kz] of D.keys) {
    for (const m of STOP_TRUCKS) { const r = stopGoals(P, probes, kx, kz, "kerb", m, m, ground); goals.set(`${kx},${kz} kerb ${m}`, { cls: r.cls, faces: r.goals.map((g) => g.d) }); }
    if (RENTAL_LOTS.includes(facilityAt(P, kx, kz))) for (const m of STOP_TRUCKS) for (const n of STOP_TRUCKS) {
      const r = stopGoals(P, probes, kx, kz, "swap", m, n, ground);
      goals.set(`${kx},${kz} swap ${m} ${n}`, { cls: r.cls, faces: r.goals.map((g) => g.d) });
    }
  }
  return { keys: D.keys.map(key), tractor: D.tractor.map(key), goals };
}
// The fractions of the way from (ax, az) to (bx, bz), 0 and 1 among them, at which the segment
// crosses a line of the field's grid or a cell's diagonal. The field is linear between two stops,
// so its lowest and highest points along the segment lie at stops. (test/hilltowns.ts check 4 and test/hills.ts check 11.)
export function fieldStops(g: { x0: number; z0: number; cell: number }, ax: number, az: number, bx: number, bz: number): number[] {
  const u = (ax - g.x0) / g.cell, v = (az - g.z0) / g.cell, du = (bx - ax) / g.cell, dv = (bz - az) / g.cell, ts = [0, 1];
  const cross = (s: number, ds: number) => { if (ds !== 0) for (let k = Math.ceil(Math.min(s, s + ds)); k <= Math.max(s, s + ds); k++) ts.push((k - s) / ds); };
  cross(u, du); cross(v, dv); cross(u - v, du - dv);
  return ts.filter((t) => t >= 0 && t <= 1).sort((a, b) => a - b);
}
