// The simulation's fixed step and the dwell's timeline, which the journey (journey.ts), the chore
// planner (chores.ts), the roads and the street life all read. They live apart from journey.ts so
// that those modules can read them without importing it.

export const SIM_DT = 0.1;              // the fixed simulation step
// Dwell timeline: park, then the driver's chores (chores.ts: exit, load, close, enter for a
// normal stop; exit, walk, enter for a swap), then startup. The ledger changes halfway through
// the load group; a swap hands over to the new truck at startup.
export const DWELL = { park: 3, exit: 4.4, enter: 5.0, startup: 1.5 };   // (exit, enter: crew.ts climb, the door opened and shut by hand and the steps taken one at a time)
// When the driver works the two trucks' switches at a swap. The old truck's engine and then its
// headlights go off this many seconds into park, before the climb down. The new truck's engine and
// then its headlights come on this many seconds into startup, once the driver is in its seat.
export const SWAP_SWITCH = { engineOff: 1.4, lightsOff: 2.2, engineOn: 0.3, lightsOn: 0.9 };
