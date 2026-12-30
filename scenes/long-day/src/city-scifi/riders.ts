// The riders of the people tubes and what goes through the freight pipes, as rigs (whimsyvehicles.ts WhimsyRig). Who is
// where is in tubes.ts, and the parts are a design, in src_world/designs/scifi/scifi-movers.ts.
//   ptReader:  a commuter with a lit slate. Some of them travel upside down and read on.
//   ptWaiter:  one with a helmet and a container, who looks at the time.
//   ptEater:   one with a very large sandwich.
//   ptSleeper: one asleep on his back.
//   ptDog:     a dog. Its stick goes by freight pipe.
//   ptRobot:   an intake robot, a squat steel drum.
//   ptLarge:   a large passenger with a cup of tea, and a queue behind.
//   ptVisitor: a visitor who is three spheres.
import type { VehicleKindSpec } from "../vehiclekinds.ts";
import { PO_LOOK } from "./scifi-palette.ts";
import { scifiMovers } from "./hover.ts";
import { rigAt } from "../whimsyvehicles.ts";
import type { WhimsyRig } from "../whimsyvehicles.ts";

const RIDER_COATS = PO_LOOK.traffic;
const riderKind = (id: string, cap: number, colors = RIDER_COATS): VehicleKindSpec & { colors: number[] } => ({ id, len: 2, width: 1.4, vmax: 0, weight: 0, colors, cap, rig: true });
export const RIDER_KINDS = [
  riderKind("ptReader", 24), riderKind("ptWaiter", 24), riderKind("ptEater", 14), riderKind("ptSleeper", 14, [...PO_LOOK.hulls]), riderKind("ptDog", 14), riderKind("ptRobot", 14),
  riderKind("ptLarge", 10), riderKind("ptVisitor", 10), riderKind("ptParcel", 40), riderKind("ptCapsule", 40), riderKind("ptStick", 12),
];
// Each rider's pose at time t, by `seed`, within the glass whatever the moment (test/tuberiders.ts).
let ridersMade: WhimsyRig[] | null = null;
export function riderRigs(): WhimsyRig[] {
  if (ridersMade) return ridersMade;
  const parts = scifiMovers(), S = Math.sin;
  const rig = (id: string, pose: WhimsyRig["pose"]): WhimsyRig => ({ id, len: 2, width: 1.4, vmax: 0, parts: parts[id], tintAll: true, pose });
  // (Now and then: 0 but for `lasts` seconds in every `every`, when it rises to 1 and falls back.)
  const spell = (t: number, every: number, lasts: number) => { const u = t % every / lasts; return u < 1 ? Math.min(1, 3 * S(Math.PI * u)) : 0; };
  const tumble: WhimsyRig["pose"] = ({ t, seed }, out) => rigAt(out[0], 0, 0.03 * S(t * 9 + seed), 0, 0.5 * S(t * 3 + seed), 0, 0.12 * S(t * 5 + seed));
  return ridersMade = [
    rig("ptReader", ({ t, seed }, out) => { rigAt(out[0], 0, 0, 0); rigAt(out[1], -0.3, 0.26, 0, 0.1 * S(t * 0.8 + seed), 0.2 * S(t * 0.6 + seed), -0.2); rigAt(out[2], -0.22, 0, 0, 0, 0, 0.05 * S(t * 2.3 + seed)); }),
    rig("ptWaiter", ({ t, seed }, out) => { const w = spell(t + seed, 5, 2); rigAt(out[0], 0, 0, 0); rigAt(out[1], -0.3, 0.26, 0, 0.15 * w, 0.35 * S(t * 0.7 + seed) * (1 - w), -0.4 * w); rigAt(out[2], -0.22, 0, 0, 0, 0, -0.35 + 0.75 * w); }),
    rig("ptEater", ({ t, seed }, out) => { const w = spell(t + seed, 3.2, 1.7), chew = 0.03 * S(t * 11) * (1 - w); rigAt(out[0], 0, 0, 0); rigAt(out[1], -0.3, 0.24 + chew, 0, 0, 0, -0.18 * w); rigAt(out[2], -0.24, 0.02, 0, 0, 0, -0.3 + 0.85 * w); }),
    rig("ptSleeper", ({ t, seed }, out) => { const b = S(t * 1.5 + seed), u = (t * 0.32 + seed) % 1, k = Math.min(1, 5 * u, 4 * (1 - u)); rigAt(out[0], 0, 0, 0, 0, 0, 0, 1, 1); rigAt(out[1], -0.6, -0.4 + 0.025 * b, 0); rigAt(out[2], 0.1 + 0.25 * u, 0.12 + 0.5 * u, 0, 0, 0, 0.2 * S(6 * u), Math.max(0.01, k) * (0.6 + 0.4 * u)); }),
    rig("ptDog", ({ t, seed }, out) => { const q = 0.35 * S(t * 0.9 + seed); rigAt(out[0], 0, 0, 0); rigAt(out[1], 0.02, 0.2, 0, 0.1 * S(t * 0.7 + seed), q, 0.06 * S(t * 8)); rigAt(out[2], 0.06, 0.68, 0, 0, q, 0.18 * S(t * 13 + seed)); rigAt(out[3], -0.62, -0.62, 0, 0, 0.6 * S(t * 14 + seed)); }),
    rig("ptRobot", ({ t, seed }, out) => { const w = spell(t + seed, 4, 2.2); rigAt(out[0], 0, 0, 0); rigAt(out[1], 0.34 + 0.2 * w, 0.02, 0).premultiply(out[0]); rigAt(out[2], 0, 0, 0, 0, 0, 0.2 * S(t * 1.7 + seed)).premultiply(out[0]); }),
    rig("ptLarge", ({ t, seed }, out) => { const w = spell(t + seed, 6, 2.4); rigAt(out[0], 0, 0, 0); rigAt(out[1], 0.08, 0.86, 0, 0, 0.3 * S(t * 0.7 + seed) * (1 - w), -0.08 * w); rigAt(out[2], 0.62, 0.36 + 0.18 * w, 0, 0, 0, 0.3 * w); }),
    rig("ptVisitor", ({ t, seed }, out) => { rigAt(out[0], 0, 0, 0); rigAt(out[1], 0.03 * S(t * 1.6 + seed), 0.22, 0, 0, 0.6 * S(t * 0.9 + seed + 1)); rigAt(out[2], 0.05 * S(t * 1.6 + seed), 0.8 + 0.03 * S(t * 3.2), 0, 0, 0.8 * S(t * 1.1 + seed + 2)); }),
    rig("ptParcel", tumble), rig("ptCapsule", tumble), rig("ptStick", tumble),
  ];
}
