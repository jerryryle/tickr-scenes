// These are the whimsy city's own vehicles, surreal contraptions that get about in strange ways. Each is
// a rig: rigid parts (each built once, x forward, y up, the rig's origin on the ground at its
// middle) and a pose for them from how far it has come (odo, m), how fast it goes (v, m/s), the
// time (t, s) and a number of its own (seed), so traffic can draw a part of every one of a kind
// as one instanced mesh. What moves is worked out from those alone, so scrubbing replays it.
//   hamster:  a giant hamster wheel is rolled along by its runner, who pounds the rungs inside.
//   strider:  a bubble car trots on four long jointed legs.
//   caterpillar: the bus is a string of round carriages that hump along one after another on little feet.
//   pogo:     a bubble on a great spring hops down the street.
//   unicycle: a stack of round cabins teeters on one tall wheel.
//   balloon:  a striped balloon tows its basket along a few feet off the road, with a propeller astern.
//   teacup:   a teacup on a saucer turns round and round as it goes.
//   snail:    a striped spiral shell sits on a soft body whose foot ripples.
//
// The parts are a design, in src_world/designs/themes/whimsy-vehicles.ts.
import * as THREE from "three@0.187.0";
import { Batch } from "./geom.ts";
import { rigKind } from "./vehiclekinds.ts";
import { WH } from "./city-whimsy/whimsy-palette.ts";
import { landmarkDesign } from "./designs.ts";
import type { VehicleParts } from "./designs.ts";

export interface RigState { odo: number; v: number; t: number; seed: number }
// The pose helpers every themed city's rigs share. rigAt sets a part's matrix: placed at (x, y, z),
// turned by (rx, ry, rz) and scaled by (sx, sy, sz).
const rigQ = new THREE.Quaternion(), rigE = new THREE.Euler(), rigV = new THREE.Vector3(), rigS = new THREE.Vector3();
export function rigAt(out: THREE.Matrix4, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  return out.compose(rigV.set(x, y, z), rigQ.setFromEuler(rigE.set(rx, ry, rz)), rigS.set(sx, sy, sz));
}
// How far a body riding on its springs is lifted: up to k, at hz, as it gets up to walking pace.
export const rigBob = (st: RigState, k: number, hz: number) => k * Math.min(1, st.v / 3) * Math.sin(st.t * hz + st.seed);
// A four-wheeled vehicle's pose: its body (part 0) bobbing (rigBob), its front and rear axles (parts 1
// and 2, at xF and xR, their wheels' radii rF and rR) rolling.
export const rigAxles = (xF: number, rF: number, xR: number, rR: number, k: number, hz: number) => (st: RigState, out: THREE.Matrix4[]) => {
  rigAt(out[0], 0, rigBob(st, k, hz), 0); rigAt(out[1], xF, rF, 0, 0, 0, -st.odo / rF); rigAt(out[2], xR, rR, 0, 0, 0, -st.odo / rR);
};
// A rig takes its size, top speed and tints from its kind (vehiclekinds.ts rigKind), which traffic
// steps by; its parts and their pose are its own.
export interface WhimsyRig {
  id: string; len: number; width: number; vmax: number;
  parts: ((b: Batch) => void)[];   // part 0 is tinted with the vehicle's colour where white
  tintAll?: boolean;               // (every part is)
  far?: (b: Batch) => void;        // all of it from far off, in a few boxes, moving as part 0 does (trafficview.ts FAR_PLAIN)
  pose(s: RigState, out: THREE.Matrix4[]): void;
}

// (The rigs are made at first use, all in a closure: its names are its own, and whimsy-buildings-town.ts's palette is
// there by then whatever order the modules load in.)
let rigsMade: WhimsyRig[] | null = null;
export function whimsyRigs(): WhimsyRig[] { return rigsMade ??= makeRigs(); }
// The measurements that a vehicle's parts and its pose share.
// ---- the hamster wheel ----------------------------------------------------------------------------
export const HW_R = 1.45;
// ---- the strider ----------------------------------------------------------------------------------
// The strider trots: each foot is planted for ST_DUTY of a stride of ST_STRIDE m and swings forward the rest,
// and each leg reaches it by two-bone IK (thigh ST_L1, shin to the boot's sole ST_L2 + 0.04), knee forward.
export const ST_L1 = 0.78, ST_L2 = 0.82;
// ---- the caterpillar bus -------------------------------------------------------------------------
export const CT_N = 6, CT_R = 1.05;
// ---- the pogo hopper ----------------------------------------------------------------------------
export const PG_SPRING = 1.1;
// ---- the unicycle tower ---------------------------------------------------------------------------
export const UC_R = 1.0;
// ---- the snail ----------------------------------------------------------------------------------
export const SN_N = 5;

function makeRigs(): WhimsyRig[] {
  const parts = landmarkDesign<VehicleParts>("whimsy-vehicles").parts();
  const TAU = Math.PI * 2;
  const m4 = new THREE.Matrix4(), m5 = new THREE.Matrix4(), at = rigAt;
  const gait = (v: number, full = 2.5) => Math.min(1, v / full);
  // Pose a rider whose hips are at (x, y, z), running (`run` 0..1) at phase `ph` with legs swinging `swing` rad
  // either way at full run, leaning `lean`.
  function poseRider(out: THREE.Matrix4[], i: number, x: number, y: number, z: number, ph: number, run: number, lean = 0, swing = 0.75) {
    at(out[i], x, y, z, 0, 0, -lean);
    const sw = swing * run * Math.sin(ph);
    for (const [k, s] of [[1, 1], [2, -1]] as const) at(out[i + k], x, y + 0.04, z + s * 0.08, 0, 0, sw * s);
    for (const [k, s] of [[3, -1], [4, 1]] as const) { m5.copy(out[i]); at(m4, 0, 0.55, s * 0.22, 0, 0, sw * s * 0.9 - 0.3 * run); out[i + k].multiplyMatrices(m5, m4); }
  }
  const hamster: WhimsyRig = {
    ...rigKind("hamster"),
    parts: parts.hamster,
    pose(s, out) {
      // The wheel rolls (its centre HW_R up); the runner keeps to the bottom, a little forward, scrambling
      // with feet on the rungs. A foot sweeps back 2 * 0.5 m * sin(0.9) in half a stride, so a stride of
      // 0.25 * 2 pi m of road keeps a planted foot going back with the rungs.
      at(out[0], 0, HW_R, 0, 0, 0, -s.odo / HW_R);
      const run = 0.25 + 0.75 * gait(s.v, 2), ph = s.odo / 0.25 + s.t * 2 * (1 - gait(s.v));
      poseRider(out, 1, 0.35 * run, 0.56 + 0.06 * run * Math.abs(Math.sin(ph)), 0, ph, run, 0.45 * run, 0.9);
    },
  };
  const ST_HIP = 1.35, ST_STRIDE = 1.6, ST_DUTY = 0.55;
  const ST_LEGS: [number, number, number][] = [[0.8, 0.62, 0], [0.8, -0.62, 0.5], [-0.8, 0.62, 0.5], [-0.8, -0.62, 0]];   // each leg is [x, z, phase], and the phases make a trot
  const strider: WhimsyRig = {
    ...rigKind("strider"),
    parts: parts.strider,
    pose(s, out) {
      // A planted foot goes back under the body as fast as the body goes forward, from +h to -h of the hip
      // (h = ST_DUTY * ST_STRIDE / 2); a swinging one goes forward and up in an arc. The body bobs twice a
      // stride. Slowing to a stand, the swing's lift dies away and the feet come down where they are.
      const g = gait(s.v), f0 = s.odo / ST_STRIDE, h = ST_DUTY * ST_STRIDE / 2, Ls = ST_L2 + 0.04;
      const bob = 0.06 * g * (0.5 - 0.5 * Math.cos(f0 * 2 * TAU)) + 0.03 * Math.sin(s.t * 2.1 + s.seed);
      at(out[0], 0, ST_HIP + 0.55 + bob, 0, 0.04 * g * Math.sin(f0 * TAU), 0, -0.04 * g);
      ST_LEGS.forEach(([x, z, p], k) => {
        const u = ((f0 + p) % 1 + 1) % 1, w = (u - ST_DUTY) / (1 - ST_DUTY);
        const fx = u < ST_DUTY ? h - 2 * h * u / ST_DUTY : -h + 2 * h * (w * w * (3 - 2 * w)), fy = u < ST_DUTY ? 0 : 0.3 * g * Math.sin(Math.PI * w);
        // (Two-bone IK in the leg's plane: the thigh turns past the hip-to-sole line by the triangle's angle at
        // the hip, which puts the knee forward, and the shin points from the knee to the sole.)
        const hy = ST_HIP + bob, dx = fx, dy = fy - hy, d = Math.min(Math.hypot(dx, dy), ST_L1 + Ls - 1e-3);
        const th = Math.atan2(dx, -dy) + Math.acos(Math.max(-1, Math.min(1, (ST_L1 * ST_L1 + d * d - Ls * Ls) / (2 * ST_L1 * d))));
        const kx = ST_L1 * Math.sin(th), ky = -ST_L1 * Math.cos(th), sh = Math.atan2(dx - kx, -(dy - ky));
        at(out[1 + 2 * k], x * 0.75, hy, z * 0.75, 0, 0, th);
        m5.copy(out[1 + 2 * k]); at(m4, 0, -ST_L1, 0, 0, 0, sh - th); out[2 + 2 * k].multiplyMatrices(m5, m4);
      });
    },
  };
  const CT_GAP = 1.3;
  const caterpillar: WhimsyRig = {
    ...rigKind("caterpillar"),
    parts: parts.caterpillar,
    pose(s, out) {
      // Each carriage humps up in turn, the hump running forward from the tail to the head as a real
      // caterpillar's does, and surges forward as it lifts.
      const g = gait(s.v, 2);
      for (let i = 0; i < CT_N; i++) {
        const ph = s.odo / 2.2 * TAU + i * 1.0, hump = 0.45 * g * Math.max(0, Math.sin(ph)) + 0.03 * Math.sin(s.t * 1.7 - i);
        const x = 8.6 / 2 - 1.0 - i * CT_GAP - (i ? 0.25 : 0) + 0.3 * g * Math.cos(ph);
        at(out[i], x, (i ? CT_R : 1.0) + 0.2 + hump, 0, 0, 0, 0.25 * g * Math.cos(ph) * (i ? 1 : 0.4));
      }
    },
  };
  const PG_STANCE = 0.22;
  const pogo: WhimsyRig = {
    ...rigKind("pogo"),
    parts: parts.pogo,
    pose(s, out) {
      // It hops 2.6 m at a time. For the first PG_STANCE of a hop the foot is planted: it goes back under
      // the bubble as the bubble goes on, the spring leans over it from back to front and squashes, and the
      // bubble dips. Then it flies, the foot swinging forward under it to land ahead. Standing, it bounces a
      // little on the spot.
      const g = gait(s.v, 3), p = ((s.odo / 2.6) % 1 + 1) % 1, reach = 0.29 * g;
      let fx: number, fy: number, squash: number;
      if (p < PG_STANCE) { const u = p / PG_STANCE; fx = reach * (1 - 2 * u); fy = 0; squash = 1 - 0.35 * g * Math.sin(Math.PI * u); }
      else { const u = (p - PG_STANCE) / (1 - PG_STANCE); fx = -reach * Math.cos(Math.PI * u); fy = 1.3 * g * 4 * u * (1 - u); squash = 1; }
      squash -= 0.08 * (1 - g) * (0.5 + 0.5 * Math.sin(s.t * 5 + s.seed));
      // (The spring runs from the foot to under the bubble's middle, so its lean is set by how far ahead or
      // behind the foot is, and the bubble's height by its squashed length.)
      const sp = PG_SPRING * squash, top = fy + 0.14 + Math.sqrt(Math.max(0.01, sp * sp - fx * fx)), lean = Math.atan2(fx, top - fy - 0.14);
      at(out[2], fx, fy + 0.14, 0);
      at(out[1], 0, top, 0, 0, 0, lean, 1, squash, 1);
      at(out[0], 0, top + 0.05, 0, 0, 0, -0.4 * lean);
    },
  };
  const unicycle: WhimsyRig = {
    ...rigKind("unicycle"),
    parts: parts.unicycle,
    pose(s, out) {
      // The wheel turns; the stack teeters over its axle, leaning into the going and swaying.
      at(out[0], 0, UC_R, 0, 0, 0, -s.odo / UC_R);
      const g = gait(s.v), sway = 0.07 * Math.sin(s.t * 1.6 + s.seed) + 0.05 * Math.sin(s.t * 2.7 + 2 * s.seed);
      at(out[1], 0, UC_R, 0, 0.05 * Math.sin(s.t * 1.3 + s.seed), 0, -0.1 * g + sway);
    },
  };

  // ---- the balloon ----------------------------------------------------------------------------------
  const balloon: WhimsyRig = {
    ...rigKind("balloon"),
    parts: parts.balloon,
    pose(s, out) {
      const bob = 1.2 + 0.25 * Math.sin(s.t * 1.1 + s.seed) + 0.1 * Math.sin(s.t * 2.3 + 2 * s.seed);
      at(out[0], 0, bob, 0, 0.06 * Math.sin(s.t * 0.9 + s.seed), 0, -0.08 * gait(s.v) + 0.04 * Math.sin(s.t * 1.4));
      m5.copy(out[0]); at(m4, -1.2, 0.45, 0, s.t * (3 + 12 * gait(s.v)), 0, 0); out[1].multiplyMatrices(m5, m4);
    },
  };
  const teacup: WhimsyRig = {
    ...rigKind("teacup"),
    parts: parts.teacup,
    pose(s, out) {
      at(out[0], 0, 0, 0);
      at(out[1], 0, 0.38, 0, 0, s.t * 0.9 + s.odo * 0.15 + s.seed, 0);
    },
  };
  const snail: WhimsyRig = {
    ...rigKind("snail"),
    parts: parts.snail,
    pose(s, out) {
      const g = gait(s.v, 1.5), ph = s.odo / 1.2 * TAU;
      at(out[0], -0.35, 1.55 + 0.05 * g * Math.sin(ph), 0, 0, 0, -0.5 + 0.04 * g * Math.sin(ph + 1));   // (The shell is turned a little, its opening down onto the body.)
      at(out[1], 1.1, 0.05 + 0.04 * g * Math.sin(ph + 2), 0, 0, 0, 0.05 * Math.sin(s.t * 1.2 + s.seed));
      for (let i = 0; i < SN_N; i++) {
        const w = Math.sin(ph + i * 1.2);   // (the pads' wave runs from tail to head, as a land snail's does)
        at(out[2 + i], 1.4 - i * 0.75, 0, 0, 0, 0, 0, 1 + 0.18 * g * w, 1 + 0.5 * g * Math.max(0, w), 1.2);
      }
    },
  };

  return [hamster, strider, caterpillar, pogo, unicycle, balloon, teacup, snail];
}
export function whimsyRigColors() { return [WH.pink, WH.aqua, WH.mustard, WH.violet, WH.mint, WH.orange, WH.coral, WH.lime]; }
