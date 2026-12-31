// What the city's builder (city.ts) knows that the simulation reads: a block's front doors, what
// stands on its pavement and what is parked in its dock yard. Working these out runs the builder (a
// probe build), so the scene passes them in from city.ts and the simulation never imports the
// builder. The journey's driver takes them as a Journey option (journey.ts JourneyOptions), which
// tests give only where they want the driver to use the doors. The vignettes take the street
// probes through the crowd's constructor (crowd.ts Crowd), which tests that step the crowd give as
// the scene does.
import type { CityPlan } from "./cityplan.ts";
import type { KerbDoor } from "./doors.ts";

// What a pavement obstacle is, for the street life that uses it (vignettes.ts): 0 anything else.
export const PK = { hydrant: 1, trash: 2, bench: 3, mailbox: 4, news: 5, meter: 6, shelter: 7, rack: 8, lamp: 9, tree: 10 } as const;
export interface PavementObstacle { x: number; z: number; r: number; kind?: number }   // kind: PK

export interface StreetProbes {
  doors(plan: CityPlan, bx: number, bz: number): (KerbDoor | null)[];   // This gives the block's doors by side (city.ts kerbDoors).
  pavement(plan: CityPlan, bx: number, bz: number): PavementObstacle[];   // This gives what stands round the block (city.ts pavementObstacles).
}
// The driver's probes add the vehicles parked in a dock's yard as axis-aligned boxes (city.ts
// parkedObstacles), which its walks there go round.
export interface DriverProbes extends StreetProbes {
  parked(plan: CityPlan, bx: number, bz: number): { x: number; z: number; hx: number; hz: number }[];
  // Otherwise's walls that the driver can walk up (city-surreal/surreal-climb.ts climbWall).
  climb?(plan: CityPlan, bx: number, bz: number, side: number, a: number): number | null;
}
// These return a block's front doors by side and what stands on its pavement, or none without probes.
export function cityDoors(P: StreetProbes | null, plan: CityPlan, bx: number, bz: number): (KerbDoor | null)[] { return P?.doors(plan, bx, bz) ?? []; }
export function cityPavement(P: StreetProbes | null, plan: CityPlan, bx: number, bz: number): PavementObstacle[] { return P?.pavement(plan, bx, bz) ?? []; }
