// The Victorian city's traffic is horse-drawn and period, as the whimsy town's is its own
// contraptions (whimsyvehicles.ts). Each is a rig in the whimsy's shape: rigid parts, each built
// once (x forward, y up, z to the right, the rig's origin on the ground at its middle), and a pose
// for them from how far it has come (odo, m), how fast it goes (v, m/s), the time (t, s) and a
// number of its own (seed) alone, so traffic can draw a part of every one of a kind as one
// instanced mesh and scrubbing replays it. Every horse is horse.ts's (horseParts, poseHorse).
//   hansom:        a two-wheeled cab, the cabby perched high behind its roof.
//   growler:       a four-wheeled cab, its driver on the box and a trunk on the roof.
//   omnibus:       a pair draws a double-deck bus with passengers back to back on its knifeboard
//                  and advertisement boards along its roof.
//   dray:          a pair of heavy horses walks a brewer's dray stacked with barrels.
//   coster:        a donkey draws a costermonger's cart of fruit and greens.
//   coalcart:      a heavy horse walks a cart of coal sacks.
//   horseback:     a gentleman rides by in a top hat.
//   pennyfarthing: a cyclist pedals a high wheel.
//   traction:      a steam traction engine chuffs along, puffing smoke from its chimney.
// A horse team abreast shares its parts (team): its horses step together, so one instanced mesh
// draws each of their parts, and a pair costs no more draw calls than one horse.
//
// The parts are a design, in src_world/designs/themes/victorian-vehicles.ts.
import * as THREE from "three@0.187.0";
import { rigKind } from "../vehiclekinds.ts";
import { HORSE_PARTS, poseHorse } from "../horse.ts";
import type { RigState, WhimsyRig } from "../whimsyvehicles.ts";
import { rigAt } from "../whimsyvehicles.ts";
import { landmarkDesign } from "../designs.ts";
import type { VehicleParts } from "../designs.ts";

// A Victorian rig carries its body's tints (the pure white of its first part takes one per
// vehicle) and how many of it traffic keeps at once.
export interface VicRig extends WhimsyRig { colors: number[]; cap: number }

// (The rigs are made at first use, all in a closure: its names are its own when the modules are flattened.)
let vicRigsMade: VicRig[] | null = null;
export function vicRigs(): VicRig[] { return vicRigsMade ??= makeVicRigs(); }

// The measurements that a vehicle's parts and its pose share.
// ---- the hansom cab ---------------------------------------------------------------------------
// The cab sits between two tall wheels with its doors folded across the front; the cabby sits
// high behind its roof, his reins running over it to the horse.
export const HS_L = rigKind("hansom").len, HS_HX = HS_L / 2 - 0.95, HS_R = 0.86;
// ---- the growler -------------------------------------------------------------------------------
// A four-wheeled cab, a box with a door and windows each side, the driver on his box in front
// and a trunk on the roof.
export const GR_L = rigKind("growler").len, GR_HX = GR_L / 2 - 0.95;
// ---- the horse omnibus ------------------------------------------------------------------------
// A pair draws the bus: its saloon below with a row of windows; on the roof, passengers sit back
// to back on the knifeboard down its middle, behind advertisement boards along each edge; the
// driver sits up front and the conductor stands on the step at the back.
export const OB_L = rigKind("omnibus").len, OB_HX = OB_L / 2 - 0.95;
// ---- the brewer's dray ------------------------------------------------------------------------
// A pair of heavy horses walks a long low dray with its casks laid on their sides across it, two
// tiers high, the drayman and his mate up on the seat in leather aprons.
export const DR_S = 1.12, DR_L = rigKind("dray").len, DR_HX = DR_L / 2 - 0.95 * DR_S;
// ---- the costermonger's cart ------------------------------------------------------------------
// A donkey draws a little two-wheeled cart heaped with oranges, apples and cabbages, the coster
// sitting on its front in his cap and neckerchief, his feet clear of the donkey's quarters.
export const CO_S = 0.62, CO_L = rigKind("coster").len, CO_HX = CO_L / 2 - 0.95 * CO_S;
// ---- the coal cart ----------------------------------------------------------------------------
// A heavy horse walks a cart of sacks of coal, the coalman in his fantail hat on its front.
export const CC_S = 1.08, CC_L = rigKind("coalcart").len, CC_HX = CC_L / 2 - 0.95 * CC_S;
// ---- the gentleman on horseback ---------------------------------------------------------------
// The rider (the first part: his coat takes the vehicle's tint) sits his saddle, rising to the trot.
// The part is built about the withers and set HB_SEAT behind them and down, the saddle in the dip
// of the horse's back (truckspec.ts HORSE: its top line falls from the withers). The horse wears a
// bridle and girth alone (horse.ts HorseLook `ridden`); its saddle is the last part, which rides on its body.
export const HB_SEAT: [number, number] = [-0.2, -0.06];
export const PF_R = 0.7, PF_HUB: [number, number] = [0.3, PF_R], PF_CRANK = 0.13, PF_THIGH = 0.46, PF_SHIN = 0.5;
export const PF_TAIL: [number, number] = [-0.72, 0.19];
// ---- the steam traction engine ----------------------------------------------------------------
// Its boiler on great straked hind wheels, the flywheel spinning at its side, a canopy on brass
// posts, and its crew of two on the footplate between the hind wheels, the coal bunker behind
// them: the driver at the regulator and the steersman at his wheel. Puffs of smoke chuff from its
// chimney and drift behind.
export const TE_RR = 0.95, TE_FR = 0.55, TE_CH: [number, number] = [1.85, 3.55], TE_PUFFS = 8;
// The flywheel is on the crankshaft's end, outside the hornplates and inboard of the near hind
// wheel, about two thirds of its size. The crankshaft turns TE_GEAR times to the hind wheels' once
// through the spur gearing, so the flywheel stands still when the engine does.
export const TE_FLY = { x: -0.9, y: 2.05, z: 0.66, r: 0.65 };

function makeVicRigs(): VicRig[] {
  const parts = landmarkDesign<VehicleParts>("victorian-vehicles").parts();
  const TAU = Math.PI * 2;

  const hb = new THREE.Matrix4(), at = rigAt;
  // poseTeam poses a team whose withers are at x, scaled by `s` (a donkey is a small horse, a dray
  // horse a big one, and a small horse takes short strides), into out[i..i + HORSE_PARTS); a pair
  // (`pair`) shares its parts, so it is posed abreast (horse.ts poseHorse).
  const poseTeam = (st: RigState, x: number, s: number, out: THREE.Matrix4[], i: number, pair = false) => {
    rigAt(hb, x, 0, 0, 0, 0, 0, s);
    poseHorse({ odo: st.odo / s, v: st.v / s, t: st.t, seed: st.seed }, hb, out, i, pair);
  };
  // trot is how a horse-drawn body rides on its springs: a little bounce at the horse's stride, and a sway.
  const ride = (st: RigState, stride: number) => 0.025 * Math.min(1, st.v / 2) * Math.abs(Math.sin(st.odo / stride * TAU)) + 0.006 * Math.sin(st.t * 1.7 + st.seed);
  const roll = (out: THREE.Matrix4, x: number, r: number, st: RigState, z = 0) => at(out, x, r, z, 0, 0, -st.odo / r);
  const HS_AX = -1.05;
  const hansom: VicRig = {
    ...rigKind("hansom"),
    parts: parts.hansom,
    pose(s, out) {
      at(out[0], 0, ride(s, 1.6), 0, 0, 0, 0.01 * Math.sin(s.odo / 1.6 * TAU));
      roll(out[1], HS_AX, HS_R, s);
      poseTeam(s, HS_HX, 1, out, 2);
    },
  };
  const growler: VicRig = {
    ...rigKind("growler"),
    parts: parts.growler,
    pose(s, out) {
      at(out[0], 0, ride(s, 1.6), 0);
      roll(out[1], 0.05, 0.5, s);
      roll(out[2], -1.95, 0.66, s);
      poseTeam(s, GR_HX, 1, out, 3);
    },
  };
  const omnibus: VicRig = {
    ...rigKind("omnibus"),
    parts: parts.omnibus,
    pose(s, out) {
      at(out[0], 0, ride(s, 1.6) * 0.6, 0);
      roll(out[1], 0.2, 0.55, s);
      roll(out[2], -2.7, 0.78, s);
      poseTeam(s, OB_HX, 1, out, 3, true);
    },
  };
  const dray: VicRig = {
    ...rigKind("dray"),
    parts: parts.dray,
    pose(s, out) {
      at(out[0], 0, ride(s, 1.8) * 0.4, 0);
      roll(out[1], 0.05, 0.6, s);
      roll(out[2], -2.9, 0.85, s);
      poseTeam(s, DR_HX, DR_S, out, 3, true);
    },
  };
  const coster: VicRig = {
    ...rigKind("coster"),
    parts: parts.coster,
    pose(s, out) {
      at(out[0], 0, ride(s, 1.0) * 0.6, 0);
      roll(out[1], -0.65, 0.42, s);
      poseTeam(s, CO_HX, CO_S, out, 2);
    },
  };
  const coalcart: VicRig = {
    ...rigKind("coalcart"),
    parts: parts.coalcart,
    pose(s, out) {
      at(out[0], 0, ride(s, 1.7) * 0.5, 0);
      roll(out[1], -1.1, 0.72, s);
      poseTeam(s, CC_HX, CC_S, out, 2);
    },
  };
  const HB_L = rigKind("horseback").len, HB_HX = HB_L / 2 - 0.95;
  const horseback: VicRig = {
    ...rigKind("horseback"),
    parts: parts.horseback,
    pose(s, out) {
      poseTeam(s, HB_HX, 1, out, 1);
      out[1 + HORSE_PARTS].copy(out[1]);   // (the saddle rides on the horse's body)
      const k = Math.min(1, s.v / 2.5), post = 0.06 * k * Math.abs(Math.sin(s.odo / 1.6 * TAU));
      at(out[0], HB_HX + HB_SEAT[0], HB_SEAT[1] + post, 0, 0, 0, -0.08 * k);
    },
  };
  const PF_HIP: [number, number] = [0.19, 1.5];   // (the little wheel's hub)
  const pennyfarthing: VicRig = {
    ...rigKind("pennyfarthing"),
    parts: parts.pennyfarthing,
    pose(s, out) {
      const wob = 0.02 * Math.sin(s.t * 1.3 + s.seed);
      at(out[0], 0, 0, 0, wob);
      const turn = -s.odo / PF_R;
      at(out[1], PF_HUB[0], PF_HUB[1], 0, 0, 0, turn);
      at(out[2], PF_TAIL[0], PF_TAIL[1], 0, 0, 0, -s.odo / PF_TAIL[1]);
      // Each leg's knee from its hip and pedal (two links: the knee forward), thigh and shin hanging from it.
      for (const [k, side, ph] of [[3, -1, 0], [5, 1, Math.PI]] as const) {
        const px = PF_HUB[0] + Math.cos(turn + ph) * PF_CRANK, py = PF_HUB[1] + Math.sin(turn + ph) * PF_CRANK;
        let dx = px - PF_HIP[0], dy = py - PF_HIP[1]; const d = Math.min(Math.hypot(dx, dy), PF_THIGH + PF_SHIN - 1e-3);
        const a0 = Math.atan2(dy, dx), al = Math.acos(THREE.MathUtils.clamp((PF_THIGH ** 2 + d * d - PF_SHIN ** 2) / (2 * PF_THIGH * d), -1, 1));
        const kx = PF_HIP[0] + Math.cos(a0 + al) * PF_THIGH, ky = PF_HIP[1] + Math.sin(a0 + al) * PF_THIGH;
        at(out[k], PF_HIP[0], PF_HIP[1], side * 0.11, 0, 0, Math.atan2(kx - PF_HIP[0], -(ky - PF_HIP[1])));
        dx = px - kx; dy = py - ky;
        at(out[k + 1], kx, ky, side * 0.13, 0, 0, Math.atan2(dx, -dy));
      }
    },
  };
  const TE_GEAR = 10;
  const traction: VicRig = {
    ...rigKind("traction"),
    parts: parts.traction,
    pose(s, out) {
      // (crank is the crankshaft's turn; the engine rocks a little at each of its two beats a turn.)
      const crank = s.odo / TE_RR * TE_GEAR;
      const chug = 0.012 * Math.sin(2 * crank) + 0.006 * Math.sin(s.t * 9 + s.seed);
      at(out[0], 0, chug, 0);
      roll(out[1], -1.5, TE_RR, s);
      roll(out[2], 1.75, TE_FR, s);
      at(out[3], TE_FLY.x, TE_FLY.y + chug, TE_FLY.z, 0, 0, -crank);
      // A puff leaves the chimney at each beat of the exhaust, two to the crank's turn, and the
      // fire's smoke keeps coming slowly when it stands. Each rises and swells where it was left,
      // so the engine draws away from it at its own speed, and drifts a little on the breeze, then
      // shrinks away. (a is how far through its life a puff is, and sec its age.)
      const rate = s.v * TE_GEAR / (TE_RR * Math.PI * TE_PUFFS) + 0.25;
      for (let i = 0; i < TE_PUFFS; i++) {
        const a = ((crank / Math.PI / TE_PUFFS + s.t * 0.25 + i / TE_PUFFS) % 1 + 1) % 1, sec = a / rate;
        const size = (0.35 + 1.5 * a) * (a < 0.75 ? 1 : (1 - a) / 0.25);
        at(out[4 + i], TE_CH[0] - sec * (s.v + 0.3), TE_CH[1] + 0.15 + sec * 0.8, 0.15 * Math.sin(a * 5 + i), 0, a * 3 + i, 0, size);
      }
    },
  };

  return [hansom, growler, omnibus, dray, coster, coalcart, horseback, pennyfarthing, traction];
}
