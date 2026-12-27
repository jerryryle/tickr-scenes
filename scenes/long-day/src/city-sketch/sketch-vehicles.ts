// The sketch city's own vehicles (README.md, "Source"), drawn for line. Each is
// a rig as the whimsy's and the Victorian city's are (whimsyvehicles.ts): rigid parts built once (x
// forward, y up, the rig's origin on the ground at its middle) and posed from how far it has come,
// how fast it goes and the time. Traffic draws each part of every one of a kind as one instanced
// mesh, so a rig's ink can't be a line batch: its lines are thin strokes of ink in its fills, and the
// pass draws its outline (sketch.ts). Its fills are paper and ink only, and the movers' material
// draws them flat in the sketch city (applySketchTone).
//   sedan:     a rounded little saloon, its windows framed and glinting.
//   van:       a delivery van, its trade lettered along its side.
//   newsvan:   the Gazette's van, a bundle of papers on its roof rack.
//   tanker:    the ink works' tanker, a drop of ink drawn on its tank.
//   rolls:     a lorry carrying paper rolls on its bed.
//   motorbike: a rider crouched over the tank of a motorcycle.
//   scooter:   a rider sitting up on a scooter.
//   bicycle:   a delivery bicycle with its basket, its rider pedalling.
//
// The parts are a design, in src_world/designs/themes/sketch-vehicles.ts.
import * as THREE from "three@0.187.0";
import { rigKind } from "../vehiclekinds.ts";
import type { VicRig } from "../city-victorian/victorian-vehicles.ts";
import { rigAt, rigAxles, rigBob } from "../whimsyvehicles.ts";
import type { RigState } from "../whimsyvehicles.ts";
import { landmarkDesign } from "../designs.ts";
import type { VehicleParts } from "../designs.ts";

// (The rigs are made at first use, all in a closure: its names are its own when the modules are flattened.)
let skRigsMade: VicRig[] | null = null;
export function skRigs(): VicRig[] { return skRigsMade ??= makeSkRigs(); }

// The measurements that a vehicle's parts and its pose share.
// The delivery bicycle: its frame, its basket of parcels over the front wheel, its rider's legs
// pedalling (each a thigh and a shin, posed to its pedal as the penny-farthing's are).
export const BK_R = 0.34, BK_HIP: [number, number] = [-0.25, 1.0], BK_BB: [number, number] = [0.0, 0.32], BK_TH = 0.44, BK_SH = 0.44;

function makeSkRigs(): VicRig[] {
  const parts = landmarkDesign<VehicleParts>("sketch-vehicles").parts();
  const at = rigAt, bob = (st: RigState, k = 0.012) => rigBob(st, k, 9);
  // A four-wheeled vehicle's pose: its body riding a little, its axles rolling (rigAxles).
  const fourWheel = (xF: number, xR: number, r: number) => rigAxles(xF, r, xR, r, 0.012, 9);

  // ---- the sedan ---------------------------------------------------------------------------------
  const sedan: VicRig = {
    ...rigKind("skSedan"),
    parts: parts.sedan,
    pose: fourWheel(1.35, -1.35, 0.34),
  };
  const van: VicRig = { ...rigKind("skVan"), parts: parts.van, pose: fourWheel(1.7, -1.6, 0.38) };
  const newsvan: VicRig = { ...rigKind("skNewsVan"), parts: parts.newsvan, pose: fourWheel(1.7, -1.6, 0.38) };
  const tanker: VicRig = {
    ...rigKind("skTanker"),
    parts: parts.tanker,   // (the wheels' outer faces 6 cm out from the cab's sides: in their plane they flickered)
    pose: fourWheel(2.6, -2.2, 0.5),
  };
  const rolls: VicRig = {
    ...rigKind("skRolls"),
    parts: parts.rolls,
    pose: fourWheel(2.6, -2.2, 0.5),
  };
  // ---- two wheels ------------------------------------------------------------------------------------
  const motorbike: VicRig = {
    ...rigKind("skMotorbike"),
    parts: parts.motorbike,
    pose(st, out) { at(out[0], 0, bob(st, 0.01), 0, 0.02 * Math.sin(st.t * 1.3 + st.seed)); at(out[1], 0.75, 0.36, 0, 0, 0, -st.odo / 0.36); at(out[2], -0.75, 0.36, 0, 0, 0, -st.odo / 0.36); },
  };
  const scooter: VicRig = {
    ...rigKind("skScooter"),
    parts: parts.scooter,
    pose(st, out) { at(out[0], 0, bob(st, 0.008), 0, 0.03 * Math.sin(st.t * 1.1 + st.seed)); at(out[1], 0.62, 0.22, 0, 0, 0, -st.odo / 0.22); at(out[2], -0.6, 0.22, 0, 0, 0, -st.odo / 0.22); },
  };
  const BK_CRANK = 0.17;
  const bicycle: VicRig = {
    ...rigKind("skBicycle"),
    parts: parts.bicycle,
    pose(st, out) {
      at(out[0], 0, 0, 0, 0.03 * Math.sin(st.t * 1.1 + st.seed));
      at(out[1], 0.6, BK_R, 0, 0, 0, -st.odo / BK_R); at(out[2], -0.6, BK_R, 0, 0, 0, -st.odo / BK_R);
      const turn = -st.odo / BK_R * 0.5;
      for (const [k, side, ph] of [[3, -1, 0], [5, 1, Math.PI]] as const) {
        const px = BK_BB[0] + Math.cos(turn + ph) * BK_CRANK, py = BK_BB[1] + Math.sin(turn + ph) * BK_CRANK;
        let dx = px - BK_HIP[0], dy = py - BK_HIP[1]; const d = Math.min(Math.hypot(dx, dy), BK_TH + BK_SH - 1e-3);
        const a0 = Math.atan2(dy, dx), al = Math.acos(THREE.MathUtils.clamp((BK_TH ** 2 + d * d - BK_SH ** 2) / (2 * BK_TH * d), -1, 1));
        const kx = BK_HIP[0] + Math.cos(a0 + al) * BK_TH, ky = BK_HIP[1] + Math.sin(a0 + al) * BK_TH;
        at(out[k], BK_HIP[0], BK_HIP[1], side * 0.11, 0, 0, Math.atan2(kx - BK_HIP[0], -(ky - BK_HIP[1])));
        dx = px - kx; dy = py - ky;
        at(out[k + 1], kx, ky, side * 0.12, 0, 0, Math.atan2(dx, -dy));
      }
    },
  };
  return [sedan, van, newsvan, tanker, rolls, motorbike, scooter, bicycle];
}
