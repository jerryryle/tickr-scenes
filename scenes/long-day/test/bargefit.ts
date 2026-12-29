// Test: the door at the barge's stops (src/crewbarge.ts), for each load a tractor-trailer brings to or takes from a door in Overpost,
// with the door 10 m back, where it is at its stops in the town. The door is shut as the work begins and ends, it never jumps, it is
// open whenever a robot or the clerk is in the doorway, and the clerk is at the tug's nose for as long as the driver signs.
import { CARGO } from "../src/cargo.ts";
import { planChores } from "../src/chores.ts";
import { bargeAt } from "../src/crewbarge.ts";

const BSTEP = 1 / 30, bargeBad = new Map<string, string>();
let bargePosed = 0;
for (const c of CARGO.filter((q) => q.truck === "tractor" && q.from.every((f) => f.startsWith("po")))) for (const kind of ["drop", "pickup"] as const) for (let units = 1; units <= c.units[1]; units++) {
  const door = { x: -10, z: 6, yaw: -Math.PI / 2, half: 0.8, kerb: 4.2 }, ch = planChores("tractor", { kind, site: null, job: 1, cargo: c.id, units, slot: 0 }, null, 0, null, null, door, [], null, [], true, 0, null, null, null, { hover: 0 });
  const P = ch[0].fly!.barge!.plan, once = (k: string, m: string) => { if (!bargeBad.has(kind + k)) bargeBad.set(kind + k, `${c.id} x${units} ${kind}: ${m}`); };
  let was = 0;
  for (let t = 0; t <= P.long; t += BSTEP) {
    const N = bargeAt(P, t), at = `at ${t.toFixed(2)} s of ${P.long.toFixed(2)}`; bargePosed++;
    // (It moves up to 0.2 in a step as the clerk, who is the fastest, comes near it.)
    if (Math.abs(N.door - was) > 0.25) once("door", `the door goes from ${was.toFixed(2)} to ${N.door.toFixed(2)} in a step ${at}`);
    for (const q of [...N.bots, ...(N.clerk ? [N.clerk] : [])]) if (Math.abs(q.x - door.x) < 0.5 && Math.abs(q.z - door.z - 0.5) < 1 && N.door < 0.9) once("through", `something goes through a door ${N.door.toFixed(2)} open ${at}`);
    if (N.sign > 0 && N.sign < 3 && (!N.clerk || Math.abs(N.clerk.x - 9) > 0.05)) once("sign", `the clerk is not at the tug's nose to be signed for ${at}`);
    was = N.door;
  }
  if (was > 0.15) once("shut", `the door is still ${was.toFixed(2)} open at the end`);
}
for (const m of bargeBad.values()) console.log("FAIL", m);
console.log(`${bargePosed} moments of the barge's stops, ${bargeBad.size} failures`);
if (!bargePosed || bargeBad.size) (globalThis as any).process.exit(1);
