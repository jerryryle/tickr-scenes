// The pop-up town's own traffic (README.md, on the pop-up city), cut from a child's construction
// paper as the town is (popup-collage.ts): boxes of one loud colour each, square windows of pale
// blue paper ringed in fat black crayon, black paper circles for wheels with a white dot off their
// middle, and flat paper-doll riders on brass split pins.
// Each vehicle is a rig as the other towns' are (whimsyvehicles.ts): rigid parts built once (x
// forward, y up, the rig's origin on the ground at its middle), posed from how far it has come, how
// fast it goes and the time, and drawn by traffic as one instanced mesh per part. Its card is
// outlined by its dyed cut edge wherever its thickness shows (popup-craft.ts ppEdgeOf). The pure
// white of its first part takes the vehicle's tint, and so do that white's edges (popup-craft.ts
// PCF_TINT_EDGE).
//   sedan:    a box with a smaller box on top.
//   bus:      a long yellow bus whose paper concertina fans open on the outside of a turn.
//   boat:     a paper-boat taxi on wheels, its fold standing up as a sail.
//   trike:    a box tricycle, its flat rider jointed on brads and pedalling.
//   lantern:  a wagon hung with two strings of paper lanterns, which glow after dark.
//   lorry:    a lorry stacked with piles of coloured paper.
//   umbrella: a little cart under a striped paper umbrella, which turns as it rolls.
//
// The parts are a design, in src_world/designs/themes/popup-vehicles.ts.
import * as THREE from "three@0.187.0";
import { Batch } from "../geom.ts";
import { rigKind } from "../vehiclekinds.ts";
import { rigAt, rigAxles, rigBob } from "../whimsyvehicles.ts";
import { landmarkDesign } from "../designs.ts";
import type { VehicleParts } from "../designs.ts";

// A pop-up rig has the shape of the other towns' (whimsyvehicles.ts WhimsyRig, victorian-vehicles.ts
// VicRig), written out here so that this file does not import those towns. It is posed from how far
// it has come (odo, m), its speed (v, m/s), the time (t, s), a number of its own (seed) and `k`, its
// path's curvature where it is (1/m, positive turning left), which only the bus reads (trafficview.ts
// passes it to a kind with `bends`).
export interface PcarState { odo: number; v: number; t: number; seed: number; k?: number }
export interface PcarRig {
  id: string; len: number; width: number; vmax: number; cap: number; colors: number[]; bends?: boolean;
  parts: ((b: Batch) => void)[];   // part 0 is tinted with the vehicle's colour where white
  pose(s: PcarState, out: THREE.Matrix4[]): void;
}

// (The rigs are made at first use, all in a closure: its names are its own when the modules are flattened.)
let pcarRigsMade: PcarRig[] | null = null;
export function pcarRigs(): PcarRig[] { return pcarRigsMade ??= makePcarRigs(); }

// The measurements that a vehicle's parts and its pose share.
// ---- the concertina bus ------------------------------------------------------------------------
// Two card bodies joined by paper bellows at its middle. Each body turns half the bend about the
// joint, the bend following the street's curvature where the bus is; the pleats fan between them,
// open on the outside of the turn and squeezed on the inside.
export const BUS_J = 0.65, BUS_N = 7, BUS_R = 0.5;
// ---- the delivery tricycle -----------------------------------------------------------------------
// A cargo box between two front wheels, the rider on a saddle over the back wheel, cut flat from
// card and pinned at hip and knee, pedalling.
export const TK_R = 0.3, TK_HIP: [number, number] = [-0.55, 1.0], TK_BB: [number, number] = [-0.2, 0.34], TK_TH = 0.44, TK_SH = 0.44;
// ---- the lantern wagon -------------------------------------------------------------------------
// A little cab before a flat bed with a bench, a post at each corner of the bed and a string of
// paper lanterns along each side between them. The lanterns are lamps (cars.ts headLamp's tag),
// lit after dark, and each string sways as the wagon goes.
export const LW_TOP = 2.45, LW_Z = 0.78;
// ---- the umbrella cart -------------------------------------------------------------------------
// A little cart on three wheels, its flat driver up front, under a striped paper umbrella on a
// pole: the umbrella turns slowly as the cart rolls, and rocks a little.
export const UM_X = -0.35, UM_Y = 2.85;

function makePcarRigs(): PcarRig[] {
  const parts = landmarkDesign<VehicleParts>("popup-vehicles").parts();

  const mm = new THREE.Matrix4(), at = rigAt, bob = (st: PcarState, k = 0.015) => rigBob(st, k, 8);
  // A four-wheeled vehicle's pose: its body riding a little, its axles rolling (rigAxles).
  const fourWheel = (xF: number, xR: number, r: number) => rigAxles(xF, r, xR, r, 0.015, 8);
  // A pedalled leg pair from hip (hx, hy) to pedals on a crank `crank` long about (bx, by), turned
  // `turn`: thigh and shin of each side (parts k..k+3), posed by the two-bone solution.
  function pedal(out: THREE.Matrix4[], k: number, hip: [number, number], bb: [number, number], crank: number, th: number, sh: number, turn: number) {
    for (const [i, side, ph] of [[k, -1, 0], [k + 2, 1, Math.PI]] as const) {
      const px = bb[0] + Math.cos(turn + ph) * crank, py = bb[1] + Math.sin(turn + ph) * crank;
      let dx = px - hip[0], dy = py - hip[1]; const d = Math.min(Math.hypot(dx, dy), th + sh - 1e-3);
      const a0 = Math.atan2(dy, dx), al = Math.acos(THREE.MathUtils.clamp((th ** 2 + d * d - sh ** 2) / (2 * th * d), -1, 1));
      const kx = hip[0] + Math.cos(a0 + al) * th, ky = hip[1] + Math.sin(a0 + al) * th;
      at(out[i], hip[0], hip[1], side * 0.1, 0, 0, Math.atan2(kx - hip[0], -(ky - hip[1])));
      dx = px - kx; dy = py - ky;
      at(out[i + 1], kx, ky, side * 0.13, 0, 0, Math.atan2(dx, -dy));
    }
  }

  // ---- the paper car -----------------------------------------------------------------------------
  // A box with a smaller box glued on top, its windscreen and back window sloping down to the body,
  // a crayon-ringed window either side of the cabin, a round white paper headlamp on each corner.
  const sedan: PcarRig = {
    ...rigKind("pcarSedan"),
    parts: parts.sedan,
    pose: fourWheel(1.35, -1.35, 0.38),
  };
  const bus: PcarRig = {
    ...rigKind("pcarBus"),
    parts: parts.bus,
    pose(st, out) {
      const a = THREE.MathUtils.clamp((st.k ?? 0) * 4.5, -0.55, 0.55), y = bob(st, 0.01), c = Math.cos(a / 2), s = Math.sin(a / 2);
      at(out[0], 0, y, 0, 0, a / 2); at(out[1], 0, y, 0, 0, -a / 2);
      for (let i = 0; i < BUS_N; i++) {
        const f = (i + 0.5) / BUS_N;
        at(out[2 + i], BUS_J * c * (2 * f - 1), y, -BUS_J * s, 0, -a / 2 + a * f);
      }
      const roll = -st.odo / BUS_R;
      for (const [k, body, x] of [[2 + BUS_N, 0, 4.6], [3 + BUS_N, 0, 1.7], [4 + BUS_N, 1, -4.2]] as const) out[k].multiplyMatrices(out[body], at(mm, x, BUS_R - y, 0, 0, 0, roll));
    },
  };
  const boat: PcarRig = {
    ...rigKind("pcarBoat"),
    parts: parts.boat,
    pose: (st, out) => {
      // (It rocks a little fore and aft, as a boat would.)
      at(out[0], 0, bob(st, 0.02), 0, 0, 0, 0.02 * Math.min(1, st.v / 3) * Math.sin(st.t * 2.1 + st.seed));
      at(out[1], 1.15, 0.3, 0, 0, 0, -st.odo / 0.3); at(out[2], -1.15, 0.3, 0, 0, 0, -st.odo / 0.3);
    },
  };
  const TK_CRANK = 0.16;
  const trike: PcarRig = {
    ...rigKind("pcarTrike"),
    parts: parts.trike,
    pose(st, out) {
      at(out[0], 0, 0, 0, 0.02 * Math.sin(st.t * 1.1 + st.seed));
      at(out[1], 0.68, TK_R, 0, 0, 0, -st.odo / TK_R); at(out[2], -0.85, TK_R, 0, 0, 0, -st.odo / TK_R);
      pedal(out, 3, TK_HIP, TK_BB, TK_CRANK, TK_TH, TK_SH, -st.odo / TK_R * 0.5);
    },
  };
  const lantern: PcarRig = {
    ...rigKind("pcarLantern"),
    parts: parts.lantern,
    pose(st, out) {
      const y = bob(st), sway = 0.1 * (0.3 + Math.min(1, st.v / 5)) * Math.sin(st.t * 2.2 + st.seed);
      at(out[0], 0, y, 0); at(out[1], 1.5, 0.38, 0, 0, 0, -st.odo / 0.38); at(out[2], -1.5, 0.38, 0, 0, 0, -st.odo / 0.38);
      at(out[3], 0, LW_TOP + y, -LW_Z, sway); at(out[4], 0, LW_TOP + y, LW_Z, sway * 0.8);
    },
  };
  const lorry: PcarRig = {
    ...rigKind("pcarLorry"),
    parts: parts.lorry,
    pose: fourWheel(2.6, -2.2, 0.5),
  };
  const umbrella: PcarRig = {
    ...rigKind("pcarUmbrella"),
    parts: parts.umbrella,
    pose(st, out) {
      at(out[0], 0, bob(st, 0.01), 0);
      at(out[1], 1.15, 0.3, 0, 0, 0, -st.odo / 0.3); at(out[2], -0.85, 0.3, 0, 0, 0, -st.odo / 0.3);
      const rock = 0.04 * Math.min(1, st.v / 3) * Math.sin(st.t * 1.7 + st.seed);
      at(out[3], UM_X, UM_Y, 0, rock, st.odo * 0.25 + st.seed, rock * 0.5);
    },
  };

  return [sedan, bus, boat, trike, lantern, lorry, umbrella];
}
