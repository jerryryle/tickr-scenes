// Kneadham's vehicles: clay models (clay.ts) as the traffic's rigs (whimsyvehicles.ts WhimsyRig). Each has a body and two
// axles, and an axle's two wheels turn as one part.
import { clayFacts, clayModel } from "../clay.ts";
import type { Batch } from "../geom.ts";
import { rigKind } from "../vehiclekinds.ts";
import { rigAxles } from "../whimsyvehicles.ts";
import type { WhimsyRig } from "../whimsyvehicles.ts";

// Each kind's model, whose nose points along +z: a rig's points along +x.
const PUTTY_MODELS: Record<string, string> = { kdBeetle: "carBeetle", kdSaloon: "carSaloon", kdBun: "carBun", kdVan: "carVan", kdPickup: "carPickup", kdSnail: "carSnail", kdBus: "busCoil", kdLorry: "lorrySlip", kdCone: "iceCream" };
const PUTTY_M = 5;   // m to a model's unit
let puttyRigsMade: WhimsyRig[] | null = null;
export function puttyRigs(): WhimsyRig[] {
  return puttyRigsMade ??= Object.entries(PUTTY_MODELS).map(([id, model]) => {
    const P = clayFacts(model).parts!, [fl, fr, rl, rr] = [P.wheelFL, P.wheelFR, P.wheelRL, P.wheelRR];
    const body = (b: Batch) => b.stamp(clayModel(model, 0, Math.PI / 2), 0, 0, 0, 0);
    const axle = (l: number[], r: number[], a: string, c: string) => (b: Batch) => {
      b.stamp(clayModel(`${model}.${a}`, 0, Math.PI / 2), 0, 0, -l[0] * PUTTY_M, 0); b.stamp(clayModel(`${model}.${c}`, 0, Math.PI / 2), 0, 0, -r[0] * PUTTY_M, 0);
    };
    return { ...rigKind(id), parts: [body, axle(fl, fr, "wheelFL", "wheelFR"), axle(rl, rr, "wheelRL", "wheelRR")], pose: rigAxles(fl[2] * PUTTY_M, fl[1] * PUTTY_M, rl[2] * PUTTY_M, rl[1] * PUTTY_M, 0.03, 7) };
  });
}
