// What the city's builder (city.ts) knows that the simulation reads: a block's front doors, what
// stands on its pavement and what is parked in its dock yard. Working these out runs the builder (a
// probe build), so the scene passes them in from city.ts and the simulation never imports the
// builder. The journey's driver takes them as a Journey option (journey.ts JourneyOptions), which
// tests give only where they want the driver to use the doors. Street life reads them through
// setStreetProbes, which the scene sets before the first journey and tests that step the crowd set
// as the scene does.
import type { CityPlan } from "./cityplan.ts";
import type { KerbDoor } from "./doors.ts";

// What a pavement obstacle is, for the street life that uses it (vignettes.ts): 0 anything else.
export const PK = { hydrant: 1, trash: 2, bench: 3, mailbox: 4, news: 5, meter: 6, shelter: 7, rack: 8, lamp: 9, tree: 10 } as const;
export interface PavementObstacle { x: number; z: number; r: number; kind?: number }   // kind: PK

export interface StreetProbes {
  doors(plan: CityPlan, bx: number, bz: number): (KerbDoor | null)[];   // by the block's side (city.ts kerbDoors)
  pavement(plan: CityPlan, bx: number, bz: number): PavementObstacle[];   // round the block (city.ts pavementObstacles)
}
// The driver's: the street's, and the vehicles parked in a dock's yard as axis-aligned boxes
// (city.ts parkedObstacles), for its walks there to go round.
export interface DriverProbes extends StreetProbes {
  parked(plan: CityPlan, bx: number, bz: number): { x: number; z: number; hx: number; hz: number }[];
}
const PROBES: { set: StreetProbes | null } = { set: null };
export function setStreetProbes(probes: StreetProbes | null) { PROBES.set = probes; }

// A block's front doors by side, and what stands on its pavement, or none when the probes are unset.
export function cityDoors(plan: CityPlan, bx: number, bz: number): (KerbDoor | null)[] { return PROBES.set?.doors(plan, bx, bz) ?? []; }
export function cityPavement(plan: CityPlan, bx: number, bz: number): PavementObstacle[] { return PROBES.set?.pavement(plan, bx, bz) ?? []; }
