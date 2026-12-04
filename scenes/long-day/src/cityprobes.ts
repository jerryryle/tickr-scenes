// What the city's builder (city.ts) knows that street life reads: a block's front doors and what
// stands on its pavement. Working these out runs the builder (a probe build), so the scene sets the
// probes from city.ts before the first journey, and the vignettes read them here without importing
// the builder. Tests that step the crowd set them as the scene does. (The journey's driver has
// probes of its own for the same facts, journey.ts setDoorProbe, which tests set only where they
// want the driver to use the doors.)
import type { CityPlan } from "./cityplan.ts";
import type { KerbDoor } from "./doors.ts";

// What a pavement obstacle is, for the street life that uses it (vignettes.ts): 0 anything else.
export const PK = { hydrant: 1, trash: 2, bench: 3, mailbox: 4, news: 5, meter: 6, shelter: 7, rack: 8, lamp: 9, tree: 10 } as const;
export interface PavementObstacle { x: number; z: number; r: number; kind?: number }   // kind: PK

export interface StreetProbes {
  doors(plan: CityPlan, bx: number, bz: number): (KerbDoor | null)[];   // by the block's side (city.ts kerbDoors)
  pavement(plan: CityPlan, bx: number, bz: number): PavementObstacle[];   // round the block (city.ts pavementObstacles)
}
const PROBES: { set: StreetProbes | null } = { set: null };
export function setStreetProbes(probes: StreetProbes | null) { PROBES.set = probes; }

// A block's front doors by side, and what stands on its pavement, or none when the probes are unset.
export function cityDoors(plan: CityPlan, bx: number, bz: number): (KerbDoor | null)[] { return PROBES.set?.doors(plan, bx, bz) ?? []; }
export function cityPavement(plan: CityPlan, bx: number, bz: number): PavementObstacle[] { return PROBES.set?.pavement(plan, bx, bz) ?? []; }
