// A single stop staged on its own, for working on the crew's chores without a journey around them
// (tools/stage.ts renders it; test/stage.ts checks it): the truck parked at the kerb heading +x at
// the origin, the pavement and a building's front along +z with its door by the truck's back (or
// none), and a stand-in for the Journey that plays the stop's chores (chores.ts planChores) on a
// clock of its own, as the journey's dwell does. Nothing in the scene imports this.
import { CARGO_BY_ID, TRUCK_SLOTS } from "./cargo.ts";
import { bedRearAt, doorMouth, lockFits, planChores, slotFrom } from "./chores.ts";
import type { Chore } from "./chores.ts";
import { CARGO_MODELS } from "./cargomodels.ts";
import { DECK_SIDE, HOVER, RAMP_DOOR, TUBE_DOOR, TUBE_IN } from "./flight.ts";
import { KERB } from "./grid.ts";
import { Journey } from "./journey.ts";
import { DWELL } from "./sim.ts";
import type { Aboard, DwellNow, Stop } from "./journey.ts";
import type { KerbDoor } from "./doors.ts";
import type { DoorWay } from "./doorway.ts";
import { truckLayout } from "./truckspec.ts";
import type { TruckModel } from "./truckspec.ts";
import { oddStop } from "./city-surreal/surreal-stops.ts";
import type { OddStop } from "./city-surreal/surreal-stops.ts";

export interface StageSpec {
  model: TruckModel;
  cargo: string;
  kind: "pickup" | "drop";
  units?: number;              // (default: the most one stop moves of it, at most 8)
  door?: boolean;              // a front door (default), or none (loads staged on the pavement)
  doorAt?: number;             // the door's middle along the truck (truck x; default: 2 m behind its back)
  victorian?: boolean;         // in the Victorian city (tools/stage.ts "vic")
  whimsy?: boolean;            // in the whimsy city (tools/stage.ts "whimsy")
  doorHalf?: number;           // half the doorway's width (default: wide enough for a pallet)
  way?: DoorWay;               // the way in to the door (STAGE_WAYS)
  look?: number;               // its leaves (doors.ts KerbDoor.look)
  ship?: "ramp" | "tube" | "dock";   // a spaceship's stop, by its tail or its tube, or at an airlock (chores.ts ShipStop)
  by?: OddStop;                // one of Otherwise's impossible stops (chores.ts oddChores), at a wall tall enough for it
  dock?: boolean;              // backed up to a loading dock's platform, no kerb or front door
  wider?: number;              // metres more pavement between the kerb and the building (default 0)
}
export interface Stage {
  spec: StageSpec; stop: Stop; chores: Chore[]; kerbDoor: KerbDoor | null;
  kerbZ: number; wallZ: number;   // the kerb's edge and the building's front (world z)
  journey: Journey;               // the stand-in: set `time` (seconds into the dwell) and pass it to Crew.update
  length: number;                 // the dwell's length (s)
  setTime(t: number): void;
}

// The ways in to a door that a stage may have: a stoop, a recess, and a porch with steps.
export const STAGE_WAYS: Record<string, DoorWay> = {
  stoop: { run: 0.93, rise: 0.51, land: 0.35, tread: 0.29, steps: 3, half: 0.75 },
  recess: { run: 1.2, rise: 0, land: 1.2, tread: 0, steps: 0, half: 0.8 },
  porch: { run: 1.98, rise: 0.34, land: 1.7, tread: 0.28, steps: 2, half: 0.8 },
};
// A stage from its words: model cargo kind, then any of "nodoor", "door=x" (the door's middle
// along the truck), "half=x" (half the doorway's width) "wider=x" (that much more pavement), "units=n" (how many are moved),
// "look=n", "dock", "ship=ramp", "ship=tube" or "ship=dock", "by=far", "by=round" or "by=wall" (one of Otherwise's impossible stops), and a way in to the door (STAGE_WAYS).
export function stageSpec(words: string[]): StageSpec {
  const [model, cargo, kind, ...rest] = words as [TruckModel, string, "pickup" | "drop", ...string[]];
  const bad = (why: string) => { throw new Error(`stage "${words.join(" ")}": ${why} (model cargo pickup|drop [nodoor | door=x] [half=x] [wider=x] [units=n])`); };
  if (!model || !cargo || (kind !== "pickup" && kind !== "drop")) bad("needs a model, a cargo and pickup or drop");
  if (!(model in TRUCK_SLOTS)) bad(`no truck model "${model}"`);
  if (!CARGO_BY_ID.has(cargo)) bad(`no cargo "${cargo}"`);
  for (const w of rest) {
    const nums = w.startsWith("door=") || w.startsWith("half=") ? [w.slice(5)] : w.startsWith("units=") || w.startsWith("wider=") ? [w.slice(6)] : w.startsWith("look=") ? [w.slice(5)] : w === "nodoor" || w === "dock" || w === "ship=ramp" || w === "ship=tube" || w === "ship=dock" || (w.startsWith("by=") && oddStop(w.slice(3))) || w in STAGE_WAYS ? [] : null;
    if (!nums || nums.some((n) => n === "" || !Number.isFinite(Number(n)))) bad(`can't read "${w}"`);
  }
  const at = rest.find((w) => w.startsWith("door=")), half = rest.find((w) => w.startsWith("half=")), wider = rest.find((w) => w.startsWith("wider=")), units = rest.find((w) => w.startsWith("units="));
  const look = rest.find((w) => w.startsWith("look=")), way = rest.find((w) => w in STAGE_WAYS);
  return { model, cargo, kind, units: units ? Number(units.slice(6)) : undefined, by: rest.find((w) => w.startsWith("by="))?.slice(3) as OddStop | undefined, ship: rest.includes("ship=dock") ? "dock" : rest.includes("ship=tube") ? "tube" : rest.includes("ship=ramp") ? "ramp" : undefined, way: way ? STAGE_WAYS[way] : undefined, look: look ? Number(look.slice(5)) : undefined, dock: rest.includes("dock"), door: !rest.includes("nodoor"), doorAt: at ? Number(at.slice(5)) : undefined, doorHalf: half ? Number(half.slice(5)) : undefined, wider: wider ? Number(wider.slice(6)) : undefined };
}
export function makeStage(spec: StageSpec): Stage {
  const L = truckLayout(spec.model), c = CARGO_BY_ID.get(spec.cargo)!;
  const units = spec.units ?? Math.min(8, c.units[1]);
  // (The load takes the slot a journey gives it in an empty bed, slotFrom.)
  const slot = slotFrom(L, c.id);
  const stop: Stop = { kind: spec.kind, site: { bx: 0, bz: 0, name: "Stage" } as any, job: 1, cargo: spec.cargo, units, slot, by: spec.by };
  // The kerb a little out from the truck's side, the building's front KERB beyond it, the door
  // in it facing the street (-z).
  // (With no door, an open lot: the building well back, the loads staged on the pavement.)
  const dock = spec.dock || spec.ship === "dock", door = (spec.door ?? true) && !dock, over = spec.ship === "tube", kerbZ = over ? -TUBE_IN : spec.ship ? DECK_SIDE : L.hw + 0.45, wallZ = spec.ship ? kerbZ + 4.2 : kerbZ + KERB + (spec.wider ?? 0) + (door ? spec.way?.run ?? 0 : 9);
  // (Wide enough for a pallet, and for one on the pallet jack to go through flat, as the journey's
  // doors are: journey.ts doorTakes.)
  const pallet = c.handling === "palletJack" ? CARGO_MODELS[c.id]?.size[2] ?? 0 : 0;
  const dx = spec.doorAt ?? (over ? -TUBE_DOOR : spec.ship ? -RAMP_DOOR : L.bedRear - 2), half = spec.doorHalf ?? Math.max(0.8, pallet / 2 + 0.1);
  const kerbDoor: KerbDoor | null = door ? { side: 0, a: 0, n: 0, x: dx, z: wallZ, nx: 0, nz: -1, frame: 0xf2efe8, panel: 0x23365e, half, h: 2.3, plain: false, wide: half > 0.7 && !spec.look, base: over ? -HOVER : 0, kerb: wallZ - kerbZ, way: spec.way, look: spec.look } : null;
  // The bed: this stop's loads aboard for a drop, nothing else.
  const aboard: Aboard[] = spec.kind === "drop" ? [{ job: 1, cargo: c.id, units, slotsPerUnit: c.slots, dest: "0,0", slot }] : [];
  const own = [{ slot, slotsPerUnit: c.slots, units }];
  const before = bedRearAt(L, spec.model, spec.kind === "pickup" ? [] : own), after = bedRearAt(L, spec.model, spec.kind === "pickup" ? own : []);
  // (In the truck's frame, half a metre out from the door, facing it: as the journey has it.)
  const mouth = kerbDoor ? doorMouth(kerbDoor, spec.cargo) : null;
  const doorFrame = kerbDoor && mouth ? { x: kerbDoor.x, z: kerbDoor.z - mouth.out, yaw: -Math.PI / 2, half: mouth.half, kerb: kerbDoor.kerb, deep: mouth.deep, way: kerbDoor.way ?? null } : null;
  const chores = planChores(spec.model, stop, dock ? 3 : null, slot, before, after, doorFrame, [], null, [], true, 0, null, null, null, spec.ship ? { hover: dock ? null : over ? HOVER : 0, lock: dock && lockFits(L, spec.model, stop, slot) } : null);
  const choreStart: number[] = [];
  let s = 0;
  for (const q of chores) { choreStart.push(s); s += q.len; }
  const length = DWELL.park + s + DWELL.startup;
  const st: any = { leaves: !!spec.dock && spec.model === "tractor", mode: "dwell", modeTime: 0, simTime: 0, stops: [stop], aboard, truck: spec.model, city: 0, spare: null, parked: null, s: 0 };
  const j: any = {
    // (The city's clock, for the crew's idle motion: the dwell's time.)
    get clockTime() { return st.simTime; },
    st, frac: 0, country: null, countryU: -1, chores, choreStart, path: null, kerbDoor, stackMode: null, kerbSide: kerbZ,
    plan: { style: { theme: spec.victorian ? { id: "victorian" } : spec.whimsy ? { id: "whimsy" } : undefined } },   // (the city's theme, which the crew dresses for: crew.ts)
    isDockStop: () => dock, dockPlan: () => spec.dock ? {} : null,   // (the crew only ask whether it is a dock, and for its airlock)
    doorlessAhead: () => null, stackAhead: () => null,
    // (The front door and its ramp as the journey has them: FrontDoorFx.)
    get tail() { return Object.getOwnPropertyDescriptor(Journey.prototype, "tail")!.get!.call(this); },
    // (When the see-through spotlight is on, as on the board: tools/stage.ts.)
    get driverSpotOn() { return Object.getOwnPropertyDescriptor(Journey.prototype, "driverSpotOn")!.get!.call(this); },
    get rampTimes() { return Object.getOwnPropertyDescriptor(Journey.prototype, "rampTimes")!.get!.call(this); },
    get doorRamp() { return Object.getOwnPropertyDescriptor(Journey.prototype, "doorRamp")!.get!.call(this); },
    get frontDoorOpen() { return Object.getOwnPropertyDescriptor(Journey.prototype, "frontDoorOpen")!.get!.call(this); },
    get dwellTime() { return st.modeTime; },
    dwellPhase(): DwellNow {
      const t = st.modeTime;
      if (t < DWELL.park || !chores.length) return { phase: "park", t, len: DWELL.park, chore: null, ct: 0 };
      const tc = t - DWELL.park, n = chores.length, end = choreStart[n - 1] + chores[n - 1].len;
      if (tc >= end) return { phase: "startup", t: tc - end, len: DWELL.startup, chore: null, ct: 0 };
      let i = 0;
      while (i < n - 1 && choreStart[i + 1] <= tc) i++;
      const q = chores[i];
      let g0 = i, g1 = i;
      while (g0 > 0 && chores[g0 - 1].group === q.group) g0--;
      while (g1 < n - 1 && chores[g1 + 1].group === q.group) g1++;
      return { phase: q.group, t: tc - choreStart[g0], len: choreStart[g1] + chores[g1].len - choreStart[g0], chore: q, ct: tc - choreStart[i] };
    },
  };
  return { spec, stop, chores, kerbDoor, kerbZ, wallZ, journey: j as Journey, length, setTime(t: number) { st.modeTime = t; st.simTime = t; } };
}
